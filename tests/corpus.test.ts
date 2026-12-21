import { expect, it } from 'vitest';
import { samples } from '../src/fixtures/threads';
import { compile, projectEarly, projectLater, selectCases } from '../src/domain/compiler';

const expected = [
  ['A', '2026-12-08T03:42:00.000Z', 'repeat', ['E1', 'E2'], ['L1', 'L2']],
  ['B', '2026-12-09T04:39:00.000Z', 'repeat', ['E1', 'E2'], ['L1', 'L2']],
  ['C', '2026-12-10T05:36:00.000Z', 'permission', ['E1', 'E2'], ['L1']],
  ['D', '2026-12-11T07:36:00.000Z', 'scope', ['E1', 'E2'], ['L1', 'L2']],
  ['E', '2026-12-12T09:30:00.000Z', 'general', ['E1'], ['L1', 'L2']],
] as const;

for (const [index, [letter, cutoff, lens, early, late]] of expected.entries()) {
  it(`T01 ${letter} freezes at ${cutoff} with lens ${lens}`, () => {
    const input = samples[index]!;
    const candidate = compile(input);
    expect(candidate, 'expected an eligible decision with a continuation').toBeDefined();
    const rows = input.page.comments.map(row => ({
      at: new Date(row.created).toISOString(),
      text: row.body.content[0]!.content[0]!.text,
    }));
    expect(projectEarly(candidate!, index)).toStrictEqual({
      index, cutoff, evidence: early.map((id, i) => ({ id, ...rows[i] })),
    });
    expect(projectLater(candidate!, index)).toStrictEqual({
      index, lens, omitted: false, compareWithFirst: false,
      later: late.map((id, i) => ({ id, ...rows[early.length + i] })),
    });
  });
}

it('T01 keeps the validated sample order independent of live quality ranking', () => {
  expect(selectCases(samples, 'sample').map(item => item.issueId))
    .toEqual(samples.map(input => input.issue.id));
});
