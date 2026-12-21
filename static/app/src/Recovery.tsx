import { useEffect, useState } from 'react';
import type { Failure } from './bridge';
import { discover, examples, home, older, recent, retry, type Pending, type Screen } from './session';

type Go = (next: Screen) => void;

export const messages: Record<Failure['code'], string> = {
  AUTH: 'Five Cases needs permission to read Jira as you. Sign in and allow access in Jira, then try again.',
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
    {seconds > 0 ? 'Retry in ' + seconds + ' s' : screen.stage === 'reveal' ? 'Retry same submission' : 'Retry'}
  </button>;
}

export function Recovery({ screen, go }: { screen: Pending; go: Go }) {
  const code = screen.failure?.code;
  if (!code) return null;
  const search = screen.stage === 'search' && screen.search;
  const wide = search && search.window === 'wide';
  const empty = code === 'EMPTY';
  return <>
    <p role="alert">{empty && wide ? 'These threads didn’t have enough detail for a fair replay.' : messages[code]}
      {screen.stage === 'reveal' && ' Your choice is still here.'}</p>
    <div className="actions">
      {search && search.source === 'jira' && <button onClick={() => go(discover(examples))}>Try examples</button>}
      {empty && search && !wide && search.source === 'jira' &&
        <button className="primary" onClick={() => go(discover(older))}>Search older work</button>}
      {!empty && <Retry screen={screen} go={go} />}
    </div>
  </>;
}

export function Loading({ screen, go }: { screen: Extract<Screen, { stage: 'open' | 'search' }>; go: Go }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 6000);
    return () => window.clearTimeout(timer);
  }, [screen.request]);
  const live = screen.stage === 'search' && screen.search.source === 'jira';
  const title = screen.stage === 'open' ? 'Opening the next case…' :
    live ? 'Looking for a decision in work you can read…' : 'Opening fictional examples…';
  return <section className="panel intro">
    <h1 tabIndex={-1}>{screen.failure ? screen.failure.code === 'EMPTY' ? 'No cases found' : 'Unable to load case' : title}</h1>
    {screen.failure ? <Recovery screen={screen} go={go} /> : <>
      <div aria-busy="true" className="skeleton" />
      {slow && <p>Large discussions can take a moment.</p>}
      {live && <button onClick={() => go(discover(examples))}>Try examples</button>}
    </>}
    <button className="plain" onClick={() => go(home)}>Return to start</button>
  </section>;
}
