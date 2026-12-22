import type { Entry } from '../../src/domain/normalize';

// All indices refer to entire sanitized rows of the frozen prefix. No synthesized options.
type Fact = Readonly<{ row: number; text: string }>;
type Evidence = Readonly<{
  subject: Fact;
  limit: Fact;
  choice: Fact;
  action: string;
  alternative?: string;
}>;
type Refusal = 'context' | 'ambiguous' | 'unlinked' | 'constraint' | 'choice' | 'floor' | 'membership';
type Proof = { evidence: Evidence } | { refusal: Refusal };
type Families = { action: (verb: string) => boolean; object: (noun: string) => boolean };

const opening = /^(the [a-z0-9 ]+?) is (?:still )?(?:under review|awaiting approval|on hold|under consideration)\.$/;
const deadline = /^(the [a-z0-9 ]+?|it) (?:must be ([a-z]+)|(?:requires|needs) ([a-z]+)|is due) (?:by|before) (noon|midnight|(?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:[1-9]|1[0-2]) ?[ap]m)\.$/;
const barrier = /^(the [a-z0-9 ]+?|it) cannot be ([a-z]+) until after (noon|midnight|(?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:[1-9]|1[0-2]) ?[ap]m)\.$/;
const question = /^(?:can|could|would|should|shall|do) (?:we|i|the team|the approver|the owner) ([a-z]+) (it|the [a-z0-9 ]+?)(?: now)? or ([a-z]+) (it|the [a-z0-9 ]+?)\?$/;
const shift = /\b(?:not|never|neither|nothing|no|none|nobody|another|other|previous|separate|different|wrong|second|former|either|both|their|already|past|old|next|last|settled|closed|revised|cancelled|instead|and|without|except)\b/;
const qualifier = /^(?:(?:january|february|march|april|may|june|july|august|september|october|november|december|v\d+|revision \d+|\d+) )?[a-z]+(?: (?:v\d+|revision \d+|\d+))?$/;

function participle(verb: string) {
  if (verb === 'pay') return 'paid';
  if (verb === 'send' || verb === 'resend') return verb.slice(0, -1) + 't';
  if (verb === 'ship' || verb === 'stop') return verb + verb.at(-1) + 'ed';
  if (verb === 'run') return 'run';
  if (verb === 'hold') return 'held';
  return verb + (verb.endsWith('e') ? 'd' : 'ed');
}

// Nouns and action families come from the product. Only a fully consumed clause can bind a fact.
// Ambiguous free modifiers or an unresolved actor are insufficient to ground an event.
function context(subject: string, families: Families) {
  const phrase = subject.slice(4);
  if (!qualifier.test(phrase) || (phrase.match(/\d+/g)?.length ?? 0) > 1) return false;
  const nouns = phrase.split(' ').filter(families.object);
  return nouns.length === 1 && !nouns[0]!.endsWith('s');
}

export function support(early: readonly Entry[], families: Families): Proof {
  const rows = early.flatMap((entry, row) => entry.text.toLowerCase().split(/(?<=[.?]) +/)
    .map(text => ({ row, text })));
  if (rows.length < 2 || rows.length > 3 || rows.some(r => shift.test(r.text))) return { refusal: 'ambiguous' };
  const intro = rows.find(r => opening.test(r.text));
  const limit = rows.find(r => deadline.test(r.text));
  const choice = rows.find(r => question.test(r.text) || barrier.test(r.text));
  if (!limit || (rows.length === 3 && !intro)) return { refusal: 'constraint' };
  if (!choice) return { refusal: 'choice' };
  const [, targetName, required, needs, time] = deadline.exec(limit.text)!;
  const name = intro ? opening.exec(intro.text)![1] : targetName;
  if (!name?.startsWith('the ') || !context(name, families)) return { refusal: 'context' };
  const anchor = intro ?? limit;
  const subject = { row: anchor.row, text: name };
  function linked(s: string, fact = choice!) {
    if (s === subject.text) return true;
    if (s !== 'it') return false;
    // A tie cannot supply an antecedent across rows.
    return anchor.row === fact.row ? rows.indexOf(anchor) < rows.indexOf(fact)
      : early[anchor.row]!.time < early[fact.row]!.time;
  }
  if (!linked(targetName!, limit) || (intro && early[intro.row]!.time > early[limit.row]!.time) ||
      (rows.indexOf(limit) > rows.indexOf(choice) && early[limit.row]!.time !== early[choice.row]!.time)) {
    return { refusal: 'unlinked' };
  }
  const direct = question.exec(choice.text);
  let evidence: Evidence;
  if (direct) {
    const [, first, target, second, other] = direct;
    if (!first || !second || !families.action(first) || !families.action(second) || first === second ||
        !linked(target!) || !linked(other!)) return { refusal: 'unlinked' };
    // Two action words such as approve/accept can describe the same outcome.
    const opposed = /^(reject|cancel|stop|pause|hold|delay)$/;
    if (opposed.test(first) === opposed.test(second)) return { refusal: 'choice' };
    if ((required && required !== participle(first)) ||
        (needs && !(needs === 'approval' && first === 'approve'))) return { refusal: 'constraint' };
    evidence = { subject, limit, choice, action: participle(first), alternative: participle(second) };
  } else {
    const [, target, blocked, until] = barrier.exec(choice.text)!;
    if (!linked(target!) || time !== until || !required || required !== blocked) return { refusal: 'constraint' };
    if (early.length === 1 && [...early[0]!.text].length < 110) return { refusal: 'floor' };
    const stems = [required.replace(/ed$/, ''), required.replace(/d$/, ''), 'pay', 'send', 'ship'];
    if (!stems.some(v => families.action(v) && participle(v) === required)) return { refusal: 'choice' };
    evidence = { subject, limit, choice, action: required };
  }
  if (![subject, limit, choice].every(f => early[f.row]?.text.toLowerCase().includes(f.text))) {
    return { refusal: 'membership' };
  }
  return { evidence };
}

export function answers(proof: Evidence, later: readonly Entry[]) {
  const actions = [proof.action, proof.alternative];
  if (proof.action === 'approved') actions.push('rejected');
  // Match the grammatical patient of one asserted event, including every qualifier.
  // A quote, question, extra date, fragment or second transaction cannot complete it.
  return later.some(({ text }) => {
    const line = text.toLowerCase().replace(/\.$/, '');
    return actions.some(verb => verb && (line === proof.subject.text + ' was ' + verb ||
      line === 'we ' + verb + ' ' + proof.subject.text ||
      line === 'the team ' + verb + ' ' + proof.subject.text));
  });
}
