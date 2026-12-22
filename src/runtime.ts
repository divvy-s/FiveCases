import { getAppContext } from '@forge/api';
import type { Result } from '../shared/contract';
import { numericId, object } from './domain/values';

type Failure = Extract<Result<never>, { ok: false }>;

export class Stop {
  constructor(readonly failure: Failure) {}
}

export function fail(code: Failure['code']): never {
  throw new Stop({ ok: false, code });
}

export function consent(error: unknown) {
  return error instanceof Error && error.name === 'NEEDS_AUTHENTICATION_ERR';
}

export type Origin = Readonly<{ module: 'practice-decision'; id: string; projectId: string }>;
export type Actor = Readonly<{ account: string; installation: string; cloud: string | null; origin?: Origin }>;

function identity(context: unknown): Actor {
  if (!object(context) || typeof context.accountId !== 'string' || !context.accountId.trim()) fail('AUTH');
  const app = getAppContext();
  const installation = app.installationAri.installationId;
  if (typeof installation !== 'string' || !installation.trim()) fail('AUTH');
  const cloud = context.cloudId ?? null;
  if (cloud !== null && (typeof cloud !== 'string' || !cloud.trim())) fail('AUTH');
  const actor = { account: context.accountId, installation, cloud };
  const module = 'practice-decision';
  const ext = context.extension;
  if (context.moduleKey === module || app.moduleKey === module || (object(ext) && ext.type === 'jira:issueAction')) {
    if (context.moduleKey !== module || app.moduleKey !== module || !object(ext) ||
        ext.type !== 'jira:issueAction' || !object(ext.issue) || !numericId(ext.issue.id) ||
        !object(ext.project) || !numericId(ext.project.id)) fail('UNAVAILABLE');
    return { ...actor, origin: { module, id: ext.issue.id, projectId: ext.project.id } };
  }
  return actor;
}

export class Budget {
  private readonly start = Date.now();
  private readonly end = this.start + 18_000;
  readonly scanEnd = this.start + 10_000;

  private coldOverrun = 0;
  readonly coldStartLimit = 10_000;

  // Only verified model startup may use more than the usual two seconds.
  // Leave at least four seconds for fresh checks and session creation.
  get selectionEnd() {
    return Math.min(this.scanEnd - 2000 + this.coldOverrun, this.end - 4000);
  }

  accountColdStart(elapsed: number) {
    if (!Number.isFinite(elapsed) || elapsed < 0 || elapsed > this.coldStartLimit) fail('RETRY');
    this.coldOverrun = Math.max(0, Math.floor(elapsed) - 2000);
  }

  check() {
    if (Date.now() >= this.end) fail('RETRY');
  }

  async wait<T>(work: () => Promise<T>, until = this.end): Promise<T> {
    const remaining = until - Date.now();
    if (remaining <= 0) fail('RETRY');
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Stop({ ok: false, code: 'RETRY' })), remaining);
    });
    try {
      const value = await Promise.race([work(), timeout]);
      if (Date.now() >= until) fail('RETRY');
      return value;
    } finally {
      clearTimeout(timer);
    }
  }
}

export async function run<T>(context: unknown, work: (actor: Actor, budget: Budget) => Promise<T>): Promise<Result<T>> {
  try {
    const budget = new Budget();
    const value = await work(identity(context), budget);
    budget.check();
    return { ok: true, value };
  } catch (error) {
    if (consent(error)) throw error;
    return error instanceof Stop ? error.failure : { ok: false, code: 'RETRY' };
  }
}
