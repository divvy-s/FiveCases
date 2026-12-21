import { singleFamily } from './signals';
import { compareIds } from './values';
import type { compile } from './compiler';

type Candidate = NonNullable<ReturnType<typeof compile>>;

// An explicit object vocabulary keeps generic words, names, masked values
// and decision-family triggers from becoming evidence of a match.
const specific = /\b(?:parcel|order|shipment|invoice|payment|refund|charge|contract|quote|deposit|campaign|claim|account|laptop|booking|warehouse|courier|supplier|dashboard|migration|outage|import|export|queue|shift|venue|driver|depot)s?\b/g;

export function topic(text: string) {
  const family = singleFamily(text);
  const objects = new Set(text.toLowerCase().match(specific));
  if (family && objects.size) return { family, objects };
}

export function bestRelated(hint: NonNullable<ReturnType<typeof topic>>, items: Candidate[]) {
  return items.flatMap(item => {
    const early = topic(item.early.map(row => row.text).join('. '));
    if (!early || early.family !== hint.family || item.lens !== hint.family) return [];
    const overlap = [...early.objects].filter(word => hint.objects.has(word)).length;
    return overlap ? [{ item, overlap }] : [];
  }).sort((a, b) => b.overlap - a.overlap || b.item.score - a.item.score ||
    compareIds(a.item.issueId, b.item.issueId))[0]?.item;
}
