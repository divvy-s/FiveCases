import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Choice, Condition, Discovery, DiscoverRequest, EarlyCase, Move, Result, Reveal } from '../../../shared/contract';
import { send, type Failure, type Request } from './bridge';

export const recent = { source: 'jira', window: 'recent' } as const;
export const examples = { source: 'sample', window: 'recent' } as const;
export const older = { source: 'jira', window: 'wide' } as const;

export type Rule = Readonly<{ condition: Condition; move: Move }>;
type Session = Omit<Discovery, 'case'> & {
  related?: boolean;
  first?: Pick<Choice, 'move' | 'pin'>;
  rule?: Rule;
};
export type Call = Omit<Choice, 'stance'> & { reason: string };
type Answer = Call & Pick<Choice, 'stance'> & { check: string };
type Active = { session: Session; early: EarlyCase };
type Waiting = { request: Request; failure?: Failure; retryAt?: number };
type Entry = { stage: 'home' } | { stage: 'error'; code: Failure['code'] };
export type RehearsalMode = 'independent' | 'guided' | 'fictional';
export type Screen =
  | Entry
  | { stage: 'verify'; session: Session; destination: 'apply' | 'close' } & Waiting
  | { stage: 'rehearse'; mode: RehearsalMode; expiresAt: number; back: Entry | RelatedFailure }
  | { stage: 'apply'; session: Session }
  | { stage: 'close' }
  | { stage: 'search'; search: DiscoverRequest } & Waiting
  | { stage: 'open'; session: Session; index: number } & Waiting
  | { stage: 'decide' } & Active
  | { stage: 'reconsider'; call: Call } & Active
  | { stage: 'reveal'; answer: Answer } & Active & Waiting
  | { stage: 'review'; answer: Answer; record: Reveal } & Active
  | { stage: 'finish'; check: string; expiresAt: string };

export const home = { stage: 'home' } as const;
const expired: Screen = { stage: 'error', code: 'EXPIRED' };
const invalid: Screen = { stage: 'error', code: 'INVALID' };

export function findRelated() {
  return { stage: 'search', search: recent, request: { method: 'discoverRelated', input: {} } } as const;
}

type RelatedFailure = ReturnType<typeof findRelated> & { failure: Failure; retryAt?: number };

// Rebuild only the recovery controls. Returning from practice must not restart a lookup.
export function pausedLookup(retryAt?: number): RelatedFailure {
  return retryAt === undefined
    ? { ...findRelated(), failure: { ok: false, code: 'RETRY' } }
    : { ...findRelated(), failure: { ok: false, code: 'RATE_LIMITED' }, retryAt };
}

export function rehearse(mode: RehearsalMode, back: Entry | RelatedFailure = home): Screen {
  return { stage: 'rehearse', mode, back, expiresAt: Date.now() + 30 * 60_000 };
}

export function discover(search: DiscoverRequest): Screen {
  return { stage: 'search', search, request: { method: 'discover', input: search } };
}

export function verify({ first, rule, ...session }: Session, destination: 'apply' | 'close'): Screen {
  return { stage: 'verify', session, destination,
    request: { method: 'checkRelated', input: { sessionId: session.sessionId, index: session.count - 1 } } };
}

export function reveal({ session, early }: Active, answer: Answer): Screen {
  const { move, pin, stance } = answer;
  const input = { sessionId: session.sessionId, index: early.index, move, pin, stance };
  return { stage: 'reveal', session, early, answer, request: { method: 'reveal', input } };
}

export function testRule(screen: Extract<Screen, { stage: 'review' }>, rule: Rule): Screen {
  const { session, early, record, answer } = screen;
  if (early.index !== 0 || !record.conditions?.includes(rule.condition)) return invalid;
  return {
    stage: 'open', index: 1,
    session: { ...session, count: session.related ? 2 : session.count,
      first: { move: answer.move, pin: answer.pin }, rule },
    request: { method: 'challenge', input: { sessionId: session.sessionId, condition: rule.condition } },
  };
}

export function advance(screen: Extract<Screen, Active>): Screen {
  const { session: { first, rule, ...session }, early } = screen;
  if (session.related && early.index === 1) return verify({ ...session, count: 1 }, 'apply');
  const index = early.index + 1;
  if (index >= session.count) return home;
  const next = index === 1 && screen.stage === 'review'
    ? { ...session, first: { move: screen.answer.move, pin: screen.answer.pin } }
    : session;
  return { stage: 'open', session: next, index, request: {
    method: 'open', input: { sessionId: session.sessionId, index },
  } };
}

function deadline(screen: Screen) {
  if (screen.stage === 'rehearse') return screen.expiresAt;
  if (screen.stage === 'finish') return Date.parse(screen.expiresAt);
  if ('session' in screen) return Date.parse(screen.session.expiresAt);
  return Infinity;
}

function current(screen: Screen) {
  return deadline(screen) > Date.now() ? screen : expired;
}

type Reply = Result<Discovery | { case: EarlyCase } | Reveal | { verified: true }>;

function receive(screen: Screen, request: Request, reply: Reply): Screen {
  // Object identity distinguishes attempts, even retries of an identical session and slot.
  if (!('request' in screen) || screen.request !== request || screen.failure) return screen;
  if (current(screen) === expired) return expired;
  const lookup = screen.stage === 'search' && request.method === 'discoverRelated';
  if (!reply || typeof reply.ok !== 'boolean') return lookup ? pausedLookup() : invalid;
  if (!reply.ok) {
    if (reply.code === 'NO_MATCH') {
      // Only a clean issue lookup can claim that no match was verified.
      if (!lookup || Object.keys(reply).length !== 2) return invalid;
      return rehearse('guided');
    }
    if (lookup && reply.code === 'AUTH') return { stage: 'error', code: 'AUTH' };
    if (lookup && reply.code === 'EMPTY') return pausedLookup();
    if (reply.code === 'RATE_LIMITED') {
      const delay = Math.max(1, reply.retryAfterSeconds ?? 25);
      return { ...screen, failure: reply, retryAt: Date.now() + delay * 1000 };
    }
    if (reply.code === 'RETRY' || (screen.stage === 'search' && ['EMPTY', 'AUTH'].includes(reply.code))) {
      return { ...screen, failure: reply };
    }
    return { stage: 'error', code: reply.code };
  }

  const value = reply.value;
  if (!value || typeof value !== 'object') return lookup ? pausedLookup() : invalid;
  if (screen.stage === 'verify' && 'verified' in value && value.verified === true) {
    return screen.destination === 'apply' ? { stage: 'apply', session: screen.session } : { stage: 'close' };
  }
  if (screen.stage === 'search' && 'sessionId' in value && value.source === screen.search.source &&
      value.case?.index === 0) {
    const { case: early, sessionId, source, count, expiresAt } = value;
    const related = request.method === 'discoverRelated';
    if (related && (count !== 1 || source !== 'jira')) return invalid;
    return current({ stage: 'decide', session: { sessionId, source, count, expiresAt, related }, early });
  }
  if (screen.stage === 'open' && 'case' in value && value.case.index === screen.index) {
    return { stage: 'decide', session: screen.session, early: value.case };
  }
  if (screen.stage === 'reveal' && 'later' in value && value.index === screen.early.index) {
    const { session, early, answer } = screen;
    return { stage: 'review', session, early, answer, record: value };
  }
  return lookup ? pausedLookup() : invalid;
}

export type Pending = Extract<Screen, Waiting>;
export function retry(screen: Pending): Screen {
  if (!screen.failure || (screen.retryAt ?? 0) > Date.now()) return screen;
  const { failure, retryAt, ...rest } = screen;
  return { ...rest, request: { ...screen.request } };
}

export function useSession() {
  const [screen, setScreen] = useState<Screen>(home);
  const request = 'request' in screen && !screen.failure ? screen.request : null;
  const end = deadline(screen);

  useEffect(() => {
    if (!request) return;
    let active = true;
    const complete = (reply: Reply) => {
      if (!active) return;
      active = false;
      window.clearTimeout(timer);
      setScreen(previous => receive(previous, request, reply));
    };
    const timer = window.setTimeout(() => complete({ ok: false, code: 'RETRY' }), 30000);
    void send(request).then(complete);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [request]);

  useEffect(() => {
    if (end === Infinity) return;
    const timer = window.setTimeout(() => setScreen(expired), Math.max(0, end - Date.now()));
    const check = () => setScreen(current);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, [end]);

  useEffect(() => {
    // Commit before the browser freezes a back/forward cache snapshot.
    const clear = () => flushSync(() => setScreen(home));
    const restore = (event: PageTransitionEvent) => { if (event.persisted) clear(); };
    window.addEventListener('pagehide', clear);
    window.addEventListener('pageshow', restore);
    window.addEventListener('popstate', clear);
    return () => {
      window.removeEventListener('pagehide', clear);
      window.removeEventListener('pageshow', restore);
      window.removeEventListener('popstate', clear);
    };
  }, []);

  // At most one transition per rendered search control. A user's navigation must
  // still win if a completion was queued before this click but has not rendered.
  let leaving = false;
  function go(next: Screen) {
    if (next.stage === 'search' || screen.stage === 'search' || next.stage === 'rehearse') {
      if (leaving) return;
      leaving = true;
    }
    setScreen(current(next));
  }
  return { screen, go };
}
