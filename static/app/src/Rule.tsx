import { useRef, useState } from 'react';
import type { Condition, Move } from '../../../shared/contract';
import type { Rule } from './session';

const situations = {
  blank: 'The dispatch dashboard is blank',
  cutoff: 'A replacement is requested before a cutoff',
};
const moves = {
  act: 'Release the replacement',
  verify: 'Check whether the original parcel left',
  hold: 'Hold the replacement',
  escalate: 'Ask someone else to decide',
};

function RuleLine({ rule }: { rule: Rule }) {
  return <p className="rule-line" aria-live="polite">
    If {situations[rule.condition].toLowerCase()}, I would <strong>{moves[rule.move].toLowerCase()}</strong>.
  </p>;
}

function PrivateNote({ revision = false }: { revision?: boolean }) {
  const id = revision ? 'revision' : 'wording';
  return <>
    <label htmlFor={id}>{revision ? 'What condition belongs in your rule now?' : 'Your wording (optional)'}</label>
    <textarea id={id} rows={2} maxLength={240} autoComplete="off" autoCorrect="off" spellCheck={false}
      aria-describedby={id + '-hint'} />
    <small id={id + '-hint'}>Private to this tab. Cleared when you leave this review.</small>
  </>;
}

export function RuleOffer({ conditions, initial, start, related, editing, setEditing }: {
  conditions: readonly Condition[];
  related: boolean;
  initial: Move;
  start: (rule: Rule) => void;
  editing: boolean;
  setEditing: (value: boolean) => void;
}) {
  const [condition, setCondition] = useState(conditions[0]);
  const [move, setMove] = useState(initial);
  const trigger = useRef<HTMLButtonElement>(null);
  if (!condition) return related ? null : <p className="subtle">No supported exception in this set.</p>;
  return <section className="contrast rule">
    {related && <small>Optional · Test your rule on a second past case</small>}
    <button ref={trigger} type="button" aria-expanded={editing} onClick={() => setEditing(!editing)}>
      Break my rule
    </button>
    {editing && <>
      <p>Try another replacement request. See whether your rule still fits when the carrier evidence differs.</p>
      <fieldset>
        <legend>When would you use this rule?</legend>
        {conditions.map((value, index) => <label key={value}>
          <input autoFocus={index === 0} type="radio" name="situation" checked={condition === value}
            onChange={() => setCondition(value)} />
          {situations[value]}
        </label>)}
      </fieldset>
      <fieldset>
        <legend>What would you do?</legend>
        <div className="rule-moves">
          {(['act', 'verify', 'hold', 'escalate'] as const).map(value => <label key={value}>
            <input type="radio" name="rule-move" checked={move === value} onChange={() => setMove(value)} />
            {value[0]?.toUpperCase()}{value.slice(1)}
          </label>)}
        </div>
      </fieldset>
      <RuleLine rule={{ condition, move }} />
      <p>Only the situation is used for matching. Your move and wording stay here.</p>
      <PrivateNote />
      <div className="actions">
        <button type="button" className="plain" onClick={() => {
          setEditing(false);
          trigger.current?.focus();
        }}>Skip</button>
        <button type="button" className={related ? undefined : 'primary'}
          onClick={() => start({ condition, move })}>Test this rule</button>
      </div>
    </>}
  </section>;
}

export function RuleReview({ rule }: { rule: Rule }) {
  return <>
    <h3>Your rule</h3>
    <RuleLine rule={rule} />
    <p>Would the different carrier reports matter? A possible exception doesn’t disprove your rule.</p>
    <PrivateNote revision />
  </>;
}
