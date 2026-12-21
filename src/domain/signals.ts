import type { Lens } from '../../shared/contract';

const transaction = /\b(orders?|shipments?|parcels?|delivery|dispatch|inventory|stock|invoices?|payments?|refunds?|charges?|payroll|contracts?|quotes?|deposits?|supplier|vendor)\b/;
const operation = /\b(customers?|requests?|jobs?|imports?|exports?|outage|release|deployment|migration|launch|campaign|offer|candidate|new starter|accounts?|laptop|demo)\b/;
const resource = /\b(depot|driver|warehouse|courier|event|venue|booking|attendees|conference|speaker|callers?|queue|shift|slots?)\b/;
const repeat = /\b(replacement|duplicate|retry|resend|send(?:ing)? again|pay twice|charged twice)\b/;
const authority = /\b(approval|approved|permit|permission|sign[- ]?off|signed off|access|authori[sz]ation|policy exception|decision owner)\b/;
const scope = /\b(affected|regions?|rollout|batch|impact|(?:all|multiple|external|internal) (?:users|customers)|single record|limited deployment)\b/;

const question = /\b(?:(?:should|can|do|shall|could|would) (?:we|i)|would you|whether to) (?:still |just |go ahead and )?/;
const nextStep = /^(proceed|wait|hold|delay|pause|stop|continue|start|escalate|verify|check|go ahead|switch|retry)\b/;
const commitment = /^(approve|reject|cancel|promise|commit|pay|refund|issue|grant|extend|book|order|accept|sign|need approval)\b/;
const execution = /^(release|ship|dispatch|publish|send|resend|roll (?:back|out)|deploy|launch|disable|enable|present|run|remove|delete|restore)\b/;
const choice = /\b(which option|approve or|is it safe to (?:continue|proceed|ship)|are we comfortable (?:shipping|releasing|with)|is there a reason to hold|can (?:this|it) go ahead|mak(?:e|ing) (?:a|the) (?:call|decision) on|decide whether)\b|\bchoice\b[^.!?]{0,80}\bor\b/;
const alternatives = /\b(?:instead of|rather than|or (?:wait|hold|delay|proceed|keep|leave|go ahead))\b/;

const pressure = /\b(deadline|cutoff|same[- ]day|expires?|due(?! to)|tonight|today|tomorrow|(?:within|in|another) \w+ (?:minutes?|hours?)|(?:by|before|at|on) (?:the )?(?:\d+|noon|midnight|end of day|close of business|eod|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|next available slot)\b/;
const intent = /\b(needs?|wants?|expects?|requires?|scheduled|announced|propos(?:e|ed)|plans? to|ready to|about to|(?:go|goes) (?:out|live)|(?:sending|trying) again)\b/;
const missing = /\b(pending|missing|blocked|awaiting|unconfirmed|unapproved|unavailable|unresolved|incomplete|unsafe|waiting (?:on|for)|(?:has|have) yet to|without (?:approval|confirmation|permission))\b/;
const uncertainty = /\b(unclear|unknown|uncertain)\b/;
const dependency = /\b(impact|capacity|owner|ownership|availability|permission|approval|authority|address|quantity|amount|status of the payment)\b/;
const capacity = /\b(?:full until|only (?:seats?|holds?|fits?|room for|space for)|only \w+ (?:seats?|slots?) left)\b/;
const conflict = /\b(inconsistent|mismatch|conflicting|contradict(?:s|ory)?|disagree|does not match|do not match)\b/;
const risk = /\b(regression|defect|data loss|lost data|irreversible|permanently|unauthori[sz]ed|disruption|outage|miss(?:es|ing)? (?:the|our) deadline|hit the time limit)\b/;
const doubleAction = /\b(duplicate (?:charge|payment|order|shipment)|(?:pay|charge|send)\b.{0,30}\btwice)\b/;
const contrast = /\b(but|however|although|despite|whereas|on the other hand|yet(?! to))\b/;
const specific = /\b(\d+|one|two|three|noon|midnight|cutoff|deadline|scan|receipt|approval)\b/;

// Only inspect nearby words in the same clause. Never rewrite the displayed evidence.
const negative = /\b(?:no|not|never|without|neither)(?: [\w'-]+){0,3} $/;
function affirmed(clause: string, pattern: RegExp) {
  const match = pattern.exec(clause);
  return !!match && !negative.test(clause.slice(0, match.index));
}

function asksForAction(clause: string) {
  const start = question.exec(clause);
  if (!start || negative.test(clause.slice(0, start.index))) return false;
  const rest = clause.slice(start.index + start[0].length);
  // A practical alternative can supply the fork even when the verb is unfamiliar.
  const options = alternatives.test(rest) && !/^(?:know|have|see|remember|find|list|say)\b/.test(rest);
  return nextStep.test(rest) || commitment.test(rest) || execution.test(rest) || options;
}

function hasGap(clause: string) {
  if (/\bnot only\b/.test(clause)) return false;
  if (/\bno (?:\w+ ){0,2}(?:response|reply|confirmation|pickup scan|sign[- ]off|approval|owner)\b(?! (?:is )?(?:required|needed|necessary|left|pending))/.test(clause)) return true;
  return /\b(?:not|never) (?:yet |been |fully |still |already |able to ){0,3}(?:approv(?:e|ed)|confirm(?:ed)?|cleared|sent|delivered|receiv(?:e|ed)|respond(?:ed)?|replied|signed off|verified|safe|finish|ready)\b/.test(clause)
    || affirmed(clause, missing);
}

function hasConflict(text: string) {
  // Require a comparison, not just two numbers in a status report.
  if (!contrast.test(text)) return false;
  const figures = [...text.matchAll(/\b(?:shows?|says?|lists?|reports?) (\d+)\b/g)];
  return new Set(figures.map(m => m[1])).size > 1;
}

// A single winning lens in the compiler can hide mixed cues. Retrieval
// abstains when any second family is present, even if it was negated.
export function singleFamily(text: string) {
  const signals = decisionSignals([text]);
  if (!signals || signals.lens === 'general') return;
  const lower = text.toLowerCase();
  const families = [repeat.test(lower) || doubleAction.test(lower), authority.test(lower), scope.test(lower)];
  if (families.filter(Boolean).length === 1) return signals.lens;
}

export function decisionSignals(rows: readonly string[]) {
  const text = rows.join('. ').toLowerCase().replace(/’/g, "'").replace(/n't\b/g, ' not');
  if (/\b(?:no need to (?:decide|choose)|no (?:decision|action) (?:is )?(?:required|needed))\b/.test(text)) return;
  const clauses = text.split(/[.,;:!?]|\b(?:but|however|although|whereas|and|despite)\b/).map(s => s.trim());
  const has = (pattern: RegExp) => clauses.some(c => affirmed(c, pattern));
  const permission = clauses.some(c => (affirmed(c, authority) || /\bnot (?:yet )?(?:approved|signed off)\b/.test(c))
    && !/\b(?:approval|permission) (?:is )?not (?:required|needed)\b/.test(c));
  const scoped = has(scope) || /\bnot all (?:users|regions|customers)\b/.test(text);
  const duplicateRisk = has(doubleAction);
  const lens: Lens = has(repeat) || duplicateRisk ? 'repeat' : permission ? 'permission' : scoped ? 'scope' : 'general';
  if (!transaction.test(text) && !operation.test(text) && !resource.test(text) && lens === 'general') return;

  const explicit = clauses.some(asksForAction) || choice.test(text);
  const gap = clauses.some(hasGap);
  const disputed = has(conflict) || hasConflict(text);
  const hazard = has(risk) || duplicateRisk;
  const pressurePresent = has(pressure);
  const proposed = has(intent);
  const uncertain = gap || disputed || hazard || has(capacity)
    || clauses.some(c => affirmed(c, uncertainty) && dependency.test(c));
  // A concrete outstanding transaction can itself be the pending commitment.
  const outstanding = transaction.test(text) && clauses.some(c => hasGap(c)
    && /\b(?:estimate|payment|delivery|shipment|refund|invoice) (?:\w+ ){0,6}(?:pending|blocked)\b/.test(c));
  const implicit = outstanding || (uncertain && (pressurePresent || proposed || (hazard && (gap || disputed))));
  return {
    explicit, implicit, lens, uncertain,
    specific: specific.test(text), contrast: disputed || (uncertain && contrast.test(text)),
  };
}
