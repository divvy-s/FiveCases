export function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function id(value: unknown): value is string {
  return typeof value === 'string' && /^[1-9]\d*$/.test(value);
}

function instant(value: unknown) {
  if (typeof value !== 'string' ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:?\d\d)$/.test(value)) return;
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : undefined;
}

export function issueShape(value: unknown) {
  if (!object(value) || !id(value.id) || !object(value.fields)) return;
  const { project, status, updated, security } = value.fields;
  if (!object(project) || !id(project.id) || !object(status) ||
      !object(status.statusCategory) || status.statusCategory.key !== 'done' ||
      instant(updated) === undefined || security != null) return;
  return {
    id: value.id,
    projectId: project.id,
    type: project.projectTypeKey,
    securityField: Object.hasOwn(value.fields, 'security') ? 'null' : 'omitted',
  };
}

// Check only the v3 envelope. Parsing or projecting discussion text belongs to P1.
export function pageShape(value: unknown) {
  if (!object(value) || value.startAt !== 0 || !Array.isArray(value.comments) ||
      value.total !== value.comments.length || value.total > 30 ||
      typeof value.maxResults !== 'number' || !Number.isInteger(value.maxResults) ||
      value.maxResults < value.total) return;
  const seen = new Set<string>();
  let restricted = 0, adf = 0, sameInstant = 0, edited = 0, compactOffset = 0, defaultPublic = 0;
  const comments: unknown[] = value.comments;
  for (const entry of comments) {
    if (!object(entry) || !id(entry.id) || seen.has(entry.id)) return;
    seen.add(entry.id);
    // Jira v3 defaults jsdPublic to true even outside JSM. It never grants access.
    const ambiguous = 'jsdPublic' in entry && entry.jsdPublic !== true;
    const properties = entry.properties;
    if (entry.visibility != null || ambiguous || 'internal' in entry ||
        (properties != null && (!Array.isArray(properties) || properties.length > 0)) ||
        (object(entry.author) && entry.author.accountType === 'app')) {
      restricted++;
      continue;
    }
    if (entry.jsdPublic === true) defaultPublic++;
    const { body, created, updated } = entry;
    if (!object(body) || body.type !== 'doc' || body.version !== 1 || !Array.isArray(body.content)) continue;
    adf++;
    const start = instant(created), end = instant(updated);
    if (start === undefined || end === undefined || end < start) continue;
    if (typeof created === 'string' && /[+-]\d{4}$/.test(created)) compactOffset++;
    if (start === end) sameInstant++;
    else edited++;
  }
  return { total: seen.size, restricted, adf, sameInstant, edited, compactOffset, defaultPublic };
}
