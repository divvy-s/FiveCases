import { useLayoutEffect, useRef, useState } from 'react';
import type { Move } from '../../../shared/contract';
import { moves } from './Practice';
import type { RehearsalMode } from './session';

const assumptions = [
  {
    label: 'The information is current',
    suppose: 'Suppose the information is out of date.',
    check: 'When was the information last updated, and who can confirm it still holds?',
  },
  {
    label: 'I can undo the action',
    suppose: 'Suppose the action cannot be undone.',
    check: 'Who can reverse the action, and how long would it take?',
  },
  {
    label: 'Approval is still valid',
    suppose: 'Suppose the approval has expired.',
    check: 'Who approved this step, and does that approval still cover it today?',
  },
  {
    label: 'There is time to wait',
    suppose: 'Suppose waiting would mean missing the deadline.',
    check: 'What is the latest safe time to act, and who can confirm it?',
  },
] as const;

type Choice = { before: Move; assumption: typeof assumptions[number] };
type Step =
  | { name: 'move' }
  | { name: 'assumption'; before: Move }
  | ({ name: 'challenge' | 'change' } & Choice)
  | ({ name: 'check'; after: Move } & Choice);

const titles = {
  move: 'What would you do next?',
  assumption: 'What are you relying on?',
  challenge: 'Would you keep your move?',
  change: 'What would you do instead?',
  check: 'Your next check',
};

function back(step: Exclude<Step, { name: 'move' }>): Step {
  switch (step.name) {
    case 'check': return { name: step.before === step.after ? 'challenge' : 'change',
      before: step.before, assumption: step.assumption };
    case 'change': return { ...step, name: 'challenge' };
    case 'challenge': return { name: 'assumption', before: step.before };
    case 'assumption': return { name: 'move' };
  }
}

const label = (move: Move) => moves.find(([id]) => id === move)?.[1];

function PrivateCheck() {
  const [check, setCheck] = useState('');
  return <>
    <label htmlFor="private-check">Your own check (optional)</label>
    <textarea id="private-check" maxLength={240} rows={2} autoComplete="off" autoCorrect="off"
      spellCheck={false} aria-describedby="privacy" value={check} onChange={event => setCheck(event.target.value)} />
    <small id="privacy">Nothing is posted to Jira. Going back or closing clears your note.</small>
  </>;
}

type Props = { mode: RehearsalMode; leave: () => void; close: () => void };

export function Rehearsal({ mode, leave, close }: Props) {
  const [step, setStep] = useState<Step>({ name: 'move' });
  const title = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    title.current?.focus({ preventScroll: true });
    if (window.scrollY) window.scrollTo(0, 0);
  }, [step.name]);
  return <section className="rehearsal panel intro">
    {mode === 'guided' ? <small role="status" id="context">No close match in the history checked.</small> :
      <strong className="accent" id="context">{mode === 'fictional' ? 'Fictional exercise' : 'Rehearse without history'}</strong>}
    <h1 ref={title} tabIndex={-1}
      aria-describedby={step.name === 'move' ? 'context prompt' :
        step.name === 'challenge' || step.name === 'change' ? 'suppose' : undefined}>
      {titles[step.name]}
    </h1>
    {step.name === 'move' && <p id="prompt">{mode === 'fictional'
      ? 'Imagine a teammate asks you to send a draft schedule to the whole team today.'
      : 'Choose a move, then test one assumption. Your answers stay in this tab.'}</p>}
    {(step.name === 'move' || step.name === 'change') && <>
      {step.name === 'change' && <p id="suppose" className="variation"><strong>Hypothetical</strong>{step.assumption.suppose}</p>}
      <div className="move questions">
        {moves.map(([id, name, hint]) => step.name === 'change' && id === step.before ? null :
          <button key={id} onClick={() => setStep(step.name === 'move'
            ? { name: 'assumption', before: id }
            : { ...step, name: 'check', after: id })}>
            {name}<small>{hint}</small>
          </button>)}
      </div>
    </>}
    {step.name === 'assumption' && <>
      <p>Your move · <strong>{label(step.before)}</strong></p>
      <div className="questions">
        {assumptions.map(assumption => <button key={assumption.label}
          onClick={() => setStep({ ...step, name: 'challenge', assumption })}>{assumption.label}</button>)}
      </div>
    </>}
    {step.name === 'challenge' && <>
      <p>Your move · <strong>{label(step.before)}</strong></p>
      <div id="suppose" className="variation"><strong>Hypothetical</strong>{step.assumption.suppose}</div>
      <div className="actions">
        <button onClick={() => setStep({ ...step, name: 'check', after: step.before })}>Keep my move</button>
        <button onClick={() => setStep({ ...step, name: 'change' })}>Change my move</button>
      </div>
    </>}
    {step.name === 'check' && <>
      <div className="summary">
        Before · <strong>{label(step.before)}</strong><br />
        After the hypothetical · <strong>{label(step.after)}</strong>
      </div>
      <p>{step.assumption.check}</p>
      <PrivateCheck />
    </>}
    <div className="actions">
      {step.name === 'check' && <button className="primary" onClick={close}>
        {mode === 'guided' ? 'Back to issue' : 'Close'}
      </button>}
      <button className="plain" onClick={() => step.name === 'move' ? leave() : setStep(back(step))}>Back</button>
      {step.name !== 'check' && <button onClick={close}>Close</button>}
    </div>
  </section>;
}
