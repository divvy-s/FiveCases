import { samples } from '../src/fixtures/threads';

export const opening = 'A customer wants to change an order before the depot closes. Should we ship today?';
export const event = 'The depot confirmed the order was on the morning truck.';

export function doc(...content: unknown[]) {
  return { type: 'doc', version: 1, content };
}

export function paragraph(...content: unknown[]) {
  return { type: 'paragraph', content };
}

export function words(text: string) {
  return { type: 'text', text };
}

export function comment(minute: number, text: string, overrides: Record<string, unknown> = {}) {
  const created = `2026-12-01T00:${String(minute).padStart(2, '0')}:00.000Z`;
  return {
    id: String(100 + minute), created, updated: created, author: { accountType: 'atlassian' },
    body: doc(paragraph(words(text))), ...overrides,
  };
}

export function thread(...comments: unknown[]) {
  return {
    issue: { ...samples[0].issue, id: '57001' },
    page: { startAt: 0, maxResults: 30, total: comments.length, comments },
  };
}
