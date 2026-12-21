import type { Condition, Lens } from '../../shared/contract';
import type { Entry } from './normalize';
import { compareIds } from './values';

// This boundary deliberately has no access to the continuation.
type Prefix = {
  issueId: string;
  projectId: string;
  lens: Lens;
  early: readonly Entry[];
  score: number;
};

const families = {
  repeat: ['pickup scan', 'label voided'],
  permission: ['approval pending', 'approval granted'],
  scope: ['one region', 'all regions'],
} as const;
const markers = new RegExp('\\b(' + Object.values(families).flat().join('|') + ')\\b', 'g');
const stop = new Set('that this those these have been were from into with about before after their they there then them when what where which would should could will does your please still only also just'.split(' '));
const negation = /\b(?:not|never|without|no|neither|nor|cannot|hardly)\b/;

function describe(item: Prefix) {
  const lines = item.early.map(row => row.text.toLowerCase().replace(/n['’]t\b/g, ' not'));
  const text = lines.join(' ');
  const words = new Set((text.match(/\p{L}{4,}/gu) ?? []).filter(word => !stop.has(word)));
  // Short words and numbers don't count toward overlap but can change the decision.
  const qualifiers = text.match(/\b(?:\d+|no|not|never|without|neither|nor|cannot|one|two|three|all)\b/g);
  return { item, words, qualifiers: qualifiers?.join(' '), marker: marker(item.lens, lines) };
}

function marker(lens: Lens, lines: string[]) {
  if (lens === 'general') return;
  const phrases = families[lens];
  let side: number | undefined;
  for (const line of lines) {
    for (const sentence of line.match(/[^.!?]+[.!?]?/g) ?? []) {
      for (const match of sentence.matchAll(markers)) {
        const next = phrases.findIndex(phrase => phrase === match[0]);
        const before = sentence.slice(0, match.index).match(/[\p{L}\p{N}]+/gu) ?? [];
        const after = sentence.slice(match.index + match[0].length);
        if (next < 0 || (side !== undefined && side !== next) ||
            sentence.endsWith('?') || negation.test(before.slice(-4).join(' ')) ||
            /\b(?:if|whether|unless|might|maybe)\b/.test(sentence) ||
            /^\s+(?:(?:is|was|has|had|does|did|could|would)\s+)?(?:not|never|missing|absent|unconfirmed)\b/.test(after)) return;
        side = next;
      }
    }
  }
  return side;
}

type Description = ReturnType<typeof describe>;

function overlap(a: Description, b: Description) {
  let shared = 0;
  for (const word of a.words) if (b.words.has(word)) shared++;
  const union = a.words.size + b.words.size - shared;
  return { shared, ratio: union ? shared / union : 0 };
}

function opposed(a: Description, b: Description) {
  return a.item.lens === b.item.lens && a.marker !== undefined && b.marker !== undefined && a.marker !== b.marker;
}

// Accept whole statements only. An extra qualifier, question about the scan,
// second report or correction makes the carrier state too uncertain to use.
const request = /^(?:a|the) customer (?:wants|requests|needs) a replacement(?: parcel)?( before (?:the )?(?:[1-9]|1[0-2])(?::[0-5]\d)? ?[ap]m (?:dispatch )?cutoff)?\.$/;
const dashboard = /^the (?:order is missing from the dispatch dashboard|dispatch dashboard is blank)\.$/;
const carrier = /^(?:the )?carrier (?:shows|reports|lists) (?:a )?(pickup scan|label voided) for the original parcel(, but the (?:dispatch )?dashboard is blank)?\.$/;
const decision = /^(?:should|can) we (?:release|send|ship) (?:a|the) replacement(?: now)?\?$/;

function dispatch({ early, lens }: Prefix) {
  if (lens !== 'repeat') return;
  let requested = false, cutoff = false, blank = false, asked = false, dashboardSeen = false;
  let cue: string | undefined;
  for (const row of early) {
    for (const sentence of row.text.toLowerCase().split(/(?<=[.?])\s+/)) {
      const order = request.exec(sentence);
      const report = carrier.exec(sentence);
      if (order && !requested) {
        requested = true;
        cutoff = !!order[1];
      } else if (dashboard.test(sentence) && !dashboardSeen) {
        dashboardSeen = true;
        blank ||= sentence.endsWith('is blank.');
      } else if (report && !cue) {
        cue = report[1];
        blank ||= !!report[2];
      } else if (decision.test(sentence) && !asked) {
        asked = true;
      } else return;
    }
  }
  if (requested && cue) return { cue, cutoff, blank };
}

export function exception(first: Prefix, second: Prefix) {
  if (first.projectId !== second.projectId || first.issueId === second.issueId) return;
  const left = dispatch(first), right = dispatch(second);
  if (!left || !right || left.cue === right.cue) return;
  const a = describe(first), b = describe(second);
  const { shared, ratio } = overlap(a, b);
  if (!opposed(a, b) || shared < 2 || ratio < 0.20 || ratio > 0.90) return;
  const conditions: Condition[] = [];
  if (left.blank && right.blank) conditions.push('blank');
  if (left.cutoff && right.cutoff) conditions.push('cutoff');
  if (conditions.length) return { conditions, difference: [left.cue, right.cue] as const };
}

function preferred(a: Prefix, b: Prefix) {
  return a.score > b.score || (a.score === b.score && compareIds(a.issueId, b.issueId) < 0);
}

export function arrange<T extends Prefix>(ranked: readonly T[], fixedOrder: boolean) {
  const first = ranked[0];
  if (!first) return { cases: [], paired: false };
  const top = describe(first);
  let best: T | undefined;
  let hasRule = false;
  let maximum = 0;
  const rest: T[] = [];
  for (const item of ranked.slice(1)) {
    const other = describe(item);
    const { shared, ratio } = overlap(top, other);
    const opposite = opposed(top, other);
    if (!fixedOrder && ratio > 0.90 && !opposite && top.qualifiers === other.qualifiers) continue;
    rest.push(item);
    if (!opposite || item.projectId !== first.projectId || shared < 2 || ratio < 0.20) continue;
    const supportsRule = !!exception(first, item);
    if (hasRule && !supportsRule) continue;
    if (!best || (supportsRule && !hasRule) || ratio > maximum || (ratio === maximum && preferred(item, best))) {
      best = item;
      hasRule = supportsRule;
      maximum = ratio;
    }
  }
  if (best && !fixedOrder) {
    rest.splice(rest.indexOf(best), 1);
    rest.unshift(best);
  }
  return { cases: [first, ...rest.slice(0, 4)], paired: !!best && rest[0] === best };
}
