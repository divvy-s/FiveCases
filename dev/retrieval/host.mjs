// Test transport only. Apply the inherited grammar to the whole corpus before paging.
import assert from 'node:assert/strict';

export function page(h, options, ok, simulate, stats) {
  const start = performance.now();
  const body = JSON.parse(options.body);
  const { jql, maxResults, fields, nextPageToken } = body;
  const cursor = h.cursor ?? 0;
  const cap = h.study?.depth ?? 300;
  assert.deepEqual(fields, ['project', 'status', 'updated', 'security', 'summary']);
  assert.equal(maxResults, Math.min(100, cap - cursor));
  assert.equal(nextPageToken, h.next);
  assert.equal(jql, h.query ?? jql);
  assert(h.searches <= 3 && h.active === 1);
  h.query = jql;
  const all = simulate(h, jql);
  h.members = all.map(row => row.id);
  const issues = all.slice(cursor, cursor + Math.min(maxResults, h.short ?? 100)).map(row => {
    const i = h.pool.findIndex(item => item.issue === row);
    return { id: row.id, key: row.key, fields: { ...row.fields, summary: h.titles[i] } };
  });
  h.cursor = cursor + issues.length;
  const isLast = h.cursor === all.length;
  h.next = isLast ? undefined : 'cursor-' + h.cursor;
  const data = { issues, isLast, ...(!isLast && { nextPageToken: h.next }) };
  h.change?.(data, h.searches);
  stats.searchMs = (stats.searchMs ?? 0) + performance.now() - start + h.latency;
  if (h.error) return { ok: false, status: h.error, json: async () => ({}), headers: { get: () => '19' } };
  return ok(data);
}
