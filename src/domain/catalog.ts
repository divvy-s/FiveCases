// English exercises only. Priority order is significant. Term IDs are closed tokens.
export const version = 'en-1';
function type(id: string, aliases: string, terms: string, near: string, ...examples: string[]) {
  return { id, aliases: aliases.split('|'), terms: terms.split(' '), near: near.split(' '), examples };
}
export const catalog = [
  type('refund', 'issue a refund|refund the customer|approve a refund', 'refund reimbursement credit', 'dispute pay',
    'Return the purchase price before checking the goods?', 'Can we reimburse a buyer ahead of verification?', 'Should we refund a pending return?'),
  type('dispute', 'disputed charge|investigate a charge', 'dispute chargeback charge', 'refund retry',
    'Investigate an unfamiliar card debit?', 'Should we open a chargeback investigation?', 'Check a payment the customer denies making?'),
  type('replace', 'replacement parcel|replacement shipment|reship', 'replacement reship shipment parcel', 'split cancel',
    'Should we ship a replacement for the missing package?', 'Send another parcel before tracing the first?', 'Dispatch a substitute when delivery is uncertain?'),
  type('split', 'partial shipment|split shipment', 'partial shipment split dispatch', 'replace cancel',
    'Dispatch the available items without the rest?', 'Ship in two batches or wait for stock?', 'Should we split delivery of an order?'),
  type('cancel', 'cancel the order|cancel an order', 'cancellation order dispatch', 'split refund',
    'Stop the order before it ships?', 'Should we cancel the purchase during packing?', 'Can we withdraw the order after dispatch?'),
  type('pay', 'pay the invoice|settle the invoice|pay the supplier', 'invoice payment supplier remittance', 'retry refund',
    'Should we pay the vendor before delivery is verified?', 'Settle an outstanding bill while checks are pending?', 'Release funds for an invoice before goods arrive?'),
  type('retry', 'retry payment|retry the payment', 'retry payment duplicate', 'pay dispute',
    'Try collecting payment again after a timeout?', 'Repeat a failed debit before reconciliation?', 'Should we risk charging twice?'),
  type('renew', 'renew the contract|contract renewal', 'renewal contract extension', 'supplier sign',
    'Should we extend the expiring agreement?', 'Renew a contract while terms are uncertain?', 'Keep a subscription for another year?'),
  type('supplier', 'switch supplier|change vendor', 'supplier vendor sourcing', 'renew sign',
    'Move production to a different supplier?', 'Replace the vendor after late deliveries?', 'Should we source parts elsewhere?'),
  type('sign', 'sign the contract|sign the agreement', 'contract signature agreement', 'renew supplier',
    'Sign before legal review finishes?', 'Should we execute a new agreement?', 'Commit to terms while counsel is away?'),
  type('rollback', 'roll back|rollback|revert the deployment', 'rollback revert deployment release', 'launch restore',
    'Should we return to the previous software version after errors?', 'Undo a release before diagnosing a regression?', 'Revert a faulty deployment or keep investigating?'),
  type('launch', 'deploy the release|launch the update', 'deployment rollout release launch', 'rollback publish',
    'Ship a new build while testing continues?', 'Proceed with the software rollout?', 'Launch an update before approval arrives?'),
  type('restore', 'restore the backup|restore from backup', 'backup restore recovery', 'rollback delete',
    'Recover files from an older snapshot?', 'Restore the database despite possible data loss?', 'Load yesterday’s backup after corruption?'),
  type('delete', 'delete the records|purge records', 'deletion purge retention', 'restore revoke',
    'Remove records after the retention period?', 'Permanently erase old data despite a hold?', 'Purge the archive now or wait?'),
  type('grant', 'grant access|enable access', 'access permission provisioning', 'revoke hire',
    'Allow entry to a restricted system before clearance?', 'Give a contractor elevated permissions?', 'Enable account access without signoff?'),
  type('revoke', 'revoke access|disable the account', 'revocation access suspension', 'grant delete',
    'Block a suspicious account immediately?', 'Remove system privileges before offboarding?', 'Should we suspend an active login?'),
  type('hire', 'job offer|offer the role', 'offer hiring candidate', 'grant shift',
    'Extend an employment offer before references arrive?', 'Should we hire the finalist now?', 'Offer a position before budget approval?'),
  type('shift', 'cover the shift|shift swap', 'shift staffing roster', 'leave hire',
    'Reassign evening coverage while short staffed?', 'Should we trade work shifts?', 'Move a worker to fill a rota gap?'),
  type('leave', 'approve leave|holiday request', 'leave vacation absence', 'shift hire',
    'Allow time off when cover is limited?', 'Should we grant a vacation request?', 'Approve an absence during peak hours?'),
  type('publish', 'publish the campaign|publish the claim', 'campaign publication wording', 'launch sign',
    'Publish marketing copy before review?', 'Run an advertisement without approval?', 'Release a public claim while facts are uncertain?'),
  type('book', 'book the venue|reserve the venue', 'venue booking deposit', 'cancel pay',
    'Reserve a hall before attendance is known?', 'Commit to an event location with a nonrefundable fee?', 'Book a room while capacity is uncertain?'),
];
export type Intent = typeof catalog[number];
const vocabulary = new Set(catalog.flatMap(row => row.terms));
export function clause(ids: readonly string[]) {
  if (!Array.isArray(ids) || ids.length > 5 || new Set(ids).size !== ids.length ||
      ids.some(id => !vocabulary.has(id) || !/^[a-z]+$/.test(id))) throw Error('Invalid term IDs');
  return ids.length ? '(' + ids.map(id => 'summary ~ "' + id + '"').join(' OR ') + ')' : '';
}
export function termsFor(row: Intent, words: ReadonlySet<string>) {
  if (!catalog.includes(row)) throw Error('Unknown decision');
  const anchors = row.terms.filter(word => words.has(word)).slice(0, 2);
  return [...anchors, ...row.terms.filter(word => !words.has(word)).slice(0, 3)];
}
