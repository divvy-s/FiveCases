import { beforeEach, expect, it, vi } from 'vitest';
import { probeJira } from '../src/p0/jira';
import { pageShape } from '../src/p0/shapes';
import { probeStorage } from '../src/p0/storage';

const { request, set, get } = vi.hoisted(() => ({
  request: vi.fn(), set: vi.fn(), get: vi.fn(),
}));
vi.mock('@forge/api', () => ({
  default: { asUser: () => ({ requestJira: request }) },
  route: (parts: TemplateStringsArray, ...values: string[]) => String.raw(parts, ...values),
}));
vi.mock('@forge/kvs', () => ({
  kvs: { set, get }, MetadataField: { EXPIRE_TIME: 'EXPIRE_TIME' },
  ForgeKvsAPIError: class extends Error {},
}));

const created = '2026-10-02T06:03:00.000+0000';
const fields = {
  status: { statusCategory: { key: 'done' } }, security: null, updated: created,
  project: { id: '65432', projectTypeKey: 'business' }, summary: 'title-canary',
};
const issue = { id: '12345', fields, key: 'SECRET-42' };
const entry = {
  id: '56789', created, updated: '2026-10-02T11:33:00.000+05:30',
  body: { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [
    { type: 'text', text: 'body-canary' },
  ] }] }, author: { accountId: 'actor-canary' },
};
const page = { startAt: 0, maxResults: 30, total: 1, comments: [entry] };
const ok = (value: unknown) => ({ ok: true, json: async () => value });
const hit = ok({ issues: [issue] });
beforeEach(() => vi.resetAllMocks());

it('restricts the second search and direct read to the same issue and returns aggregates', async () => {
  request.mockResolvedValueOnce(hit).mockResolvedValueOnce(hit)
    .mockResolvedValueOnce(ok(issue)).mockResolvedValueOnce(ok(page));
  const result = await probeJira();
  expect(request.mock.calls.map(([path]) => path)).toEqual([
    '/rest/api/3/search/jql', '/rest/api/3/search/jql',
    '/rest/api/3/issue/12345?fields=project,status,updated,security',
    '/rest/api/3/issue/12345/comment?startAt=0&maxResults=30',
  ]);
  const queries = request.mock.calls.slice(0, 2).map(([, init]) => {
    expect(init.method).toBe('POST');
    const body = JSON.parse(init.body);
    expect(body.maxResults).toBe(1);
    expect(body.fields).toEqual(['project', 'status', 'updated', 'security']);
    return body.jql;
  });
  expect(queries[0]).toContain('spaceType');
  expect(queries[1]).toContain('id = 12345');
  expect(queries[1]).not.toMatch(/spaceType|comment/);
  expect(result).toMatchObject({ step: 'complete', page: { adf: 1, sameInstant: 1 } });
  expect(JSON.stringify(result)).not.toMatch(/12345|65432|56789|canary|SECRET|2026/);
});

it('can fall back after syntax rejection and look up missing type before comments', async () => {
  request.mockResolvedValueOnce({ ok: false, status: 400 }).mockResolvedValueOnce(hit)
    .mockResolvedValueOnce(ok({ ...issue, fields: { ...fields, project: { id: '65432' } } }))
    .mockResolvedValueOnce(ok(fields.project)).mockResolvedValueOnce(ok(page));
  expect(await probeJira()).toMatchObject({ spaceType: 'rejected', fallback: 'hit', lookup: true });
  expect(request.mock.calls[3]?.[0]).toBe('/rest/api/3/project/65432');
});

it.each([401, 403, 429, 500])('stops on HTTP %i without a retry', async status => {
  request.mockResolvedValueOnce({ ok: false, status });
  expect(await probeJira()).toMatchObject({ http: status });
  expect(request).toHaveBeenCalledTimes(1);
});

it('preserves consent signals and suppresses unexpected error details', async () => {
  const consent = Object.assign(new Error(), { name: 'NEEDS_AUTHENTICATION_ERR' });
  request.mockRejectedValueOnce(consent).mockRejectedValueOnce(new Error('canary'));
  await expect(probeJira()).rejects.toBe(consent);
  expect(JSON.stringify(await probeJira())).not.toContain('canary');
});

it.each([
  { project: { id: '65432', projectTypeKey: 'service_desk' } },
  { project: { id: '65432', projectTypeKey: 'unknown' } },
  { project: { ...fields.project, id: '888' } }, { security: { id: 1 } }, { status: {} },
])('never hydrates comments after an unsafe recheck %j', async change => {
  request.mockResolvedValueOnce(hit).mockResolvedValueOnce(hit)
    .mockResolvedValueOnce(ok({ ...issue, fields: { ...fields, ...change } }));
  expect((await probeJira()).step).not.toBe('complete');
  expect(request).toHaveBeenCalledTimes(3);
});

it.each([{ startAt: 1 }, { total: 2 }, { comments: Array(31).fill(entry), total: 31 },
  { total: 2, comments: [entry, entry] }])('rejects incomplete or duplicate pages', change => {
  expect(pageShape({ ...page, ...change })).toBeUndefined();
});

it('excludes restricted, edited, non-ADF and ambiguous entries from the unedited count', () => {
  const changes = [{ visibility: {} }, { jsdPublic: false }, { author: { accountType: 'app' } },
    { body: 'plain' }, { updated: '2026-10-03T06:03:00Z' }, { created: '2026-10-02T06:03:00' }];
  const comments = changes.map((change, i) => ({ ...entry, ...change, id: String(i + 1) }));
  expect(pageShape({ ...page, total: comments.length, comments })).toMatchObject({
    sameInstant: 0, edited: 1, restricted: 3, adf: 2,
  });
});

it('recognizes Jira’s default jsdPublic on an ordinary project without overriding restrictions', () => {
  const comments = [
    { ...entry, jsdPublic: true, properties: [] },
    { ...entry, id: '2', jsdPublic: true, visibility: { type: 'role' } },
    { ...entry, id: '3', jsdPublic: false },
    { ...entry, id: '4', jsdPublic: null },
    { ...entry, id: '5', jsdPublic: true, internal: true },
    { ...entry, id: '6', jsdPublic: true, properties: [{ key: 'unknown' }] },
  ];
  expect(pageShape({ ...page, total: comments.length, comments })).toMatchObject({
    adf: 1, sameInstant: 1, restricted: 5,
  });
});

it('requests expiry and checks the original value even on a network failure', async () => {
  set.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('timeout'));
  get.mockResolvedValueOnce({ value: 'first', expireTime: new Date(Date.now() + 120000).toISOString() })
    .mockResolvedValueOnce('first');
  expect(await probeStorage()).toMatchObject({
    ttlConfirmed: true, rejected: true, conflict: false, intact: true,
  });
  const options = { keyPolicy: 'FAIL_IF_EXISTS', ttl: { unit: 'SECONDS', value: 120 } };
  const key = set.mock.calls[0]?.[0];
  expect(set.mock.calls).toEqual([[key, 'first', options], [key, 'second', options]]);
});

it('detects an overwrite', async () => {
  get.mockResolvedValueOnce({ value: 'first' }).mockResolvedValueOnce('second');
  expect(await probeStorage()).toMatchObject({ rejected: false, intact: false });
});
