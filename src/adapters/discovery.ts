import type { DiscoverRequest } from '../../shared/contract';
import { compile } from '../domain/compiler';
import { normalize } from '../domain/normalize';
import { firstPause } from '../domain/pause';
import { instant, numericId, object } from '../domain/values';
import { consent, fail, Stop, type Budget } from '../runtime';
import * as jira from './jira';

type Input = { issue: NonNullable<ReturnType<typeof jira.resolve>>; page: unknown };

// All calls in a batch already started. Keep a fast transport failure from
// hiding a later consent exception or a longer mandatory cooldown.
function checkedPages(batch: PromiseSettledResult<Input>[]) {
  const pages: Input[] = [];
  const failures: unknown[] = [];
  let throttle: Stop | undefined;
  let longest = -1;
  for (const result of batch) {
    if (result.status === 'fulfilled') {
      pages.push(result.value);
      continue;
    }
    const error: unknown = result.reason;
    if (consent(error)) throw error;
    if (error instanceof Stop && error.failure.code === 'RATE_LIMITED') {
      const seconds = error.failure.retryAfterSeconds ?? 0;
      if (seconds > longest) {
        longest = seconds;
        throttle = error;
      }
    }
    failures.push(error);
  }
  if (throttle) throw throttle;
  const auth = failures.find(error => error instanceof Stop && error.failure.code === 'AUTH');
  if (failures.length) throw auth ?? failures[0];
  return pages;
}

// Invocation-local counts for the development harness. Never part of a resolver result.
export function counters() {
  return {
    searches: 0, firstHits: 0, fallbackHits: 0, duplicates: 0, ineligible: 0,
    lookups: 0, scans: 0, denied: 0, invalidPages: 0, shortThreads: 0,
    noPause: 0, pauses: 0, usable: 0,
  };
}

type ProjectSearch = { id: string; projectId: string; type: 'business' | 'software' };

export async function scan(window: DiscoverRequest['window'], budget: Budget, counts = counters(),
    origin?: ProjectSearch, histories?: jira.Issue[]) {
  const seen = new Set<string>();
  const projects = new Map<string, unknown>();
  if (origin) {
    seen.add(origin.id);
    projects.set(origin.projectId, origin.type);
  }
  const inline = new Map<string, unknown>();
  const usable: Input[] = [];
  let withheld = false;
  const deadline = histories ? budget.selectionEnd : budget.scanEnd;
  const timeLeft = () => Date.now() < deadline;
  const read = <T>(work: () => Promise<T>) => budget.wait(work, deadline);

  async function query(mode: Parameters<typeof jira.search>[1]) {
    counts.searches++;
    const hits = await read(() => jira.search(window, mode, origin?.projectId));
    if (mode === 'first') counts.firstHits = hits.length;
    else counts.fallbackHits = hits.length;
    const novel: jira.Issue[] = [];
    for (const raw of hits) {
      const hit = jira.issue(raw);
      if (origin && (!hit || hit.id === origin.id || hit.projectId !== origin.projectId)) continue;
      if (hit && hit.type !== undefined) {
        const { projectId, type } = hit;
        if (projects.has(projectId) && projects.get(projectId) !== type) fail('UNAVAILABLE');
        if (inline.has(projectId) && inline.get(projectId) !== type &&
            (jira.resolve(hit, type) || jira.resolve(hit, inline.get(projectId)))) fail('UNAVAILABLE');
        inline.set(projectId, type);
      }
      if (object(raw) && numericId(raw.id)) {
        if (seen.has(raw.id)) {
          counts.duplicates++;
          continue;
        }
        seen.add(raw.id);
      }
      if (hit) novel.push(hit);
      else counts.ineligible++;
    }
    return novel;
  }

  // A denied item can be skipped, but must never trigger a broader search.
  async function candidate<T>(work: () => Promise<T>) {
    try {
      return await read(work);
    } catch (error) {
      if (!(error instanceof Stop) || error.failure.code !== 'UNAVAILABLE') throw error;
      counts.denied++;
    }
  }

  async function verify(hit: jira.Issue) {
    const { projectId } = hit;
    if (hit.type === undefined && !projects.has(projectId)) {
      if (counts.lookups >= 4) return;
      counts.lookups++;
      const type = await candidate(() => jira.lookup(projectId));
      if (inline.has(projectId) && inline.get(projectId) !== type) fail('UNAVAILABLE');
      projects.set(projectId, type);
    }
    return jira.resolve(hit, hit.type ?? projects.get(projectId));
  }

  function inspect(input: Input) {
    // A newer comment than the search snapshot is evidence of a stale
    // source, not a reason to start a broader search.
    const updated = instant(input.issue.fields.updated);
    if (updated !== undefined && object(input.page) && Array.isArray(input.page.comments) &&
        input.page.comments.length <= 30 && input.page.comments.some((row: unknown) =>
          object(row) && (instant(row.updated) ?? -Infinity) > updated)) fail('UNAVAILABLE');
    if (compile(input)) {
      usable.push(input);
      counts.usable++;
      counts.pauses++;
      return;
    }
    const normalized = normalize(input);
    const pause = normalized && firstPause(normalized.entries);
    if (!normalized) counts.invalidPages++;
    else if (pause) {
      counts.pauses++;
      // A rejected continuation cannot purchase a wider search.
      if (normalized.entries.at(-1)!.time > pause.cutoff) withheld = true;
    }
    else if (normalized.entries.length < 2) counts.shortThreads++;
    else counts.noPause++;
  }

  // Resolve project gates in order, then launch only one batch at a time.
  // No queued work can start after a throttle, timeout or failing batch.
  async function inspectUpTo(queue: jira.Issue[], limit: number) {
    while (queue.length && counts.scans < limit && timeLeft()) {
      const batch: Input['issue'][] = [];
      while (queue.length && batch.length < 3 && counts.scans + batch.length < limit && timeLeft()) {
        const issue = await verify(queue.shift()!);
        if (issue) batch.push(issue);
        else counts.ineligible++;
      }
      if (!timeLeft()) break;
      const pages = await Promise.allSettled(batch.map(async issue => {
        counts.scans++;
        const page = await candidate(() => jira.comments(issue.id));
        return { issue, page };
      }));
      for (const input of checkedPages(pages)) if (input.page !== undefined) inspect(input);
    }
  }

  // The verified origin supplies the one project gate. Even with missing inline
  // types: two origin reads + two lookups, up to three pages, eight scans, three fresh reads.
  if (origin) {
    if (histories) await inspectUpTo(histories, 8);
    else await inspectUpTo(await query('reduced'), 8);
    // Only a complete bounded inspection can establish a no-match.
    if (counts.denied) fail('UNAVAILABLE');
    if (counts.invalidPages || !timeLeft()) fail('RETRY');
    return usable;
  }

  let targeted: jira.Issue[];
  let reduced = false;
  try {
    targeted = await query('first');
  } catch (error) {
    if (!(error instanceof jira.JqlError)) throw error;
    reduced = true;
    targeted = await query('reduced');
  }

  if (window === 'recent' && !reduced) {
    await inspectUpTo(targeted, 4);
    if (!usable.length && !withheld && !counts.denied && timeLeft() && counts.scans < 8) {
      const broad = await query('broad');
      targeted.unshift(...broad);
    }
  }
  await inspectUpTo(targeted, 8);
  if (!usable.length && counts.denied) fail('UNAVAILABLE');
  if (!usable.length && !timeLeft()) fail('RETRY');
  return usable;
}
