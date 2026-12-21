import { sanitized } from '../domain/adf';
import { compile, projectEarly } from '../domain/compiler';
import { arrange, exception } from '../domain/contrast';
import { bestRelated, topic } from '../domain/related';
import { fail, type Actor, type Budget, type Origin } from '../runtime';
import { fingerprint, hash, stable } from './digest';
import { scan } from './discovery';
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
  const hint = typeof summary === 'string' && summary.length <= 512 ? sanitized(summary) : undefined;
  const digest = hash([origin.id, origin.projectId, type, updated, stable(status),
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
  const target = hint && topic(hint);
  if (!target) fail('EMPTY');
  const inputs = await scan('recent', budget, undefined, { ...origin, type });
  const pool = inputs.map(compile).filter(item => item !== undefined);
  const selected = bestRelated(target, pool);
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
