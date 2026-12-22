import { useEffect, useState } from 'react';
import type { Failure } from './bridge';
import { discover, examples, home, older, recent, rehearse, retry, type Pending, type Screen } from './session';

type Go = (next: Screen) => void;

export const messages: Record<Failure['code'], string> = {
  AUTH: 'Five Cases needs permission to read Jira as you. Sign in and allow access in Jira, then try again.',
  NO_MATCH: "We couldn't verify a past decision for this issue.",
  EMPTY: 'We couldn’t find a clear decision with a later update in this search.',
  UNAVAILABLE: 'This case is no longer available. Its record or access may have changed.',
  EXPIRED: 'This session has ended. Start again to check the latest record.',
  INVALID: 'We couldn’t verify this request. Start again for a fresh case.',
  CONFLICT: 'A different response was already locked for this case.',
  RATE_LIMITED: 'Requests are temporarily limited.',
  RETRY: 'We couldn’t check the record yet.',
};

export function FailurePage({ code, go }: { code: Failure['code']; go: Go }) {
  return <section className="panel intro">
    <h1 tabIndex={-1}>Session ended</h1>
    <p role="alert">{messages[code]}</p>
    <div className="actions">
      <button onClick={() => go(home)}>Start over</button>
      <button className="primary" onClick={() => go(discover(recent))}>{code === 'AUTH' ? 'Retry' : 'Find another case'}</button>
    </div>
  </section>;
}

export function Retry({ screen, go }: { screen: Pending; go: Go }) {
  const remaining = () => Math.max(0, Math.ceil(((screen.retryAt ?? 0) - Date.now()) / 1000));
  const [seconds, setSeconds] = useState(remaining);
  useEffect(() => {
    if (!seconds) return;
    const timer = window.setTimeout(() => setSeconds(remaining()), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);
  return <button type="button" className="primary" disabled={seconds > 0} onClick={() => go(retry(screen))}>
    {seconds > 0 ? 'Retry in ' + seconds + ' s' : screen.stage === 'reveal' ? 'Retry same submission' :
      screen.request.method === 'discoverRelated' ? 'Try again' : 'Retry'}
  </button>;
}

export function Recovery({ screen, go }: { screen: Pending; go: Go }) {
  const code = screen.failure?.code;
  if (!code) return null;
  const search = screen.stage === 'search' && screen.search;
  const live = search && search.source === 'jira';
  const empty = code === 'EMPTY';
  return <>
    <p role={empty ? 'status' : 'alert'}>{empty && live
      ? 'This search checks up to eight Done items. We need a choice and a later update.'
      : messages[code]}
      {screen.stage === 'reveal' && ' Your choice is still here.'}</p>
    {empty && live && <p>We skip incomplete discussions. You can finish after one fictional case.</p>}
    <div className="actions">
      {live && <button className={empty ? 'primary' : ''} onClick={() => go(discover(examples))}>
        {empty ? 'Try one fictional case' : 'Try examples'}
      </button>}
      {empty && live && search.window === 'recent' &&
        <button onClick={() => go(discover(older))}>Search older work</button>}
      {!empty && <Retry screen={screen} go={go} />}
    </div>
  </>;
}

type Search = Extract<Screen, { stage: 'search' }>;

export function searchLabel({ request, search }: Search) {
  if (request.method === 'discoverRelated') return 'Looking for a comparable decision…';
  if (search.source === 'sample') return 'Opening fictional examples…';
  return search.window === 'wide' ? 'Checking older discussions…' : 'Looking for a decision in work you can read…';
}

export function SearchWait({ screen, go }: { screen: Search; go: Go }) {
  const [slow, setSlow] = useState<Search['request']>();
  const { request, search } = screen;
  const hint = 'Large discussions can take a moment.';
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(request), 6000);
    return () => window.clearTimeout(timer);
  }, [request]);
  return <>
    <div className="subtle" aria-live="polite" data-hint={hint}>{slow === request && hint}</div>
    {/* Recovery stays available from the start, including at twelve seconds. */}
    <div className="actions">
      {request.method === 'discoverRelated' ? <>
        <button onClick={() => go(rehearse('independent'))}>Rehearse without history</button>
        <button onClick={() => go({ stage: 'close' })}>Close</button>
      </> : <>
        {search.source === 'jira' && <button onClick={() => go(discover(examples))}>Try examples</button>}
        <button className="plain" onClick={() => go(home)}>Return to start</button>
      </>}
    </div>
  </>;
}

export function Loading({ screen, go }: { screen: Extract<Screen, { stage: 'open' | 'search' }>; go: Go }) {
  const [slow, setSlow] = useState<Pending['request']>();
  useEffect(() => {
    if (screen.failure) return;
    const timer = window.setTimeout(() => setSlow(screen.request), 6000);
    return () => window.clearTimeout(timer);
  }, [screen.request, screen.failure]);
  const title = 'Opening the next case…';
  return <section className="panel intro">
    <h1 tabIndex={-1}>{screen.failure ? screen.failure.code === 'EMPTY' ? 'No usable case found' : 'Unable to load case' : title}</h1>
    {screen.failure ? <Recovery screen={screen} go={go} /> : <>
      <div aria-busy="true" className="skeleton" />
      {slow === screen.request && <p>Large discussions can take a moment.</p>}
    </>}
    <button className="plain" onClick={() => go(home)}>Return to start</button>
  </section>;
}
