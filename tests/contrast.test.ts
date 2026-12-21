import { expect, it } from 'vitest';
import { arrange } from '../src/domain/contrast';
import { compile, selectSet } from '../src/domain/compiler';
import { samples } from '../src/fixtures/threads';
import { choice, host, invoke, ok, recent, sample, start, storage } from './forge';

const a = compile(samples[0])!;
const b = compile(samples[1])!;
const prefix = (text: string, id = '11') => ({
  ...a, issueId: id, early: [{ time: 1, text: 'The order needs a replacement. ' + text }],
});
const pickup = prefix('The carrier shows a pickup scan.', '10');
const voided = prefix('The carrier shows label voided.');

it('T15 keeps A and B distinct even with identical endings, without promoting sample C–E', () => {
  const sameEnding = { ...b, later: a.later };
  expect(arrange([a, sameEnding], false)).toEqual({ paired: true, cases: [a, sameEnding] });
  const set = selectSet(samples, 'sample');
  expect(set.paired).toBe(true);
  expect(set.cases.map(x => x.issueId)).toEqual(samples.map(x => x.issue.id));
  expect(selectSet([samples[0], samples[2], samples[1]], 'sample').paired).toBe(false);
  expect(selectSet([samples[0], samples[1]], 'jira').paired).toBe(true);
  expect(selectSet([samples[0]], 'jira').paired).toBe(false);
});

it.each([
  'The carrier shows no pickup scan.',
  'The pickup scan was not found.',
  'There is no record of a pickup scan.',
  'The carrier might have a pickup scan.',
  'The carrier has not shown a pickup scan.',
  'There isn’t a pickup scan.',
  'The carrier shows pickup scan and label voided.',
  'The carrier shows pickup scan. The carrier shows no pickup scan.',
  'The carrier shows pickup scan. Approval pending.',
  'Does the carrier show a pickup scan?',
  'The carrier sent a blank status page.',
])('T15 abstains on uncertain or missing markers in %s', text => {
  const item = prefix(text, '10');
  expect(arrange([item, voided], false).paired).toBe(false);
  expect(arrange([voided, item], false).paired).toBe(false);
});

it('T15 rejects different projects, general or mismatched lenses, insufficient overlap and conflicting scope', () => {
  const other = (text: string) => ({ ...voided, early: [{ time: 2, text }] });
  for (const item of [
    { ...voided, projectId: '987' }, { ...voided, lens: 'general' as const },
    { ...voided, lens: 'permission' as const }, other('Label voided. Carrier.'),
    other('Label voided. Carrier order. Warehouse dispatch receipt invoice collection customs driver shipment refund.'),
  ]) expect(arrange([pickup, item], false).paired).toBe(false);
  const scope = compile(samples[3])!;
  expect(arrange([scope, { ...scope, issueId: '20', early: scope.early.slice(0, 1) }], false).paired).toBe(false);
});

it.each([['permission', 'approval pending', 'approval granted'], ['scope', 'one region', 'all regions']] as const)(
  'matches a single explicit %s opposition', (lens, left, right) => {
    const row = (phrase: string, issueId: string) => ({
      lens, issueId, projectId: '1', score: 4, early: [{ time: 1, text: 'Campaign release scheduled. ' + phrase }],
    });
    expect(arrange([row(left, '1'), row(right, '2')], false).paired).toBe(true);
  },
);

it('T15 maximizes overlap before score and numeric ID, promotes before capping and suppresses near clones', () => {
  const weak = prefix('The carrier shows label voided. Office instructions apply.', '2');
  const alternatives = ['12', '90', '11', '100', '9'].map(issueId => ({ ...voided, issueId, score: 5 }));
  const best = { ...voided, issueId: '30', score: 6 };
  const result = arrange([pickup, weak, ...alternatives, best], false);
  expect(result.cases).toHaveLength(5);
  expect(result.cases[1]).toBe(best);
  expect(arrange([pickup, weak, ...alternatives], false).cases[1]?.issueId).toBe('9');
  const context = 'The carrier shows a pickup scan. Dispatch warehouse office transaction parcel customer transfer delivery supervisor collection.';
  const clone = prefix(context + ' Extra.');
  expect(arrange([prefix(context, '1'), clone], false).cases).toHaveLength(1);
  expect(arrange([prefix(context, '1'), prefix(context.replace('a pickup', 'no pickup'))], false).cases).toHaveLength(2);
});

it('T15 keeps explicit opposition above 90% overlap and enforces the inclusive 20% floor', () => {
  const row = (issueId: string, text: string) => ({ ...a, issueId, early: [{ time: 1, text }] });
  const first = row('1', 'Order carrier pickup scan.');
  const second = row('2', 'Order carrier label voided. Delivery warehouse issue cutoff.');
  expect(arrange([first, second], false).paired).toBe(true);
  expect(arrange([first, row('2', second.early[0]!.text + ' Customer.')], false).paired).toBe(false);
  const common = 'Warehouse dispatch delivery customer parcel order replacement manifest depot driver truck release ' +
    'courier evidence dashboard cutoff morning package shipment route collection original office location stock ' +
    'shelf service receiving supplier tracking reference booking record return address vehicle schedule supervisor.';
  const similar = [row('1', common + ' Pickup scan.'), row('2', common + ' Label voided.')];
  expect(arrange(similar, false)).toEqual({ cases: similar, paired: true });
});

it('T15 no direct second reveal or malformed first receipt can unlock a comparison', async () => {
  const first = await start(sample);
  const second = { ...first, index: 1, ...choice };
  expect(await invoke('reveal', second)).toMatchObject({ ok: true, value: { compareWithFirst: false } });
  const another = await start(sample);
  await invoke('reveal', { ...another, ...choice });
  expect(await invoke('reveal', second)).toMatchObject({ ok: true, value: { compareWithFirst: false } });
  const firstKey = [...storage.keys()].find(key => key.endsWith(':0'))!;
  storage.set(firstKey, 'invalid');
  expect(await invoke('reveal', { ...another, index: 1, ...choice }))
    .toMatchObject({ ok: true, value: { compareWithFirst: false } });
});

it('T15 omits comparison on a failed first receipt read, without bypassing the second commitment', async () => {
  const first = await start(sample);
  await invoke('reveal', { ...first, ...choice });
  host.get.mockImplementation(async (key: string) => {
    if (key.endsWith(':0')) throw new Error('unavailable');
    return storage.get(key);
  });
  const second = { ...first, ...choice, index: 1 };
  expect(await invoke('reveal', second)).toMatchObject({ ok: true, value: { compareWithFirst: false } });
  expect(await invoke('reveal', { ...second, pin: 'E1' })).toStrictEqual({ ok: false, code: 'CONFLICT' });
});

it.each([true, false])('T15 compares only with same-project opposition (%s) after two fresh reveals', async same => {
  const items = [samples[0], samples[1]].map(({ issue, page }, i) => ({
    issue: { ...issue, key: 'CASE-' + (i + 1), fields: { ...issue.fields,
      project: { ...issue.fields.project, id: i && !same ? '9002' : '7001' } } }, page,
  }));
  host.request.mockImplementation((path: string) => {
    if (path.endsWith('search/jql')) return ok({ issues: items.map(x => x.issue) });
    const item = items.find(x => path.includes('/issue/' + x.issue.id))!;
    return ok(path.includes('/comment?') ? item.page : item.issue);
  });
  const first = await start(recent);
  const second = { ...first, index: 1 };
  expect(await invoke('reveal', { ...first, ...choice })).toMatchObject({ value: { compareWithFirst: false } });
  const early = await invoke('open', second);
  expect(JSON.stringify(early)).not.toMatch(/compare|paired|CASE-|arrived|reported/);
  host.request.mockClear();
  const answer = { ...second, ...choice };
  const result = await invoke('reveal', answer);
  expect(result).toMatchObject({ ok: true, value: { compareWithFirst: same } });
  expect(host.request).toHaveBeenCalledTimes(2);
  expect(await invoke('reveal', answer)).toEqual(result);
  expect(host.request).toHaveBeenCalledTimes(4);
  expect(await invoke('reveal', { ...answer, move: 'hold' })).toEqual({ ok: false, code: 'CONFLICT' });
  expect(JSON.stringify([...storage])).not.toMatch(/parcel|carrier|verify|E2|keep|CASE-/);
});
