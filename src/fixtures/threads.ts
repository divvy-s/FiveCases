// Fictional Jira v3 inputs only. IDs deliberately do not encode ranking priority.
function thread(id: string, day: string, rows: readonly [string, string][]) {
  const comments = rows.map(([time, text], index) => {
    const created = `2026-12-${day}T${time}:00.000+0530`;
    return {
      id: `${id}${index + 1}`, created, updated: created,
      author: { accountType: 'atlassian' }, jsdPublic: true,
      body: {
        type: 'doc', version: 1,
        content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
      },
    };
  });
  return {
    issue: {
      id,
      fields: {
        project: { id: '7001', projectTypeKey: 'business' },
        status: { statusCategory: { key: 'done' } },
        security: null, updated: comments.at(-1)?.updated,
      },
    },
    page: { startAt: 0, maxResults: 30, total: comments.length, comments },
  };
}

export const samples = [
  thread('1005', '08', [
    ['09:04', 'A customer wants a replacement before the 4 pm cutoff. The order is missing from the dispatch dashboard.'],
    ['09:12', 'The carrier shows a pickup scan for the original parcel, but the dashboard is blank. Should we release the replacement now?'],
    ['09:26', 'We released the replacement to make the afternoon collection.'],
    ['16:40', 'The customer reported that both parcels arrived and asked how to return one.'],
  ]),
  thread('1004', '09', [
    ['10:02', 'A customer wants a replacement before the 4 pm cutoff. The order is missing from the dispatch dashboard.'],
    ['10:09', 'The carrier shows label voided for the original parcel, but the dashboard is blank. Should we release the replacement now?'],
    ['10:21', 'The depot confirmed that the original parcel was still on the shelf. We released one replacement.'],
    ['17:05', 'The customer reported receiving one parcel. The original is back in stock.'],
  ]),
  thread('1003', '10', [
    ['11:02', 'The campaign is due at noon and the owner is away. The team has approval for last week\'s wording.'],
    ['11:06', 'Approval pending for the revised claim. Can we publish the previous version instead?'],
    ['11:19', 'We escalated the wording question to the campaign owner and paused the scheduled post.'],
  ]),
  thread('1002', '11', [
    ['13:02', 'An import job is blocked for one region. The next batch is due in twenty minutes.'],
    ['13:06', 'Two other regions have healthy queues, yet the same version runs everywhere. Should we continue the rollout to all regions?'],
    ['13:16', 'We paused only the affected queue and checked the shared worker.'],
    ['13:34', 'The worker reported normal processing outside the original region.'],
  ]),
  thread('1001', '12', [
    ['15:00', 'A supplier request for a revised delivery date is due today. The receiving team says capacity is unclear. Should we promise the earlier date?'],
    ['15:25', 'We sent the earlier date to the supplier before hearing from the receiving team.'],
    ['15:48', 'The receiving team confirmed the dock was full. We sent a revised date.'],
  ]),
] as const;
