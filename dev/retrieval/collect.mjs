import { sanitized } from '../../src/domain/adf';
import { instant, object, numericId } from '../../src/domain/values';
import { fail } from '../../src/runtime';
import { current } from '../matching/transport.mjs';
import { selectEight } from './rank.mjs';
import { guard } from './limits.mjs';

function next(data, size, tokens) {
  if (!object(data) || !Array.isArray(data.issues) || data.issues.length > size ||
      typeof data.isLast !== 'boolean') fail('RETRY');
  const token = data.nextPageToken;
  if (data.isLast) {
    if (token !== undefined) fail('RETRY');
    return;
  }
  if (typeof token !== 'string' || !token.trim() || token.length > 4096 ||
      /[\x00-\x20\x7f]/.test(token) || tokens.has(token)) fail('RETRY');
  tokens.add(token);
  return token;
}

function accept(row, origin, jira, seen, keys, pool, s) {
  if (!object(row) || !numericId(row.id) || !object(row.fields)) fail('RETRY');
  const { summary, project, status, updated, security } = row.fields;
  if (project?.id !== origin.projectId ||
      (project.projectTypeKey !== undefined && project.projectTypeKey !== origin.type)) fail('UNAVAILABLE');
  // Check the complete row even if it could never make the first eight.
  if ((summary != null && typeof summary !== 'string') || instant(updated) === undefined ||
      status?.statusCategory?.key !== 'done' || (security != null && !object(security))) fail('RETRY');
  if (row.key !== undefined) {
    if (typeof row.key !== 'string' || !/^[A-Z][A-Z0-9_]*-[1-9]\d*$/.test(row.key)) fail('RETRY');
    if (keys.has(row.key) && keys.get(row.key) !== row.id) fail('UNAVAILABLE');
    keys.set(row.key, row.id);
  }
  const signature = JSON.stringify([row.key, project.projectTypeKey, updated,
    Object.hasOwn(row.fields, 'security'), security != null, security?.id, summary]);
  if (seen.has(row.id)) {
    if (seen.get(row.id) !== signature) fail('UNAVAILABLE');
    s.duplicates++;
    return;
  }
  seen.set(row.id, signature);
  if (row.id === origin.id || security != null) return;
  const clean = typeof summary === 'string' && summary.length <= 512 && sanitized(summary);
  const title = clean && !/[\[\]]/.test(clean) ? clean : '';
  if (!title) s.missing++;
  const ref = jira.issue({ id: row.id, fields: { project, status, updated,
    ...(Object.hasOwn(row.fields, 'security') && { security }) } });
  if (!ref) fail('UNAVAILABLE');
  pool.push({ ref, title, index: pool.length });
}

export async function collect(origin, budget, jira) {
  const s = current();
  const study = s.host.study ?? {};
  const depth = study.depth ?? 300;
  if (![24, 100, 300].includes(depth)) fail('INVALID');
  Object.assign(s, { raw: 0, missing: 0, duplicates: 0, batches: [], ids: [] });
  const pool = [], seen = new Map(), keys = new Map(), tokens = new Set();
  let token;
  // Reserve eight history calls and five possible revalidation calls even on short pages.
  do {
    guard(s);
    const size = Math.min(100, depth - s.raw);
    if (s.calls + 1 + 8 + 5 > 18) fail('RETRY');
    const data = await budget.wait(() => jira.search('recent', 'reduced', origin.projectId,
      origin.terms, { size, token }), s.until);
    token = next(data, size, tokens);
    for (const row of data.issues) accept(row, origin, jira, seen, keys, pool, s);
    s.raw += data.issues.length;
    s.batches.push(data.issues.length);
  } while (token && s.raw < depth && s.batches.length < 3);
  s.truncated = !!token;
  s.ids = pool.map(row => row.ref.id);
  guard(s);
  const chosen = await selectEight(pool, origin, study, s);
  guard(s);
  return chosen.sort((a, b) => a.index - b.index).map(row => row.ref);
}
