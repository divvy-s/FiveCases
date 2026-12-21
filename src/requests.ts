import type { ChallengeRequest, DiscoverRequest, OpenRequest, RevealRequest } from '../shared/contract';
import { object } from './domain/values';
import { fail } from './runtime';

export function exact(input: unknown, keys: string[]): input is Record<string, unknown> {
  return object(input) && Object.keys(input).length === keys.length &&
    keys.every(key => Object.hasOwn(input, key));
}

export function discovery(input: unknown): DiscoverRequest {
  if (!exact(input, ['source', 'window'])) fail('INVALID');
  const { source, window } = input;
  if (source === 'jira' && (window === 'recent' || window === 'wide')) return { source, window };
  if (source === 'sample' && window === 'recent') return { source, window };
  fail('INVALID');
}

const handle = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const location = ['sessionId', 'index'];

function slot({ sessionId, index }: Record<string, unknown>): OpenRequest {
  if (typeof sessionId !== 'string' || !handle.test(sessionId) ||
      typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= 5) fail('INVALID');
  return { sessionId, index };
}

export function opening(input: unknown): OpenRequest {
  if (!exact(input, location)) fail('INVALID');
  return slot(input);
}

export function challenge(input: unknown): ChallengeRequest {
  if (!exact(input, ['sessionId', 'condition'])) fail('INVALID');
  const { sessionId, condition } = input;
  if (typeof sessionId !== 'string' || !handle.test(sessionId) ||
      (condition !== 'blank' && condition !== 'cutoff')) fail('INVALID');
  return { sessionId, condition };
}

export function submission(input: unknown): RevealRequest {
  if (!exact(input, [...location, 'move', 'pin', 'stance'])) fail('INVALID');
  const { move, pin, stance } = input;
  if ((move !== 'act' && move !== 'verify' && move !== 'hold' && move !== 'escalate') ||
      (pin !== 'E1' && pin !== 'E2' && pin !== 'E3') ||
      (stance !== 'keep' && stance !== 'change' && stance !== 'unsure')) fail('INVALID');
  return { ...slot(input), move, pin, stance };
}
