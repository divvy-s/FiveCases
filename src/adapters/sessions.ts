import { randomUUID } from 'node:crypto';
import { kvs } from '@forge/kvs';
import type { Condition, Discovery, OpenRequest, RevealRequest, Source } from '../../shared/contract';
import { compilerVersion } from '../domain/pause';
import { numericId, object } from '../domain/values';
import { exact } from '../requests';
import { fail, type Actor, type Budget } from '../runtime';
import { hash } from './digest';

const schema = 1;
const lifetime = 30 * 60 * 1000;
const digest = /^[a-f0-9]{64}$/;
export type Reference = Readonly<{ id: string; projectId?: string; digest: string }>;

function validReference(value: unknown, source: Source): value is Reference {
  return exact(value, source === 'jira' ? ['id', 'projectId', 'digest'] : ['id', 'digest']) &&
    numericId(value.id) && (source === 'sample' || numericId(value.projectId)) &&
    typeof value.digest === 'string' && digest.test(value.digest);
}

function binding(actor: Actor, sessionId: string) {
  const { origin } = actor;
  return hash([schema, actor.installation, actor.cloud, actor.account, sessionId,
    ...(origin ? [origin.module, origin.id, origin.projectId] : [])]);
}

export function active(expiresAt: number) {
  if (Date.now() >= expiresAt) fail('EXPIRED');
}

export async function create(actor: Actor, budget: Budget, source: Source, refs: Reference[], paired: boolean,
    conditions?: readonly Condition[], originDigest?: string) {
  // The action still starts a single case. The reserve is opt-in after review.
  const count = actor.origin ? 1 : refs.length;
  if (count !== 1 && count !== 2 && count !== 3 && count !== 4 && count !== 5) fail('EMPTY');
  const sessionId = randomUUID();
  const createdAt = Date.now();
  const expiresAt = createdAt + lifetime;
  const row = { schema, compilerVersion, source, createdAt, expiresAt, refs, ...(paired ? { paired } : {}),
    ...(conditions ? { conditions } : {}), ...(originDigest ? { originDigest } : {}) };
  await budget.wait(() => kvs.set('fc:s:' + binding(actor, sessionId), row, {
    keyPolicy: 'FAIL_IF_EXISTS', ttl: { unit: 'MINUTES', value: 30 },
  }));
  active(expiresAt);
  return { sessionId, source, count, expiresAt: new Date(expiresAt).toISOString() } satisfies Omit<Discovery, 'case'>;
}

export async function load(actor: Actor, budget: Budget, { sessionId, index }: OpenRequest) {
  const suffix = binding(actor, sessionId);
  const row = await budget.wait(() => kvs.get<unknown>('fc:s:' + suffix));
  if (!object(row)) fail('UNAVAILABLE');
  if (row.schema !== schema || row.compilerVersion !== compilerVersion) fail('EXPIRED');
  const paired = row.paired === true;
  const conditions = row.conditions;
  if (conditions !== undefined && (!paired || !Array.isArray(conditions) || conditions.length < 1 ||
      conditions.length > 2 || new Set(conditions).size !== conditions.length ||
      !conditions.every((value: unknown) => value === 'blank' || value === 'cutoff'))) fail('UNAVAILABLE');
  if (!exact(row, ['schema', 'compilerVersion', 'source', 'createdAt', 'expiresAt', 'refs',
      ...(paired ? ['paired'] : []), ...(conditions ? ['conditions'] : []),
      ...(actor.origin ? ['originDigest'] : [])])) fail('UNAVAILABLE');
  const { source, createdAt, expiresAt, refs } = row;
  if ((source !== 'jira' && source !== 'sample') ||
      typeof createdAt !== 'number' || !Number.isSafeInteger(createdAt) || createdAt > Date.now() ||
      typeof expiresAt !== 'number' || expiresAt !== createdAt + lifetime ||
      !Array.isArray(refs) || refs.length < 1 || refs.length > 5 ||
      !refs.every((ref: unknown) => validReference(ref, source))) fail('UNAVAILABLE');
  active(expiresAt);
  const ref: unknown = refs[index];
  if (!validReference(ref, source)) fail('INVALID');
  const base = 'fc:r:' + suffix + ':';
  const originDigest = row.originDigest;
  const first: unknown = refs[0], second: unknown = refs[1];
  if (!validReference(first, source) || (paired && (!validReference(second, source) ||
      first.id === second.id || first.projectId !== second.projectId))) fail('UNAVAILABLE');
  if (actor.origin && (typeof originDigest !== 'string' || !digest.test(originDigest) ||
      source !== 'jira' || paired !== !!conditions || refs.length !== (paired ? 2 : 1) ||
      refs.some(row => row.id === actor.origin?.id || row.projectId !== actor.origin?.projectId))) fail('UNAVAILABLE');
  const rules: readonly Condition[] | undefined = conditions;
  return { source, ref, expiresAt, receipt: base + index, originDigest, rules, first,
    pair: paired && index === 1 ? { opening: 'fc:o:' + suffix, firstReceipt: base + '0' } : undefined } as const;
}

export async function hasReceipt(budget: Budget, key: string) {
  // A failed comparison lookup must not prevent a separately authorized reveal.
  const value = await budget.wait(() => kvs.get<unknown>(key).catch(() => undefined));
  // Only commit writes to this actor, installation, session and slot-specific key.
  return typeof value === 'string' && digest.test(value);
}

// Rounding down can expire an earlier receipt in the session's final fraction
// of a second. A competing in-flight request must still have a whole second
// remaining when its write (or conflict read) finishes.
function receiptSeconds(expiresAt: number) {
  const seconds = Math.floor((expiresAt - Date.now()) / 1000);
  if (seconds < 1) fail('EXPIRED');
  return seconds;
}

export async function commit(budget: Budget, key: string, expiresAt: number, choice: RevealRequest) {
  const value = hash([key, choice.move, choice.pin, choice.stance]);
  await writeOnce(budget, key, expiresAt, value);
}

async function writeOnce(budget: Budget, key: string, expiresAt: number, value: string) {
  const seconds = receiptSeconds(expiresAt);
  try {
    await budget.wait(() => kvs.set(key, value, {
      keyPolicy: 'FAIL_IF_EXISTS', ttl: { unit: 'SECONDS', value: seconds },
    }));
  } catch {
    // The write may have committed even if the acknowledgement was lost.
    receiptSeconds(expiresAt);
    const winner = await budget.wait(() => kvs.get<unknown>(key));
    receiptSeconds(expiresAt);
    if (typeof winner !== 'string' || !digest.test(winner)) fail('RETRY');
    if (winner !== value) fail('CONFLICT');
  }
  receiptSeconds(expiresAt);
}

// A paired slot can be entered once, either as an ordinary case or with
// one specific condition. A skip or direct reveal cannot be upgraded later.
type Entry = Condition | 'ordinary' | 'solo';

export async function enter(budget: Budget, key: string, expiresAt: number, entry: Entry, receipt: string) {
  // Sessions opened before the entry gate may already have a second receipt.
  if (entry !== 'solo' && (await budget.wait(() => kvs.get<unknown>(receipt))) !== undefined) fail('CONFLICT');
  return writeOnce(budget, key, expiresAt, hash([key, entry]));
}

export async function entered(budget: Budget, key: string): Promise<Entry | undefined> {
  const value = await budget.wait(() => kvs.get<unknown>(key));
  if (value === undefined) return;
  for (const entry of ['blank', 'cutoff', 'ordinary', 'solo'] as const) {
    if (value === hash([key, entry])) return entry;
  }
  fail('UNAVAILABLE');
}
