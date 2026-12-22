import { beforeEach, expect, it, vi } from 'vitest';
import { action, actionContext, choice, host, http, invoke, issue, normal, now, ok, origin,
  page, pairReads, recent, relatedReads, start, storage } from './forge';
import { compile } from '../src/domain/compiler';
import { bestRelated, topic } from '../src/domain/related';
import { samples } from '../src/fixtures/threads';

const unavailable = { ok: false, code: 'UNAVAILABLE' };
const empty = { ok: false, code: 'NO_MATCH' };
const discover = () => action('discoverRelated', {});
beforeEach(() => {
  host.moduleKey = actionContext.moduleKey;
  host.request.mockImplementation(relatedReads);
});

async function begin() {
  const result = await discover();
  expect(result).toMatchObject({ ok: true, value: { source: 'jira', count: 1, case: { index: 0 } } });
  if (!result || typeof result !== 'object' || !('value' in result) || !result.value ||
    typeof result.value !== 'object' || !('sessionId' in result.value)) throw Error('Missing session');
  expect(Object.keys(result.value).sort()).toEqual(['case','count','expiresAt','sessionId','source']);
  expect(JSON.stringify(result)).not.toMatch(/OriginCanary|HIDDEN|both parcels|lens|signals|score|later|project|match/i);
  return { sessionId: result.value.sessionId, index: 0 };
}

it('rejects caller selectors and incomplete or conflicting trusted context before any fetch', async () => {
  for (const input of [{ issueId: '1' }, { url: 'x' }, { actor: 'x' }, { jql: 'x' }, [], { summary: 'x' }]) {
    expect(await action('discoverRelated', input)).toEqual({ ok: false, code: 'INVALID' });
  }
  for (const extension of [undefined, {}, { ...actionContext.extension, type: 'jira:globalPage' },
      ...['0', '1.0', '../1', 123].map(id => ({ ...actionContext.extension, issue: { id } }))]) {
    expect(await action('discoverRelated', {}, { ...actionContext, extension })).toEqual(unavailable);
  }
  expect(await action('discoverRelated', {}, actionContext, '')).toMatchObject({ code: 'AUTH' });
  expect(await action('discover', recent)).toMatchObject({ code: 'INVALID' });
  host.moduleKey = 'five-cases';
  expect(await discover()).toEqual(unavailable);
  expect(await invoke('discoverRelated', {})).toEqual(unavailable);
  expect(host.request).not.toHaveBeenCalled();
});

it('matches early objects only, rejects ambiguity and ranks by overlap, quality and numeric ID', () => {
  const a = compile(samples[0])!;
  const target = topic('Customer requests a replacement parcel before dispatch')!;
  const low = { ...a, issueId: '9', score: 1 };
  const high = { ...low, issueId: '10', score: 2 };
  expect(bestRelated(target, [high, low])).toBe(high);
  expect(bestRelated(target, [high, { ...low, score: 2 }])?.issueId).toBe('9');
  const more = { ...low, early: [{ time: 1, text: 'Replacement parcel with invoice' }] };
  expect(bestRelated(topic('A replacement parcel and invoice')!, [high, more])).toBe(more);
  expect(bestRelated(topic('A replacement invoice')!, [{ ...a, later: more.early }])).toBeUndefined();
  expect(bestRelated(target, [{ ...a, early: [{ time: 1, text: 'Approval for replacement parcel' }] }])).toBeUndefined();
  for (const text of ['Customer requests replacement', 'Customer parcel', 'No replacement parcel',
    'Approval for replacement parcel', 'Impact of duplicate parcel in all regions']) expect(topic(text)).toBeUndefined();
});

it.each([
  { status: issue.fields.status }, { status: {} }, { security: { id: '1' } }, { resolution: {} },
  { project: { id: '7001', projectTypeKey: 'service_desk' } },
  { project: { id: '7002', projectTypeKey: 'business' } },
])('fails closed on a disallowed origin %j', async change => {
  host.request.mockReturnValue(ok({ ...origin, fields: { ...origin.fields, ...change } }));
  expect(await discover()).toEqual(unavailable);
  expect(host.request).toHaveBeenCalledTimes(1);
});

it.each(['Customer requests a replacement today', 'Customer requests a replacement invoice',
  'Customer requests approval for the parcel', 'Replacement parcel <script>alert(1)</script>',
  'Replacement parcel ' + 'x'.repeat(600)])('never pads a weak, unsafe or unrelated hint', async summary => {
  host.request.mockReturnValueOnce(ok({ ...origin, fields: { ...origin.fields, summary } }));
  expect(await discover()).toEqual(summary.length > 512 ? unavailable : empty);
  expect(storage.size).toBe(0);
});

it('bounds calls with missing project types, duplicates, origin and foreign IDs', async () => {
  const project = { id: origin.fields.project.id };
  const historical = { ...issue, fields: { ...issue.fields, project } };
  const issues = [{ ...issue, key: 'HIDDEN-9021', id: origin.id }, historical, historical,
    ...Array.from({ length: 14 }, (_, i) => ({ ...historical, id: String(2000 + i), key: 'HIDDEN-' + (2000 + i) }))];
  let busy = 0, peak = 0;
  host.request.mockImplementation(async (path: string) => {
    peak = Math.max(++busy, peak);
    await Promise.resolve();
    busy--;
    if (path.includes('/search/')) return ok({ issues, isLast: true });
    if (path.includes('/' + origin.id + '?')) return ok({ ...origin, fields: { ...origin.fields, project } });
    if (path.includes('?fields=')) return ok(historical);
    return normal(path);
  });
  await begin();
  const paths = host.request.mock.calls.map(([p]) => String(p));
  expect(peak).toBe(3);
  expect(paths.length).toBe(16);
  expect(paths.filter(p => p.includes('/project/'))).toHaveLength(3);
  const scans = paths.filter(p => p.includes('/comment?'));
  expect(new Set(scans).size).toBe(8);
  expect(scans).toHaveLength(9);
  expect(scans.join()).not.toMatch(/\/(9021|12)\//);
  const queries = host.request.mock.calls.filter(([p]) => p.endsWith('/search/jql'));
  expect(queries).toHaveLength(1);
  expect(JSON.parse(queries[0]![1].body).jql).toBe('statusCategory = Done AND updated >= -180d AND project = 7001 AND (summary ~ "replacement" OR summary ~ "parcel" OR summary ~ "reship" OR summary ~ "shipment") ORDER BY updated DESC');
  expect(JSON.stringify([host.request.mock.calls, [...storage]])).not.toMatch(/OriginCanary|HIDDEN/i);
  expect(JSON.stringify([...storage])).not.toMatch(/parcel|replacement/i);
});

it('binds the session to the origin, module, viewer and installation', async () => {
  const slot = await begin();
  host.request.mockClear();
  expect(await action('open', slot, actionContext, 'another')).toEqual(unavailable);
  expect(await action('open', slot, { ...actionContext, extension: { ...actionContext.extension, issue: { id: '1' } } })).toEqual(unavailable);
  expect(await action('open', slot, { ...actionContext, moduleKey: 'five-cases' })).toEqual(unavailable);
  host.moduleKey = 'five-cases';
  expect(await invoke('open', slot)).toEqual(unavailable);
  host.moduleKey = actionContext.moduleKey;
  host.installation = 'another';
  expect(await action('open', slot)).toEqual(unavailable);
  expect(host.request).not.toHaveBeenCalled();
});

it('rejects global and other-issue sessions even with valid first receipts', async () => {
  host.request.mockImplementation(pairReads);
  host.moduleKey = 'five-cases';
  const global = await start();
  expect(await invoke('reveal', { ...global, ...choice })).toMatchObject({ ok: true });
  host.moduleKey = actionContext.moduleKey;
  const local = await begin();
  expect(await action('reveal', { ...local, ...choice })).toMatchObject({ ok: true });
  const other = { ...actionContext, extension: { ...actionContext.extension, issue: { id: '9022' } } };
  host.request.mockClear();
  host.set.mockClear();
  for (const [slot, context] of [[global, actionContext], [local, other]] as const) {
    expect(await action('open', slot, context)).toEqual(unavailable);
    expect(await action('reveal', { ...slot, ...choice }, context)).toEqual(unavailable);
    expect(await action('challenge', { sessionId: slot.sessionId, condition: 'blank' }, context)).toEqual(unavailable);
    expect(await action('checkRelated', slot, context)).toEqual(unavailable);
  }
  host.moduleKey = 'five-cases';
  expect(await invoke('reveal', { ...local, ...choice })).toEqual(unavailable);
  expect(host.request).not.toHaveBeenCalled();
  expect(host.set).not.toHaveBeenCalled();
});

it('blocks an edited historical comment even when the remaining thread still compiles', async () => {
  const slot = await begin();
  const answer = { ...slot, ...choice };
  const changed = structuredClone(page);
  changed.comments[2]!.updated = '2026-12-08T09:27:00+0530';
  expect(compile({ issue, page: changed })).toBeDefined();
  const edit = (path: string) => path.includes('/comment?') ? ok(changed) : relatedReads(path);
  host.request.mockImplementation(edit);
  expect(await action('reveal', answer)).toEqual(unavailable);
  expect(storage.size).toBe(1);
  host.request.mockImplementation(relatedReads);
  const [a, b] = await Promise.all([action('reveal', answer), action('reveal', answer)]);
  expect(a).toMatchObject({ ok: true });
  expect(b).toEqual(a);
  expect(storage.size).toBe(2);
  host.request.mockImplementation(edit);
  expect(await action('reveal', answer)).toEqual(unavailable);
  expect(await action('checkRelated', slot)).toEqual(unavailable);
});

it.each(['origin', 'history'])('does not mint a session if the fresh %s differs during discovery', async kind => {
  let origins = 0;
  let pages = 0;
  host.request.mockImplementation((path: string) => {
    if (path.includes('/' + origin.id + '?') && ++origins === 2 && kind === 'origin') {
      return ok({ ...origin, fields: { ...origin.fields, updated: '2026-12-20T03:40:00Z' } });
    }
    if (path.includes('/comment?') && ++pages === 2 && kind === 'history') return http(404);
    return relatedReads(path);
  });
  expect(await discover()).toEqual(unavailable);
  expect(storage.size).toBe(0);
});

it('never scans a foreign or recycled origin ID, even on an otherwise empty page', async () => {
  host.request.mockImplementation((path: string) => path.endsWith('/search/jql') ? ok({ isLast: true, issues: [
    { ...issue, id: origin.id },
    { ...issue, fields: { ...issue.fields, project: { ...issue.fields.project, id: '9999' } } },
  ] }) : relatedReads(path));
  expect(await discover()).toEqual(unavailable);
  expect(host.request).toHaveBeenCalledTimes(2);
  expect(storage.size).toBe(0);
});

it('requires the receipt for return and rechecks both sources on every use, retry and conflict', async () => {
  const slot = await begin();
  const answer = { ...slot, ...choice };
  expect(await action('checkRelated', slot)).toEqual(unavailable);
  host.request.mockClear();
  expect(await action('open', slot)).toMatchObject({ ok: true });
  const revealed = await action('reveal', answer);
  expect(revealed).toMatchObject({ ok: true, value: { compareWithFirst: false } });
  expect(revealed).not.toHaveProperty('value.issueKey');
  expect(await action('reveal', answer)).toEqual(revealed);
  expect(await action('reveal', { ...answer, move: 'act' })).toMatchObject({ code: 'CONFLICT' });
  expect(await action('checkRelated', slot)).toEqual({ ok: true, value: { verified: true } });
  expect(host.request).toHaveBeenCalledTimes(15);
  vi.mocked(Date.now).mockReturnValue(now + 1800000);
  expect(await action('checkRelated', slot)).toMatchObject({ code: 'EXPIRED' });
  expect(host.request).toHaveBeenCalledTimes(15);
});

it.each(['origin', 'history', 'denied', 'closed'])('rejects %s drift before reveal, retry and return', async kind => {
  const slot = await begin();
  const answer = { ...slot, ...choice };
  const changed = (path: string) => {
    if (kind === 'history' && path.includes('/comment?')) return ok({ ...page, total: 0 });
    if (path.includes('/' + origin.id + '?')) {
      if (kind === 'denied') return http(403);
      if (kind === 'closed') return ok({ ...origin, fields: { ...origin.fields, status: issue.fields.status } });
      if (kind === 'origin') return ok({ ...origin, fields: { ...origin.fields, summary: origin.fields.summary + ' now' } });
    }
    return relatedReads(path);
  };
  host.request.mockImplementation(changed);
  expect(await action('reveal', answer)).toEqual(unavailable);
  expect(storage.size).toBe(1);
  host.request.mockImplementation(relatedReads);
  expect(await action('reveal', answer)).toMatchObject({ ok: true });
  host.request.mockImplementation(changed);
  expect(await action('reveal', answer)).toEqual(unavailable);
  expect(await action('checkRelated', slot)).toEqual(unavailable);
});
