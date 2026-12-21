import { decisionSignals } from './signals';
import type { Entry } from './normalize';

export const compilerVersion = 2;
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

const observation = /\b(checked|found|sent|released|received|arrived|rejected|approved|paused|cancelled|failed|reported|confirmed|escalated|retried|restored|observed)\b/i;
// Additional past actions need a subject. Reject attributive uses like "the disabled account".
const action = /\b(rolled back|issued|assigned|extended|booked|delivered|returned|called|printed|removed|deployed|postponed|rescheduled|refunded|disabled|reversed|switched|shipped|ordered|used(?= (?:a|an|the) .{1,50} for ))\b/i;
const filler = /^(i|we|they|them|he|she|us|me|you|it|its|this|that|these|those|there|here|all|a|an|the|of|to|from|by|for|with|on|in|at|and|but|as|was|were|has|have|had|is|are|been|now|then|already|just|also|again|not|so|did|do)$/i;

const hypothetical = /\?|\b(if|whether|would|could|should|might|may|will|unless|expects?|expected to|plans? to|going to|please|wants?|needs?)\b/i;

function reportsEvent({ text }: Entry) {
  return text.split(/(?<=[.?!])/).some(sentence => {
    if (hypothetical.test(sentence)) return false;
    const verb = action.exec(sentence);
    if (!observation.test(sentence)) {
      if (!verb || !/\b(?!a |an |the |our |this |that )[\w-]+ $/i.test(sentence.slice(0, verb.index))) return false;
    }
    // An action and pronouns alone cannot restore a missing referent.
    const words = sentence.replace(action, ' ').replace(/\[[^\]]*\]/g, '').match(/[\p{L}\p{N}]+/gu);
    return words?.some(word => !observation.test(word) && !filler.test(word));
  });
}

export function continuation(entries: readonly Entry[], cutoff: number) {
  const future = entries.filter(row => row.time > cutoff);
  const omitted = future.length > 3;
  const later = omitted ? [future[0]!, future[1]!, future.at(-1)!] : future;
  if (later.some(reportsEvent)) return { later, omitted };
}
