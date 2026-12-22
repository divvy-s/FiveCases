// Only Forge transport and storage are mocked. The installed makeResolver handles every call.
import { handler } from '../../src/index';
import { samples } from '../../src/fixtures/threads';
export { samples };
export const storage = new Map();
export const kvs = {
  async get(key) { return structuredClone(storage.get(key)); },
  async set(key, value, options) {
    if (options.keyPolicy !== 'FAIL_IF_EXISTS' || storage.has(key)) throw Error('Storage conflict');
    storage.set(key, structuredClone(value));
  },
};
let action = false;
export const getAppContext = () => ({
  moduleKey: action ? 'practice-decision' : 'five-cases',
  installationAri: { installationId: 'local' },
});
export const route = (parts, ...values) => String.raw(parts, ...values);

let host;
export function site(threads, latency = 0) {
  const pool = structuredClone(threads).map(({ issue, page }, i) =>
    ({ issue: { ...issue, id: String(8001 + i), key: 'MOCK-' + (i + 1) }, page }));
  const origin = { id: '9900', fields: { ...samples[0].issue.fields,
    status: { statusCategory: { key: 'indeterminate' } }, resolution: null,
    summary: 'The customer requests a replacement parcel before dispatch' } };
  host = { pool, origin, latency, active: 0, peak: 0, pages: 0, reads: 0, searches: 0, denied: false };
  return host;
}

async function requestJira(path, options) {
  const h = host;
  const ok = value => ({ ok: true, json: async () => structuredClone(value) });
  h.reads++;
  h.peak = Math.max(++h.active, h.peak);
  try {
    if (h.latency) await new Promise(resolve => setTimeout(resolve, h.latency));
    if (path.endsWith('/search/jql') && options.method === 'POST') {
      h.searches++;
      return ok({ issues: h.pool.map(row => row.issue) });
    }
    if (options?.method && options.method !== 'GET') throw Error('Unexpected write');
    if (h.denied) return { ok: false, status: 403 };
    if (path.includes('/issue/9900?')) return ok(h.origin);
    const row = h.pool.find(x => path.includes('/issue/' + x.issue.id));
    if (path.includes('/comment?')) {
      h.pages++;
      return ok(row.page);
    }
    return ok(row.issue);
  } finally { h.active--; }
}
export default { asUser: () => ({ requestJira }) };

export function invoke(functionKey, payload, related = false, accountId = 'learner') {
  action = related;
  const context = { cloudId: 'local', ...(related ? { moduleKey: 'practice-decision',
    extension: { type: 'jira:issueAction', issue: { id: '9900' }, project: { id: '7001' } } } : {}) };
  return handler({ call: { functionKey, payload }, context }, { principal: { accountId } });
}
