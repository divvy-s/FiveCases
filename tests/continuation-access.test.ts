import { expect, it } from 'vitest';
import { action, actionContext, choice, host, invoke, issue, normal, ok, origin, page, recent, storage } from './forge';
import { comment } from './threads';

const wrong = { ...page, total: 3, comments: [
  ...page.comments.slice(0, 2), comment(3, 'The organizer confirmed a workshop.', {
    created: page.comments[2]!.created, updated: page.comments[2]!.updated,
  }),
] };

it.each(['recent', 'wide', 'action'])('guards %s selection, reopen, return and retry without broadening', async mode => {
  const local = mode === 'action';
  if (local) host.moduleKey = actionContext.moduleKey;
  const call = local ? action : invoke;
  let unsafe = true;
  host.request.mockImplementation((path: string) => {
    if (path.includes('/' + origin.id + '?')) return ok(origin);
    if (path.endsWith('/search/jql')) return ok({ issues: [issue], isLast: true });
    if (path.includes('/comment?')) return ok(unsafe ? wrong : page);
    return normal(path);
  });
  const start = () => local ? action('discoverRelated', {}) : invoke('discover', { ...recent, window: mode });
  for (let i = 1; i <= 2; i++) {
    expect(await start()).toMatchObject({ code: local ? 'NO_MATCH' : 'EMPTY' });
    expect(host.request.mock.calls.filter(([p]) => p.endsWith('/search/jql'))).toHaveLength(i);
    expect(storage.size).toBe(0);
  }
  unsafe = false;
  const result = await start();
  if (!result || typeof result !== 'object' || !('value' in result) || !result.value ||
      typeof result.value !== 'object' || !('sessionId' in result.value)) throw Error('Missing session');
  const slot = { sessionId: result.value.sessionId, index: 0 };
  const reveal = () => call('reveal', { ...slot, ...choice });
  const first = await reveal();
  expect(first).toMatchObject({ ok: true });
  expect(await reveal()).toEqual(first);
  unsafe = true;
  expect(await call('open', slot)).toMatchObject({ code: 'UNAVAILABLE' });
  expect(await reveal()).toMatchObject({ code: 'UNAVAILABLE' });
  if (local) expect(await call('checkRelated', slot)).toMatchObject({ code: 'UNAVAILABLE' });
  const session = [...storage.values()].find(row => !!row && typeof row === 'object' && 'compilerVersion' in row);
  if (!session || typeof session !== 'object') throw Error('Missing reference');
  Object.assign(session, { compilerVersion: 2 });
  expect(await reveal()).toMatchObject({ code: 'EXPIRED' });
});
