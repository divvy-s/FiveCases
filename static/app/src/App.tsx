import { Component, useLayoutEffect, useRef, type ReactNode } from 'react';
import { discover, examples, home, recent, useSession, type Screen } from './session';
import { FailurePage, Loading, SearchWait, searchLabel } from './Recovery';
import { Practice, Wordmark } from './Practice';
import { Related } from './Related';

function Start({ go }: { go: (screen: Screen) => void }) {
  return <section className="intro panel">
    <h1 tabIndex={-1}>What would you do before you knew the ending?</h1>
    <p>Practice one decision from recent Jira discussions you can read. Choose a clue, test your call, then see what happened next.</p>
    <div className="actions">
      <button className="primary" onClick={() => go(discover(recent))}>Find a case</button>
      <div className="examples"><button onClick={() => go(discover(examples))}>Try five examples</button>
        <small>Fictional data</small></div>
    </div>
    <details>
      <summary>How we use Jira</summary>
      <p>We check up to eight recently updated Done items per search from business and software projects.
        We filter early comments and read the record again on reveal. We never write to Jira.</p>
      <p>Session references expire after 30 minutes. We send your move, pin and stance to reveal the record.
        Testing a rule sends only the selected situation with the session reference.
        Your notes stay in this tab and clear on refresh. Redaction may be incomplete.
        Skip unfamiliar or sensitive material.</p>
    </details>
  </section>;
}

export function App({ related = false }: { related?: boolean }) {
  // Changing host origin discards the previous operation and its local session.
  return <PracticeView key={related ? 'issue' : 'page'} related={related} />;
}

function PracticeView({ related }: { related: boolean }) {
  const { screen, go } = useSession();
  const main = useRef<HTMLElement>(null);
  const failure = 'failure' in screen ? screen.failure?.code : undefined;
  const request = 'request' in screen ? screen.request : undefined;
  const busy = !!request && !failure;
  const lookup = screen.stage === 'search' && !screen.failure ? screen : undefined;
  useLayoutEffect(() => {
    main.current?.querySelector('h1')?.focus({ preventScroll: true });
    if (window.scrollY) window.scrollTo(0, 0);
  }, [screen.stage, request, failure]);
  return <main ref={main} className={related ? 'related' : undefined}
    onFocus={event => {
      // The modal can leave a partially visible field clipped when tabbing.
      const field = event.target;
      if (related && field.matches('textarea:focus-visible, button:focus-visible')) {
        field.scrollIntoView?.({ block: 'nearest' });
      }
    }}>
    {!('early' in screen) && <header><Wordmark /></header>}
    <div className={lookup ? 'lookup panel intro' : undefined}>
      <div className={lookup ? undefined : 'sr'} role="status" aria-live="polite" aria-atomic="true">
        {lookup ? <h1 tabIndex={-1}>{searchLabel(lookup)}</h1> : busy ? screen.stage === 'reveal' ? 'Checking the record' : 'Loading cases' :
        failure ? 'Request stopped' : screen.stage === 'review' ? 'Record revealed' :
        screen.stage === 'decide' ? 'Case ready' : screen.stage === 'reconsider' ? 'Call locked' : ''}</div>
      <div aria-busy={!!lookup}>
        {lookup ? <div className="lookup-art" aria-hidden="true">
          <div className="lookup-track" />
          <div className="lookup-line" />
          <div className="lookup-line" />
        </div> :
          'early' in screen ? <Practice screen={screen} go={go} /> :
          related ? <Related screen={screen} go={go} /> :
          screen.stage === 'home' ? <Start go={go} /> :
          screen.stage === 'error' ? <FailurePage code={screen.code} go={go} /> :
          screen.stage === 'finish' ? <section className="panel intro">
            <h1 tabIndex={-1}>Your check from the hypothetical.</h1>
            <p>Does it still fit now that the clue is back?</p>
            <p className="excerpt">{screen.check}</p>
            <small>With one clue, the text stayed visible. Its original reliability is restored.</small>
            <p>Check current policy before acting on real work.</p>
            <button className="primary" onClick={() => go(home)}>Return to start</button>
          </section> : screen.stage === 'search' || screen.stage === 'open' ?
            <Loading screen={screen} go={go} /> : null}
      </div>
      {lookup && <SearchWait key={searchLabel(lookup)} screen={lookup} go={go} />}
    </div>
  </main>;
}

export class Boundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed ? <main><h1>Five Cases couldn’t load this view.</h1>
      <p>Reloading clears your drafts.</p><button onClick={() => location.reload()}>Reload</button></main> : this.props.children;
  }
}
