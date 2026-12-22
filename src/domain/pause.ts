import { decisionSignals } from './signals';
import type { Entry } from './normalize';

export const compilerVersion = 4;
const recap = /\b(recap|retrospective|for the record|looking back|we learned|should have|next time|was my message|copied (?:the |this )?question|documenting what happened|went out)\b/i;
const decided = /\b(already (?:shipped|paid|published|decided)|decision (?:was|made)|decided to|we (?:chose|agreed to|shipped|published|deployed|paid|refunded|delivered|proceeded))\b/i;
const hindsight = /\b(root cause|in hindsight|post[- ]?mortem|turned out|eventually|we (?:decided|fixed|released|sent|approved|rejected|cancelled|restored)|resolved|resolution was|workaround worked|confirmed successful|final outcome)\b/i;
const completed = /\b(?:(?:was|were|been) (?:released|sent|approved|rejected|cancelled|restored|completed|shipped|published|delivered)|(?:delivery|shipment|parcels?|order|job|batch) (?:has |have )?(?:arrived|failed|succeeded))\b/i;

function revealsOutcome(text: string) {
  // Exclude only the negated auxiliary. A second completed action still vetoes the group.
  const report = text.replace(/(?:\bnot|n['’]t) (?:yet )?been\b/gi, '');
  return recap.test(text) || hindsight.test(text) || decided.test(text) || completed.test(report);
}

// Input is already sorted and deduplicated. Never evaluate a partial time group.
export function firstPause(entries: readonly Entry[]) {
  const early: Entry[] = [];
  let length = 0;
  for (const [i, entry] of entries.entries()) {
    if (early.length === 3 || revealsOutcome(entry.text)) return;
    early.push(entry);
    length += [...entry.text].length;
    if (entries[i + 1]?.time === entry.time || length < 70) continue;
    const signals = decisionSignals(early.map(row => row.text));
    if (!signals) continue;
    const { explicit, implicit, lens, uncertain, specific, contrast } = signals;
    if (!explicit && !(implicit && (early.length >= 2 || length >= 110))) continue;
    const score = (explicit ? 4 : 0) + (early.length >= 2 ? 2 : 0) + (uncertain ? 2 : 0)
      + (specific ? 1 : 0) + (contrast ? 1 : 0);
    return { early, cutoff: entry.time, lens, score };
  }
}

export { continuation } from './continuation';
