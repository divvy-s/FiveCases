import { thread } from '../minilm/cases.mjs';

export const paraphrase = 'Should we undo the update after crashes in the newest build?';
export const rollback = 'Should we go back to the previous build after the update started causing crashes?';
export const release = ['Rollback candidate',
  'After crashes in the newest build, should we roll back the release or wait for a patch?',
  'We rolled back the release.'];
export const payment = 'Should we pay the supplier before the goods arrive while delivery verification is pending?';
export const method = ['Supplier payment method',
  'Should we pay the supplier by wire or wait for a cheque from accounting? Delivery of the new cheque book is pending.',
  'We sent the supplier payment by wire.'];
export const timing = ['Invoice review',
  'Should we pay the vendor before goods arrive or wait until the warehouse verifies receipt?',
  'We released the vendor payment.'];
export const logo = ['Invoice printing',
  'Should we print the new logo on the invoice before the supplier issues approval or wait for final artwork?',
  'We printed the logo on the invoice.'];
export const charge = ['Refund or dispute',
  'Should we investigate a disputed charge before contacting the customer or wait for the bank?',
  'We reversed the charge.'];
export const refund = ['Refund pending',
  'Should we issue a refund to the customer before inspection or wait for warehouse verification?',
  'We issued the refund.'];
export const parcel = 'The customer requests a replacement parcel after a pickup scan before the dispatch cutoff';
export const crowded = (rank, title = release[0]) => {
  const queue = [
    ['Invoice review', ...logo.slice(1)],
    ['Client errors after patch', 'The patch crashes on older phones. Should we launch a hotfix or wait for customer reports?', 'We deployed the build.'],
    ['Crash investigation', 'Should we disable the customer account before investigating the crash or wait for permission?', 'We disabled the account.'],
    ['New version testing', 'Should we deploy the build before the testers finish or wait for the last customer check?', 'We deployed the build.'],
    ['Update alert', 'Should we send another parcel to the customer before checking the tracking update or wait?', 'We sent the replacement parcel.'],
  ];
  const stories = Array.from({ length: 26 }, (_, i) => queue[i % queue.length]);
  stories[rank - 1] = [title,
    'The latest build crashes on startup. Can we undo the update with a rollback of the release or wait for a patch?',
    release[2]];
  return stories;
};
export function setup(api, origin, stories, latency = 0) {
  const host = api.site(stories.map(([, ...rows]) => thread(rows)), latency);
  host.origin.fields.summary = origin;
  host.titles = stories.map(row => row[0]);
  host.pool.forEach(({ issue }, index) => {
    issue.fields.updated = new Date(Date.UTC(2026, 11, 21) - index * 60000).toISOString();
  });
  return host;
}
export function parcelPair(api) {
  return api.samples.slice(0, 2).map(sample => ['Replacement shipment',
    ...sample.page.comments.map(c => c.body.content[0].content[0].text)]);
}
export function call(api, h, arm = 'SS', key = 'discoverRelated', payload = {}, fault) {
  return api.run(h, arm, () => api.invoke(key, payload, !h.standalone), fault);
}
