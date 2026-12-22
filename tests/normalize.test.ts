import { expect, it } from 'vitest';
import { compile, projectEarly } from '../src/domain/compiler';
import { normalize } from '../src/domain/normalize';
import { samples } from '../src/fixtures/threads';
import { comment, doc, event, opening, paragraph, thread, words } from './threads';

const start = comment(1, opening);
const end = comment(5, event);
const valid = thread(start, end);

it('T02 sorts in UTC and keeps only the first normalized occurrence', () => {
  const duplicate = comment(2, '  ' + opening.replace(' ', '   '));
  const same = { ...start, updated: '2026-12-01T05:31:00+0530' };
  expect(compile(thread(end, duplicate, same))).toStrictEqual(compile(valid));
  expect(compile(thread(start, { ...duplicate, updated: '2026-12-01T05:32:00+05:30' }))).toBeUndefined();
});

it('T03 includes a whole equal-instant group in numeric ID order, independent of page order', () => {
  const other = comment(1, 'The van has only one available space.', {
    id: '9', created: '2026-11-30T20:01:00-0400',
  });
  const third = comment(1, 'The receiving dock shuts at noon today.', { id: '10' });
  const input = thread(start, end, third, other);
  const candidate = compile(input)!;
  expect(candidate).toEqual(compile(thread(other, third, start, end)));
  expect(projectEarly(candidate, 0).evidence.map(row => row.text))
    .toEqual(['The van has only one available space.', 'The receiving dock shuts at noon today.', opening]);
  expect(compile(thread(...input.page.comments, { ...end, created: start.created, updated: start.created, id: '8' })))
    .toBeUndefined();
  expect(compile(thread(start, { ...end, created: start.created, updated: start.created }))).toBeUndefined();
});

it.each([
  { created: '2026-12-01T00:01:00' }, { created: '2026-02-30T00:01:00Z' },
  { updated: '2026-12-01T24:00:00Z' }, { updated: '2026-12-01T00:01:00+1261' },
  { updated: '2026-12-01T00:00:00Z' }, { updated: undefined }, { id: end.id }, { id: 99 },
])('T04 rejects malformed chronology or identity even with another valid opening %j', patch => {
  expect(compile(thread({ ...start, ...patch }, comment(2, opening), end))).toBeUndefined();
});

it.each([{ total: undefined }, { startAt: 1 }, { total: 3 }, { maxResults: 1 },
  { comments: null }, { maxResults: 1.5 }])('T04 refuses an incomplete page %j', patch => {
  expect(compile({ ...valid, page: { ...valid.page, ...patch } })).toBeUndefined();
});

it('T04 rejects excess rows, malformed entries and impossible issue dates', () => {
  const many = thread(start, end, ...Array.from({ length: 29 }, (_, i) => comment(i + 6, event)));
  expect(compile({ ...many, page: { ...many.page, maxResults: 31 } })).toBeUndefined();
  expect(compile(thread(start, null, end))).toBeUndefined();
  const { issue } = valid;
  expect(compile({ ...valid, issue: { ...issue, fields: { ...issue.fields, updated: start.updated } } }))
    .toBeUndefined();
});

it.each([{ project: { id: '1', projectTypeKey: 'service_desk' } }, { project: { id: '1' } },
  { security: { id: '1' } }, { status: { statusCategory: { key: 'new' } } }])
('T04 requires ordinary project, Done and no security level %j', patch => {
  const { issue } = valid;
  expect(compile({ ...valid, issue: { ...issue, fields: { ...issue.fields, ...patch } } })).toBeUndefined();
});

it('T05 removes edited entries on either side and never restores a deleted event', () => {
  const { issue, page } = samples[0];
  const [a, b, c, d] = page.comments;
  const changed = (comments: unknown[]) => compile({ issue, page: { ...page, comments, total: comments.length } });
  expect(changed([a, { ...b, updated: d!.updated }, c, d])).toBeUndefined();
  expect(changed([a, b, { ...c, updated: d!.updated }, d])?.later).toEqual(changed([a, b, d])?.later);
  expect(changed([a, b, d])?.later).toHaveLength(1);
  expect(changed([a, b, { ...c, updated: d!.updated }])).toBeUndefined();
  expect(changed([a, b])).toBeUndefined();
});

it.each(['It turned out the package was late.', 'Root cause was a power failure.',
  'In hindsight the parcel was missing.', 'We fixed the original problem.'])
('T05 rejects hindsight anywhere before or at the pause, including ties: %s', text => {
  expect(compile(thread(comment(0, text), start, end))).toBeUndefined();
  expect(compile(thread(start, comment(1, text, { id: '999' }), end))).toBeUndefined();
});

it.each([
  { visibility: { type: 'role', value: 'Limited' } }, { visibility: false },
  { properties: [{ key: 'sd.public.comment', value: { internal: true } }] },
  { jsdPublic: false }, { jsdPublic: null }, { internal: true }, { isInternal: true },
  { 'sd.public.comment': true }, { jsdInternal: true }, { internalNote: true },
  { author: { accountType: 'app' } }, { author: null },
])('T05/T06 excludes hidden or ambiguous rows from both sides %j', patch => {
  expect(compile(thread({ ...start, ...patch }, end))).toBeUndefined();
  expect(compile(thread(start, { ...end, ...patch }))).toBeUndefined();
  expect(normalize(thread(start, { ...comment(2, 'Private update canary should never appear.'), ...patch }, end)))
    .toEqual(normalize(valid));
});

it('T06 abstains on weak exchanges even on a Done issue', () => {
  for (const comments of [[], [start], [end], [start, comment(2, 'Thanks!')],
    [start, comment(2, 'Status changed from Open to Done.')],
    [comment(1, 'Can we ship the order?'), end],
    [comment(1, 'The customer order is missing from the dispatch screen.'), end],
    [start, comment(2, 'Have we confirmed the depot closing time?')],
    [start, comment(2, 'If they approved the request we could proceed.')],
    [start, comment(2, 'They confirmed it for them.')]]) {
    expect(compile(thread(...comments))).toBeUndefined();
  }
});

it('T06 applies inclusive Unicode thresholds for questions and uncertainty', () => {
  const later = comment(5, 'We shipped the customer order.');
  for (const [prefix, limit] of [
    ['Should we dispatch this order before the last collection?', 70],
    ['The revised estimate for the customer order is still pending.', 110],
  ] as const) {
    const short = (prefix + ' ').padEnd(limit - 2, 'x') + '🟠';
    expect(compile(thread(comment(1, short + '.'), comment(5, 'We sent the customer a replacement.')))).toBeUndefined();
    expect(normalize(thread(comment(1, short)))?.entries[0]?.text).toBe(short);
    expect(compile(thread(comment(1, short), later))).toBeUndefined();
    expect(compile(thread(comment(1, short + '.'), later))?.early).toHaveLength(1);
  }
  // 'orderly' is not a situation match.
  expect(compile(thread(comment(1, 'Should we keep the shelves orderly before the driver returns this evening?'), later)))
    .toBeUndefined();
});

it.each(['The shipment was released before the last collection.',
  'The customer confirmed the parcel arrived.', 'The depot reported the delivery failed.'])
('T05 will not turn a completed outcome into the second uncertain clue: %s', text => {
  const request = comment(1, 'The customer order is missing from the warehouse screen.');
  expect(compile(thread(request, comment(2, text), end))).toBeUndefined();
});

it.each(['The invoice will be approved after the meeting.', 'The driver may have received the order.',
  'Please check whether the shipment arrived.', 'The shipment is expected to be released soon.'])
('T06 a prediction or request is insufficient: %s', text => {
  expect(compile(thread(start, comment(2, text)))).toBeUndefined();
});

it('T06 recognizes an independent report after a question in the same entry', () => {
  expect(compile(thread(start, comment(2, 'Did it arrive? The depot confirmed the delivery.')))).toBeDefined();
});

it('T04 skips malformed ADF as a whole without dropping independent valid rows', () => {
  for (const body of [null, opening, { ...doc(paragraph(words(opening))), version: 2 },
    doc(words(opening)), doc(paragraph(words(opening), null)), doc(paragraph(words(opening), words(''))),
    doc(paragraph(words(opening), { type: 'mention' })), doc(paragraph(words(opening), { type: 'inlineCard' })),
    doc({ type: 'heading', content: [words(opening)] }), doc(paragraph({ ...words(opening), content: [] }))]) {
    expect(compile(thread({ ...start, body }, end))).toBeUndefined();
    expect(compile(thread(start, { ...comment(2, event), body }, end))).toEqual(compile(valid));
  }
});
