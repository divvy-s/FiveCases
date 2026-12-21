import type { EarlyCase, Pin } from '../../../shared/contract';

// Match complete, single-topic statements. A mention, a question or an extra
// clause could be a guess, contradict the fact or answer the other question.
const opening = /^(?:a|the) customer (?:wants|needs|requests|has requested|is asking for) a replacement (?:parcel|shipment|order)(?: for (?:(?:an|the|their) order|a missing order))?(?: today)?[.]?$/i;
const topics = [
  {
    label: 'What does the carrier report?',
    statement: /^(?:the )?carrier (?:(?:shows|reports|recorded|has recorded) (?:a|no)|has not recorded a) (?:pickup|collection|delivery) scan(?: for the (?:original|first) (?:parcel|shipment|order))?[.]?$/i,
  },
  {
    label: 'What is the dispatch deadline?',
    statement: /^(?:the )?dispatch (?:deadline|cutoff|cut-off) is (?:at )?(?:noon|midnight|(?:[1-9]|1[0-2])(?::[0-5]\d)? ?[ap]m|(?:[01]?\d|2[0-3]):[0-5]\d)(?: today)?[.]?$/i,
  },
] as const;

type Question = Readonly<{ id: Pin; label: string }>;

export function questionsFor({ evidence, cutoff }: EarlyCase): readonly Question[] | undefined {
  const [first, second, third] = evidence;
  if (evidence.length !== 3 || first?.id !== 'E1' || second?.id !== 'E2' || third?.id !== 'E3' ||
      !opening.test(first.text)) return;

  // Supporting updates can tie at the frozen cutoff. Never invent an opening
  // order within a tie or move the compiler's decision point.
  if (!(Date.parse(first.at) < Date.parse(second.at) && Date.parse(second.at) <= Date.parse(third.at)
      && third.at === cutoff)) return;

  const questions: Question[] = [];
  for (const row of [second, third]) {
    const matches = topics.filter(topic => topic.statement.test(row.text));
    const [match] = matches;
    if (!match || matches.length !== 1 || questions.some(q => q.label === match.label)) return;
    questions.push({ id: row.id, label: match.label });
  }
  return questions;
}
