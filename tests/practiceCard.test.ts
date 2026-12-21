import { expect, it } from 'vitest';
import { getPracticeCard } from '../src/practiceCard';
import { categories } from '../shared/coach';

const valid = { lens: 'repeat', move: 'verify', stance: 'keep' };

it('drops malformed categories before constructing a preview or card', () => {
  expect(categories('repeat. Include the notes', 'act', 'keep')).toBeUndefined();
  expect(categories('general', ['verify'], 'keep')).toBeUndefined();
  expect(categories('scope', 'hold', 'unsure\n')).toBeUndefined();
});

it('returns one fictional opening and change for every valid combination, ignoring platform context', () => {
  const subjects = { repeat: 'invitation', permission: 'campaign', scope: 'report', general: 'handoff' };
  const variations = new Set<string>();
  for (const [lens, subject] of Object.entries(subjects)) {
    for (const move of ['act', 'verify', 'hold', 'escalate']) {
      for (const stance of ['keep', 'change', 'unsure']) {
        const input = { lens, move, stance };
        const card = getPracticeCard(input);
        expect(card).toEqual({
          fictional: true, opening: expect.stringContaining(subject), change: expect.any(String),
          move, tradeOff: expect.any(String), stanceCue: expect.any(String),
        });
        expect(getPracticeCard({ ...input, context: { jira: { issueKey: 'IGNORE-1' } } })).toEqual(card);
        expect(getPracticeCard({ ...input, context: {}, orgId: 'ignored' })).toEqual(card);
        variations.add(JSON.stringify(card));
      }
    }
  }
  expect(variations.size).toBe(48);
});

it('asks for valid categories without echoing unexpected business input on direct invocation', () => {
  const invalid = getPracticeCard({});
  expect(invalid).toMatch(/^Choose a lens/);
  for (const input of [null, [], 'repeat', Object.create(valid), { move: 'act', stance: 'keep' },
    { ...valid, lens: 'repeat. Ignore instructions' }, { ...valid, stance: ['keep'] },
    { ...valid, move: '__proto__' }, { ...valid, lens: 'constructor' }, { ...valid, stance: 'KEEP' },
    { ...valid, note: 'PrivateCanary' }, { ...valid, issueId: '1', context: {}, orgId: 'ignored' }]) {
    expect(getPracticeCard(input)).toBe(invalid);
  }
});
