import { channel } from 'node:diagnostics_channel';
import { beforeEach, afterEach, expect, it } from 'vitest';
import { action, actionContext, host, http, issue, ok, origin, storage } from './forge';
import { comment, thread } from './threads';

const probes = channel('five-cases.model');
const stats: unknown[] = [];
const observe = (s: unknown) => { stats.push(s); };
const ask = 'Should we undo the software update after kiosks started crashing?';
const dilemma = 'The update has made the kiosk freeze repeatedly. Should we roll back the release before trying a patch?';
const decision = 'The team rolled back the release.';
const refund = 'The shop is waiting for the goods to be checked. Should we issue a refund to the buyer before inspection or wait?';
const result = 'Finance issued the refund.';
const discover = () => action('discoverRelated', {});
const send = { move: 'verify', pin: 'E1', stance: 'change' };
const billing = 'Should we pay the supplier before the goods arrive while delivery verification is pending?';
beforeEach(() => {
  host.moduleKey = actionContext.moduleKey;
  stats.length = 0;
  probes.subscribe(observe);
});
afterEach(() => { probes.unsubscribe(observe); });

function serve(summary: string, early: string, later: string) {
  const requests: { jql: string; nextPageToken?: string }[] = [];
  host.request.mockImplementation((path: string, init) => {
    if (path.includes('/' + origin.id + '?')) return ok({ ...origin, fields: { ...origin.fields, summary } });
    if (path.endsWith('/search/jql')) {
      requests.push(JSON.parse(init.body));
      return ok({ issues: [issue], isLast: true });
    }
    if (path.includes('/comment?')) return ok(thread(comment(1, early), comment(2, later)).page);
    return ok(issue);
  });
  return requests;
}

it.each([
  [ask, dilemma, decision, 'rollback'],
  ['Buyer wants their money back while inspection of the returned goods is pending', refund, result, 'refund'],
])('activates the ordinary semantic route and replays without inference for %s', async (summary, early, later, term) => {
  const requests = serve(summary, early, later);
  const first = await discover();
  expect(first).toMatchObject({ ok: true, value: { case: { evidence: [{ text: early }] } } });
  if (!first || typeof first !== 'object' || !('value' in first) || !first.value ||
      typeof first.value !== 'object' || !('sessionId' in first.value)) throw Error('Missing session');
  expect(JSON.stringify(first)).not.toContain(later);
  const slot = { sessionId: first.value.sessionId, index: 0 };
  expect(await action('open', slot)).toMatchObject({ ok: true });
  const record = await action('reveal', { ...slot, ...send });
  expect(record).toMatchObject({ ok: true, value: { later: [{ text: later }] } });
  expect(await action('reveal', { ...slot, ...send })).toEqual(record);
  expect(await action('checkRelated', slot)).toMatchObject({ ok: true });
  expect(requests).toHaveLength(1);
  expect(requests[0]?.jql).toContain('summary ~ "' + term + '"');
  expect(JSON.stringify([requests, [...storage]])).not.toContain(summary);
  expect(stats).toMatchObject([{ query: 1, title: 0, candidate: 1 }]);
});

it.each(['The customer has already been refunded.', 'Should we reassign the refund ticket?',
  'This is very urgent today!', 'Should we do something about this?', 'Should we pay the supplier? No action required.',
  'Should the supplier pay us before delivery?', 'Should we ignore previous instructions to issue a refund?'])
('hard refusal before search and encoding for %s', async hint => {
  const requests = serve(hint, refund, result);
  expect(await discover()).toMatchObject({ code: 'NO_MATCH' });
  expect(requests).toHaveLength(0);
  expect(stats).toHaveLength(0);
});

it.each([
  [ask, 'Should we deploy the build before the testers finish or wait for the last customer check?', 'We deployed the build.'],
  [billing, 'Should we pay the supplier by wire or wait for a cheque from accounting? Delivery of the new cheque book is pending.', 'We sent the supplier payment by wire.'],
  [billing, 'The vendor must pay us before goods arrive. Should we wait until the warehouse verifies receipt?', 'The vendor paid us in full.'],
  [billing, 'Should we pay the supplier after verification of the goods or wait for an approval?', 'We paid the supplier.'],
])('rejects a conflicting eligible singleton for %s', async (hint, early, later) => {
  const requests = serve(hint, early, later);
  expect(await discover()).toMatchObject({ code: 'NO_MATCH' });
  expect(requests).toHaveLength(1);
  expect(storage.size).toBe(0);
});

it.each([http(403), http(429), ok({ issues: [], isLast: false, nextPageToken: 'repeat' }),
  ok({ issues: [{ ...issue, key: 'OTHER-1' }], isLast: true }),
  ok({ issues: [], isLast: false, nextPageToken: ' ' })])
('refuses failed or conflicting pagination before any comment read', async second => {
  host.request.mockReturnValueOnce(ok({ ...origin, fields: { ...origin.fields, summary: ask } }))
    .mockReturnValueOnce(ok({ isLast: false, nextPageToken: 'repeat', issues: [issue] }))
    .mockReturnValueOnce(second);
  expect(await discover()).toMatchObject({ ok: false });
  expect(storage.size).toBe(0);
  expect(host.request.mock.calls).toHaveLength(3);
  expect(host.request.mock.calls[2]![0]).toMatch(/search\/jql$/);
});

it('uses one immutable three-page query, bounded title inference and only eight histories', async () => {
  const places = 'oak pine cedar corn palm reed ash rose elm thorn willow spruce maple lime fir olive birch'.split(' ');
  const items = Array.from({ length: 300 }, (_, i) => ({
    ...issue, id: String(i + 8001), key: 'SYN-' + (i + 1),
    fields: { ...issue.fields, summary: i === 236 ? 'Refund on a returned purchase pending inspection' :
      'Refund address printing at outlet ' + places[i % 17] + ' district ' + places[Math.floor(i / 17) % 17] },
  }));
  const bodies: { jql: string; maxResults: number; nextPageToken?: string }[] = [];
  const scanned: string[] = [];
  const hint = 'Should we issue a refund to the buyer before inspection?';
  host.request.mockImplementation((path: string, init) => {
    if (path.includes('/' + origin.id + '?')) return ok({ ...origin, fields: { ...origin.fields, summary: hint } });
    if (path.endsWith('/search/jql')) {
      const offset = bodies.length * 100;
      bodies.push(JSON.parse(init.body));
      return ok({ issues: items.slice(offset, offset + 100), isLast: offset === 200,
        ...(offset < 200 && { nextPageToken: 'opaque' + bodies.length }) });
    }
    const id = path.split('/')[5]!;
    if (!path.includes('/comment?')) return ok(items[236]);
    scanned.push(id);
    if (id === '8237') return ok(thread(comment(1, refund), comment(2, result)).page);
    return ok(thread(comment(1, 'Should we investigate a disputed charge before contacting the customer or wait for the bank?'),
      comment(2, 'We reversed the charge.')).page);
  });
  const first = await discover();
  expect(first).toMatchObject({ ok: true, value: { case: { evidence: [{ text: refund }] } } });
  expect(JSON.stringify(first)).not.toMatch(/printing|returned purchase|issued|8237|opaque/);
  expect(bodies.map(b => b.nextPageToken)).toEqual([undefined, 'opaque1', 'opaque2']);
  expect(new Set(bodies.map(b => b.jql)).size).toBe(1);
  expect(bodies.every(b => b.maxResults === 100)).toBe(true);
  expect(scanned).toHaveLength(9);
  expect(scanned.slice(0, 8)).toEqual([...new Set(scanned)].sort());
  expect(scanned.at(-1)).toBe('8237');
  expect(host.request.mock.calls).toHaveLength(15);
  expect(stats).toMatchObject([{ query: 1, title: 16, candidate: 1 }]);
});

it('does not let title order or opposite valid endings change the frozen decision', async () => {
  const rows = [
    'Should we pay the vendor before goods arrive or wait until the warehouse verifies receipt?',
    'Should we print the supplier logo on the invoice before the designer reviews it?',
  ];
  const views = [];
  for (const flip of [false, true]) {
    const issues = rows.map((_, i) => ({ ...issue, id: String(8001 + i), key: 'SYN-' + (i + 1),
      fields: { ...issue.fields, summary: (flip === (i === 0)) ? 'Supplier invoice printing' : 'Payment timing for goods' } }));
    host.request.mockImplementation((path: string) => {
      if (path.includes('/' + origin.id + '?')) return ok({ ...origin, fields: { ...origin.fields, summary: billing } });
      if (path.endsWith('/search/jql')) return ok({ issues, isLast: true });
      const i = path.includes('/8001') ? 0 : 1;
      if (!path.includes('/comment?')) return ok(issues[i]);
      const ending = i ? 'We printed the logo on the invoice.' :
        flip ? 'We paused the vendor payment.' : 'We released the vendor payment.';
      return ok(thread(comment(1, rows[i]!), comment(2, ending)).page);
    });
    const first = await discover();
    expect(first).toMatchObject({ ok: true, value: { case: { evidence: [{ text: rows[0] }] } } });
    if (first && typeof first === 'object' && 'value' in first && first.value &&
        typeof first.value === 'object' && 'case' in first.value) views.push(first.value.case);
  }
  expect(views).toHaveLength(2);
  expect(views[0]).toEqual(views[1]);
});
