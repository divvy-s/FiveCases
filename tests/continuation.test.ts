import { it, expect } from 'vitest';
import { compile, projectEarly, projectLater, selectCases } from '../src/domain/compiler';
import { continuation } from '../src/domain/continuation';
import { samples } from '../src/fixtures/threads';
import { comment, thread } from './threads';

const decision = 'The supplier is waiting for funds before noon. Should we approve the June invoice 217 in Pune?';
const yes = 'Finance approved the June invoice 217 in Pune.';
const no = 'The director rejected the June invoice 217 in Pune.';
const other = 'The organizer confirmed the workshop.';
const input = (...later: string[]) => thread(comment(1, decision), ...later.map((text, i) => comment(i + 2, text)));
const reveal = (...later: string[]) => projectLater(compile(input(...later))!, 0).later.map(r => r.text);
const blocked = [
  yes + ' ' + other + ' Finance cancelled the June invoice 217 in Pune.',
  'Finance approved the June invoice 217 in Pune but the approval was revoked.',
  'There is no evidence that Finance approved the invoice.',
  'Finance approved the June invoice # 218 in Pune.',
  'The director approved the invoice in delhi.',
  'We do not know whether the bank responded and the director approved the invoice.',
  'Finance approved the invoice. Correction: that was a draft only.',
  'Finance approved the invoice workshop.', 'The new buyer paid us for a different order.',
  'Finance approved invoice no. 218 in Pune.', 'Finance approved the invoice reconciliation checklist.',
  'Finance approved the invoice for another client.', 'The director approved a second invoice.',
  'For another invoice. We approved the invoice.',
  other, 'The director rejected the June invoice 218 in Pune.', 'Finance approved the June refund.',
  'Finance approved the July invoice 217 in Pune.', 'Finance approved the June invoice 217 in Delhi.',
  'Did we approve the June invoice? The team confirmed the workshop.',
  'Recap: Finance approved the June invoice.', 'The note reads "Finance approved the June invoice."',
  'Finance approved another invoice.', 'The clerk approved the invoice reminder.',
  'The team confirmed the invoice.', 'The team approved the workshop for the invoice team.',
  'We might have approved the June invoice.', 'The clerk paid invoice FIN-887.',
];
it.each(blocked)('withholds unrelated or uncertain evidence %s', later => {
  expect(compile(input(later))).toBeUndefined();
});
it('uses only the original visible window, with strict time and authorization', () => {
  expect(compile(input('Finance reviewed invoice 218 in Pune.', 'The director approved the invoice.'))).toBeUndefined();
  expect(compile(input(yes, other, 'The director revoked the June invoice approval.', 'The workshop was booked.'))).toBeUndefined();
  expect(compile(input(yes, other, 'Correction: the report was wrong.', other + ' Later.'))).toBeUndefined();
  expect(compile(input(other, 'The supplier may call us later.', yes, 'The workshop was approved.'))).toBeUndefined();
  for (const row of [comment(1, yes, { id: '700' }), comment(2, yes, { visibility: {} }),
    comment(2, yes, { updated: comment(3, yes).updated })]) {
    expect(compile(thread(comment(1, decision), row))).toBeUndefined();
  }
});
it('preserves only contiguous source text, even when a different decision came first', () => {
  expect(reveal(other, yes)).toEqual([yes]);
  expect(reveal(other + ' ' + no)).toEqual([no]);
  expect(reveal('The manager approved the workshop but ' + yes)).toEqual([yes]);
  expect(reveal(yes + ' ' + other)).toEqual([yes]);
  expect(reveal('Finance approved the June invoice and booked a workshop.')).toEqual(['Finance approved the June invoice']);
  expect(reveal('In July, Finance approved the June invoice 217 in Pune.')).toHaveLength(1);
});
it('freezes the same cut, projection and order across opposite outcomes', () => {
  const comparison = samples[0];
  const pool = (ending: string) => selectCases([input(ending), comparison], 'jira')
    .map(item => [item.issueId, item.score, item.cutoff, projectEarly(item, 0)]);
  expect(pool(yes)).toHaveLength(2);
  expect(pool(yes)).toEqual(pool(no));
  expect(reveal(no)).toEqual([no]);
});
const linked = (prefix: string, text: string) =>
  continuation([{ text: prefix, time: 1 }, { text, time: 2 }], 1)?.later[0]?.text;
it.each([
  ['Should we approve the refund?', 'The supervisor rejected it.'],
  ['Should we issue a laptop or loaner?', 'Support issued a spare laptop.'],
  ['Should we release the payment?', 'The bank returned the payment.'],
  ['Should we run all three exports?', 'We ran only two exports.'],
  ['Should we dispatch the order?', 'The buyer received it.'],
  ['Should we dispatch the order?', 'The customer received the package.'],
])('accepts a supported update to %s', (early, late) => expect(linked(early, late)).toEqual(late));
it.each([
  ['Should we approve the refund or pay the invoice?', 'The supervisor rejected it.'],
  ['The vendor disputes May invoice 218 in Delhi. Should we approve the June invoice 217 in Pune?',
    'Finance approved the May invoice 218 in Delhi.'],
  ['Should we approve both invoices?', 'The clerk approved it.'],
  ['Should we pay $300 for invoice 8?', 'The buyer paid $400 for invoice 8.'],
  ['Should we deploy version 5?', 'We deployed version 6.'],
  ['Should we release the order at North branch?', 'We released the order at South branch.'],
  ['Should we ship the replacement?', 'The depot confirmed a delay. LaterCanary'],
])('rejects competing referents or conflicting terms for %s', (early, late) =>
  expect(linked(early, late)).toBeUndefined());
