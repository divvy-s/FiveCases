import { useEffect, useRef, useState } from 'react';
import { Rehearsal } from './Rehearsal';
import { messages, Retry } from './Recovery';
import { findRelated, pausedLookup, rehearse, verify, type Screen } from './session';

type Go = (screen: Screen) => void;

function Closing() {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    void import('@forge/bridge').then(({ view }) => view.close()).catch(() => setFailed(true));
  }, []);
  return <h1 tabIndex={-1}>{failed ? 'Use Jira’s close control to return to the issue.' : 'Returning to Jira…'}</h1>;
}

function Apply({ screen, go }: { screen: Extract<Screen, { stage: 'apply' }>; go: Go }) {
  const field = useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState('');
  const length = Array.from(draft.trim()).length;
  async function copy() {
    if (Date.now() >= Date.parse(screen.session.expiresAt)) return go({ stage: 'error', code: 'EXPIRED' });
    try {
      await navigator.clipboard.writeText(draft.trim());
      if (field.current?.value === draft) setStatus('Copied.');
    } catch {
      if (field.current?.value !== draft) return;
      field.current.focus();
      field.current.select();
      setStatus('Copy is unavailable. Use your keyboard or the selection menu to copy the selected text.');
    }
  }
  return <>
    <strong className="accent">Current issue</strong>
    <h1 tabIndex={-1}><label htmlFor="application">What might be different here? Name one fact to verify.</label></h1>
    <p id="privacy">Nothing is posted to Jira. Going back or closing clears this draft.
      Copy only if you want to keep it on your clipboard.</p>
    <textarea ref={field} id="application" rows={4} autoComplete="off" autoCorrect="off" spellCheck={false}
      aria-describedby="privacy counter" value={draft}
      onChange={event => { setDraft(event.target.value); setStatus(''); }} />
    <small id="counter">{length} / 240 characters</small>
    <p role="status">{status}</p>
    <div className="actions">
      <button disabled={!length || length > 240} onClick={copy}>Copy</button>
      <button className="primary" onClick={() => go(verify(screen.session, 'close'))}>Back to issue</button>
    </div>
  </>;
}

export function Related({ screen, go }: { screen: Exclude<Screen, { early: unknown }>; go: Go }) {
  const close = () => go({ stage: 'close' });
  if (screen.stage === 'rehearse') {
    return <Rehearsal mode={screen.mode} leave={() => go(screen.back)} close={close} />;
  }
  if (screen.stage === 'close') return <Closing />;
  if (screen.stage === 'apply') return <section className="panel intro"><Apply screen={screen} go={go} /></section>;
  if (screen.stage === 'home') return <section className="panel intro">
    <h1 tabIndex={-1}>Practice this decision</h1>
    <p>Use this issue’s summary to find a past decision in this project, or test your next move using only your own choices.</p>
    <div className="actions">
      <button className="primary" onClick={() => go(findRelated())}>Find a related case</button>
      <button onClick={() => go(rehearse('independent'))}>Rehearse without history</button>
      <button className="plain" onClick={close}>Close</button>
    </div>
    <small>Notes stay in this tab and clear on refresh or close. Five Cases never writes to Jira.</small>
  </section>;
  if (screen.stage === 'error') return <section className="panel intro">
    <h1 tabIndex={-1}>Practice paused</h1>
    <p role="alert">{screen.code === 'UNAVAILABLE'
      ? 'We couldn’t verify access. The issue may be closed or unsupported, or a record may have changed.'
      : messages[screen.code]}</p>
    <div className="actions">
      <button onClick={() => go(rehearse('fictional', screen))}>Try a fictional exercise</button>
      <button onClick={close}>Close</button>
    </div>
  </section>;
  if (screen.stage === 'search' && screen.failure) {
    const { failure, retryAt } = screen;
    return <section className="panel intro">
      <h1 tabIndex={-1}>Practice this decision</h1>
      <p role="alert">We couldn’t check history.{failure.code === 'RATE_LIMITED' && ' Requests are temporarily limited.'}</p>
      <div className="actions">
        <button onClick={() => go(rehearse('independent', pausedLookup(retryAt)))}>
          Rehearse without history
        </button>
        <Retry screen={screen} go={go} />
        <button onClick={close}>Close</button>
      </div>
    </section>;
  }
  if (screen.stage !== 'verify' && screen.stage !== 'open') return null;
  return <section className="panel intro">
    <h1 tabIndex={-1}>{screen.failure ? 'Practice paused' :
      screen.stage === 'open' ? 'Opening the next case…' : 'Checking the records…'}</h1>
    {screen.failure && <p role="alert">{messages[screen.failure.code]}</p>}
    <div className="actions">
      {screen.failure && <Retry screen={screen} go={go} />}
      <button onClick={close}>Close</button>
    </div>
  </section>;
}
