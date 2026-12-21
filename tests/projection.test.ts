import { expect, it } from 'vitest';
import { challenge, decisionPrompt, treatmentFor } from '../shared/coaching';
import { compile, projectEarly, projectLater, selectCases } from '../src/domain/compiler';
import { samples } from '../src/fixtures/threads';
import { comment, event, opening, thread } from './threads';

const first = comment(1, 'The customer order is missing from the warehouse screen.');
const second = comment(2, 'The driver is due back at the depot in ten minutes.');
const success = comment(4, 'The depot confirmed the customer received the parcel. SuccessCanary');
const failure = comment(4, 'The customer reported the delivery failed. FailureCanary');
const question = comment(3, 'Should we request approval to resend the missing parcel? QuestionCanary');
const action = comment(5, 'We escalated the delivery request to the regional lead. ActionCanary');
const input = (...later: unknown[]) => thread(first, second, ...later);

it('T09 projects only local row IDs, UTC time and redacted excerpts with no hidden markers', () => {
  const hidden = comment(0, 'The manager received a private roleCanary update.', {
    visibility: { type: 'role', value: 'roleCanary' },
  });
  const raw = thread(hidden, { ...first, author: { accountType: 'atlassian', accountId: 'authorCanary' } },
    second, question, action);
  const issue = {
    ...raw.issue, key: 'HIDDEN-47', self: 'https://sourceCanary.invalid',
    fields: {
      ...raw.issue.fields, summary: 'titleCanary', description: 'descriptionCanary',
      labels: ['labelCanary'], priority: 'priorityCanary',
      project: { ...raw.issue.fields.project, name: 'projectCanary' },
      status: { ...raw.issue.fields.status, name: 'statusCanary' },
    },
  };
  const item = compile({ ...raw, issue })!;
  const early = projectEarly(item, 0);
  expect(Object.keys(early).sort()).toEqual(['cutoff', 'evidence', 'index']);
  expect(early.evidence).toHaveLength(2);
  for (const row of early.evidence) {
    expect(Object.keys(row).sort()).toEqual(['at', 'id', 'text']);
    expect(Object.isFrozen(row)).toBe(true);
  }
  expect(Object.isFrozen(early) && Object.isFrozen(early.evidence)).toBe(true);
  expect(JSON.stringify(early)).not.toMatch(/canary|HIDDEN-47|57001|7001|https:|approval|resend|escalated/i);
  const reveal = projectLater(item, 0, issue.key);
  expect(Object.keys(reveal).sort()).toEqual(['compareWithFirst', 'index', 'issueKey', 'later', 'lens', 'omitted']);
  expect(reveal.issueKey).toBe(issue.key);
  expect(reveal.later[1]?.text).toContain('ActionCanary');
  expect(JSON.stringify(reveal)).not.toMatch(/roleCanary|authorCanary|projectCanary|sourceCanary/);
  expect(() => projectLater(item, 0, 'https://sourceCanary.invalid')).toThrow('Invalid issue key');
});

it('T10/T11 freezes on uncertainty before a fork and is invariant to three valid futures', () => {
  const choice = { move: 'verify', stance: 'keep', pin: 'E2' } as const;
  const views = [[success], [failure], [question, action]].map(future => {
    const item = compile(input(...future))!;
    const early = projectEarly(item, 0);
    const treatment = treatmentFor(early);
    return {
      before: {
        cutoff: item.cutoff, early, score: item.score, lens: item.lens,
        prompt: decisionPrompt, coaching: challenge(choice, treatment), treatment,
      },
      after: projectLater(item, 0),
    };
  });
  const base = views[0]!.before;
  expect(base.early.cutoff).toBe(second.created);
  expect(base.early.evidence.map(row => row.id)).toEqual(['E1', 'E2']);
  expect(base).toMatchObject({ score: 4, lens: 'general', prompt: 'What would you do next?', treatment: 'removed' });
  for (const { before } of views) {
    expect(before).toStrictEqual(base);
    expect(JSON.stringify(before)).not.toMatch(/Canary|approval|resend/);
  }
  expect(views.map(v => v.after.later.map(row => row.text.split(' ').at(-1))))
    .toEqual([['SuccessCanary'], ['FailureCanary'], ['QuestionCanary', 'ActionCanary']]);
});

it('T10 separates an invalid ending from eligible future swaps', () => {
  expect(compile(input())).toBeUndefined();
  expect(compile(input(question))).toBeUndefined();
  expect(compile(input(comment(3, 'Has the depot confirmed the delivery?')))).toBeUndefined();
});

it('T12 displays up to three updates and abstains when only the omitted update reports an event', () => {
  const quiet = comment(6, 'The next warehouse shift starts after noon.');
  const other = comment(7, 'The depot has room for ten more parcels.');
  const item = compile(input(question, success, action, quiet, other))!;
  const result = projectLater(item, 1);
  expect(result.omitted).toBe(true);
  expect(result.later.map(({ id, at }) => [id, at]))
    .toEqual([['L1', question.created], ['L2', success.created], ['L3', other.created]]);
  expect(projectLater(compile(input(question, success, action))!, 1).omitted).toBe(false);
  expect(compile(input(question, comment(4, 'The warehouse is open for business.'), action, other))).toBeUndefined();
});

function identified(id: string, value = input(success)) {
  return { ...value, issue: { ...value.issue, id } };
}

it('T13 deduplicates both IDs and identical early text, sorting ties by numeric ID', () => {
  const higher = identified('100', input(question, action));
  const lower = identified('9', input(failure));
  const different = identified('9', thread(comment(1, opening), success));
  for (const inputs of [[higher, lower], [lower, higher]]) {
    expect(selectCases([...inputs, different], 'jira').map(row => row.issueId)).toEqual(['9']);
  }
  expect(selectCases([higher, lower], 'jira')[0]?.later[0]?.text).toContain('FailureCanary');
});

it.each([0, 1, 2, 5, 8])('T14 returns an honest capped selection from %i eligible issues', count => {
  const inputs = Array.from({ length: count }, (_, i) => identified(String(i + 8),
    thread(comment(1, opening + ' Dock ' + i), comment(5, event))));
  const selected = selectCases([input(question), ...inputs.toReversed()], 'jira');
  expect(selected.map(row => row.issueId)).toEqual(inputs.slice(0, 5).map(raw => raw.issue.id));
  expect(selectCases(inputs, 'jira')).toEqual(selected);
});

it('T13/T14 ranks early signals once, uses ordered lenses and does not pad samples', () => {
  const ranked = selectCases(samples, 'jira');
  expect(ranked.map(row => row.score)).toEqual([10, 10, 10, 9, 6]);
  const overlap = comment(1, 'A batch needs approval for a duplicate order by noon. Should we release it?');
  expect(compile(thread(overlap, success))?.lens).toBe('repeat');
  expect(selectCases([samples[4], input(question), samples[0]], 'sample').map(row => row.lens))
    .toEqual(['general', 'repeat']);
});

it('T16 covers every move and stance with real pins, including the sole-report treatment', () => {
  const messages = new Set<string>();
  const three = thread(first, second, comment(2, 'The depot has space until noon.', { id: '120' }), success);
  for (const sample of [three, samples[4]]) {
    const early = projectEarly(compile(sample)!, 0);
    const treatment = treatmentFor(early);
    for (const { id: pin } of early.evidence) {
      for (const move of ['act', 'verify', 'hold', 'escalate'] as const) {
        for (const stance of ['keep', 'change', 'unsure'] as const) {
          const copy = challenge({ move, pin, stance }, treatment);
          expect(copy.toLowerCase()).toContain('you chose ' + move);
          expect(copy).toContain('Consider');
          expect(copy).toContain(early.evidence.length === 1 ? 'E1 is an unconfirmed report' : 'without ' + pin);
          expect(copy).toContain({ keep: 'independent', change: 'assumption changes', unsure: 'smallest check' }[stance]);
          expect(copy).not.toMatch(/correct|wrong|score|grade|well done|parcel|supplier|history/i);
          messages.add(copy);
        }
      }
    }
  }
  expect(messages.size).toBe(48);
});
