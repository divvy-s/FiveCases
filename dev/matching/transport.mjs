import { AsyncLocalStorage } from 'node:async_hooks';
import assert from 'node:assert/strict';
const local = new AsyncLocalStorage();
export const current = () => local.getStore();
export async function run(host, arm, call, fault) {
  const stats = { arm, fault, pages: [], scores: [], compiled: [], maxTokens: 0, preflight: 0,
    query: 0, candidate: 0, rankOrigin: 0, charged: 0, cpu: 0, wall: 0 };
  const start = performance.now();
  const reply = await local.run({ ...stats, host }, async () => {
    const result = await call();
    const { host: ignored, ...values } = current();
    Object.assign(stats, values);
    return result;
  });
  stats.ms = performance.now() - start;
  return { reply, stats };
}
const fixed = 'statusCategory = Done AND updated >= -180d AND project = 7001';
const suffix = ' ORDER BY updated DESC';
const grammar = /^ AND \(summary ~ "[a-z]+"(?: OR summary ~ "[a-z]+"){0,4}\)$/;
export function simulate(h, jql) {
  assert(jql.startsWith(fixed) && jql.endsWith(suffix));
  const middle = jql.slice(fixed.length, -suffix.length);
  assert(!middle || grammar.test(middle));
  const terms = Array.from(middle.matchAll(/"([a-z]+)"/g), match => match[1]);
  const cutoff = Date.UTC(2026, 11, 22) - 180 * 86400000;
  return h.pool.filter(({ issue }, i) => {
    const f = issue.fields;
    const tokens = h.titles[i].toLowerCase().match(/[a-z]+/g) ?? [];
    return f.project.id === '7001' && f.status.statusCategory.key === 'done' &&
      Date.parse(f.updated) >= cutoff && !h.hidden?.includes(issue.id) &&
      (!terms.length || terms.some(term => tokens.includes(term)));
  }).sort((a, b) => Date.parse(b.issue.fields.updated) - Date.parse(a.issue.fields.updated))
    .slice(0, 24).map(row => row.issue);
}
export function search(h, options, ok) {
  const stats = current();
  const start = performance.now();
  const { jql, fields, maxResults } = JSON.parse(options.body);
  assert.deepEqual(fields, ['project', 'status', 'updated', 'security']);
  assert.equal(maxResults, 24);
  if (h.standalone) return ok({ issues: h.pool.map(row => row.issue) });
  assert.equal(h.searches, 1);
  stats.jql = jql;
  const issues = simulate(h, jql);
  stats.page = issues.map(row => row.id);
  stats.searchMs = performance.now() - start + h.latency;
  if (h.error) return { ok: false, status: h.error, json: async () => ({ errorMessages: ['JQL syntax error'] }) };
  return ok({ issues });
}
