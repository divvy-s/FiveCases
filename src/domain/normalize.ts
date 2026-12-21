import { excerpt } from './adf';
import { compareIds, instant, numericId, object } from './values';

export type Entry = Readonly<{ time: number; text: string }>;

// Used only for duplicate detection. Keep wording, order, negation, quantities and questions.
export function evidenceKey(text: string) {
  return text.toLowerCase().replace(/’/g, "'").replace(/^(?:please|hi team|hello team)[, ]+/, '')
    .replace(/[.!]+$/g, '').trim();
}

function unrestricted(row: Record<string, unknown>): boolean {
  // P0 observed jsdPublic=true on ordinary projects. It cannot establish project eligibility.
  if (row.visibility != null || ('jsdPublic' in row && row.jsdPublic !== true) ||
      'internal' in row || 'isInternal' in row || 'public' in row || 'sd.public.comment' in row ||
      'jsdAuthorCanSeeRequest' in row || 'jsdCustomer' in row || 'jsdInternal' in row ||
      'isInternalNote' in row || 'internalNote' in row) return false;
  if (row.properties != null && (!Array.isArray(row.properties) || row.properties.length)) return false;
  return object(row.author) && row.author.accountType === 'atlassian';
}

function timeline(page: unknown, issueUpdated: number): Entry[] | undefined {
  if (!object(page) || page.startAt !== 0 || !Array.isArray(page.comments) ||
      page.total !== page.comments.length || page.total > 30 ||
      typeof page.maxResults !== 'number' || !Number.isSafeInteger(page.maxResults) ||
      page.maxResults < page.total) return;

  const ids = new Set<string>();
  const entries: (Entry & { id: string })[] = [];
  const comments: unknown[] = page.comments;
  for (const row of comments) {
    if (!object(row) || !numericId(row.id) || ids.has(row.id)) return;
    ids.add(row.id);
    const time = instant(row.created), updated = instant(row.updated);
    if (time === undefined || updated === undefined || time > updated || updated > issueUpdated) return;
    if (time !== updated || !unrestricted(row)) continue;
    const text = excerpt(row.body);
    if (text) entries.push({ id: row.id, time, text });
  }
  entries.sort((a, b) => a.time - b.time || compareIds(a.id, b.id));
  const seen = new Set<string>();
  const retained: Entry[] = [];
  for (const { time, text } of entries) {
    const key = evidenceKey(text);
    if (!seen.has(key)) retained.push({ time, text });
    seen.add(key);
  }
  return retained;
}

export type Thread = Readonly<{ issue: unknown; page: unknown }>;

export function normalize({ issue, page }: Thread) {
  if (!object(issue) || !numericId(issue.id) || !object(issue.fields)) return;
  const { project, security, status, updated } = issue.fields;
  const lastUpdate = instant(updated);
  if (!object(project) || !numericId(project.id) ||
      (project.projectTypeKey !== 'business' && project.projectTypeKey !== 'software') ||
      security != null || !object(status) || !object(status.statusCategory) ||
      status.statusCategory.key !== 'done' || lastUpdate === undefined) return;
  const entries = timeline(page, lastUpdate);
  if (!entries) return;
  return { issueId: issue.id, projectId: project.id, entries };
}
