import { expect, it, vi } from 'vitest';
import { compile, projectEarly, selectSet } from '../src/domain/compiler';
import { arrange, exception } from '../src/domain/contrast';
import { samples } from '../src/fixtures/threads';
import { action, actionContext, choice, host, http, insert, invoke, issue, now, ok, origin, pairReads,
  recent, sample, start, storage } from './forge';

const a = compile(samples[0])!;
const b = compile(samples[1])!;
const unavailable = { ok: false, code: 'UNAVAILABLE' };
const invalid = { ok: false, code: 'INVALID' };
const conflict = { ok: false, code: 'CONFLICT' };
const withoutCutoff = (text: string) => text.replace(' before the 4 pm cutoff', '');
const withoutBlank = (text: string) => text.replace(' The order is missing from the dispatch dashboard.', '')
  .replace(', but the dashboard is blank', '');
function change(item: typeof a, edit: (text: string) => string) {
  return { ...item, early: item.early.map(row => ({ ...row, text: edit(row.text) })) };
}

it.each([[a, b, 'pickup scan', 'label voided'], [b, a, 'label voided', 'pickup scan']] as const)(
  'only uses the early carrier opposition in either order, including swapped or identical endings %#',
  (first, second, left, right) => {
    const expected = { conditions: ['blank', 'cutoff'], difference: [left, right] };
    for (const [one, two] of [[first, second], [second, first], [first, first]] as const) {
      const x = { ...first, later: one.later }, y = { ...second, later: two.later };
      expect(arrange([x, y], true).paired).toBe(true);
      expect(exception(x, y)).toEqual(expected);
    }
    expect(exception(first, change(second, withoutCutoff))?.conditions).toEqual(['blank']);
    expect(exception(first, change(second, withoutBlank))?.conditions).toEqual(['cutoff']);
    expect(exception(first, change(second, text => text.replace(', but the dashboard is blank', '')))?.conditions)
      .toEqual(['cutoff']);
    expect(exception(change(first, withoutCutoff), change(second, withoutBlank))).toBeUndefined();
  },
);

it.each([
  'no pickup scan', 'possibly a pickup scan', 'a pickup scan and label voided',
  'a pickup scan? Is it confirmed', 'an unconfirmed pickup scan', 'a pickup scan, now disputed',
  'a pickup scan for a different parcel', 'label voided', 'a delivery estimate',
])('abstains for an ambiguous, non-opposing or negated carrier report (%s)', replacement => {
  const edited = change(a, text => text.replace('a pickup scan', replacement));
  expect(exception(edited, b)).toBeUndefined();
  expect(exception(b, edited)).toBeUndefined();
});

it('rejects corrections, clones, unrelated objects, identical IDs, foreign projects and mixed lenses', () => {
  for (const candidate of [
    { ...b, issueId: a.issueId }, { ...b, projectId: '890' }, { ...b, lens: 'scope' as const },
    { ...a, issueId: b.issueId }, compile(samples[2])!,
    change(b, text => text.replace('replacement', 'refund')),
    change(b, text => text.replace('label voided', 'label voided. That report was wrong')),
    change(b, text => text.replace('is blank', 'is not blank')),
    change(b, text => text.replace('original parcel', 'original invoice')),
    change(b, text => text.replace('label voided', 'pickup scan')),
  ]) expect(exception(a, candidate)).toBeUndefined();
});

it('prefers a qualified exception to a higher-ranked generic contrast without changing the first case', () => {
  const generic = { ...change(b, text => text.replace('parcel', 'invoice')), issueId: '777', score: 10 };
  const rule = change(b, withoutCutoff);
  expect(arrange([a, generic, rule], false).cases).toEqual([a, rule, generic]);
  expect(selectSet(samples, 'sample').cases.map(x => x.issueId)).toEqual(samples.map(x => x.issue.id));
});

it('validates the exact input and requires a real first receipt in the same session', async () => {
  const first = await start(sample);
  const input = { sessionId: first.sessionId, condition: 'blank' };
  host.get.mockClear();
  for (const payload of [null, {}, first, { ...input, condition: ['blank'] }, { ...input, condition: 'any' },
    { ...input, sessionId: 'x' }, { ...input, index: 1 }, { ...input, issueId: '1004' },
    { ...input, text: 'RuleCanary' }, { ...input, move: 'act' }]) {
    expect(await invoke('challenge', payload)).toEqual(invalid);
  }
  expect(host.get).not.toHaveBeenCalled();
  expect(await invoke('challenge', input)).toEqual(unavailable);
  await invoke('reveal', { ...first, ...choice });
  expect(await invoke('challenge', input, 'other')).toEqual(unavailable);
  host.installation = 'other';
  expect(await invoke('challenge', input)).toEqual(unavailable);
  host.installation = 'install-canary';
  storage.set([...storage.keys()].find(key => key.endsWith(':0'))!, 'malformed');
  expect(await invoke('challenge', input)).toEqual(unavailable);
  expect(host.request).not.toHaveBeenCalled();
});

it.each(['blank', 'cutoff'])('binds %s once and returns only the blind case until its own commitment', async condition => {
  const first = await start(sample);
  const input = { sessionId: first.sessionId, condition };
  const firstReview = await invoke('reveal', { ...first, ...choice });
  expect(firstReview).toMatchObject({ value: { conditions: ['blank', 'cutoff'] } });
  expect(JSON.stringify(firstReview)).not.toMatch(/label voided|receiving one parcel|difference/);
  const expected = { ok: true, value: { case: projectEarly(b, 1) } };
  expect(await invoke('reveal', { ...first, ...choice, index: 1, pin: 'E3' })).toEqual(invalid);
  expect(storage.size).toBe(2);
  expect(await invoke('challenge', input)).toStrictEqual(expected);
  expect(await invoke('challenge', input)).toStrictEqual(expected);
  expect(await invoke('challenge', { ...input, condition: condition === 'blank' ? 'cutoff' : 'blank' })).toEqual(conflict);
  expect(await invoke('open', { ...first, index: 1 })).toEqual(conflict);
  const answer = { ...first, index: 1, ...choice };
  expect(await invoke('reveal', { ...answer, condition })).toStrictEqual(invalid);
  expect(await invoke('reveal', { ...answer, pin: 'E3' })).toStrictEqual(invalid);
  const result = await invoke('reveal', answer);
  expect(result).toMatchObject({ value: { compareWithFirst: true, difference: ['pickup scan', 'label voided'] } });
  expect(await invoke('reveal', answer)).toEqual(result);
  expect(await invoke('reveal', { ...answer, move: 'hold' })).toEqual(conflict);
  expect(JSON.stringify([...storage])).not.toMatch(/pickup|voided|parcel|carrier|verify|E2|keep|RuleCanary/);
  expect(host.request).not.toHaveBeenCalled();
});

it.each(['direct', 'skip', 'direct after first'])('never upgrades a %s second entry into a comparison', async path => {
  const first = await start(sample);
  const second = { ...first, index: 1 };
  const answer = { ...second, ...choice };
  const submitFirst = () => invoke('reveal', { ...first, ...choice });
  if (path === 'skip') await invoke('open', second);
  if (path === 'direct after first') await submitFirst();
  const result = await invoke('reveal', answer);
  expect(result).toMatchObject({ value: { compareWithFirst: false } });
  expect(result).not.toHaveProperty('value.difference');
  await submitFirst();
  expect(await invoke('challenge', { sessionId: first.sessionId, condition: 'blank' })).toEqual(conflict);
  await invoke('open', second);
  expect(await invoke('reveal', answer)).toEqual(result);
});

it('resolves concurrent different conditions with one winner and survives a lost acknowledgement', async () => {
  const first = await start(sample);
  await invoke('reveal', { ...first, ...choice });
  const attempt = (condition: string) => invoke('challenge', { sessionId: first.sessionId, condition });
  host.set.mockImplementationOnce(async (...args: Parameters<typeof insert>) => {
    insert(...args);
    throw new Error('ack lost');
  });
  const results = await Promise.all(['blank', 'cutoff'].map(attempt));
  expect(results).toContainEqual(conflict);
  expect(results).toContainEqual({ ok: true, value: { case: projectEarly(b, 1) } });
  vi.mocked(Date.now).mockReturnValue(now + 1800000);
  expect(await attempt('blank')).toEqual({ ok: false, code: 'EXPIRED' });
});

it('keeps the actual condition decisive when the second prefix has no deadline', async () => {
  const page = structuredClone(samples[1].page);
  const node = page.comments[0]!.body.content[0]!.content[0]!;
  node.text = withoutCutoff(node.text);
  host.request.mockImplementation((path: string) => path.includes('/1004/comment?') ? ok(page) : pairReads(path));
  const first = await start(recent);
  const result = await invoke('reveal', { ...first, ...choice });
  expect(result).toMatchObject({ value: { conditions: ['blank'] } });
  expect(await invoke('challenge', { sessionId: first.sessionId, condition: 'cutoff' })).toEqual(invalid);
  expect(await invoke('challenge', { sessionId: first.sessionId, condition: 'blank' })).toMatchObject({ ok: true });
});

it.each(['origin', 'first', 'second'])('rechecks %s on action entry, reveal, retries and return', async changed => {
  host.moduleKey = actionContext.moduleKey;
  host.request.mockImplementation(pairReads);
  const result = await action('discoverRelated', {});
  expect(result).toMatchObject({ ok: true, value: { count: 1, source: 'jira' } });
  expect(JSON.stringify(result)).not.toMatch(/paired|conditions|difference|HIDDEN|OriginCanary/);
  if (!result || typeof result !== 'object' || !('value' in result) || !result.value ||
    typeof result.value !== 'object' || !('sessionId' in result.value)) throw Error('Expected action session');
  const { sessionId } = result.value;
  const first = { sessionId, index: 0 }, second = { sessionId, index: 1 };
  const enter = () => action('challenge', { sessionId, condition: 'cutoff' });
  const reveal = () => action('reveal', { ...second, ...choice });
  const back = () => action('checkRelated', second);
  expect(host.request.mock.calls.filter(([path]) => path.endsWith('search/jql'))).toHaveLength(1);
  expect(host.request.mock.calls.filter(([path]) => path.includes('/comment?'))).toHaveLength(3);
  expect(await enter()).toEqual(unavailable);
  expect(await action('open', second)).toEqual(unavailable);
  expect(await reveal()).toEqual(unavailable);
  expect(await action('reveal', { ...first, ...choice })).toMatchObject({ value: { conditions: ['blank', 'cutoff'] } });
  expect(await action('checkRelated', first)).toMatchObject({ ok: true });
  expect(await reveal()).toEqual(unavailable);
  const stale = (path: string) => {
    if (changed === 'origin' && path.includes('/' + origin.id + '?')) {
      return ok({ ...origin, fields: { ...origin.fields, summary: origin.fields.summary + ' changed' } });
    }
    if (changed === 'first' && path.includes('/' + samples[1].issue.id + '/comment')) return http(403);
    if (changed === 'second' && path.includes('/' + issue.id + '/comment')) return ok({ total: 0 });
    return pairReads(path);
  };
  host.request.mockImplementation(stale);
  expect(await enter()).toEqual(unavailable);
  host.request.mockImplementation(pairReads);
  expect(await enter()).toEqual({ ok: true, value: { case: projectEarly(a, 1) } });
  expect(await back()).toEqual(unavailable);
  host.request.mockImplementation(stale);
  expect(await reveal()).toEqual(unavailable);
  host.request.mockImplementation(pairReads);
  const review = await reveal();
  expect(review).toMatchObject({ value: { compareWithFirst: true, difference: ['label voided', 'pickup scan'] } });
  expect(review).not.toHaveProperty('value.issueKey');
  expect(await back()).toMatchObject({ ok: true });
  host.request.mockImplementation(stale);
  for (const retry of [enter, reveal, back]) expect(await retry()).toEqual(unavailable);
  expect(JSON.stringify([...storage])).not.toMatch(/parcel|OriginCanary|HIDDEN|pickup|voided/);
});
