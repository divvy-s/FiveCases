import type { CaseMethods, ChallengeRequest, DiscoverRequest, OpenRequest, Result, RevealRequest } from '../../../shared/contract';

export type Request =
  | { method: 'discoverRelated'; input: Record<string, never> }
  | { method: 'checkRelated'; input: OpenRequest }
  | { method: 'discover'; input: DiscoverRequest }
  | { method: 'open'; input: OpenRequest }
  | { method: 'challenge'; input: ChallengeRequest }
  | { method: 'reveal'; input: RevealRequest };

export type Failure = Extract<Result<never>, { ok: false }>;

function bridgeFailure(error: unknown): Failure {
  if (error && typeof error === 'object') {
    const message = 'message' in error ? String(error.message) : '';
    const status = 'status' in error ? error.status : undefined;
    if (status === 403 || status === 404 || /forbidden|access denied|\b403\b/i.test(message)) {
      return { ok: false, code: 'UNAVAILABLE' };
    }
    if (status === 401 || ('name' in error && error.name === 'NEEDS_AUTHENTICATION_ERR') ||
        /NEEDS_AUTHENTICATION_ERR|consent required|not authorized|authentication required/i.test(message)) {
      return { ok: false, code: 'AUTH' };
    }
    const reset = 'rateLimitReset' in error ? Number(error.rateLimitReset) : NaN;
    if (status === 429 || Number.isFinite(reset) || /rate.limit|too many requests|429/i.test(message)) {
      const headers = 'headers' in error ? error.headers : undefined;
      const retry = headers instanceof Headers ? headers.get('Retry-After')?.trim() : undefined;
      const delay = !retry ? NaN : /^\d+$/.test(retry) ? Number(retry) : (Date.parse(retry) - Date.now()) / 1000;
      const seconds = Math.max(Number.isFinite(delay) ? delay : 0,
        Number.isFinite(reset) ? (reset > 1e9 ? reset - Date.now() / 1000 : reset) : 0);
      return { ok: false, code: 'RATE_LIMITED', retryAfterSeconds: seconds > 0 ? Math.ceil(seconds) : 25 };
    }
  }
  return { ok: false, code: 'RETRY' };
}

export async function send(request: Request) {
  try {
    const { makeInvoke } = await import('@forge/bridge');
    const invoke = makeInvoke<CaseMethods>();
    switch (request.method) {
      case 'discoverRelated': return await invoke('discoverRelated', request.input);
      case 'checkRelated': return await invoke('checkRelated', request.input);
      case 'discover': return await invoke('discover', request.input);
      case 'open': return await invoke('open', request.input);
      case 'challenge': return await invoke('challenge', request.input);
      case 'reveal': return await invoke('reveal', request.input);
    }
  } catch (error) {
    return bridgeFailure(error);
  }
}

export async function openIssue(key: string) {
  if (!/^[A-Z][A-Z0-9_]*-[1-9]\d*$/.test(key)) throw new Error('Invalid source');
  const { router } = await import('@forge/bridge');
  await router.open('/browse/' + key);
}
