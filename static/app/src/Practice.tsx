import { useRef, useState, type FormEvent, type RefObject } from 'react';
import { challenge, decisionPrompt, treatmentFor } from '../../../shared/coaching';
import type { Move, Pin, Stance } from '../../../shared/contract';
import { advance, home, reveal, testRule, verify, type Call, type Screen } from './session';
import { RuleOffer, RuleReview } from './Rule';
import { Timeline } from './Record';
import { questionsFor } from './investigation';
import { Recovery } from './Recovery';
import { Coach } from './Coach';

export const moves = [
  ['act', 'Act', 'Go ahead with the proposed step'],
  ['verify', 'Verify', 'Check one more fact first'],
  ['hold', 'Hold', 'Pause the action for now'],
  ['escalate', 'Escalate', 'Bring in another decision-maker'],
] as const;

const stances = [
  ['keep', 'Keep my call', 'What other fact would support your call?'],
  ['change', 'Change my call', 'What could justify your new move?'],
  ['unsure', 'I’m unsure', 'What would settle your doubt?'],
] as const;

function Choices<T extends string>({ options, name, value, choose, error, question }: {
  options: readonly (readonly [T, string, string])[];
  name: string;
  value: T | undefined;
  choose: (value: T) => void;
  error: boolean;
  question: string;
}) {
  return <fieldset>
    <legend>{question}</legend>
    {error && <p id="choice-error" role="alert">Choose one response.</p>}
    <div className={name}>
      {options.map(([id, label, hint]) => <label key={id}>
        <input type="radio" required name={name} value={id} checked={id === value}
          aria-invalid={error} aria-describedby={error ? 'choice-error' : undefined} onChange={() => choose(id)} />
        <span><strong>{label}</strong>{name === 'move' && <small>{hint}</small>}</span>
      </label>)}
    </div>
  </fieldset>;
}

function Summary({ call, reconsider }: { call: Call; reconsider: boolean }) {
  return <div className="summary">
    <h2>{reconsider ? 'Your original call and reason' : 'Your call'}</h2>
    <strong>{moves.find(([id]) => id === call.move)?.[1]} · Based on {call.pin}</strong>
    <p className="excerpt">{call.reason}</p>
  </div>;
}

type CaseScreen = Extract<Screen, { early: unknown }>;
type Go = (screen: Screen) => void;

function Review({ screen, go }: { screen: Extract<CaseScreen, { stage: 'review' }>; go: Go }) {
  const { answer, session, early } = screen;
  const [editing, setEditing] = useState(false);
  const more = early.index + 1 < session.count;
  const first = early.index === 1 && screen.record.compareWithFirst && session.first;
  const difference = session.rule && screen.record.difference;
  return <>
    <h2>Check your reasoning</h2>
    <p>{challenge(answer, treatmentFor(early))}</p>
    <ul><li>Did I connect a fact to a risk?</li><li>Would my next check settle the uncertainty?</li></ul>
    {first && <section className="contrast">
      <h2>What changed?</h2>
      <div className={difference ? 'reports' : undefined}>
        {[first, answer].map(({ move, pin }, i) => <p key={i}>
          Case {i + 1} · <strong>{moves.find(([id]) => id === move)?.[1]} · {pin}</strong>
          {difference && <span>Carrier report · {difference[i]}</span>}
        </p>)}
      </div>
      {session.rule && difference ? <RuleReview rule={session.rule} /> :
        'Recall the first clue. Which difference mattered? Would the same rule work for both?'}
    </section>}
    {session.related && <div className="actions">
      <button type="button" className="primary" onClick={() => go(verify(session, 'apply'))}>
        Plan my next check
      </button>
    </div>}
    {early.index === 0 && <RuleOffer conditions={screen.record.conditions ?? []} initial={answer.move}
      related={!!session.related} editing={editing} setEditing={setEditing}
      start={rule => go(testRule(screen, rule))} />}
    {!session.related && !editing && <div className="actions">
      <button type="button" className={more ? '' : 'primary'} onClick={() =>
        go({ stage: 'finish', check: answer.check, expiresAt: session.expiresAt })}>
        {more ? 'Finish now' : 'Finish'}
      </button>
      {more && <button type="button" className="primary" onClick={() => go(advance(screen))}>Next case</button>}
    </div>}
    {!session.related && !editing && <Coach lens={screen.record.lens} move={answer.move}
      stance={answer.stance} expiresAt={session.expiresAt} />}
  </>;
}

const stages = { decide: 'Decide', reconsider: 'Reconsider', reveal: 'Reconsider', review: 'Review' };

export function Wordmark() {
  return <div className="brand">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M4 5v14M8 3v18M16 3v18M20 5v14" />
      <path className="accent" d="M12 3v6m0 6v6M10 12h4" />
    </svg>
    Five Cases
  </div>;
}

type Props = { screen: CaseScreen; go: Go };

export function Practice(props: Props) {
  // Keep only the position measurement across form remounts. Draft fields reset at each stage.
  const pinHeight = useRef(0);
  return <CaseForm key={props.screen.stage} {...props} pinHeight={pinHeight} />;
}

function CaseForm({ screen, go, pinHeight }: Props & { pinHeight: RefObject<number> }) {
  const { early, session } = screen;
  const [pin, setPin] = useState<Pin>();
  const [move, setMove] = useState<Move>();
  const [stance, setStance] = useState<Stance>();
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [discard, setDiscard] = useState<'skip' | 'end'>();
  const previous = useRef<HTMLElement | null>(null);
  const decide = screen.stage === 'decide';
  const [questions, setQuestions] = useState(() => decide ? questionsFor(early) : undefined);
  const [asked, setAsked] = useState<Pin>();
  const call = decide ? undefined : screen.stage === 'reconsider' ? screen.call : screen.answer;
  const length = Array.from(note.trim()).length;
  const valid = length > 0 && length <= 240;
  const hint = decide ? 'One sentence is enough.' :
    stances.find(([id]) => id === stance)?.[2] ?? 'Name one fact you could check.';

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (questions) return;
    if (screen.stage === 'decide' && move && pin && valid) {
      pinHeight.current = event.currentTarget.querySelector('.pinned')?.getBoundingClientRect().height ?? 0;
      go({ stage: 'reconsider', session, early, call: { move, pin, reason: note } });
    } else if (screen.stage === 'reconsider' && stance && valid) {
      go(reveal(screen, { ...screen.call, stance, check: note }));
    } else {
      const first = decide && !pin ? 'pin' : decide && !move ? 'move' : !decide && !stance ? 'stance' : 'note';
      setError(first);
      event.currentTarget.querySelector<HTMLElement>('[name="' + first + '"]')?.focus();
    }
  }

  function leave(action: 'skip' | 'end') {
    if (screen.stage !== 'review' && (call || pin || move || note)) {
      previous.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setDiscard(action);
    } else go(action === 'skip' ? advance(screen) : home);
  }

  return <>
    {discard && <section className="panel confirm" role="group" aria-label="Discard this draft?">
      <h2>Discard this draft?</h2>
      <div className="actions">
        <button autoFocus onClick={() => {
          setDiscard(undefined);
          requestAnimationFrame(() => previous.current?.focus());
        }}>Keep working</button>
        <button onClick={() => go(discard === 'skip' ? advance(screen) : home)}>Discard draft</button>
      </div>
    </section>}
    <div inert={!!discard}>
      <header>
        <Wordmark />
        <span className="tag">{session.related ? 'Past Jira discussion' :
          session.source === 'jira' ? 'Recorded in Jira' : 'Fictional example'}</span>
        <div className="stage">
          <strong>Case {early.index + 1} of {session.count}</strong>
          <h1 tabIndex={-1}>{questions ? 'Investigate' : stages[screen.stage]}</h1>
        </div>
        <button className="plain" onClick={() => leave('end')}>End session</button>
      </header>
      <form className="workspace" onSubmit={submit} noValidate autoComplete="off">
        <Timeline early={early} source={session.source} pin={call?.pin ?? pin} pinHeight={pinHeight.current}
          preview={questions ? asked ?? 'opening' : undefined}
          select={decide && !questions ? setPin : undefined} error={error === 'pin' && !pin}
          record={screen.stage === 'review' ? screen.record : undefined} />
        {questions ? <section className="panel">
          {asked ? <h2>Compare the early evidence</h2> : <>
            <h2>What would you check first?</h2>
            <p>Ask one question or go straight to all the evidence.</p>
            <div className="questions">
              {questions.map(q => <button type="button" key={q.id} onClick={() => setAsked(q.id)}>
                {q.label}
              </button>)}
            </div>
          </>}
          <div className="actions">
            <button type="button" className={asked ? 'primary' : ''} onClick={() => {
              setAsked(undefined);
              setQuestions(undefined);
            }}>See all available evidence</button>
            <button type="button" className="plain" onClick={() => leave('skip')}>
              {session.related && session.rule ? 'Skip and plan my next check' : 'Skip this case'}
            </button>
          </div>
        </section> : <section className="panel response">
          {call && <Summary call={call} reconsider={screen.stage !== 'review'} />}
          {screen.stage === 'review' || screen.stage === 'reveal' ? <>
            <p>In the hypothetical · <strong>{stances.find(([id]) => id === screen.answer.stance)?.[1]}</strong></p>
            <strong>Your next check</strong>
            <p className="excerpt">{screen.answer.check}</p>
            {screen.stage === 'review' ? <Review screen={screen} go={go} /> :
              screen.failure ? <Recovery screen={screen} go={go} /> :
                <button type="button" disabled aria-busy="true">Checking the record…</button>}
          </> : <>
            {decide ? <>
              <Choices<Move> question={decisionPrompt} options={moves} name="move" value={move}
                choose={setMove} error={error === 'move' && !move} />
            </> : <>
              <p className="condition">{treatmentFor(early) === 'removed'
                ? `Imagine deciding without ${screen.call.pin}.`
                : `Imagine ${screen.call.pin} is unconfirmed.`}</p>
              <Choices<Stance> question="Would you still make that call?" options={stances} name="stance"
                value={stance} choose={setStance} error={error === 'stance' && !stance} />
            </>}
            <div className="note-title">
              <label htmlFor="note">{decide ? 'Why does that detail matter?' : 'What would you check next?'}</label>
              {decide && pin && <span className="accent">Based on {pin}</span>}
            </div>
            <small id="hint">{hint} Five Cases won’t send this note.</small>
            <textarea id="note" name="note" rows={3} required autoComplete="off" autoCorrect="off" spellCheck={false}
              placeholder={decide ? 'It changes the risk because…' : undefined}
              value={note} onChange={event => setNote(event.target.value)}
              aria-invalid={error === 'note' && !valid} aria-describedby={error === 'note' && !valid ? 'hint note-error' : 'hint'} />
            {length >= 200 && <small>{length} / 240 characters</small>}
            {error === 'note' && !valid && <p role="alert" id="note-error">
              {length ? 'Shorten your note to 240 characters.' : 'Write a note with at least one non-space character.'}
            </p>}
            {decide && <small>You’ll test your call before seeing the later record.</small>}
            <div className="actions">
              <button type="button" className="plain" onClick={() => leave('skip')}>
                {session.related && session.rule ? 'Skip and plan my next check' : 'Skip this case'}
              </button>
              <button type="submit" className="primary">{decide ? 'Lock my call' : 'Reveal the record'}</button>
            </div>
          </>}
        </section>}
      </form>
      <footer>Selected excerpts only. Five Cases never writes to Jira. Refreshing clears your notes.</footer>
    </div>
  </>;
}
