import { expect, it, vi } from 'vitest';
import { choice, host, http, insert, invoke, issue, normal, now, ok, page, recent, sample, start, storage } from './forge';
import { comment, doc, paragraph, words } from './threads';

const unavailable = { ok: false, code: 'UNAVAILABLE' };
const expired = { ok: false, code: 'EXPIRED' };
const invalid = { ok: false, code: 'INVALID' };
const conflict = { ok: false, code: 'CONFLICT' };
const retry = { ok: false, code: 'RETRY' };
const sessionId = '9b18d38e-9836-4565-8651-889c25289302';
const slot = { sessionId, index: 0 };
const deadline = now + 1_800_000;

it('T17 rejects selectors, identity, invalid enums, oversized and extra fields before any access', async () => {
  const extras = [
    { actor: 'A' }, { accountId: 'A' }, { installationId: 'x' }, { cloudId: 'x' }, { issueId: '1' },
    { url: 'https://example.invalid' }, { jql: 'project=PRIVATE' }, { reason: 'private' },
    { nextCheck: 'private' }, { pinLabel: 'x' }, { ...JSON.parse('{"__proto__":{"source":"jira"}}') },
  ];
  for (const [method, request] of [['discover', recent], ['open', slot], ['reveal', { ...slot, ...choice }]] as const) {
    for (const extra of extras) expect(await invoke(method, { ...request, ...extra })).toStrictEqual(invalid);
    for (const key of Object.keys(request)) {
      expect(await invoke(method, Object.fromEntries(Object.entries(request).filter(([k]) => key !== k)))).toEqual(invalid);
    }
    for (const bad of [null, [], 'x', 45, true, {}]) expect(await invoke(method, bad)).toEqual(invalid);
    expect(await invoke(method, request, '  ')).toEqual({ ok: false, code: 'AUTH' });
  }
  for (const bad of [{ ...sample, window: 'wide' }, { ...recent, source: 'live' }, { ...recent, window: 'older' }]) {
    expect(await invoke('discover', bad)).toEqual(invalid);
  }
  for (const change of [{ sessionId: '../abc' }, { sessionId: sessionId.repeat(400) }, { index: -1 },
    { index: 5 }, { index: '0' }, { index: NaN }, { index: 1.2 }, { index: Infinity }]) {
    expect(await invoke('open', { ...slot, ...change })).toEqual(invalid);
    expect(await invoke('reveal', { ...choice, ...slot, ...change })).toEqual(invalid);
  }
  for (const change of [{ pin: 'E4' }, { move: 'Verify' }, { move: ['act'] }, { stance: 'unknown' }]) {
    expect(await invoke('reveal', { ...choice, ...slot, ...change })).toEqual(invalid);
  }
  expect(host.get).not.toHaveBeenCalled();
  expect(host.set).not.toHaveBeenCalled();
  expect(host.request).not.toHaveBeenCalled();
});

it('T17 invalid slot never fetches and a valid pin enum must also exist in the fresh case', async () => {
  const first = await start();
  host.request.mockClear();
  expect(await invoke('open', { ...first, index: 1 })).toEqual(invalid);
  expect(host.request).not.toHaveBeenCalled();
  expect(await invoke('reveal', { ...first, ...choice, pin: 'E3' })).toEqual(invalid);
  expect(host.request).toHaveBeenCalledTimes(2);
  expect(storage.size).toBe(1);
  const examples = await start(sample);
  expect(await invoke('reveal', { ...examples, ...choice, index: 4 })).toEqual(invalid);
  expect(storage.size).toBe(2);
});

it('T18 a second actor, installation or cloud gets the same response as an unknown handle, even with shared test storage', async () => {
  const first = await start();
  host.request.mockClear();
  expect(await invoke('open', slot)).toStrictEqual(unavailable);
  expect(await invoke('open', first, 'second')).toStrictEqual(unavailable);
  expect(await invoke('reveal', { ...first, ...choice }, 'second')).toStrictEqual(unavailable);
  expect(await invoke('open', first, undefined, 'other')).toStrictEqual(unavailable);
  host.installation = 'second';
  expect(await invoke('open', first)).toStrictEqual(unavailable);
  expect(await invoke('reveal', { ...first, ...choice })).toStrictEqual(unavailable);
  host.installation = '';
  expect(await invoke('open', first)).toStrictEqual({ ok: false, code: 'AUTH' });
  expect(host.request).not.toHaveBeenCalled();
  expect(storage.size).toBe(1);
});

it.each([
  ['schema', 0], ['compilerVersion', 1], ['compilerVersion', 3], ['source', 'sample'],
  ['expiresAt', deadline + 1000], ['createdAt', now + 5], ['refs', []],
  ['refs', [{ id: '1/2', projectId: '1', digest: 'a'.repeat(64) }]], ['unknown', 'x'],
] as const)('T18/T20 rejects invalid stored %s before Jira access', async (property, value) => {
  const first = await start();
  const [key, row] = Array.from(storage)[0]!;
  storage.set(key, Object.assign({}, row, { [property]: value }));
  host.request.mockClear();
  expect(await invoke('open', first)).toEqual(['schema', 'compilerVersion'].includes(property) ? expired : unavailable);
  expect(host.request).not.toHaveBeenCalled();
});

it('T20 a stale row cannot extend the session or issue a receipt during its final fractional second', async () => {
  const first = await start();
  vi.mocked(Date.now).mockReturnValue(deadline - 999);
  expect(await invoke('open', first)).toMatchObject({ ok: true });
  expect(await invoke('reveal', { ...first, ...choice })).toStrictEqual(expired);
  host.request.mockClear();
  for (const at of [deadline, deadline + 60_000]) {
    vi.mocked(Date.now).mockReturnValue(at);
    expect(await invoke('open', first)).toStrictEqual(expired);
    expect(await invoke('reveal', { ...first, ...choice })).toStrictEqual(expired);
  }
  expect(host.request).not.toHaveBeenCalled();
  expect(storage.size).toBe(1);
});

it('T20 limits receipt TTL to remaining whole seconds including the final permitted second', async () => {
  const examples = await start(sample);
  for (const [index, remaining] of [125_999, 1_000].entries()) {
    vi.mocked(Date.now).mockReturnValue(deadline - remaining);
    expect(await invoke('reveal', { ...examples, ...choice, index })).toMatchObject({ ok: true });
    expect(host.set.mock.calls.at(-1)?.[2]).toStrictEqual({
      keyPolicy: 'FAIL_IF_EXISTS', ttl: { unit: 'SECONDS', value: Math.floor(remaining / 1000) },
    });
  }
});

it.each(['open', 'reveal', 'write', 'reread'])('T20 expires during slow %s even with a stored commitment', async step => {
  const first = await start();
  const request = { ...first, ...choice };
  if (step === 'reread') await invoke('reveal', request);
  vi.mocked(Date.now).mockReturnValue(deadline - 2000);
  const expire = () => vi.mocked(Date.now).mockReturnValue(deadline);
  if (step === 'write') {
    host.set.mockImplementationOnce(async (...args: Parameters<typeof insert>) => { insert(...args); expire(); });
  } else if (step === 'reread') {
    host.get.mockImplementation(async (key: string) => {
      if (key.startsWith('fc:r:')) expire();
      return storage.get(key);
    });
  } else {
    host.request.mockImplementation((path: string) => {
      if (path.includes('/comment?')) expire();
      return normal(path);
    });
  }
  expect(await (step === 'open' ? invoke('open', first) : invoke('reveal', request))).toStrictEqual(expired);
});

it('T21 simultaneous identical submissions both succeed via one immutable receipt', async () => {
  const request = { ...await start(), ...choice };
  const results = await Promise.all([invoke('reveal', request), invoke('reveal', request)]);
  expect(results[0]).toMatchObject({ ok: true });
  expect(results[1]).toStrictEqual(results[0]);
  expect(storage.size).toBe(2);
  expect(host.get.mock.calls.filter(([key]) => key.startsWith('fc:r:'))).toHaveLength(1);
});

it('T20/T21 a slow competing write cannot reveal after a rounded receipt TTL lapses', async () => {
  const request = { ...await start(), ...choice };
  vi.mocked(Date.now).mockReturnValue(deadline - 100_900);
  expect(await invoke('reveal', request)).toMatchObject({ ok: true });
  expect(host.set.mock.calls.at(-1)?.[2].ttl.value).toBe(100);
  vi.mocked(Date.now).mockReturnValue(deadline - 1100);
  host.set.mockImplementationOnce(async (...args: Parameters<typeof insert>) => {
    vi.mocked(Date.now).mockReturnValue(deadline - 800);
    storage.delete(args[0]);
    insert(...args);
  });
  expect(await invoke('reveal', { ...request, move: 'act' })).toStrictEqual(expired);
});

it.each([{ pin: 'E1' }, { stance: 'change' }, { move: 'hold' }])('T21 racing choices cannot replace a different %j', async change => {
  const first = await start();
  const requests = [{ ...first, ...choice }, { ...first, ...choice, ...change }];
  const results = await Promise.all(requests.map(request => invoke('reveal', request)));
  expect(results).toContainEqual(conflict);
  expect(results).toContainEqual(expect.objectContaining({ ok: true }));
  const persisted = [...storage];
  for (const [index, request] of requests.entries()) {
    expect(await invoke('reveal', request)).toStrictEqual(results[index]);
  }
  expect([...storage]).toStrictEqual(persisted);
});

it('T21 handles a lost write acknowledgement and repeats permission checks on a lost client response', async () => {
  const request = { ...await start(), ...choice };
  host.set.mockImplementationOnce(async (...args: Parameters<typeof insert>) => {
    insert(...args);
    throw new Error('ack lost');
  });
  expect(await invoke('reveal', request)).toMatchObject({ ok: true });
  host.request.mockClear();
  expect(await invoke('reveal', request)).toMatchObject({ ok: true });
  expect(host.request).toHaveBeenCalledTimes(2);
  expect(storage.size).toBe(2);
});

it('T21/T23 never reveals after unresolved storage errors and retries only the original commitment', async () => {
  host.set.mockRejectedValueOnce(new Error('offline'));
  expect(await invoke('discover', recent)).toStrictEqual(retry);
  const request = { ...await start(), ...choice };
  host.set.mockRejectedValueOnce(new Error('unknown'));
  expect(await invoke('reveal', request)).toStrictEqual(retry);
  expect(storage.size).toBe(1);
  host.get.mockRejectedValueOnce(new Error('offline'));
  expect(await invoke('reveal', request)).toStrictEqual(retry);
  host.set.mockImplementationOnce(async (...args: Parameters<typeof insert>) => {
    insert(...args);
    host.get.mockRejectedValueOnce(new Error('offline'));
    throw new Error('timeout');
  });
  expect(await invoke('reveal', request)).toStrictEqual(retry);
  expect(await invoke('reveal', { ...request, stance: 'change' })).toStrictEqual(conflict);
  expect(await invoke('reveal', request)).toMatchObject({ ok: true });
});

it.each([403, 404])('T19/T29 a receipt never overrides revoked permission (%i)', async status => {
  const first = await start();
  const request = { ...first, ...choice };
  expect(await invoke('reveal', request)).toMatchObject({ ok: true });
  host.request.mockClear().mockReturnValue(http(status));
  host.set.mockClear();
  expect(await invoke('reveal', request)).toStrictEqual(unavailable);
  expect(await invoke('open', first)).toStrictEqual(unavailable);
  expect(host.request).toHaveBeenCalledTimes(2);
  expect(host.set).not.toHaveBeenCalled();
});

it.each([
  { project: { id: '7001', projectTypeKey: 'service_desk' } },
  { project: { id: '7001', projectTypeKey: 'unknown' } },
  { project: { id: '7002', projectTypeKey: 'business' } },
  { status: { statusCategory: { key: 'new' } } }, { security: { id: '1' } },
])('T19/T28 never fetches comments after an unsafe direct check %j', async change => {
  const first = await start();
  host.request.mockClear().mockReturnValue(ok({ ...issue, fields: { ...issue.fields, ...change } }));
  expect(await invoke('reveal', { ...first, ...choice })).toStrictEqual(unavailable);
  expect(host.request).toHaveBeenCalledOnce();
});

it('T19/T28 missing type requires a fresh matching project before any current comments', async () => {
  const first = await start();
  const withoutType = { ...issue, fields: { ...issue.fields, project: { id: '7001' } } };
  for (const project of [{ id: '4000', projectTypeKey: 'business' }, { id: '7001' },
    { id: '7001', projectTypeKey: 'service_desk' }]) {
    host.request.mockClear().mockReturnValueOnce(ok(withoutType)).mockReturnValueOnce(ok(project));
    expect(await invoke('open', first)).toStrictEqual(unavailable);
    expect(host.request).toHaveBeenCalledTimes(2);
  }
});

it.each([
  { visibility: { type: 'role' } }, { author: { accountType: 'app' } }, { jsdPublic: false },
  { isInternal: true }, { properties: [{ key: 'sd.public.comment' }] },
  { id: '9811' }, { created: '2026-12-08T09:23:00+0530' },
  { updated: '2026-12-08T09:27:00+0530' },
  { body: doc(paragraph(words('The depot reported the original parcel arrived. ChangedCanary'))) },
])('T19/T29 changed later row invalidates displayed evidence and same-choice retry %j', async change => {
  const first = await start();
  const request = { ...first, ...choice };
  expect(await invoke('reveal', request)).toMatchObject({ ok: true });
  const rows = [...page.comments];
  const changed = { ...page, comments: rows.map((row, i) => i === 2 ? { ...row, ...change } : row) };
  host.request.mockImplementation((path: string) => path.includes('/comment?') ? ok(changed) : normal(path));
  expect(await invoke('open', first)).toStrictEqual(unavailable);
  expect(await invoke('reveal', request)).toStrictEqual(unavailable);
  expect(storage.size).toBe(2);
});

it('T19 includes excluded rows, raw redacted text and current issue metadata in the digest', async () => {
  const hidden = comment(1, 'The manager checked the private detail. HiddenCanary', { visibility: { type: 'role' } });
  const extra = { ...page, total: 5, comments: [hidden, ...page.comments] };
  let current = extra;
  host.request.mockImplementation((path: string) => path.includes('/comment?') ? ok(current) : normal(path));
  const first = await start();
  current = { ...extra, comments: [{ ...hidden, body: doc(paragraph(words('Changed hidden text.'))) }, ...page.comments] };
  expect(await invoke('open', first)).toStrictEqual(unavailable);
  current = { ...extra, comments: extra.comments.toReversed() };
  expect(await invoke('open', first)).toMatchObject({ ok: true });
  for (const patch of [{ updated: '2026-12-08T22:00:00+0530' },
    { project: { id: '7001', projectTypeKey: 'software' } }]) {
    host.request.mockReturnValueOnce(ok({ ...issue, fields: { ...issue.fields, ...patch } }));
    expect(await invoke('open', first)).toStrictEqual(unavailable);
  }
  expect(JSON.stringify([...storage])).not.toMatch(/canary|Hidden|customer|detail/);
});
