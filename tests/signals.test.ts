import { expect, it } from 'vitest';
import { challenge, decisionPrompt, treatmentFor } from '../shared/coaching';
import { compile, projectEarly, selectCases } from '../src/domain/compiler';
import { comment, event, opening, thread } from './threads';

const later = comment(8, event);
// These tests exercise the pause. Keep the original unrelated truck report as a refusal.
function check(...rows: string[]) {
  const prefix = rows.map((text, i) => comment(i, text));
  const endings: [RegExp, string][] = [
    [/replacement/i, 'The depot released the replacement.'],
    [/payment/i, 'Finance paused the payment.'],
    [/contract/i, 'The buyer extended the contract.'],
    [/venue/i, 'The team booked the venue.'],
    [/migration/i, 'The team paused the migration.'],
    [/campaign/i, 'Marketing paused the campaign.'],
    [/account/i, 'The administrator disabled the account.'],
    [/launch|release/i, 'The team paused the release.'],
    [/delivery/i, 'The driver paused the delivery.'],
    [/callers/i, 'The supervisor switched the queue to callbacks.'],
    [/logo/i, 'The printer removed the logo.'],
  ];
  const relevant = endings.find(([test]) => test.test(rows.join(' ')))?.[1];
  if (relevant) expect(compile(thread(...prefix, later))).toBeUndefined();
  return compile(thread(...prefix, relevant ? comment(8, relevant) : later));
}

it.each([
  'Should we proceed?', 'Can we release this?', 'Do we wait?', 'Which option do we take?',
  'Is it safe to continue?', 'Are we comfortable shipping?', 'Do we need approval?',
  'Is there a reason to hold this?', 'Can this go ahead?',
])('recognizes a supported decision in context: %s', fork => {
  expect(check('The production release includes the new customer billing flow. ' + fork)?.early).toHaveLength(1);
});

it.each([
  ['The customer expects delivery today.', 'Inventory has not been confirmed for the warehouse.'],
  ['Legal still hasn’t responded to the proposed terms.', 'The contract expires tonight at midnight.'],
  ['Marketing announced Monday’s launch.', 'Engineering has identified a serious regression in checkout.'],
  ['The venue requires a deposit by noon.', 'The speaker has yet to confirm attendance.'],
  ['The original payment and the ledger disagree about the charge.', 'Sending another payment risks a duplicate charge.'],
  ['Dispatch is due within two hours.', 'There is no pickup scan for the outbound order.'],
  ['We need to delete the account permanently.', 'Verification is incomplete for this request.'],
  ['Approval is still pending for the revised copy.', 'The deadline for our campaign is Friday.'],
  ['The migration starts at noon for all regions.', 'The impact on existing accounts is unknown.'],
])('combines independent early constraints: %s', (first, second) => {
  expect(check(first, second)?.early.map(row => row.text)).toEqual([first, second]);
});

it.each([
  'The order report is in the usual folder for the team. Do we have the link to the weekly meeting?',
  'The customer list is in the shared folder. Can we see the report in the usual view?',
  'Our weekly campaign report has a deadline of Friday. The calendar contains the same reminder for every team member.',
  'The customer was unsure of the details, but the team has no issues to raise in our usual weekly meeting.',
  'Recap of the launch decision. Should we proceed with the release? That was the question our team asked last week.',
  'We chose to send the order before the customer called. Should we wait longer next time?',
  'The order is no longer blocked and the shipment deadline is Friday. Everything is working as expected again.',
  'The contract deadline is today and the payment is confirmed. There is no impact on the planned release.',
  'The deployment is scheduled for tonight. There is no regression in the customer portal or uncertainty about the release.',
  'The customer has not only confirmed the delivery but also checked the address. The next delivery is due tomorrow.',
  'The campaign needs no approval and the copy is ready. The launch deadline is today and the venue is open.',
  'The weekly order discussion is pending. Our office calendar has a placeholder for all the regular weekly attendees.',
])('abstains on routine, negated, vague or historical text: %s', text => {
  expect(check(text)).toBeUndefined();
});

const pending = 'The final payment for the new supplier contract is due by noon.';
it.each([
  ['The request is approved.', 'The request is not yet approved.'],
  ['The delivery is confirmed.', 'The delivery is unconfirmed.'],
  ['The invoice has been sent.', 'The invoice hasn’t been sent.'],
  ['The supplies were delivered.', 'Delivery has not been confirmed.'],
  ['The payment was received.', 'Payment was not received.'],
  ['The issue was resolved.', 'The issue remains unresolved.'],
  ['There is no impact on billing.', 'The impact is still unknown.'],
  ['It is safe to proceed today.', 'It is unsafe to proceed today.'],
  ['The pickup scan was received.', 'There is no pickup scan.'],
])('keeps polarity local for %s', (clear, gap) => {
  expect(check(pending, clear)).toBeUndefined();
  const item = check(pending, gap)!;
  expect(projectEarly(item, 0).evidence[1]?.text).toBe(gap);
});

it('keeps a scope qualifier literal without inferring universal impact', () => {
  for (const prefix of ['All', 'Not all']) {
    const text = prefix + ' users are affected by the outage in the new release. Should we roll back?';
    const item = check(text)!;
    expect(item.lens).toBe('scope');
    expect(projectEarly(item, 0).evidence[0]?.text).toBe(text);
    expect(challenge({ move: 'act', pin: 'E1', stance: 'keep' }, 'unconfirmed')).not.toMatch(/all users/i);
  }
});

it('keeps negation inside the clause and preserves the whole first group across futures', () => {
  const first = comment(1, 'No approval is required, but the payment has not yet been received.');
  const due = comment(2, 'The supplier contract expires tonight.');
  const extra = comment(2, 'The vendor can hold this price until noon.', { id: '400' });
  expect(compile(thread(first, extra, due, comment(3, 'Should we retry the transfer? FutureCanary'), later))).toBeUndefined();
  const before = [
    [comment(3, 'The bank confirmed the deposit. SuccessCanary')],
    [comment(4, 'The payment failed at the bank. FailureCanary')],
    [comment(3, 'Should we retry the transfer? FutureCanary'), comment(8, 'The bank returned the payment.')],
  ].map(ending => {
    const item = compile(thread(first, extra, due, ...ending))!;
    const early = projectEarly(item, 0);
    return { early, score: item.score, lens: item.lens, decisionPrompt,
      copy: challenge({ move: 'hold', pin: 'E2', stance: 'unsure' }, treatmentFor(early)) };
  });
  expect(before[0]?.early.cutoff).toBe(due.created);
  expect(before[0]?.early.evidence).toHaveLength(3);
  expect(before[0]?.lens).toBe('general');
  expect(JSON.stringify(before)).not.toMatch(/Canary|retry/);
  expect(before[1]).toEqual(before[0]);
  expect(before[2]).toEqual(before[0]);
});

it('counts evidence families once and ignores cosmetic clones while retaining material changes', () => {
  const intro = 'A customer needs a parcel by noon, but the original order is missing from the depot list. ';
  const text = intro + 'The carrier shows a pickup scan. Should we release a replacement?';
  expect(check(text)?.score).toBe(check(text + ' The order is missing again. Missing, missing.')?.score);
  expect(check(text, text)?.score).toBe(check(text)?.score);
  const inputs = [text, 'Please, ' + text.toUpperCase(), text.replace('a pickup scan', 'no pickup scan'),
    text.replace('a pickup scan', 'label voided'), text.replace('noon', 'midnight'),
    text.replace('The carrier', 'A carrier')].map((value, i) => {
    expect(compile(thread(comment(1, value), later))).toBeUndefined();
    const input = thread(comment(1, value), comment(8, 'We released the replacement.'));
    return { ...input, issue: { ...input.issue, id: String(100 + i) } };
  });
  const picked = selectCases(inputs, 'jira');
  // P4 promotes explicit opposition, retaining the negation and the different deadline.
  expect(picked.map(x => x.issueId)).toEqual(['100', '103', '102', '104']);
  expect(selectCases(inputs.toReversed(), 'jira')).toEqual(picked);
});

it.each(['The team might have delivered the order yesterday.', 'Would the team have booked the venue?',
  'The owner plans to have the shipment delivered this week.', 'The buyer expects the order to be approved today.',
  'No one knows whether the customer has received a replacement.'])
('does not count a speculative continuation: %s', text => {
  expect(compile(thread(comment(1, opening), comment(2, text)))).toBeUndefined();
});

it.each([
  'The invoice has not been sent, but the replacement was shipped yesterday. Should we release another parcel today?',
  'The order deadline is today. We shipped the replacement after the warehouse found that its address was missing.',
  'The campaign owner has already decided to publish the announcement, although verification is incomplete and the launch is tonight.',
  'The deployment is scheduled for tonight. No action is needed. The unknown status is for a retired account.',
  'The order was discussed today. The team is uncertain about the name of the folder for weekly updates and meeting notes.',
  'The customer account is ready. There is no risk of a duplicate charge and the replacement invoice goes out today.',
  'The customer order is due today. A supervisor says approval is not required and a sign-off is not needed for this transaction.',
  'The campaign mailing is scheduled for this afternoon and no approval is pending. We have nothing else to discuss.',
])('vetoes completed actions and weak uncertainty: %s', text => {
  expect(check(text)).toBeUndefined();
});

it.each(['We rolled back and they did it.', 'The disabled account is on the weekly list.',
  'The returned shipment is on the weekly list.', 'The assigned team is on holiday.',
  'The team wants the order delivered today.', 'The supervisor needs the invoice approved.'])
('does not take an adjective, request or incomplete report as a continuation: %s', text => {
  expect(compile(thread(comment(1, opening), comment(2, text)))).toBeUndefined();
});

it('distinguishes conflicting reports from a repeated measurement', () => {
  const payment = 'The vendor needs the payment for the warehouse shipment before close of business.';
  expect(check(payment, 'The order shows 400 units, whereas the invoice shows 450 units.')).toBeDefined();
  expect(check(payment, 'The order shows 400 units, whereas the invoice shows 400 units.')).toBeUndefined();
});

it('does not qualify a short implicit clue by echoing it with different capitalization', () => {
  const gap = 'The payment for this invoice is still pending.';
  expect(check(gap, gap.toUpperCase())).toBeUndefined();
});

it.each([
  ['Could we redirect callers to the evening shift instead of clearing the queue?', true],
  ['Do we have the catering order for Monday or Tuesday in the warehouse folder?', false],
  ['The customer liked the first design. Do we usually use a blue or green folder for files?', false],
  ['The conference pack is due today. The sponsor has not cleared its logo for use in the programme before printing starts.', true],
  ['I copied the question from last week. Should we publish the release announcement today?', false],
  ['There is no need to decide whether to release the order today. Everything is working as expected.', false],
] as const)('requires an actionable choice and excludes quoted questions: %s', (text, accepted) => {
  expect(!!check(text)).toBe(accepted);
});
