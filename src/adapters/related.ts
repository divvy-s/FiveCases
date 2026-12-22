import { sanitized } from '../domain/adf';
import { projectEarly } from '../domain/compiler';
import { arrange, exception } from '../domain/contrast';
import { choose } from './choose';
import { fail, type Actor, type Budget, type Origin } from '../runtime';
import { fingerprint, hash, stable } from './digest';
import * as jira from './jira';
import { create } from './sessions';
import { check } from './sources';

async function readOrigin(origin: Origin, budget: Budget) {
  const hit = await budget.wait(() => jira.origin(origin.id));
  if (!hit || hit.id !== origin.id || hit.projectId !== origin.projectId ||
      hit.fields.resolution !== null) fail('UNAVAILABLE');
  const type = hit.type === undefined ? await budget.wait(() => jira.lookup(origin.projectId)) : hit.type;
  if (type !== 'business' && type !== 'software') fail('UNAVAILABLE');
  const { summary, status, updated } = hit.fields;
  if (typeof summary !== 'string' || !summary.trim() || summary.length > 512) fail('UNAVAILABLE');
  const hint = sanitized(summary);
  const digest = hash(['hybrid-v1:751bff37:62564aad', origin.id, origin.projectId, type, updated, stable(status),
    Object.hasOwn(hit.fields, 'security'), hint ? summary : null]);
  return { type, hint, digest } as const;
}

export async function recheckOrigin(origin: Origin, digest: unknown, budget: Budget) {
  const fresh = await readOrigin(origin, budget);
  if (!fresh.hint || fresh.digest !== digest) fail('UNAVAILABLE');
}

export async function related(actor: Actor, budget: Budget) {
  const { origin } = actor;
  if (!origin) fail('UNAVAILABLE');
  const { hint, type, digest } = await readOrigin(origin, budget);
  if (!hint) fail('NO_MATCH');
  const { inputs, pool, selected } = await choose(hint, { ...origin, type }, budget);
  if (!selected) fail('EMPTY');
  const reference = (item: typeof pool[number]) => {
    const input = inputs.find(row => row.issue.id === item.issueId);
    if (!input || item.issueId === origin.id || item.projectId !== origin.projectId) fail('UNAVAILABLE');
    return { id: item.issueId, projectId: item.projectId, digest: fingerprint(input, item) };
  };
  const ref = reference(selected);
  const { cases, paired } = arrange([selected, ...pool.filter(item => item !== selected)], false);
  const second = paired ? cases[1] : undefined;
  const rule = second && exception(selected, second);
  const refs = second && rule ? [ref, reference(second)] : [ref];
  const { item } = await check('jira', ref, budget);
  await recheckOrigin(origin, digest, budget);
  const session = await create(actor, budget, 'jira', refs, !!rule, rule?.conditions, digest);
  return { ...session, case: projectEarly(item, 0) };
}
