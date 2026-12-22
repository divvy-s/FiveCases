import { decisionSignals, singleFamily } from './signals';
import { catalog, termsFor, type Intent } from './catalog';

// Directly observed action and subject spans. No concept scores feed this grammar.
const actions: [string, RegExp][] = [
  ['pay', /\b(?:pay (?:the |a |our )?(?:vendor|supplier|bill|invoice)|settle (?:the |an? |our )?(?:invoice|bill)|(?:release|send|make|approve) (?:the |a )?(?:supplier |vendor |invoice )?payment|remit funds)\b/],
  ['refund', /\b(?:issue (?:the |a )?refund|refund (?:the |a |our )?(?:customer|buyer|client|purchase|order)|approve (?:a |the )?refund|reimburse|return the purchase price|give (?:the )?(?:customer|buyer) (?:their )?money back)\b/],
  ['dispute', /\b(?:investigate|dispute|challenge|chargeback)\b.{0,32}\b(?:charge|debit|payment)\b|\bdisputed charge\b/],
  ['replace', /\b(?:replacement|reship|send another (?:parcel|package))\b/],
  ['rollback', /\b(?:roll back|rollback|revert|undo the release|(?:restore|return to|go back to|switch back to) (?:the )?(?:prior|previous|last|older|old) (?:build|version|release))\b/],
  ['launch', /\b(?:deploy|launch|roll out)\b/],
  ['grant', /\b(?:grant|give|enable|allow)\b.{0,32}\b(?:access|permission|privileges)\b/],
  ['revoke', /\b(?:disable|suspend|revoke)\b/],
  ['book', /\b(?:book|reserve) (?:the |a )?(?:hall|venue|room)\b/],
  ['retry', /\b(?:retry|repeat) (?:the |a )?(?:debit|payment|charge)\b/],
  ['split', /\b(?:partial shipment|split (?:the |a )?(?:shipment|delivery))\b/],
  ['cancel', /\b(?:stop|cancel|withdraw) (?:the |an? )?(?:order|purchase)\b/],
  ['renew', /\b(?:renew|extend) (?:the |a )?(?:contract|subscription|agreement)\b/],
  ['sign', /\bsign (?:the |an? )?(?:contract|agreement)\b/],
  ['restore', /\b(?:restore|load|recover)\b.{0,24}\bbackup\b/],
  ['delete', /\b(?:purge|erase|delete|remove)\b.{0,24}\b(?:records|archive|data)\b/],
  ['hire', /\b(?:hire|offer the role|job offer)\b/],
  ['shift', /\b(?:cover|trade|swap)\b.{0,18}\bshift\b/],
  ['leave', /\b(?:approve|grant|allow)\b.{0,20}\b(?:vacation|absence|leave)\b/],
  ['supplier', /\b(?:change|switch|replace) (?:the )?(?:vendor|supplier)\b/],
  ['publish', /\bpublish\b.{0,32}\b(?:campaign|claim|copy)\b/],
  ['print', /\b(?:print|logo|format|branding)\b/],
  ['resend', /\b(?:resend|receipt copy)\b/],
];
const objects = /\b(?:supplier|vendor|invoice|bill|payment|refund|reimbursement|charge|debit|parcel|package|shipment|deployment|build|version|release|account|access|permission|venue|room|hall|replacement|order|contract|shift|candidate|backup|records|leave|vacation|campaign|claim|archive|agreement|subscription|offer|absence|role)\b/g;
const prohibited = /\b(?:cannot|can't|can’t|not|never|avoid|without|no|don't|don’t|mustn't)\b/;
const settled = /\b(?:already|done|settled|completed|resolved|closed|paid|refunded|reimbursed|decided|issued|rolled back|we (?:sent|released|approved)|(?:we|finance|team) (?:rejected|cancelled|shipped|deployed|completed|granted)|no (?:action|decision) required)\b/;
const completed = /\b(?:was|were|is|are|has been|have been|got) (?:just |finally )?(?:sent|approved|rejected|released|cancelled|shipped|delivered|made|processed|reversed|deployed|restored|granted|booked|confirmed|done)\b/;
const changedSubject = /\b(?:another|other|different|second|separate|unrelated|next|previous|new) (?:\w+ ){0,2}(?:invoice|bill|payment|order|refund|charge|account|contract|shipment|transaction|customer|supplier|vendor|case|ticket)\b|\b(?:switching topics|changing subject|separately|elsewhere)\b/;
const administrative = /\b(?:assign|reassign|ticket status|close (?:this |the )?ticket|priority|status update|change priority|add (?:a )?label|rename|edit summary|update jira)\b/;
const constraint = /\b(?:before|while|without|pending|unverified|awaiting|despite|until|missing|uncertain|waiting for|after|deadline|cutoff)\b[^.?!,]{0,50}/;
export function describe(input: string) {
  const text = input.toLowerCase();
  const found = actions.filter(([, re]) => re.test(text));
  const [action] = found[0] ?? [];
  const subject = [...new Set(text.match(objects))];
  const words = new Set<string>(text.match(/[a-z]+/g) ?? []);
  const role = /\b(?:supplier|vendor|merchant|buyer|customer|client)\b/.exec(text)?.[0];
  const direction = /\b(?:supplier|vendor|customer|buyer|merchant|client) (?:must |should |will |to )?(?:pay|refund|reimburse|send)\b|\b(?:pay|refund|reimburse) us\b/.test(text) ? 'in' : 'out';
  const signals = decisionSignals([text]);
  const lens = singleFamily(text);
  const ambiguous = (signals && signals.lens !== 'general' && !lens) || found.length > 1 ||
    (action === 'replace' && !/\b(?:parcel|package|shipment|dispatch)\b/.test(text)) || changedSubject.test(text);
  const polarity = text.replace(/\bno pickup scan\b/g, '').replace(/n['’]t\b/g, ' not').replace(/\b(?:cannot|ca not) (?:wait|delay)\b|\bwithout (?:approval|verification|confirmation|inspection|permission)\b/g, '');
  const unsafe = prohibited.test(polarity) || settled.test(text) || completed.test(text) || administrative.test(text) ||
    /\[|[=";]|(?:\bor\b.*\bproject\b)/.test(text);
  return { text, words, action, role, direction, ambiguous, unsafe, subject,
    lens, gap: constraint.test(text) };
}

export type Description = ReturnType<typeof describe>;

export function admit(hint: string) {
  const a = describe(hint);
  if (a.unsafe || a.direction !== 'out' || a.ambiguous ||
      /\b(?:ticket|jira|calendar|meeting|meeting minutes|reminder|agenda|checklist|documentation|weekly report)\b/.test(a.text)) return;
  const pending = /\b(?:should|can|could|whether|decide|wants|requests|needs|consider|shall|propose|must|risk|or wait)\b/.test(a.text);
  const tension = /\b(?:but|yet|while|despite|before|pending|missing|without|unclear|uncertain|awaiting)\b/.test(a.text);
  const concrete = [...a.words].filter(word => word.length >= 4 &&
    !/^(?:should|could|shall|must|what|when|that|this|proceed|urgent|urgently|immediate|attention|important|critical|urgency|something|matter|handle|quickly|soon|possible|time|immediately|action|take|move|forward|decide|right|away|today|tomorrow|decision|pending|request|needs|before|while|please|help|with|have|from|wait|issue|customer|team|wants|requests|replacement)$/.test(word));
  if (!pending && !(tension && (decisionSignals([hint])?.implicit || a.gap))) return;
  if (!concrete.length || (!a.action && !a.subject.length && concrete.length < 2)) return;
  return a;
}

export function expansion(current: Description, intent?: Intent) {
  const words = ' ' + current.text.replace(/[^a-z]+/g, ' ') + ' ';
  const exact = catalog.filter(row => row.aliases.some(alias => words.includes(' ' + alias + ' ')));
  if (exact.length > 1 || (intent && exact.length && exact[0] !== intent)) return [];
  const chosen = intent ?? exact[0];
  return chosen && (!current.action || current.action === chosen.id) ? termsFor(chosen, current.words) : [];
}

const vendor = (role: string) => /^(supplier|vendor|merchant)$/.test(role);
// Selecting a payment rail and deciding whether to release funds are different choices.
const paymentMethod = /\b(?:by|via|using|choose between) (?:a |the )?(?:wire|transfer|card|cheque|check|cash|bank transfer)\b/;
const qualifier = /\b(?:before|without|pending|awaiting|unverified|missing)\b/;
export function grounded(a: Description, b: Description, intent?: Intent) {
  if (b.ambiguous || b.unsafe || a.direction !== b.direction || !b.action ||
      (a.action && a.action !== b.action) || (a.role && b.role && vendor(a.role) !== vendor(b.role))) return;
  if (b.action === 'pay' && paymentMethod.test(a.text) !== paymentMethod.test(b.text)) return;
  if (b.action === 'replace' && /\b(?:track|cancel|stop|locate|return|repair|recall|trace)\b.{0,25}\breplacement\b/.test(a.text + '. ' + b.text)) return;
  if (a.lens && b.lens && a.lens !== b.lens) return;
  if ((qualifier.test(a.text) && /\bafter (?:approval|verification|inspection|clearance|delivery)\b/.test(b.text)) ||
      (qualifier.test(b.text) && /\bafter (?:approval|verification|inspection|clearance|delivery)\b/.test(a.text))) return;
  const content = [...a.words].filter(word => word.length > 3 &&
    !/^(?:should|could|while|from|before|after|this|that|with|will|have|when|then|into|until|what|whether|they|would|today)$/.test(word));
  const shared = content.filter(word => b.words.has(word));
  if (!a.action) {
    // A concept can supply missing vocabulary, never reverse an observed action.
    if (!intent || intent.id !== b.action || !a.gap ||
        /\b(?:print|modify|update the|translate|cancel|stop|collect|request a copy|confirm receipt|reverse|block|deny|delay|reject|track|trace|locate|audit|file|report|design|schedule|repair|format|rename)\b/.test(a.text)) return;
    if (!shared.length && !b.gap) return;
  }
  const lexical = shared.length / Math.max(1, content.length);
  return .32 + (a.role && b.role ? .16 : .05) + (a.gap && b.gap ? .09 : 0) + .43 * lexical;
}
