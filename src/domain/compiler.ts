import type { EarlyCase, LateId, Pin, Reveal, Source } from '../../shared/contract';
import { evidenceKey, normalize, type Entry, type Thread } from './normalize';
import { continuation, firstPause } from './pause';
import { compareIds } from './values';
import { arrange } from './contrast';

export function compile(input: Thread) {
  const thread = normalize(input);
  if (!thread) return;
  const pause = firstPause(thread.entries);
  if (!pause) return;
  const record = continuation(thread.entries, pause.cutoff);
  if (!record) return;
  return { issueId: thread.issueId, projectId: thread.projectId, ...pause, ...record };
}

type Candidate = NonNullable<ReturnType<typeof compile>>;

function prefixKey({ early }: Candidate) {
  // Ignore articles and greetings, but keep token order and every changed content word.
  return evidenceKey(early.map(row => row.text).join(' '))
    .replace(/\b(?:a|an|the)\s+/g, '').replace(/\s+/g, ' ').trim();
}

export function selectSet(inputs: readonly Thread[], source: Source) {
  const eligible = inputs.map(compile).filter(item => item !== undefined);
  if (source === 'jira') {
    eligible.sort((a, b) => b.score - a.score || compareIds(a.issueId, b.issueId));
  }
  const ids = new Set<string>(), prefixes = new Set<string>();
  const selected: Candidate[] = [];
  for (const item of eligible) {
    const prefix = prefixKey(item);
    if (ids.has(item.issueId) || prefixes.has(prefix)) continue;
    ids.add(item.issueId);
    prefixes.add(prefix);
    selected.push(item);
  }
  return arrange(selected, source === 'sample');
}

export function selectCases(inputs: readonly Thread[], source: Source): Candidate[] {
  return selectSet(inputs, source).cases;
}

function rows<Id extends Pin | LateId>(entries: readonly Entry[], ids: readonly Id[]) {
  return Object.freeze(entries.map(({ time, text }, i) =>
    Object.freeze({ id: ids[i]!, at: new Date(time).toISOString(), text })));
}

export function projectEarly({ early, cutoff }: Candidate, index: number): EarlyCase {
  return Object.freeze({
    index, cutoff: new Date(cutoff).toISOString(),
    evidence: rows(early, ['E1', 'E2', 'E3']),
  });
}

// Only the authorized live reveal path supplies a freshly checked key.
export function projectLater({ later, lens, omitted }: Candidate, index: number, issueKey?: string): Reveal {
  if (issueKey !== undefined && !/^[A-Z][A-Z0-9_]*-[1-9]\d*$/.test(issueKey)) {
    throw new Error('Invalid issue key');
  }
  return Object.freeze({
    index, lens, omitted, compareWithFirst: false,
    later: rows(later, ['L1', 'L2', 'L3']),
    ...(issueKey === undefined ? {} : { issueKey }),
  });
}
