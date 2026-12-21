import { expect, it } from 'vitest';
import { compile, projectEarly, projectLater } from '../src/domain/compiler';
import { samples } from '../src/fixtures/threads';
import { questionsFor } from '../static/app/src/investigation';
import { carrier, deadline, investigationThread, paused, released, situation } from './investigation';
import { comment, thread } from './threads';

function projections(input: Parameters<typeof compile>[0]) {
  const compiled = compile(input);
  if (!compiled) throw new Error('Expected a valid case');
  const early = projectEarly(compiled, 0);
  return { early, questions: questionsFor(early), late: projectLater(compiled, 0) };
}

const options = [
  { id: 'E2', label: 'What is the dispatch deadline?' },
  { id: 'E3', label: 'What does the carrier report?' },
];

it('uses only the original three excerpts with identical neutral options across opposite endings', () => {
  const a = projections(investigationThread());
  const b = projections(investigationThread(paused));
  expect(a.late.later[0]?.text).toBe(released);
  expect(b.late.later[0]?.text).toBe(paused);
  expect(a.early).toEqual(b.early);
  expect(a.early.evidence.map(row => row.text)).toEqual([situation, deadline, carrier]);
  expect(a.questions).toEqual(options);
  expect(b.questions).toEqual(options);
});

it('keeps ties intact, maps by ID in either order and never hints at scan polarity', () => {
  for (const report of [carrier, carrier.replace('no pickup', 'a pickup')]) {
    const result = projections(thread(
      comment(1, 'A customer wants a replacement parcel for a missing order.'),
      comment(2, deadline, { id: '103' }), comment(2, report), comment(4, paused)));
    expect(result.early.evidence.slice(1).map(row => row.at)).toEqual([result.early.cutoff, result.early.cutoff]);
    expect(result.questions).toEqual([
      { id: 'E2', label: options[1]!.label }, { id: 'E3', label: options[0]!.label },
    ]);
  }
});

it('leaves a simultaneous opening and support in normal practice', () => {
  const result = projections(thread(comment(1, situation), comment(1, deadline, { id: '102' }),
    comment(3, carrier), comment(4, paused)));
  expect(result.early.evidence).toHaveLength(3);
  expect(result.questions).toBeUndefined();
});

it('supports a reported scan and an explicit negative without changing the question', () => {
  for (const verb of ['has recorded', 'has not recorded']) {
    const report = `The carrier ${verb} a collection scan.`;
    const result = projections(thread(
      comment(1, 'The customer requests a replacement parcel for a missing order.'),
      comment(2, report), comment(3, deadline), comment(4, released)));
    expect(result.early.evidence[1]?.text).toBe(report);
    expect(result.questions?.[0]).toEqual({ id: 'E2', label: 'What does the carrier report?' });
  }
});

it('never searches past an earlier pause for a missing topic', () => {
  const result = projections(thread(comment(1, situation), comment(2, carrier), comment(3, deadline), comment(4, paused)));
  expect(result.early.evidence).toHaveLength(2);
  expect(result.late.later[0]?.text).toBe(deadline);
  expect(result.questions).toBeUndefined();
});

it('leaves all five shipping examples alone', () => {
  const cases = samples.map(projections);
  expect(cases.map(c => c.early.evidence.length)).toEqual([2, 2, 2, 2, 1]);
  for (const c of cases) expect(c.questions).toBeUndefined();
});

it.each([
  ['No action requested here.', deadline, carrier],
  [situation + ' ' + deadline, deadline, carrier],
  [situation, 'Is the dispatch deadline really 4 pm?', carrier],
  [situation, 'The dispatch deadline is not 4 pm.', carrier],
  [situation, deadline, 'Surely the carrier shows no pickup scan?'],
  [situation, deadline, 'There is no pickup scan for the original parcel.'],
  [situation, deadline, 'The carrier might have recorded a collection scan.'],
  [situation, deadline, 'The carrier shows no pickup scan. Send another parcel now.'],
  [situation, deadline, carrier + ' ' + deadline],
  [situation, deadline + ' ' + carrier, carrier],
  [situation, deadline, 'The dispatch cutoff is at noon.'],
  [situation, carrier, 'The carrier reports a delivery scan.'],
])('abstains on unclear, leading, conflicting or overlapping evidence %s / %s / %s', (...texts) => {
  const { early } = projections(investigationThread());
  const evidence = early.evidence.map((row, i) => ({ ...row, text: texts[i]! }));
  expect(questionsFor({ ...early, evidence })).toBeUndefined();
});

it('rejects repeated IDs or an entry beyond the supplied cutoff', () => {
  const { early } = projections(investigationThread());
  const [a, b, c] = early.evidence;
  expect(questionsFor({ ...early, evidence: [a!, b!, { ...c!, id: 'E2' }] })).toBeUndefined();
  expect(questionsFor({ ...early, cutoff: b!.at })).toBeUndefined();
});
