import { useEffect, useRef, useState } from 'react';
import { messages, Retry } from './Recovery';
import { home, recent, verify, type Screen } from './session';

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
    <h1 tabIndex={-1}><label htmlFor="application">What still needs checking here?</label></h1>
    <p id="privacy">Name one fact to verify independently before acting on this issue.
      Nothing is posted to Jira. Closing clears this draft. Anything you copy stays on your clipboard.</p>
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
  if (screen.stage === 'close') return <Closing />;
  if (screen.stage === 'apply') return <section className="panel intro"><Apply screen={screen} go={go} /></section>;
  const pending = screen.stage === 'search' || screen.stage === 'verify' || screen.stage === 'open' ? screen : undefined;
  const code = screen.stage === 'error' ? screen.code : pending?.failure?.code;
  const empty = code === 'EMPTY';
  const title = empty ? 'No related decision found' : code ? 'Practice paused' :
    pending ? pending.stage === 'search' ? 'Looking for a related decision…' :
      pending.stage === 'open' ? 'Opening the next case…' : 'Checking the records…' :
      'Practice this decision';
  return <section className="panel intro">
    <h1 tabIndex={-1}>{title}</h1>
    {screen.stage === 'home' && <>
      <p>Use one past decision from this project to decide what to check on your open issue.</p>
      <p>We match on this issue’s summary. All clues come from the past discussion.
        Notes stay in this tab and clear on refresh or close. Five Cases never writes to Jira.</p>
    </>}
    {code && <p role="alert">{empty ?
      'Close this window and open Five Cases from Apps for standalone practice.' :
      code === 'UNAVAILABLE' ? 'This issue must still be open. Either record or your access may have changed.' :
      messages[code]}</p>}
    <div className="actions">
      {screen.stage === 'home' && <button className="primary" onClick={() => go({
        stage: 'search', search: recent, request: { method: 'discoverRelated', input: {} },
      })}>Find a related case</button>}
      {pending && code && !empty && <Retry screen={pending} go={go} />}
      {(screen.stage === 'error' || empty) && <button onClick={() => go(home)}>Start over</button>}
      <button onClick={() => go({ stage: 'close' })}>Close</button>
    </div>
  </section>;
}
