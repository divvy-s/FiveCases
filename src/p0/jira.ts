import api, { route, type RequestInit, type Route } from '@forge/api';
import { issueShape, object, pageShape } from './shapes';

const fields = ['project', 'status', 'updated', 'security'];
const windowJql = 'statusCategory = Done AND updated >= -730d';
const ordinary = '(spaceType = "business" OR spaceType = "software")';
const hints = '(comment ~ "please" OR comment ~ "review" OR comment ~ "work" OR comment ~ "check" OR comment ~ "team" OR comment ~ "test" OR comment ~ "update" OR comment ~ "thanks")';

class Unavailable {
  constructor(readonly status: number) {}
}

async function read(path: Route, options?: RequestInit): Promise<unknown> {
  const response = await api.asUser().requestJira(path, options);
  if (!response.ok) throw new Unavailable(response.status);
  return response.json();
}

async function search(predicate: string) {
  const result = await read(route`/rest/api/3/search/jql`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ fields, maxResults: 1, jql: windowJql + predicate + ' ORDER BY updated DESC' }),
  });
  if (!object(result) || !Array.isArray(result.issues) || result.issues.length > 1) {
    throw new Unavailable(0);
  }
  if (!result.issues.length) return;
  const issue = issueShape(result.issues[0]);
  if (!issue) throw new Unavailable(0);
  return issue;
}

function ordinaryType(value: unknown) {
  return value === 'business' || value === 'software';
}

export async function probeJira() {
  let step = 'spaceType';
  let spaceType = 'untested';
  let fallback = 'untested';
  try {
    let first;
    try {
      first = await search(' AND ' + ordinary + ' AND ' + hints);
      spaceType = first ? 'hit' : 'empty';
    } catch (error) {
      if (!(error instanceof Unavailable) || error.status !== 400) throw error;
      spaceType = 'rejected';
    }
    step = 'fallback';
    // Exercise the reduced JQL against the same issue if the first search worked.
    const match = await search(first ? ' AND id = ' + first.id : '');
    fallback = match ? 'hit' : 'empty';
    if (!match || (first && (match.id !== first.id || match.projectId !== first.projectId))) {
      throw new Unavailable(0);
    }
    step = 'issue';
    const current = issueShape(await read(
      route`/rest/api/3/issue/${match.id}?fields=project,status,updated,security`,
    ));
    if (!current || current.id !== match.id || current.projectId !== match.projectId) {
      throw new Unavailable(0);
    }
    step = 'project';
    let type = current.type;
    if (type === undefined) {
      const project = await read(route`/rest/api/3/project/${current.projectId}`);
      if (!object(project) || project.id !== current.projectId) throw new Unavailable(0);
      type = project.projectTypeKey;
    }
    if (!ordinaryType(type) || (match.type !== undefined && match.type !== type) ||
        (first?.type !== undefined && first.type !== type)) throw new Unavailable(0);
    step = 'comments';
    const page = pageShape(await read(
      route`/rest/api/3/issue/${current.id}/comment?startAt=0&maxResults=30`,
    ));
    if (!page) throw new Unavailable(0);
    return {
      step: 'complete', spaceType, fallback, type, lookup: current.type === undefined,
      security: current.securityField, numericId: true, done: true, page,
    };
  } catch (error) {
    // Forge needs its original consent exception to prompt the signed-in user.
    if (error instanceof Error && error.name === 'NEEDS_AUTHENTICATION_ERR') throw error;
    return { step, spaceType, fallback, http: error instanceof Unavailable ? error.status : 0 };
  }
}
