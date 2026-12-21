import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { categories, type Categories } from '../../../shared/coach';

type Rovo = typeof import('@forge/bridge').rovo;

async function available(): Promise<Rovo | undefined> {
  try {
    const { rovo } = await import('@forge/bridge');
    if (typeof rovo?.open === 'function' && await rovo.isEnabled() === true) return rovo;
  } catch {
    // Unsupported hosts leave the ordinary debrief intact.
  }
}

export function Coach({ lens, move, stance, expiresAt }: Categories & { expiresAt: string }) {
  const [host, setHost] = useState<Rovo>();
  const [state, setState] = useState<'idle' | 'preview' | 'opening' | 'failed'>('idle');
  const trigger = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (state === 'preview') heading.current?.focus();
    if (state === 'failed') trigger.current?.focus();
  }, [state]);
  useEffect(() => {
    let active = true;
    void available().then(value => { if (active) setHost(value); });
    return () => { active = false; };
  }, []);

  const choice = categories(lens, move, stance);
  if (!host || !choice) return null;
  const prompt = `Give me a fictional practice case. Lens ${choice.lens}, move ${choice.move}, response ${choice.stance}. Ask one question.`;
  const preview = state === 'preview';

  async function open(rovo: Rovo) {
    if (!preview || !(Date.now() < Date.parse(expiresAt))) return;
    setState('opening');
    try {
      await rovo.open({ type: 'forge', agentName: 'Five Cases Coach', agentKey: 'five-cases-coach', prompt });
      setState('idle');
    } catch {
      setState('failed');
    }
  }

  return <section className="contrast" aria-label="Optional fictional practice">
    <small>Optional · Try a fictional variation</small>
    <button type="button" className="plain" ref={trigger} aria-expanded={preview}
      disabled={state === 'opening'} onClick={() => setState('preview')}>Challenge my assumption with Rovo</button>
    {preview && <>
      <h3 tabIndex={-1} ref={heading}>Send this message to Five Cases Coach?</h3>
      <p className="rule-line">{prompt}</p>
      <p>Five Cases sends only these categories. Rovo may have its own context. Keep names, customer details and private notes out of chat.</p>
      <p>Chat history lasts 30 days. If review is enabled, authorized reviewers may see transcripts, kept for 12 months by default. Chat uses Rovo credits.</p>
      <div className="actions">
        <button type="button" onClick={() => { setState('idle'); trigger.current?.focus(); }}>Cancel</button>
        <button type="button" onClick={() => void open(host)}>Open Rovo</button>
      </div>
    </>}
    {state === 'failed' && <p role="status">Rovo couldn’t open. You can continue here.</p>}
  </section>;
}
