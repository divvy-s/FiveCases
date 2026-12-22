import type { Entry } from './normalize';

// Subject words, never actors or boilerplate. Only interchangeable names share a key.
const groups = [
  'refund reimbursement', 'invoice bill', 'payment remittance transfer', 'deposit', 'charge debit',
  'contract agreement subscription', 'quote', 'order', 'replacement', 'parcel package shipment delivery dispatch',
  'account login', 'access permission privileges', 'shift rota roster', 'leave vacation absence',
  'release deployment rollout build launch', 'backup snapshot', 'records archive data', 'migration',
  'queue callback caller', 'van', 'programme print', 'import', 'export', 'campaign post', 'claim wording copy', 'date', 'booking venue hall room',
  'laptop computer loaner equipment device', 'email', 'label address', 'accounting payroll mileage',
  'file', 'crate', 'pilot', 'escort', 'recording demo walkthrough', 'offer candidate', 'outage',
  'workshop', 'meeting', 'event', 'logo', 'schedule', 'ticket', 'report', 'stock inventory', 'supplier vendor',
];
const nouns = new Map(groups.flatMap(group => {
  const words = group.split(' ');
  return words.flatMap(word => [word, word + 's'].map(form => [form, words[0]!] as const));
}));
function objects(text: string) {
  return [...new Set((text.toLowerCase().match(/[a-z]+/g) ?? [])
    .flatMap(word => nouns.get(word) ?? []))];
}

const correction = /\b(?:correction|retracted|disregard|mistaken|in error|draft only|not true|did not happen|that was incorrect|was a mistake|ignore that|false alarm)\b/i;
const reversal = /\b(?:revoked|rescinded|withdrawn|reversed|overturned|cancelled|canceled|denied|rejected)\b/i;
const unsupported = /\b(?:no (?:evidence|proof|confirmation|indication|record)|not (?:sure|confirmed|clear)|unconfirmed|unknown|rumou?r|unverified|unclear|doubt|denies|denied that|speculation|would have|could have|claims? that|draft|supposedly)\b/i;
const event = /\b(checked|found|sent|released|received|arrived|rejected|approved|paused|cancelled|failed|reported|confirmed|escalated|retried|restored|observed|rolled back|issued|assigned|extended|booked|delivered|returned|called|printed|removed|deployed|postponed|rescheduled|refunded|disabled|reversed|switched|shipped|ordered|used|refused|declined|paid|settled|withheld|granted|revoked|denied|dispatched|took|traced|ran|collected|signed|published|cancel(?:ed)|completed|blocked|reverted)\b/i;
const uncertain = /\?|\b(if|whether|would|could|should|might|will|unless|expects?|expected to|plans? to|going to|please|wants?|needs?|perhaps|possibly|apparently|suppose|imagine|recap|perhaps|assumed|allegedly|unsure|wonder|doubt|uncertain|previously|last year|yesterday's report|example|quoted|earlier message)\b|\bmay (?!(?:refund|payment|invoice|order)\b)/i;
const switchTopic = /\b(other|different|separate|unrelated|another|second|alternative|next|previous) (?:\w+ ){0,2}(invoice|bill|order|refund|charge|payment|account|transaction|customer|contract|shipment|supplier|vendor|client|buyer|merchant|parcel|branch|case)\b/i;
const qualifiers = /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?: \d{1,4})?\b|\b(?:invoice|bill|order|refund|charge|transaction|account|payment|parcel|branch|revision|version|batch|ref|id) +#?(?:[a-z]*\d[\w.-]*|[a-z]\b)|(?:[$£€₹]|usd |inr |#)\d[\d,.]*|\bv\d+(?:\.\d+)*\b|\b\d{1,4}[-/]\d{1,2}[-/]\d{1,4}\b/gi;
function keys(text: string) {
  // A leading time adverb locates the update. An attached month identifies the obligation.
  const subject = text.replace(/#\s+/g, '#').replace(/^In (?:January|February|March|April|May|June|July|August|September|October|November|December),\s+/, '');
  const values = (subject.match(qualifiers) ?? []).map(x => x.toLowerCase().replace(/[.,]+$/, ''));
  for (const m of subject.matchAll(/\b(?:in|at|for|to|from) (?:the )?([A-Z][a-z]+(?: [A-Z][a-z]+)*)\b|\b([A-Z][a-z]+|north|south|east|west) (?:branch|depot|office|warehouse|site|location)\b/g)) {
    const place = (m[1] ?? m[2])!.toLowerCase();
    if (!/^(the|a|our|this|their|local|original|regional|another|other)$/.test(place)) values.push(place);
  }
  for (const m of subject.matchAll(/\b(?:branch|site|office|depot|warehouse) (?:in )?([A-Z][a-z]+)\b|\b((?:north|south|east|west)) (?:branch|site|office|depot|warehouse)\b/gi)) {
    if (m[2] || /^[A-Z]/.test(m[1]!)) values.push((m[1] ?? m[2])!.toLowerCase());
  }
  for (const m of subject.matchAll(/\bin ([a-z]{3,})\b/g)) {
    if (!/^(?:the|our|this|full|transit|stock|time|advance|error|writing|person|place|progress|part|cash|question|minutes|hours|days|stages|two|three)$/.test(m[1]!)) values.push(m[1]!);
  }
  return new Set(values);
}

function subject(text: string) {
  const all = objects(text.replace(/\bwe (?:dispatch|release|order|charge|shift|offer) /gi, 'we '));
  const ask = text.split(/\b(?:(?:should|can|shall|could|do) we|whether to)\b/i).at(-1)!;
  const question = ask.split(/[?]/)[0]!;
  const direct = objects(question.replace(/^(?: still)? (?:release|order|charge|shift|offer|import|export) /i, ' '));
  const focus = new Set(direct.length ? direct : all);
  if (/\b(?:payment|refund|invoice) (?:for .{1,45} )?(?:is due|before)\b/i.test(text) && all.includes('payment') && !/\bwe\b/i.test(text)) {
    focus.clear();
    focus.add('payment');
  }
  if (/\bpay (?:the )?(?:vendor|supplier)|\b(?:vendor|supplier) (?:must |should )?pay us/i.test(text)) focus.add('payment');
  if (/\b(?:another|replacement) (?:parcel|package)/i.test(ask)) focus.add('replacement');
  if (/\b(?:launch|deploy) (?:a |the )?(?:hotfix|update)\b/i.test(ask)) focus.add('release');
  // A delivery update can answer a dispatch question even when the nouns change.
  if (focus.has('order') || focus.has('replacement')) focus.add('parcel');
  if (focus.has('programme')) focus.add('file');
  if (focus.has('invoice') && /\b(pay|settle|payment)\b/i.test(text)) focus.add('payment');
  if (focus.has('release')) for (const n of ['pilot', 'queue']) if (all.includes(n)) focus.add(n);
  if (focus.has('release') && all.includes('campaign')) focus.add('campaign');
  const specific = keys(question);
  const identifiers = specific.size ? specific : keys(text);
  const competing = (question.match(/\b(?:invoice|payment|order|parcel|refund|charge) #?\d+/gi)?.length ?? 0) > 1;
  const incoming = /\b(?:supplier|vendor|buyer|customer) (?:must |should |will )?pay us\b/i.test(text);
  return { focus, all, incoming, competing, keys: identifiers, masked: /\[(?:issue|phone|email|person|link)\]/.test(text) };
}

type Subject = ReturnType<typeof subject>;
type Verdict = 'linked' | 'context' | 'conflict';
function assess(s: Subject, text: string, unique: boolean): Verdict {
  const verb = event.exec(text);
  const names = objects(text);
  if (/\b(?:invoice|payment|refund|order|delivery|account|parcel) (?:reconciliation|checklist|details|reminder|notice|report|meeting|workshop|email|template|logo|copy|format|training|agenda|folder|question|discussion|request form)\b/i.test(text)) return 'conflict';
  if (switchTopic.test(text) || /\[/.test(text) || [...keys(text)].some(k => !s.keys.has(k))) return 'conflict';
  if (!verb || uncertain.test(text)) {
    if (names.some(n => s.focus.has(n)) || (!verb && !names.length && text.split(/\s+/).length === 1) ||
        (s.focus.has('replacement') && /\boriginal\b.*\bstock\b/i.test(text))) return 'context';
    return 'conflict';
  }
  if (/\b(?:invoice|order|refund|payment|parcel|charge|subscription|shipment|replacement) (?:was |is )?(?:discussed|mentioned|reviewed)\b/i.test(text)) return 'conflict';
  if (s.focus.has('queue') && /\breported (?:normal|failed|slow) processing\b/i.test(text)) return 'linked';
  if (s.focus.has('date') && /\b(?:dock|warehouse|truck|depot|capacity)\b.*\b(?:full|available|closed)\b/i.test(text)) return 'context';
  if (/^(?:the|a|an|our|this|that)?\s*$/i.test(text.slice(0, verb.index)) ||
      /\b(?:have|has|had) to\b/i.test(text)) return 'conflict';
  if (s.focus.has('payment') && /\b(?:we|finance|the team) (?:released|sent|paid)\b/i.test(text) && s.incoming) return 'conflict';
  if (s.focus.has('payment') && !s.incoming && /\b(?:supplier|vendor) paid us\b/i.test(text)) return 'conflict';
  const after = text.slice(verb.index + verb[0].length);
  const targets = objects(after.split(/\b(?:because|about|regarding|despite|during|concerning|after|before|with|from|for|by|to)\b/i)[0]!);
  if (targets.length > 1 && targets.some(n => !s.focus.has(n) && !s.all.includes(n))) return 'conflict';
  const target = (targets[0] === 'supplier' && targets[1] ? targets[1] : targets[0]) ?? objects(text.slice(0, verb.index)).at(-1);
  if (s.focus.has('payment') && target === 'deposit' && /\bbank confirmed the deposit\b/i.test(text)) return 'linked';
  if (target && s.focus.has(target)) {
    if (/^(?:reported|checked|found|confirmed)$/i.test(verb[0]) &&
        !/\b(?:received|receiving|arrived|failed|delivered|collected|shipped|approved|rejected|on the|still|delivery|deposit|processing|reversed|returned)\b/i.test(after)) return 'conflict';
    return 'linked';
  }
  if (!names.length && unique && s.all.length === 1 && s.keys.size <= 1 &&
      !/^(?:reported|confirmed|checked|found)$/i.test(verb[0]) &&
      /\b(?:it was|it has been|(?:approved|rejected|paid|returned|refused|declined|shipped|dispatched|cancelled|received) it)\b/i.test(text)) return 'linked';
  return 'conflict';
}

// Never promote a hidden row into the display window. A partial row must be an exact,
// contiguous source excerpt with its own actor, action and qualifiers.
export function continuation(entries: readonly Entry[], cutoff: number) {
  const early = entries.filter(row => row.time <= cutoff);
  const prefix = early.map(row => row.text).join(' ');
  const s = subject(prefix);
  const ambiguous = /\b(?:both|two|several|multiple) (?:\w+ )?(?:invoices|charges|payments|refunds|parcels|orders|accounts)\b/i.test(prefix);
  if (s.masked || s.competing || !s.focus.size) return;
  const future = entries.filter(row => row.time > cutoff);
  if (future.some(row => correction.test(row.text))) return;
  let omitted = future.length > 3, linked = false;
  const visible = omitted ? [future[0]!, future[1]!, future.at(-1)!] : future;
  // Never show an earlier event if a possible reversal would be hidden.
  if (omitted && future.slice(2, -1).some(row => reversal.test(row.text))) return;
  const later: Entry[] = [];
  let switched = false;
  for (const [index, row] of visible.entries()) {
    // A competing transaction makes subsequent unqualified references ambiguous.
    if (switchTopic.test(row.text)) switched = true;
    if (unsupported.test(row.text)) {
      if (reversal.test(row.text)) return;
      omitted = true;
      continue;
    }
    if (switched && reversal.test(row.text) && !objects(row.text).length) return;
    if (switched || /\b(?:no\.|nr\.|number)\s*#?\d/i.test(row.text) || /["“”‘]|(?:^|\s)'|\b(?:recap|quoted|hypothetical|imagine|copied|forwarded|according to the minutes)\b/i.test(row.text)) {
      if (reversal.test(row.text)) return;
      omitted = true;
      continue;
    }
    // Do not detach an event from the scope of a question, condition or uncertainty.
    const parts = row.text.split(/(?<=[.?!;])\s+/).flatMap(sentence => uncertain.test(sentence)
      ? [sentence] : sentence.split(/,?\s+(?:and|but|while|then)\s+(?=(?:the |we |they |[A-Z]\w+ |approved |rejected |confirmed |cancelled |paid |booked |refunded |dispatched |released ))/));
    const results = parts.map(part => assess(s, part, !ambiguous && index === 0 && parts.length === 1));
    // A contradictory identifier changes the referent of subsequent generic replies.
    if (parts.some((part, i) => results[i] === 'conflict' &&
        objects(part).some(name => s.focus.has(name)) && [...keys(part)].some(key => !s.keys.has(key)))) {
      switched = true;
    }
    // Withhold rather than extract an approval without its correction or reversal.
    if (parts.some((part, i) => results[i] === 'conflict' && reversal.test(part) &&
        (!objects(part).length || objects(part).some(n => s.focus.has(n))))) return;
    const valid = results.indexOf('linked');
    if (valid >= 0) linked = true;
    if (!results.includes('conflict')) later.push(row);
    else {
      omitted = true;
      // A single excerpt cannot represent two separated events faithfully.
      if (valid !== results.lastIndexOf('linked')) return;
      if (valid >= 0) later.push({ time: row.time, text: parts[valid]! });
    }
  }
  if (linked) return { later, omitted };
}
