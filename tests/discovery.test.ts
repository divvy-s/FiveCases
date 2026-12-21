import { expect, it, vi } from 'vitest';
import { host, http, invoke, issue, normal, now, ok, page, recent, storage } from './forge';
import { comment, event, thread } from './threads';

const wide = { source: 'jira', window: 'wide' };
const empty = { ...page, total: 0, comments: [] };
const implicit = thread(
  comment(1, 'The order details are unavailable on the warehouse screen.'),
  comment(2, 'The driver is due back at the depot in ten minutes.'),
  comment(3, 'The warehouse reported that the driver collected the order. LaterCanary'),
).page;
const hits = (count: number, start = 101) =>
  Array.from({ length: count }, (_, i) => ({ ...issue, id: String(start + i) }));

function serve(first: unknown[], broad: unknown[], pages: Record<string, unknown> = {}) {
  let calls = 0;
  host.request.mockImplementation((path: string) => {
    if (path.endsWith('/search/jql')) return ok({ issues: calls++ === 0 ? first : broad, nextPageToken: 'ignored' });
    const id = path.match(/issue\/(\d+)/)?.[1];
    if (!id) return normal(path);
    return path.includes('/comment?') ? ok(pages[id] ?? empty) : ok({ ...issue, id });
  });
}

function queries() {
  return host.request.mock.calls.filter(([path]) => path.endsWith('/search/jql')).map(([, init]) => {
    expect(init.method).toBe('POST');
    const body = JSON.parse(init.body);
    expect(body).toStrictEqual({
      jql: expect.any(String), fields: ['project', 'status', 'updated', 'security'], maxResults: 24,
    });
    return String(body.jql);
  });
}

function scans() {
  return host.request.mock.calls.flatMap(([path]) => path.includes('/comment?') ? [path.split('/')[5]] : []);
}

it('T23 recovers a broad-only implicit case after four misses, then backfills unused targeted IDs', async () => {
  const first = hits(10);
  const routine = thread(comment(1, 'The customer received a copy of the weekly report.')).page;
  serve([first[0], ...first], [first[0], first[8], ...hits(2, 201), ...hits(1, 201)], {
    '101': routine, '102': routine, '103': routine, '104': routine, '201': implicit,
  });
  const result = await invoke('discover', recent);
  expect(result).toMatchObject({ ok: true, value: { source: 'jira', count: 1, case: {
    evidence: [{ id: 'E1' }, { id: 'E2' }],
  } } });
  expect(JSON.stringify(result)).not.toMatch(/canary|HIDDEN|later|lens|score|reason|digest|project|issue|implicit|signal/i);
  expect(scans()).toEqual(['101', '102', '103', '104', '201', '202', '105', '106', '201']);
  const [target, broad] = queries();
  expect(queries()).toHaveLength(2);
  expect(target).toContain('comment ~ "confirm"');
  expect(target).toContain('comment ~ "blocked"');
  for (const [, hint] of target!.matchAll(/comment ~ "([a-z]+)"/g)) {
    expect(JSON.stringify(implicit).toLowerCase()).not.toContain(hint);
  }
  expect(broad).toBe('statusCategory = Done AND updated >= -180d AND (spaceType = "business" OR spaceType = "software") ORDER BY updated DESC');
  expect(target?.replace(/ AND \(comment .+?\) ORDER/, ' ORDER')).toBe(broad);
  expect(host.request.mock.calls[5]?.[0]).toBe('/rest/api/3/search/jql');
});

it('T23 stays targeted on one success, ranks later scans by early quality, and reserves a direct recheck', async () => {
  serve(hits(24), hits(3, 301), { '104': implicit, '108': page });
  const result = await invoke('discover', recent);
  expect(result).toMatchObject({ ok: true, value: { count: 2 } });
  expect(queries()).toHaveLength(1);
  expect(scans()).toEqual(['101', '102', '103', '104', '105', '106', '107', '108', '108']);
});

it('T23 takes up to four eligible targeted issues after filtering, then uses the same gates on broad hits', async () => {
  const invalid = [
    { ...issue, id: '15', fields: { ...issue.fields, security: { id: 7 } } },
    { ...issue, id: '16', fields: { ...issue.fields, project: { id: '1', projectTypeKey: 'service_desk' } } },
    { ...issue, id: '17', fields: { ...issue.fields, project: { id: '1', projectTypeKey: 'unknown' } } },
    { ...issue, id: '18', fields: { ...issue.fields, status: {} } },
    { ...issue, id: '19', fields: { ...issue.fields, updated: 'yesterday' } },
    { ...issue, id: '../bad' },
  ];
  const broadInvalid = invalid.map(row => ({ ...row, id: '4' + row.id }));
  serve([...invalid, ...hits(4)], [...broadInvalid, ...hits(1, 300)], { '300': page });
  expect(await invoke('discover', recent)).toMatchObject({ ok: true });
  expect(scans()).toEqual(['101', '102', '103', '104', '300', '300']);
});

it('T23 zero hits uses only the same-window broad pass and all eight available scans', async () => {
  serve([], hits(24), { '108': implicit });
  expect(await invoke('discover', recent)).toMatchObject({ ok: true });
  expect(queries()).toHaveLength(2);
  expect(queries()[1]).toContain('spaceType');
  expect(queries()[1]).not.toMatch(/comment|730d/);
  expect(scans()).toHaveLength(9);
});

it.each([0, 1, 4, 24])('T23 duplicate-only fallback with %i hits yields honest EMPTY', async count => {
  serve(hits(count), hits(count));
  expect(await invoke('discover', recent)).toEqual({ ok: false, code: 'EMPTY' });
  expect(queries()).toHaveLength(2);
  expect(scans()).toEqual(hits(Math.min(8, count)).map(row => row.id));
  expect(storage.size).toBe(0);
});

it('T30 Older only runs when selected and never searches Recent or pages again on zero hits', async () => {
  serve([], []);
  expect(await invoke('discover', wide)).toEqual({ ok: false, code: 'EMPTY' });
  expect(queries()).toEqual([
    'statusCategory = Done AND updated >= -730d AND updated < -180d AND (spaceType = "business" OR spaceType = "software") ORDER BY updated DESC',
  ]);
});

const syntax = http(400, { errorMessages: ['Error in the JQL Query: unexpected token'] });
it.each([recent, wide])('T23/T30 a supported JQL error permits only one reduced query in $window', async request => {
  host.request.mockReturnValueOnce(syntax).mockReturnValueOnce(ok({ issues: [] }));
  expect(await invoke('discover', request)).toEqual({ ok: false, code: 'EMPTY' });
  expect(queries()).toHaveLength(2);
  expect(queries()[1]).toBe(queries()[0]!.replace(/ AND \(spaceType.+ORDER/, ' ORDER'));
});

it('T23 recognizes an unknown field but never issues a third query', async () => {
  host.request.mockReturnValueOnce(http(400, { errorMessages: ["Field 'spaceType' does not exist"] }))
    .mockReturnValueOnce(syntax);
  expect(await invoke('discover', recent)).toEqual({ ok: false, code: 'RETRY' });
  expect(queries()).toHaveLength(2);
});

it.each([
  [400, 'RETRY'], [401, 'AUTH'], [403, 'UNAVAILABLE'], [404, 'UNAVAILABLE'],
  [429, 'RATE_LIMITED'], [503, 'RETRY'],
] as const)('T23 HTTP %i never broadens a failed search or comment read', async (status, code) => {
  const expected = { ok: false, code, ...(status === 429 ? { retryAfterSeconds: 12 } : {}) };
  const error = http(status, { errorMessages: ["Field 'comment' does not exist or you do not have permission"] });
  host.request.mockReturnValueOnce(error);
  expect(await invoke('discover', recent)).toStrictEqual(expected);
  host.request.mockReturnValueOnce(ok({ issues: [issue] })).mockReturnValueOnce(error);
  expect(await invoke('discover', recent)).toStrictEqual(expected);
  expect(host.request).toHaveBeenCalledTimes(3);
});

it('T23 never uses broadening after a failed direct read, dropped connection or ambiguous response', async () => {
  for (const failure of [http(403), http(503), http(429), ok({ ...issue, id: '333' })]) {
    host.request.mockClear().mockReturnValueOnce(ok({ issues: [issue] })).mockReturnValueOnce(ok(page))
      .mockReturnValueOnce(failure);
    expect(await invoke('discover', recent)).toMatchObject({ ok: false });
    expect(queries()).toHaveLength(1);
    expect(host.request).toHaveBeenCalledTimes(3);
  }
  for (const invalid of [{ issues: hits(25) }, { issues: null }, { issues: [], errorMessages: ['failure'] }]) {
    host.request.mockClear().mockReturnValueOnce(ok(invalid));
    expect(await invoke('discover', recent)).toEqual({ ok: false, code: 'RETRY' });
    expect(host.request).toHaveBeenCalledOnce();
  }
  host.request.mockClear().mockRejectedValueOnce(new Error('private-canary'));
  expect(await invoke('discover', recent)).toStrictEqual({ ok: false, code: 'RETRY' });
  expect(host.request).toHaveBeenCalledOnce();
  expect(storage.size).toBe(0);
});

it('T23 preserves the Forge consent exception', async () => {
  const error = Object.assign(new Error(), { name: 'NEEDS_AUTHENTICATION_ERR' });
  host.request.mockRejectedValueOnce(error);
  await expect(invoke('discover', recent)).rejects.toBe(error);
  expect(host.request).toHaveBeenCalledOnce();
});

it.each(['service_desk', 'denied', 'missing'])('T28 blocks an inline ordinary hit after a %s lookup for its project', async outcome => {
  const missing = { ...issue, id: '11', fields: { ...issue.fields, project: { id: '7001' } } };
  host.request.mockReturnValueOnce(ok({ issues: [missing, issue] })).mockReturnValueOnce(
    outcome === 'denied' ? http(403) : ok({ id: '7001', ...(outcome === 'missing' ? {} : { projectTypeKey: outcome }) }));
  expect(await invoke('discover', recent)).toMatchObject({ ok: false });
  expect(scans()).toEqual([]);
  expect(queries()).toHaveLength(1);
});

it('T23 a successful HTTP response carrying an access error cannot trigger a broad pass', async () => {
  host.request.mockReturnValueOnce(ok({ issues: [], errors: { comment: 'Permission denied' } }));
  expect(await invoke('discover', recent)).toMatchObject({ ok: false });
  expect(queries()).toHaveLength(1);
});

it('T23 a comment newer than the search snapshot stops discovery without fallback', async () => {
  const changed = { ...page.comments[0], updated: '2026-12-09T12:00:00Z' };
  serve(hits(1), hits(1, 500), { '101': { ...page, comments: [changed], total: 1 }, '500': implicit });
  expect(await invoke('discover', recent)).toStrictEqual({ ok: false, code: 'UNAVAILABLE' });
  expect(queries()).toHaveLength(1);
  expect(scans()).toEqual(['101']);
  expect(storage.size).toBe(0);
});

it('T23 a concurrent 503 must not mask a longer retry delay or a Forge consent signal', async () => {
  host.request.mockReturnValueOnce(ok({ issues: hits(10) })).mockReturnValueOnce(http(503))
    .mockReturnValueOnce(http(429)).mockReturnValueOnce({ ...http(429), headers: new Headers({ 'Retry-After': '60' }) });
  expect(await invoke('discover', recent)).toStrictEqual({ ok: false, code: 'RATE_LIMITED', retryAfterSeconds: 60 });
  const consent = Object.assign(new Error(), { name: 'NEEDS_AUTHENTICATION_ERR' });
  host.request.mockClear().mockReturnValueOnce(ok({ issues: hits(10) })).mockReturnValueOnce(http(503))
    .mockImplementationOnce(async () => { await Promise.resolve(); throw consent; });
  await expect(invoke('discover', recent)).rejects.toBe(consent);
  expect(queries()).toHaveLength(1);
  expect(scans()).toHaveLength(3);
});

it('T24 both pages share 4 project lookups and 8 scans with a fresh three-call recheck at call 17', async () => {
  const missing = (id: number, projectId: number) => ({
    ...issue, id: String(id), fields: { ...issue.fields, project: { id: String(projectId) } },
  });
  let active = 0, max = 0, searches = 0;
  host.request.mockImplementation(async (path: string) => {
    max = Math.max(++active, max);
    await Promise.resolve();
    active--;
    if (path.endsWith('search/jql')) {
      const offset = searches++ === 0 ? 0 : 24;
      return ok({ issues: Array.from({ length: 24 }, (_, i) =>
        missing(offset + i + 1, offset && i === 0 ? 5 : i % 4 + 1)) });
    }
    if (path.includes('project/')) return ok({ id: path.split('/').at(-1), projectTypeKey: 'software' });
    if (path.includes('/comment?')) return ok(path.includes('/26/') ? implicit : empty);
    return ok(missing(26, 2));
  });
  expect(await invoke('discover', recent)).toMatchObject({ ok: true, value: { count: 1 } });
  expect(scans()).toEqual(['1', '2', '3', '4', '26', '27', '28', '29', '26']);
  expect(queries()).toHaveLength(2);
  expect(host.request.mock.calls.slice(-3).map(([path]) => path)).toEqual([
    '/rest/api/3/issue/26?fields=project,status,updated,security',
    '/rest/api/3/project/2', '/rest/api/3/issue/26/comment?startAt=0&maxResults=30',
  ]);
  expect(host.request).toHaveBeenCalledTimes(17);
  expect(max).toBe(3);
});

it('T24 never treats a truncated or oversized page as complete', async () => {
  const many = thread(...Array.from({ length: 31 }, (_, i) => comment(i, event))).page;
  serve(hits(2), [], { '101': { ...page, total: 5 }, '102': { ...many, maxResults: 31 } });
  expect(await invoke('discover', recent)).toStrictEqual({ ok: false, code: 'EMPTY' });
  expect(scans()).toHaveLength(2);
});

it('T23/T24 stops at a throttled batch without launching queued requests', async () => {
  host.request.mockReturnValueOnce(ok({ issues: hits(24) })).mockReturnValueOnce(http(429));
  expect(await invoke('discover', recent)).toEqual({ ok: false, code: 'RATE_LIMITED', retryAfterSeconds: 12 });
  expect(host.request).toHaveBeenCalledTimes(4);
});

it('T24 stops candidate work at 10 seconds and bounds slow revalidation at 18 seconds', async () => {
  vi.restoreAllMocks();
  vi.useFakeTimers({ now });
  const never = new Promise<never>(() => {});
  host.request.mockReturnValueOnce(ok({ issues: hits(24) })).mockReturnValueOnce(never);
  const pending = invoke('discover', recent);
  await vi.advanceTimersByTimeAsync(10_000);
  expect(await pending).toEqual({ ok: false, code: 'RETRY' });
  expect(host.request).toHaveBeenCalledTimes(4);
  host.request.mockClear().mockReturnValueOnce(ok({ issues: [issue] })).mockReturnValueOnce(ok(page))
    .mockReturnValueOnce(never);
  const checking = invoke('discover', recent);
  await vi.advanceTimersByTimeAsync(18_000);
  expect(await checking).toEqual({ ok: false, code: 'RETRY' });
  expect(host.request).toHaveBeenCalledTimes(3);
  expect(storage.size).toBe(0);
});
