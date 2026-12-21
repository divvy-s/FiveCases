import { makeResolver } from '@forge/resolver';
import { related, recheckOrigin } from './adapters/related';
import type { CaseMethods, Condition, OpenRequest, Pin } from '../shared/contract';
import { active, commit, create, enter, entered, hasReceipt, load } from './adapters/sessions';
import { check, references } from './adapters/sources';
import { projectEarly, projectLater } from './domain/compiler';
import { exception } from './domain/contrast';
import { challenge, discovery, exact, opening, submission } from './requests';
import { fail, run, type Actor, type Budget } from './runtime';

async function replay(actor: Actor, budget: Budget, request: OpenRequest,
    operation: 'open' | 'return' | { pin: Pin } | { condition: Condition }) {
  const { expiresAt, receipt, pair, source, ref, originDigest, rules, first } = await load(actor, budget, request);
  const selected = typeof operation === 'object' && 'condition' in operation ? operation.condition : undefined;
  if (selected && (!pair || !rules?.includes(selected))) fail('INVALID');
  if (actor.origin && request.index === 1 && operation === 'open') fail('UNAVAILABLE');

  const completed = pair && await hasReceipt(budget, pair.firstReceipt);
  const previous = pair && await entered(budget, pair.opening);
  const condition = selected ?? (previous === 'blank' || previous === 'cutoff' ? previous : undefined);
  if (pair && actor.origin && !condition) fail('UNAVAILABLE');
  if (condition && (!completed || !rules?.includes(condition))) fail('UNAVAILABLE');
  if (selected && previous && selected !== previous) fail('CONFLICT');
  if (operation === 'open' && condition) fail('CONFLICT');

  if (actor.origin) await recheckOrigin(actor.origin, originDigest, budget);
  const { item, key } = await check(source, ref, budget);
  if (typeof operation === 'object' && 'pin' in operation &&
      !projectEarly(item, request.index).evidence.some(row => row.id === operation.pin)) fail('INVALID');
  let difference: readonly [string, string] | undefined;
  if (condition) {
    const original = await check(source, first, budget);
    const match = exception(original.item, item);
    if (!match?.conditions.includes(condition)) fail('UNAVAILABLE');
    difference = match.difference;
  }
  if (pair && !previous) {
    const mode = selected ?? (operation === 'open' && completed ? 'ordinary' : 'solo');
    await enter(budget, pair.opening, expiresAt, mode, receipt);
  }
  active(expiresAt);
  return { item, key, expiresAt, receipt, rules, difference,
    compareWithFirst: !!completed && !!previous && previous !== 'solo' };
}

export const handler = makeResolver<CaseMethods>({
  discoverRelated: ({ context, payload }) => run(context, async (actor, budget) => {
    if (!exact(payload, [])) fail('INVALID');
    return related(actor, budget);
  }),
  checkRelated: ({ context, payload }) => run(context, async (actor, budget) => {
    if (!actor.origin) fail('UNAVAILABLE');
    const { receipt, expiresAt } = await replay(actor, budget, opening(payload), 'return');
    if (!await hasReceipt(budget, receipt)) fail('UNAVAILABLE');
    active(expiresAt);
    return { verified: true } as const;
  }),
  discover: ({ context, payload }) => run(context, async (actor, budget) => {
    if (actor.origin) fail('INVALID');
    const request = discovery(payload);
    const { refs, paired, conditions } = await references(request, budget);
    const first = refs[0];
    if (!first) fail('EMPTY');
    const { item } = await check(request.source, first, budget);
    const session = await create(actor, budget, request.source, refs, paired, conditions);
    return { ...session, case: projectEarly(item, 0) };
  }),
  open: ({ context, payload }) => run(context, async (actor, budget) => {
    const request = opening(payload);
    const { item } = await replay(actor, budget, request, 'open');
    return { case: projectEarly(item, request.index) };
  }),
  challenge: ({ context, payload }) => run(context, async (actor, budget) => {
    const { sessionId, condition } = challenge(payload);
    const { item } = await replay(actor, budget, { sessionId, index: 1 }, { condition });
    return { case: projectEarly(item, 1) };
  }),
  reveal: ({ context, payload }) => run(context, async (actor, budget) => {
    const request = submission(payload);
    const { item, key, expiresAt, receipt, rules, compareWithFirst, difference } =
      await replay(actor, budget, request, { pin: request.pin });
    await commit(budget, receipt, expiresAt, request);
    return { ...projectLater(item, request.index, actor.origin ? undefined : key), compareWithFirst,
      ...(request.index === 0 && rules ? { conditions: rules } : {}),
      ...(compareWithFirst && difference ? { difference } : {}) };
  }),
});
