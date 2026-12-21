import { useLayoutEffect, useRef, useState } from 'react';
import { treatmentFor } from '../../../shared/coaching';
import type { EarlyCase, Pin, Reveal, Source } from '../../../shared/contract';
import { openIssue } from './bridge';

const dateFormat = new Intl.DateTimeFormat(undefined, {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
});

function Time({ at }: { at: string }) {
  return <time dateTime={at} title={at}>{dateFormat.format(new Date(at))}</time>;
}

function SourceButton({ issueKey }: { issueKey: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <p role="alert">Couldn’t open Jira. Look up {issueKey} in Jira.</p>;
  return <button type="button" onClick={() => void openIssue(issueKey).catch(() => setFailed(true))}>
    Open {issueKey} in Jira
  </button>;
}

type Props = {
  early: EarlyCase;
  source: Source;
  pin: Pin | undefined;
  pinHeight: number;
  preview: 'opening' | Pin | undefined;
  select: ((id: Pin) => void) | undefined;
  error: boolean;
  record: Reveal | undefined;
};

function PinIcon() {
  return <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"
    strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m9 1 6 6m-5-5L5 6H2l8 8v-3l4-5M6 10l-5 5" />
  </svg>;
}

export function Timeline({ early, source, pin, select, error, record, pinHeight, preview }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  const answer = useRef<HTMLLIElement>(null);
  const previous = useRef(preview);
  useLayoutEffect(() => {
    if (previous.current && previous.current !== preview) {
      (preview ? answer : heading).current?.focus();
    }
    previous.current = preview;
  }, [preview]);
  const imagine = !record && !select && !preview;
  const remove = treatmentFor(early) === 'removed';
  const rows = <ol className="evidence">
    {early.evidence.map(({ id, at, text }) => {
      if (preview && id !== 'E1' && id !== preview) return null;
      const pinned = pin === id;
      const changed = imagine && pinned;
      const contents = <>
        <span className="meta"><strong>{id}</strong><Time at={at} />
          {pinned && <strong className="pin-label"><PinIcon />{record ? 'Restored' : 'Pinned'}</strong>}</span>
        <span className="excerpt">{text}</span>
      </>;
      return <li key={id} className={changed ? 'what-if' : pinned ? 'pinned' : ''}
        ref={preview === id ? answer : undefined} tabIndex={preview === id ? -1 : undefined}
        style={changed && remove ? { minHeight: pinHeight } : undefined}>
        {select ? <label>
          <input type="radio" name="pin" required checked={pinned} onChange={() => select(id)}
            aria-invalid={error} aria-describedby={error ? 'pin-error' : undefined} />
          <span>{contents}</span>
        </label> : changed && remove ? <div className="variation">
          <small>Hypothetical · the original record is unchanged</small>
          <strong>{id} is out of the picture</strong>Imagine this update never arrived.
        </div> : <div className="entry">{contents}</div>}
      </li>;
    })}
  </ol>;

  return <section className={remove ? 'panel timeline' : 'panel timeline single'}>
    <h2 ref={heading} tabIndex={-1}>What was known</h2>
    <p className="subtle">Selected comments available by <Time at={early.cutoff} />. Some details may be missing.</p>
    {preview ? rows : select ? <fieldset>
      <legend>{remove ? 'Which update weighs most?' : 'Pin this update to base your call on it.'}</legend>
      {error && <p id="pin-error" role="alert">Pin one update to explain your choice.</p>}
      {rows}
    </fieldset> : <>
      <h3 className={record ? 'accent' : 'imagine'}>{record ? 'Original record restored' :
        remove ? `What if ${pin} never arrived?` : 'What if this was only an unconfirmed report?'}</h3>
      {!remove && imagine && <small className="imagine">Hypothetical · the original record is unchanged</small>}
      {rows}
    </>}
    <div className="pause"><span aria-hidden="true" />{record ? 'Your decision point' : 'You are here'}</div>
    {!record ? <small>Later updates hidden</small> : <>
      <h2>{source === 'jira' ? 'What Jira recorded next' : 'What happened in this example'}</h2>
      <ol className="later">{record.later.map(({ id, at, text }, i) => <li key={id}>
        {record.omitted && i === record.later.length - 1 && <small>Some later updates omitted</small>}
        <div><span className="meta"><strong>{id}</strong><Time at={at} /></span>
          <span className="excerpt">{text}</span></div>
      </li>)}</ol>
      <p className="subtle">Selected excerpts. Other context may be missing.</p>
      <p>A recorded result doesn’t establish the best decision.</p>
      {source === 'jira' && record.issueKey && <SourceButton issueKey={record.issueKey} />}
    </>}
  </section>;
}
