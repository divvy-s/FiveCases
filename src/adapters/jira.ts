import { clause as approvedClause } from '../domain/catalog';
import api, { route, type RequestInit, type Route } from '@forge/api';
import type { DiscoverRequest } from '../../shared/contract';
import { instant, numericId, object } from '../domain/values';
import { fail, Stop } from '../runtime';

type Window = DiscoverRequest['window'];
const dates = {
  recent: 'updated >= -180d',
  wide: 'updated >= -730d AND updated < -180d',
};
const ordinary = '(spaceType = "business" OR spaceType = "software")';
const hints = ['confirm', 'check', 'approval', 'duplicate', 'customer', 'replacement',
  'retry', 'impact', 'request', 'missing', 'pending', 'blocked'];
const predicate = '(' + hints.map(word => `comment ~ "${word}"`).join(' OR ') + ')';

export class JqlError {}

function unsupportedQuery(body: unknown) {
  if (!object(body) || !Array.isArray(body.errorMessages) || !body.errorMessages.length ||
      (body.errors != null && (!object(body.errors) || Object.keys(body.errors).length))) return false;
  return body.errorMessages.every((message: unknown) => typeof message === 'string' &&
    !/permission|denied|forbidden|authori[sz]|access/i.test(message) &&
    /error in (?:the )?jql query|jql syntax|syntax error|field ['"]?(?:spacetype|comment)['"]? (?:does not exist|is not searchable)|(?:unknown|unrecognized) (?:jql )?field ['"]?(?:spacetype|comment)\b|operator .+ is not supported by the ['"]?comment['"]? field/i.test(message));
}

async function read(path: Route, options?: RequestInit): Promise<unknown> {
  const response = await api.asUser().requestJira(path, options);
  if (response.ok) {
    const data: unknown = await response.json();
    if (!object(data) || data.error != null ||
        (data.errors != null && (!object(data.errors) || Object.keys(data.errors).length)) ||
        (data.errorMessages != null && (!Array.isArray(data.errorMessages) || data.errorMessages.length))) {
      fail('RETRY');
    }
    return data;
  }
  if (options?.method === 'POST' && response.status === 400 && unsupportedQuery(await response.json())) {
    throw new JqlError();
  }
  if (response.status === 401) fail('AUTH');
  if (response.status === 403 || response.status === 404) fail('UNAVAILABLE');
  if (response.status === 429) {
    const retry = response.headers?.get('Retry-After')?.trim();
    const delay = !retry ? NaN : /^\d+$/.test(retry) ? Number(retry)
      : Math.max(0, Math.ceil((Date.parse(retry) - Date.now()) / 1000));
    throw new Stop({ ok: false, code: 'RATE_LIMITED',
      ...(Number.isSafeInteger(delay) ? { retryAfterSeconds: delay } : {}) });
  }
  fail('RETRY');
}

export function historyPage(project: string, ids: string[], token: string | undefined) {
  if (!numericId(project)) fail('INVALID');
  const filter = ['statusCategory = Done', dates.recent, 'project = ' + project];
  if (ids.length) filter.push(approvedClause(ids));
  return read(route`/rest/api/3/search/jql`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ jql: filter.join(' AND ') + ' ORDER BY updated DESC',
      fields: ['project', 'status', 'updated', 'security', 'summary'], maxResults: 100, nextPageToken: token }),
  });
}

export async function search(window: Window, mode: 'first' | 'broad' | 'reduced', projectId?: string) {
  const clauses = ['statusCategory = Done', dates[window]];
  if (projectId !== undefined) {
    if (!numericId(projectId)) fail('INVALID');
    clauses.push('project = ' + projectId);
  }
  if (mode !== 'reduced') clauses.push(ordinary);
  if (mode === 'first' && window === 'recent') clauses.push(predicate);
  const data = await read(route`/rest/api/3/search/jql`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ jql: clauses.join(' AND ') + ' ORDER BY updated DESC',
      fields: ['project', 'status', 'updated', 'security'], maxResults: 24 }),
  });
  if (!object(data) || !Array.isArray(data.issues) || data.issues.length > 24) fail('RETRY');
  const issues: unknown[] = data.issues;
  return issues;
}

export function issue(value: unknown, open = false) {
  if (!object(value) || !numericId(value.id) || !object(value.fields)) return;
  const { project, security, updated, status } = value.fields;
  if (!object(project) || !numericId(project.id) || security != null || instant(updated) === undefined ||
      !object(status) || !object(status.statusCategory)) return;
  const category = status.statusCategory.key;
  if (open ? category !== 'new' && category !== 'indeterminate' : category !== 'done') return;
  return { id: value.id, projectId: project.id, type: project.projectTypeKey, key: value.key,
    fields: value.fields };
}

export type Issue = NonNullable<ReturnType<typeof issue>>;

export async function lookup(projectId: string) {
  const data = await read(route`/rest/api/3/project/${projectId}`);
  if (!object(data) || data.id !== projectId) fail('UNAVAILABLE');
  return data.projectTypeKey;
}

export function resolve(hit: Issue, type: unknown) {
  if (type !== 'software' && type !== 'business') return;
  const { updated, status, security } = hit.fields;
  return {
    id: hit.id,
    fields: {
      updated, status, project: { id: hit.projectId, projectTypeKey: type },
      ...(Object.hasOwn(hit.fields, 'security') ? { security } : {}),
    },
  };
}

export function comments(id: string) {
  return read(route`/rest/api/3/issue/${id}/comment?startAt=0&maxResults=30`);
}

export async function current(id: string) {
  return issue(await read(route`/rest/api/3/issue/${id}?fields=project,status,updated,security`));
}

export async function origin(id: string) {
  return issue(await read(route`/rest/api/3/issue/${id}?fields=project,status,updated,security,summary,resolution`), true);
}
