import { payment, timing, logo, parcel, parcelPair } from '../matching/controls.mjs';

const places = 'Harbor Forest River Hill City Lake Market Grove Island Valley Ridge Park Meadow Quay Orchard'.split(' ');
const topics = [
  'Invoice template for the returns desk', 'Payment notification routing', 'Supplier directory cleanup',
  'Invoice address format', 'Invoice export for tax filing', 'Supplier portal login alerts',
  'Payment status badge color', 'Invoice printing for mailroom', 'Payment archive retention',
  'Invoice backup schedule', 'Payment gateway maintenance', 'Invoice for damaged packing materials',
  'Supplier newsletter design', 'Payment receipt translation', 'Invoice footer changes',
  'Supplier name on credit note', 'Payment terminal repair', 'Invoice field for purchase order',
  'Invoice email address changes', 'Supplier catalog refresh', 'Invoice logo placement',
];
export const goldTitle = 'Supplier invoice before goods arrive pending delivery verification';
export function billing(rank, title = goldTitle, size = 301) {
  const rows = Array.from({ length: size }, (_, i) =>
    [topics[i % topics.length] + ' at ' + places[Math.floor(i / topics.length)] + ' branch', ...logo.slice(1)]);
  if (rank) rows[rank - 1] = [title, ...timing.slice(1)];
  return { hint: payment, rows, gold: rank ? [String(8000 + rank)] : [] };
}

export function delivery(api, rank) {
  const rows = Array.from({ length: 301 }, () =>
    ['Parcel shipment notification layout for depot printers', ...logo.slice(1)]);
  rows[rank - 1] = ['Customer replacement parcel after pickup scan near dispatch cutoff', ...parcelPair(api)[0].slice(1)];
  return { hint: parcel, rows, gold: [String(8000 + rank)] };
}
