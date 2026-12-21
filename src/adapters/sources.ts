import type { DiscoverRequest, Source } from '../../shared/contract';
import { compile, selectSet } from '../domain/compiler';
import { exception } from '../domain/contrast';
import type { Thread } from '../domain/normalize';
import { samples } from '../fixtures/threads';
import { fail, type Budget } from '../runtime';
import { fingerprint } from './digest';
import { scan } from './discovery';
import * as jira from './jira';
import type { Reference } from './sessions';

export async function references({ source, window }: DiscoverRequest, budget: Budget) {
  const inputs = source === 'sample' ? samples : await scan(window, budget);
  const { cases, paired } = selectSet(inputs, source);
  const refs = cases.map(item => {
    const input = inputs.find(row => row.issue.id === item.issueId);
    if (!input) fail('UNAVAILABLE');
    return {
      id: item.issueId, digest: fingerprint(input, item),
      ...(source === 'jira' ? { projectId: item.projectId } : {}),
    };
  });
  const rule = paired && cases[0] && cases[1] ? exception(cases[0], cases[1]) : undefined;
  return { refs, paired, conditions: rule?.conditions };
}

async function readLive({ id, projectId }: Reference, budget: Budget) {
  const hit = await budget.wait(() => jira.current(id));
  if (!hit || hit.id !== id || hit.projectId !== projectId ||
      typeof hit.key !== 'string' || !/^[A-Z][A-Z0-9_]*-[1-9]\d*$/.test(hit.key)) fail('UNAVAILABLE');
  const type = hit.type === undefined ? await budget.wait(() => jira.lookup(hit.projectId)) : hit.type;
  const issue = jira.resolve(hit, type);
  if (!issue) fail('UNAVAILABLE');
  const page = await budget.wait(() => jira.comments(id));
  return { thread: { issue, page }, key: hit.key };
}

export async function check(source: Source, ref: Reference, budget: Budget) {
  let thread: Thread | undefined;
  let key: string | undefined;
  if (source === 'sample') {
    thread = samples.find(row => row.issue.id === ref.id);
  } else {
    ({ thread, key } = await readLive(ref, budget));
  }
  if (!thread) fail('UNAVAILABLE');
  const item = compile(thread);
  if (!item || fingerprint(thread, item) !== ref.digest) fail('UNAVAILABLE');
  return { item, key };
}
