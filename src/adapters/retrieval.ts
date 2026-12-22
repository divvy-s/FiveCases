import { sanitized } from '../domain/adf';
import { instant, numericId, object } from '../domain/values';
import { fail, type Budget, type Origin } from '../runtime';
import { cosine, type Encoder } from './encoder';
import * as jira from './jira';

type Title = {
  ref: jira.Issue;
  index: number;
  title: string;
  key: string;
  n: number;
  freq: Map<string, number>;
  lex: number;
  semantic: number;
};

const stop = new Set(('the and can our should would could shall will with for from this that when before ' +
  'after while until into about have has today ticket request update please check case review issue team').split(' '));

function words(text: string) {
  return text.toLowerCase().replace(/\b[\w-]*\d[\w-]*\b/g, ' ').match(/[a-z]{3,}/g)?.filter(x => !stop.has(x)) ?? [];
}

// BM25 with document frequencies local to the visible pool. Count repeated query words once.
function lexical(pool: Title[], hint: string, terms: string[]) {
  const query = new Map<string, number>(terms.map(t => [t, .25]));
  for (const word of words(hint)) query.set(word, 1);
  const df = new Map<string, number>();
  let total = 0;
  for (const row of pool) {
    const tokens = words(row.title);
    row.key = tokens.join(' ');
    row.n = tokens.length;
    total += row.n;

    for (const t of tokens) if (query.has(t)) row.freq.set(t, (row.freq.get(t) ?? 0) + 1);
    for (const t of row.freq.keys()) df.set(t, (df.get(t) ?? 0) + 1);
  }
  for (const row of pool) {
    row.lex = 0;
    for (const [t, freq] of row.freq) {
      const idf = Math.log((pool.length + 1) / (df.get(t)! + .5));
      row.lex += query.get(t)! * idf * freq * 2.2 / (freq + 1.2 * (.25 + .75 * row.n * pool.length / total));
    }
  }
  return pool.slice().sort((a, b) => b.lex - a.lex || a.index - b.index);
}

function shortlist(distinct: Title[], size: number, length: number, bands: number) {
  const leading = distinct.slice(0, size - bands);
  const chosen = new Set(leading);
  for (let band = 0; band < bands; band++) {
    const extra = distinct.find(r => !chosen.has(r) && Math.floor(r.index * bands / length) === band);
    if (extra) chosen.add(extra);
  }
  for (const r of distinct) if (chosen.size < size) chosen.add(r);
  return distinct.filter(r => chosen.has(r));
}

function contribution(rows: Title[], key: 'lex' | 'semantic') {
  const order = rows.filter(r => r[key] > 0).sort((a, b) => b[key] - a[key] || a.index - b.index);
  return new Map(order.map((r, i) => [r, 1 / (11 + i)]));
}


async function choose(pool: Title[], hint: string, terms: string[], model: Encoder, vector: Float32Array) {
  if (pool.length <= 8) return pool;
  const seen = new Set<string>();
  const distinct = lexical(pool, hint, terms).filter(r => r.key && !seen.has(r.key) && seen.add(r.key));
  const long = distinct.reduce((n, r) => n + r.title.length, 0) > 160 * distinct.length;
  const size = Math.min(long ? 12 : 16, distinct.length);
  const leaders = shortlist(distinct, size, pool.length, Math.floor(size / 4));
  for (const row of leaders) {
    const title = await model.vector([row.title], 'title');
    if (title) row.semantic = cosine(vector, title);
  }
  const lexicalRank = contribution(leaders, 'lex'), semanticRank = contribution(leaders, 'semantic');
  const score = (row: Title) => (lexicalRank.get(row) ?? 0) + (semanticRank.get(row) ?? 0);
  leaders.sort((a, b) => score(b) - score(a) || a.index - b.index);
  const chosen = new Set(leaders.slice(0, 7));
  chosen.add(pool.find(r => !chosen.has(r))!);
  for (const row of [...distinct, ...pool]) if (chosen.size < 8) chosen.add(row);
  return [...chosen].sort((a, b) => a.index - b.index);
}

function next(data: unknown, size: number, tokens: Set<string>) {
  if (!object(data) || !Array.isArray(data.issues) || data.issues.length > size ||
      typeof data.isLast !== 'boolean') fail('RETRY');
  const issues: unknown[] = data.issues;
  const token = data.nextPageToken;
  if (data.isLast) {
    if (token !== undefined) fail('RETRY');
    return { issues, token: undefined };
  }
  if (typeof token !== 'string' || !token.trim() || token.length > 4096 ||
      /[\x00-\x20\x7f]/.test(token) || tokens.has(token)) fail('RETRY');
  tokens.add(token);
  return { issues, token };
}

type Project = Origin & { type: 'software' | 'business' };
function accept(row: unknown, origin: Project, seen: Map<string, string>, keys: Map<string, string>, pool: Title[]) {
  if (!object(row) || !numericId(row.id) || !object(row.fields)) fail('RETRY');
  const { summary, project, status, updated, security } = row.fields;
  if (!object(project) || project.id !== origin.projectId ||
      (project.projectTypeKey !== undefined && project.projectTypeKey !== origin.type)) fail('UNAVAILABLE');
  // Check the complete row even if it could never make the first eight.
  if ((summary != null && typeof summary !== 'string') || instant(updated) === undefined ||
      !object(status) || !object(status.statusCategory) || status.statusCategory.key !== 'done' || (security != null && !object(security))) fail('RETRY');
  if (row.key !== undefined) {
    if (typeof row.key !== 'string' || !/^[A-Z][A-Z0-9_]*-[1-9]\d*$/.test(row.key)) fail('RETRY');
    if (keys.has(row.key) && keys.get(row.key) !== row.id) fail('UNAVAILABLE');
    keys.set(row.key, row.id);
  }
  const signature = JSON.stringify([row.key, project.projectTypeKey, updated,
    Object.hasOwn(row.fields, 'security'), security != null, object(security) && security.id, summary]);
  if (seen.has(row.id)) {
    if (seen.get(row.id) !== signature) fail('UNAVAILABLE');
    return;
  }
  seen.set(row.id, signature);
  if (row.id === origin.id || security != null) return;
  const clean = typeof summary === 'string' && summary.length <= 512 && sanitized(summary);
  const title = clean && !/[\[\]]/.test(clean) ? clean : '';
  const ref = jira.issue({ id: row.id, fields: { project, status, updated,
    ...(Object.hasOwn(row.fields, 'security') && { security }) } });
  if (!ref) fail('UNAVAILABLE');
  pool.push({ ref, title, index: pool.length, key: '', n: 0, lex: 0, semantic: 0, freq: new Map() });
}

export async function retrieve(origin: Project, budget: Budget, hint: string, terms: string[],
    model: Encoder, vector: Float32Array) {
  const pool: Title[] = [], seen = new Map<string, string>(), keys = new Map<string, string>();
  const tokens = new Set<string>();
  let token: string | undefined;
  for (let page = 0; page < 3; page++) {
    model.guard();
    const data = await budget.wait(() => jira.historyPage(origin.projectId, terms, token), budget.selectionEnd);
    const result = next(data, 100, tokens);
    for (const row of result.issues) accept(row, origin, seen, keys, pool);
    token = result.token;
    if (!token) break;
  }
  const rows = await choose(pool, hint, terms, model, vector);
  model.guard();
  // No title, query expansion, similarity or rank crosses this boundary.
  return rows.map(row => row.ref);
}
