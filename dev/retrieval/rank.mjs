import { cosine } from '../matching/encoder.mjs';
import { allowance, guard } from './limits.mjs';

const stop = new Set(('the and can our should would could shall will with for from this that when before ' +
  'after while until into about have has today ticket request update please check case review issue team').split(' '));

function words(text) {
  return text.toLowerCase().replace(/\b[\w-]*\d[\w-]*\b/g, ' ').match(/[a-z]{3,}/g)?.filter(x => !stop.has(x)) ?? [];
}

// BM25 with document frequencies local to the visible pool. Count repeated query words once.
export function lexical(pool, hint, terms) {
  const query = new Map(terms.map(t => [t, .25]));
  for (const word of words(hint)) query.set(word, 1);
  const df = new Map();
  let total = 0;
  for (const row of pool) {
    const tokens = words(row.title);
    row.key = tokens.join(' ');
    row.n = tokens.length;
    total += row.n;
    row.freq = new Map();
    for (const t of tokens) if (query.has(t)) row.freq.set(t, (row.freq.get(t) ?? 0) + 1);
    for (const t of row.freq.keys()) df.set(t, (df.get(t) ?? 0) + 1);
  }
  for (const row of pool) {
    row.lex = 0;
    for (const [t, freq] of row.freq) {
      const idf = Math.log((pool.length + 1) / (df.get(t) + .5));
      row.lex += query.get(t) * idf * freq * 2.2 / (freq + 1.2 * (.25 + .75 * row.n * pool.length / total));
    }
  }
  return pool.slice().sort((a, b) => b.lex - a.lex || a.index - b.index);
}

function shortlist(distinct, size, length, bands) {
  const leading = distinct.slice(0, size - bands);
  const chosen = new Set(leading);
  for (let band = 0; band < bands; band++) {
    const extra = distinct.find(r => !chosen.has(r) && Math.floor(r.index * bands / length) === band);
    if (extra) chosen.add(extra);
  }
  for (const r of distinct) if (chosen.size < size) chosen.add(r);
  return distinct.filter(r => chosen.has(r));
}

function contribution(rows, key) {
  const order = rows.filter(r => r[key] > 0).sort((a, b) => b[key] - a[key] || a.index - b.index);
  return new Map(order.map((r, i) => [r, 1 / (11 + i)]));
}

export async function selectEight(pool, { hint, terms, state }, study, s) {
  const ranked = lexical(pool, hint, terms);
  const seen = new Set();
  const distinct = ranked.filter(r => r.key && !seen.has(r.key) && seen.add(r.key));
  s.available = allowance(s, distinct);
  s.short = [];
  if (pool.length <= 8) return pool;
  let leaders = distinct;
  if (!study.lexical) {
    const size = Math.min(s.available, distinct.length);
    leaders = shortlist(distinct, size, pool.length, study.noBands ? 0 : Math.floor(size / 4));
    s.short = leaders.map(r => r.ref.id);
    if (!study.zero) {
      for (const row of leaders) {
        guard(s);
        const vector = await state.model.vector([row.title], 'title');
        if (vector) row.semantic = await state.model.measure('fusionMs', () => cosine(state.vector, vector));
      }
    }
    const l = contribution(leaders, 'lex'), c = contribution(leaders, 'semantic');
    const score = row => (l.get(row) ?? 0) + (c.get(row) ?? 0);
    leaders.sort((a, b) => score(b) - score(a) || a.index - b.index);
  }
  const picked = new Set(leaders.slice(0, 7));
  picked.add(pool.find(row => !picked.has(row)));
  for (const row of [...distinct, ...pool]) if (picked.size < 8) picked.add(row);
  return [...picked];
}
