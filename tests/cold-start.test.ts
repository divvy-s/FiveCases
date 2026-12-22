import { channel } from 'node:diagnostics_channel';
import { expect, it, vi } from 'vitest';
import { action, actionContext, host, now, pairReads, storage } from './forge';
import { Budget, Stop } from '../src/runtime';

// Replay the elapsed time of a CPU-throttled Forge cold start without sleeping.
// Advance the resolver clock as the real startup probe completes.
it('lets verified cold startup finish before one search and never credits a warm lookup', async () => {
  host.moduleKey = actionContext.moduleKey;
  const samples: unknown[] = [];
  const observe = (s: unknown) => { samples.push(s); };
  const events = channel('five-cases.model');
  events.subscribe(observe);
  let elapsed = 0;
  vi.spyOn(Date, 'now').mockImplementation(() => now + elapsed);
  const clock = vi.spyOn(performance, 'now').mockImplementation(() => elapsed);
  const delayAcquisition = (ms: number) => {
    clock.mockImplementationOnce(() => elapsed).mockImplementationOnce(() => elapsed += ms);
  };
  try {
    delayAcquisition(7139);
    // Include a second of Jira latency after startup. The old selection
    // deadline would expire before the histories could be inspected.
    host.request.mockImplementation((path: string) => {
      if (path.endsWith('/search/jql')) elapsed += 1000;
      return pairReads(path);
    });
    const result = await action('discoverRelated', {});
    expect(result).toMatchObject({ ok: true });
    expect(samples).toMatchObject([{ preflight: 7139, probe: 1, query: 1 }]);
    expect(host.request.mock.calls.filter(([path]) => path.endsWith('/search/jql'))).toHaveLength(1);
    const saved = storage.size;
    host.request.mockClear();
    delayAcquisition(2001);
    expect(await action('discoverRelated', {})).toEqual({ ok: false, code: 'RETRY' });
    expect(host.request).toHaveBeenCalledTimes(1);
    expect(storage.size).toBe(saved);
    expect(samples[1]).toMatchObject({ preflight: 2001, probe: 0, query: 0 });
  } finally {
    events.unsubscribe(observe);
  }
});

it('caps cold startup, preserves the original resolver deadline and reserves rechecks', () => {
  const budget = new Budget();
  expect(budget.selectionEnd).toBe(now + 8000);
  budget.accountColdStart(1500);
  expect(budget.selectionEnd).toBe(now + 8000);
  budget.accountColdStart(7139);
  expect(budget.selectionEnd).toBe(now + 13139);
  budget.accountColdStart(10_000);
  expect(budget.selectionEnd).toBe(now + 14_000);
  expect(() => budget.accountColdStart(10_001)).toThrow(Stop);
  expect(budget.scanEnd).toBe(now + 10_000);
  vi.spyOn(Date, 'now').mockReturnValue(now + 18_000);
  expect(() => budget.check()).toThrow(Stop);
});
