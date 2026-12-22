import { afterEach, beforeEach, vi } from 'vitest';
import { handler } from '../src';
import { samples } from '../src/fixtures/threads';

const host = vi.hoisted(() => ({
  installation: 'install-canary', moduleKey: 'five-cases', request: vi.fn(), set: vi.fn(), get: vi.fn(),
}));
vi.mock('@forge/api', () => ({
  default: { asUser: () => ({ requestJira: host.request }) },
  getAppContext: () => ({ moduleKey: host.moduleKey, installationAri: { installationId: host.installation } }),
  route: (parts: TemplateStringsArray, ...values: string[]) => String.raw(parts, ...values),
}));
vi.mock('@forge/kvs', () => ({ kvs: { set: host.set, get: host.get } }));

export { host };
export const storage = new Map<string, unknown>();
export const issue = { ...samples[0].issue, key: 'HIDDEN-12' };
export const page = samples[0].page;
export const recent = { source: 'jira', window: 'recent' };
export const sample = { source: 'sample', window: 'recent' };
export const choice = { move: 'verify', pin: 'E2', stance: 'keep' };
export const now = Date.parse('2026-12-21T02:00:00Z');
export const ok = (data: unknown) => ({ ok: true, json: async () => structuredClone(data) });
export const http = (status: number, body: unknown = {}) => ({
  ok: false, status, json: async () => body, headers: new Headers({ 'Retry-After': '12' }),
});

export function normal(path: string) {
  if (path.endsWith('search/jql')) return ok({ issues: [issue], isLast: true });
  if (path.includes('/comment?')) return ok(page);
  if (path.includes('/project/')) return ok(issue.fields.project);
  if (path.includes('/issue/')) return ok(issue);
  throw new Error('Unexpected request');
}

export function insert(key: string, value: unknown, options: {keyPolicy: string}) {
  if (options.keyPolicy !== 'FAIL_IF_EXISTS' || storage.has(key)) throw new Error('collision');
  storage.set(key, structuredClone(value));
}

beforeEach(() => {
  vi.resetAllMocks();
  storage.clear();
  host.installation = 'install-canary';
  host.moduleKey = 'five-cases';
  host.get.mockImplementation(async (key: string) => storage.get(key));
  host.set.mockImplementation(async (...args: Parameters<typeof insert>) => insert(...args));
  host.request.mockImplementation(normal);
  vi.spyOn(Date, 'now').mockReturnValue(now);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

export function invoke(functionKey: string, payload: unknown, accountId = 'actor-canary', cloudId = 'cloud-canary') {
  return handler({ call: { functionKey, payload }, context: { cloudId } }, { principal: { accountId } });
}

export const origin = { id: '9021', fields: { ...issue.fields, resolution: null,
  status: { statusCategory: { key: 'indeterminate' } },
  summary: 'Customer requests a replacement parcel before dispatch OriginCanary' } };
export const actionContext = {
  moduleKey: 'practice-decision', cloudId: 'cloud-canary',
  extension: { type: 'jira:issueAction', issue: { id: origin.id }, project: { id: issue.fields.project.id } },
};
export function action(functionKey: string, payload: unknown, context: Record<string, unknown> = actionContext,
    accountId = 'actor-canary') {
  return handler({ call: { functionKey, payload }, context }, { principal: { accountId } });
}
export function relatedReads(path: string) {
  if (path.includes('/issue/' + origin.id + '?')) return ok(origin);
  return normal(path);
}

export function pairReads(path: string) {
  const b = samples[1];
  const other = { ...b.issue, key: 'HIDDEN-13' };
  if (path.endsWith('search/jql')) return ok({ issues: [issue, other], isLast: true });
  if (path.includes('/issue/' + other.id)) return ok(path.includes('/comment?') ? b.page : other);
  return relatedReads(path);
}

export async function start(input = recent) {
  const result = await invoke('discover', input);
  if (!result || typeof result !== 'object' || !('value' in result) ||
      !result.value || typeof result.value !== 'object' || !('sessionId' in result.value) ||
      typeof result.value.sessionId !== 'string') throw new Error('Discovery failed: ' + JSON.stringify(result));
  return { sessionId: result.value.sessionId, index: 0 };
}
