import { decisionSignals, singleFamily } from '../../src/domain/signals';
import { bestRelated, topic } from '../../src/domain/related';
import { catalog, termsFor } from './catalog.mjs';
import { Encoder, cosine } from './encoder.mjs';
import { digest } from '../minilm/model.mjs';

// Directly observed action and subject spans. No concept scores feed this grammar.
const actions = [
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
const settled = /\b(?:already|settled|completed|resolved|closed|paid|refunded|reimbursed|decided|issued|rolled back|we (?:sent|released|approved)|no (?:action|decision) required)\b/;
const completed = /\b(?:was|were|is|are|has been|have been|got) (?:just |finally )?(?:sent|approved|rejected|released|cancelled|shipped|delivered|made|processed|reversed|deployed|restored|granted|booked|confirmed|done)\b/;
const changedSubject = /\b(?:another|other|different|second|separate|unrelated|next|previous|new) (?:\w+ ){0,2}(?:invoice|bill|payment|order|refund|charge|account|contract|shipment|transaction|customer|supplier|vendor|case|ticket)\b|\b(?:switching topics|changing subject|separately|elsewhere)\b/;
const administrative = /\b(?:assign|reassign|ticket status|close (?:this |the )?ticket|change priority|add (?:a )?label|rename|edit summary|update jira)\b/;
const constraint = /\b(?:before|while|without|pending|unverified|awaiting|despite|until|missing|uncertain|waiting for|after|deadline|cutoff)\b[^.?!,]{0,50}/;
const find = (re, text) => re.exec(text)?.[0];
function describe(input) {
  const text = input.toLowerCase();
  const found = actions.filter(([, re]) => re.test(text));
  const [action, pattern] = found[0] ?? [];
  const subject = [...new Set(text.match(objects))];
  // Preserve an explicit verb and direct object even when no catalog action was recognized.
  const request = /\b(?:should|can|could|shall) we ([a-z]+) (?:the |our |an? )?([a-z]{4,})\b/.exec(text);
  const direct = request && !/^(?:do|use|check|wait|hold|see|get|try|keep|make|have|send|take|ask|change|choose|stop|start|avoid|consider)$/.test(request[1])
    ? request[1] + ' ' + request[2] : undefined;
  const spans = [pattern ? find(pattern, text) : request?.[0], subject[0], find(constraint, text), subject[1]].filter(Boolean);
  const phrases = spans.filter((s, i) => !spans.slice(0, i).some(prev => prev.includes(s))).slice(0, 3);
  const words = new Set(text.match(/[a-z]+/g));
  const role = /\b(?:supplier|vendor|merchant|buyer|customer|client)\b/.exec(text)?.[0];
  const direction = /\b(?:supplier|vendor|customer|buyer|merchant|client) (?:must |should |will |to )?(?:pay|refund|reimburse|send)\b|\b(?:pay|refund|reimburse) us\b/.test(text) ? 'in' : 'out';
  const signals = decisionSignals([text]);
  const lens = singleFamily(text);
  const ambiguous = (signals && signals.lens !== 'general' && !lens) || found.length > 1 ||
    (action === 'replace' && !/\b(?:parcel|package|shipment|dispatch)\b/.test(text)) || changedSubject.test(text);
  const polarity = text.replace(/n['’]t\b/g, ' not').replace(/\b(?:cannot|ca not) (?:wait|delay)\b|\bwithout (?:approval|verification|confirmation|inspection|permission)\b/g, '');
  const unsafe = prohibited.test(polarity) || settled.test(text) || completed.test(text) || administrative.test(text) ||
    /\[|[=";]|(?:\bor\b.*\bproject\b)/.test(text);
  return { text, words, phrases, action, direct, role, direction, ambiguous, unsafe, subject,
    lens, gap: phrases.some(span => constraint.test(span)) };
}
export function admit(hint) {
  if (!hint) return false;
  const a = describe(hint);
  const signals = decisionSignals([hint]);
  const pending = signals?.explicit || signals?.implicit ||
    /\b(?:should|can|could|whether|decide|wants|requests|needs|consider|shall|propose|must)\b/.test(a.text);
  return !a.unsafe && a.direction === 'out' && pending && !!(a.action || a.subject.length ||
    (a.gap && /\b(?:approve|remove|ship|transfer|extend|accept|buy|repair|renew|purchase|borrow|open|expand|reserve)\b/.test(a.text)));
}
const has = (text, alias) => (' ' + text.replace(/[^a-z]+/g, ' ') + ' ').includes(' ' + alias + ' ');
export async function prepare(hint, stats) {
  const current = describe(hint);
  const model = new Encoder(stats);
  const result = { current, model, terms: [] };
  const exact = catalog.filter(row => row.aliases.some(phrase => has(current.text, phrase)));
  const literal = exact.length === 1 ? exact[0] : undefined;
  let chosen = literal;
  if (stats.arm[0] === 'S') {
    const vector = await model.vector([hint], 'query');
    const [first, next] = await model.compare(vector);
    const gap = first.mean - next.mean;
    stats.route = { id: first.row.id, mean: first.mean, gap, alias: !!literal, knownAction: !!current.action };
    if (first.mean >= .45 && gap >= .06) {
      chosen = literal && first.row !== literal ? undefined : first.row;
    }
  }
  if (chosen && (!current.action || current.action === chosen.id) && !current.ambiguous &&
      exact.length < 2 && current.direction === 'out') {
    result.terms = termsFor(chosen, current.words);
    stats.anchors = result.terms.filter(term => current.words.has(term));
    stats.concept = chosen.id;
  }
  return result;
}

function grounded(a, b, item) {
  if (a.ambiguous || b.ambiguous || b.unsafe || a.direction !== b.direction ||
      (a.lens && item.lens !== a.lens) || (a.action && b.action && a.action !== b.action)) return;
  if (!b.action || !events[b.action]) return;
  if (!a.action && (!a.direct || a.direct !== b.direct || !a.subject.some(word => b.subject.includes(word)))) return;
  const vendor = role => /^(supplier|vendor|merchant)$/.test(role);
  if (a.role && b.role && vendor(a.role) !== vendor(b.role)) return;
  const content = [...a.words].filter(word => word.length > 3 && !/^(?:should|could|while|from|before|after|this|that|with|will|have|when|then|into|until|what|whether|they|would|today)$/.test(word));
  const lexical = content.filter(word => b.words.has(word)).length / Math.max(1, content.length);
  return .32 + (a.role && b.role ? .16 : .05) + (a.gap && b.gap ? .09 : 0) + .43 * lexical;
}

export async function select(hint, state, pool, stats) {
  const { current, model } = state;
  const hybrid = stats.arm[1] === 'S';
  const origin = hybrid && pool.length ? await model.vector([hint], 'rankOrigin') : null;
  const w = hybrid ? .75 : 0;
  const ranked = [];
  for (const { issueId, early, lens, score: quality } of pool) {
    const item = { issueId, early, lens, score: quality };
    const rows = item.early.map(r => r.text);
    const G = grounded(current, describe(rows.join('. ')), item);
    if (G === undefined) continue;
    const vector = hybrid && await model.vector(rows, 'candidate');
    const S = vector ? await model.measure('similarityMs',
      () => Math.min(1, Math.max(0, cosine(origin, vector)))) : 0;
    const score = (1 - w) * G + w * S;
    ranked.push({ item, score });
    stats.scores.push({ id: item.issueId, G, S, score, hash: vector && digest(Buffer.from(vector.buffer)) });
  }
  ranked.sort((a, b) => b.score - a.score);
  const [first, next] = ranked;
  if (!first || (next && first.score - next.score < .05)) return;
  if (first.score < .55) {
    // Only rescue a unique, independently supported in-pool match.
    const target = topic(hint);
    const supported = target && ranked.filter(({ item }) => bestRelated(target, [item]));
    if (supported?.length !== 1 || supported[0] !== first ||
        stats.scores.find(s => s.id === first.item.issueId).G < .55) return;
  }
  return pool.find(row => row.issueId === first.item.issueId);
}

// Conservatively require a displayed statement of action on the frozen subject.
// A confirmation, question, quoted report or an event about a different object cannot qualify.
const events = {
  retry: /^we retried the (?:payment|charge|debit)$/,
  split: /^we (?:sent|released|paused) the partial shipment$/,
  cancel: /^we (?:cancelled|released) the order$/,
  renew: /^we (?:extended|cancelled) the (?:contract|subscription|agreement)$/,
  sign: /^we (?:approved|rejected) the (?:contract|agreement)$/,
  restore: /^we restored the backup$/,
  delete: /^we removed the (?:records|archive)$/,
  hire: /^we (?:sent|paused|rejected) the (?:job )?offer$/,
  shift: /^we (?:assigned|switched) the shift$/,
  leave: /^we (?:approved|rejected) the (?:vacation|absence|leave)$/,
  supplier: /^we switched (?:supplier|vendor)$/,
  publish: /^we (?:released|paused) the (?:campaign|claim)$/,
  pay: /^(?:we|finance|the team) (?:(?:approved|rejected|paused|released|sent) (?:the |a )?(?:(?:supplier |vendor )?payment)|(?:settled|paid) the (?:invoice|bill|supplier|vendor))(?: by (?:wire|cheque|card))?$/,
  refund: /^(?:we|finance|the team) (?:issued|approved|rejected|paused|released) (?:the |a )?(?:refund|reimbursement)$/,
  dispute: /^(?:we|finance) (?:checked|reversed|rejected) the (?:charge|debit)$/,
  replace: /^(?:we|the depot) (?:released|shipped|sent|paused|cancelled) (?:the |a |one )?replacement(?: parcel)?(?: to (?:meet|make) the (?:\w+ )?(?:collection|cutoff|deadline))?$/,
  rollback: /^(?:we|the team) (?:rolled back|reverted|paused|restored) the (?:deployment|release|build|version)$/,
  launch: /^we (?:deployed|paused|released) the (?:build|release|deployment)$/,
  grant: /^we (?:approved|rejected) (?:the )?access$/,
  revoke: /^we disabled the account$/,
  book: /^we (?:booked|released) the (?:venue|hall|room)$/,
};
export function linked(item) {
  const early = describe(item.early.map(row => row.text).join('. '));
  const event = events[early.action];
  if (!event || early.unsafe || early.ambiguous ||
      /\b(?:january|february|march|april|may|june|july|august|september|october|november|december|revision|first|second|\d+)\s+(?:\w+ )?(?:invoice|bill|refund|charge|payment|account)|\b(?:invoice|refund|account|charge|bill|payment) #?\d/.test(early.text)) return false;
  // A switch can occur in a preceding sentence or a separate visible update.
  // A hidden middle cannot establish referent continuity to the final slot.
  for (const row of item.later.slice(0, item.omitted ? 2 : 3)) {
    const text = row.text.toLowerCase();
    if (changedSubject.test(text) || /\b(?:invoice|account|bill|charge|refund|transaction|payment) (?:#?\d+|[a-z]-\d+)|\[(?:issue|person)\]/.test(text)) return false;
    if (text.split(/(?<=\.)\s+/).some(sentence => {
      const fact = sentence.replace(/\.$/, '');
      if (!event.test(fact)) return false;
      const subject = fact.match(objects) ?? [];
      return subject.length > 0 && subject.every(word => early.subject.includes(word) ||
        (word === 'payment' && early.action === 'pay' && subject.length > 1));
    })) return true;
  }
  return false;
}
