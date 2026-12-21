import { createHash } from 'node:crypto';
import { projectEarly, projectLater, type compile } from '../domain/compiler';
import type { Thread } from '../domain/normalize';
import { compilerVersion } from '../domain/pause';
import { compareIds, instant, numericId, object } from '../domain/values';
import { fail } from '../runtime';

export type Candidate = NonNullable<ReturnType<typeof compile>>;

export function hash(parts: readonly unknown[]) {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

// Ignore object insertion order, including inside ADF. Array order remains significant.
export function stable(value: unknown, depth = 0): unknown {
  if (depth > 64) fail('UNAVAILABLE');
  if (Array.isArray(value)) return value.map(item => stable(item, depth + 1));
  if (!object(value)) return value;
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key], depth + 1)]));
}

function comment(row: unknown) {
  if (!object(row) || !numericId(row.id)) fail('UNAVAILABLE');
  const signals = [
    'visibility', 'properties', 'jsdPublic', 'internal', 'isInternal', 'public', 'sd.public.comment',
    'jsdAuthorCanSeeRequest', 'jsdCustomer', 'jsdInternal', 'isInternalNote', 'internalNote',
  ].filter(key => Object.hasOwn(row, key)).map(key => [key, stable(row[key])]);
  return {
    id: row.id, created: instant(row.created), updated: instant(row.updated), signals,
    authorType: object(row.author) ? row.author.accountType : null, body: stable(row.body),
  };
}

// Cover even excluded and omitted rows. No author identities, display names or self URLs.
export function fingerprint({ issue, page }: Thread, item: Candidate) {
  if (!object(issue) || !object(issue.fields) || !object(issue.fields.project) ||
      !object(issue.fields.status) || !object(issue.fields.status.statusCategory) ||
      !object(page) || !Array.isArray(page.comments)) fail('UNAVAILABLE');
  const rows: unknown[] = page.comments;
  return hash([
    compilerVersion, item.issueId, item.projectId, issue.fields.project.projectTypeKey,
    issue.fields.status.statusCategory.key, Object.hasOwn(issue.fields, 'security'),
    issue.fields.security, instant(issue.fields.updated), page.startAt, page.total, page.maxResults,
    rows.map(comment).sort((a, b) => compareIds(a.id, b.id)),
    projectEarly(item, 0), projectLater(item, 0),
  ]);
}
