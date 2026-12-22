export function thread(rows) {
  const comments = rows.map((text, i) => {
    const created = new Date(Date.UTC(2026, 0, 1, 9, i)).toISOString();
    return { id: String(100 + i), created, updated: created, author: { accountType: 'atlassian' },
      jsdPublic: true, body: { type: 'doc', version: 1,
        content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] } };
  });
  return {
    issue: { id: '8001', fields: { project: { id: '7001', projectTypeKey: 'business' },
      status: { statusCategory: { key: 'done' } }, security: null, updated: comments.at(-1).updated } },
    page: { startAt: 0, maxResults: 30, total: comments.length, comments },
  };
}
export const recent = { source: 'jira', window: 'recent' };
export const older = { source: 'jira', window: 'wide' };
export const choice = { move: 'verify', pin: 'E1', stance: 'keep' };
export const limit = 'The June refund must be approved before noon.';
export const ask = 'Should the team approve it now or reject it?';
export const yes = 'The June refund was approved.';
export const no = 'The June refund was rejected.';
export const single = [limit + ' ' + ask, yes];
export const distributed = [limit, ask, yes];
export const indirect = [limit, 'It cannot be approved until after noon.', no];
