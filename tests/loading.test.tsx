// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { App } from '../static/app/src/App';

const bridge = vi.hoisted(() => ({ send: vi.fn(), close: vi.fn() }));
vi.mock('@forge/bridge', () => ({ makeInvoke: () => bridge.send, view: { close: bridge.close } }));
const button = (name: string) => screen.getByRole('button', { name });
const click = (name: string) => fireEvent.click(button(name));
const tick = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
const slow = 'Large discussions can take a moment.';
const recent = 'Looking for a decision in work you can read…';
const find = 'Find a case';
const wait = () => {
  let resolve!: (value: unknown) => void;
  const promise = new Promise<unknown>(done => { resolve = done; });
  bridge.send.mockReturnValueOnce(promise);
  return (result: unknown) => act(async () => { resolve(result); });
};
function success(source = 'jira') {
  const at = new Date().toISOString();
  const evidence = [{ id: 'E1', text: 'Synthetic evidence', at }];
  return { ok: true, value: { source, count: 1, sessionId: 'synthetic',
    expiresAt: new Date(Date.now() + 1800000).toISOString(), case: { cutoff: at, index: 0, evidence } } };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  bridge.send.mockReset();
  bridge.close.mockReset();
});
afterEach(async () => {
  cleanup();
  await tick(20); // Let jsdom finish its focus frame before checking request timers.
  expect(vi.getTimerCount()).toBe(0);
  vi.useRealTimers();
});

it('keeps one live label, one lookup and keyboard focus across the six and twelve second boundaries', async () => {
  const finish = wait();
  render(<App />);
  const status = screen.getByRole('status');
  const start = button(find);
  act(() => { start.click(); start.click(); });
  await tick();
  expect(screen.getByRole('status')).toBe(status);
  expect(status.textContent).toBe(recent);
  expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
  expect(status.closest('[aria-busy=true]')).toBeNull();
  expect(document.querySelectorAll('[aria-busy=true] [aria-hidden=true] .lookup-line')).toHaveLength(2);
  button('Try examples').focus();
  await tick(5999);
  expect(screen.queryByText(slow)).toBeNull();
  await tick(1);
  expect(screen.getByText(slow).closest('[aria-busy=true], [role=status]')).toBeNull();
  await tick(6000);
  expect(document.activeElement).toBe(button('Try examples'));
  expect(button('Return to start')).toBeTruthy();
  expect(status.textContent).toBe(recent);
  expect(bridge.send.mock.calls).toEqual([['discover', { source: 'jira', window: 'recent' }]]);
  await finish(success());
  await tick();
  expect(screen.queryByText(slow)).toBeNull();
  expect(document.querySelector('[aria-busy=true]')).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
});

it('shows fast success before the animation delay', async () => {
  bridge.send.mockResolvedValueOnce(success());
  render(<App />);
  click(find);
  await tick();
  expect(screen.getByText('Synthetic evidence')).toBeTruthy();
  expect(screen.queryByText(recent)).toBeNull();
});

it('keeps manual Older separate and resets timers on fictional switch, ignoring stale error', async () => {
  bridge.send.mockResolvedValueOnce({ ok: false, code: 'EMPTY' });
  const older = wait();
  const sample = wait();
  render(<App />);
  click(find);
  await tick();
  click('Search older work');
  await tick(12000);
  expect(screen.getByText('Checking older discussions…')).toBeTruthy();
  click('Try examples');
  await tick();
  expect(screen.getByText('Opening fictional examples…')).toBeTruthy();
  expect(screen.queryByText(slow)).toBeNull();
  await sample(success('sample'));
  await older({ ok: false, code: 'AUTH' });
  expect(screen.getByText('Fictional example')).toBeTruthy();
  expect(bridge.send.mock.calls.map(([, input]) => input)).toEqual([
    { source: 'jira', window: 'recent' }, { source: 'jira', window: 'wide' }, { source: 'sample', window: 'recent' },
  ]);
});

it('drops late success after the existing timeout, resets retry, and handles a throttle', async () => {
  const late = wait();
  const retry = wait();
  render(<App />);
  click(find);
  await tick(30000);
  click('Retry');
  await tick();
  await late(success());
  expect(screen.getByText(recent)).toBeTruthy();
  expect(screen.queryByText(slow)).toBeNull();
  await retry({ ok: false, code: 'RATE_LIMITED', retryAfterSeconds: 1 });
  expect(button('Retry in 1 s').hasAttribute('disabled')).toBe(true);
  await tick(1000);
  expect(button('Retry')).toBeTruthy();
  expect(bridge.send).toHaveBeenCalledTimes(2);
});

const related = 'Find a related case';
const independent = 'Rehearse without history';

it('discards an old origin and allows practice or close immediately while pending', async () => {
  const old = wait();
  const modal = wait();
  const view = render(<App />);
  click(find);
  await tick();
  view.rerender(<App related />);
  click('Find a related case');
  expect(screen.getAllByRole('button')).toEqual([button(independent), button('Close')]);
  await tick(12000);
  await old(success());
  expect(screen.getByText('Looking for a comparable decision…')).toBeTruthy();
  expect(screen.getByText(slow)).toBeTruthy();
  click('Close');
  await tick();
  await modal(success());
  expect(bridge.close).toHaveBeenCalledTimes(1);
  expect(bridge.send.mock.calls[1]).toEqual(['discoverRelated', {}]);
  expect(screen.queryByText('Synthetic evidence')).toBeNull();
});

it('accepts one slow historical success after duplicate Find clicks', async () => {
  const finish = wait();
  render(<App related />);
  const find = button(related);
  act(() => { find.click(); find.click(); });
  await tick(7000);
  expect(screen.getByText(slow)).toBeTruthy();
  expect(bridge.send.mock.calls).toEqual([['discoverRelated', {}]]);
  await finish(success());
  expect(screen.getByText('Synthetic evidence')).toBeTruthy();
  expect(screen.queryByText(independent)).toBeNull();
});

it.each(['success', 'NO_MATCH', 'AUTH'])('ignores late %s after switching to practice', async code => {
  const finish = wait();
  render(<App related />);
  click(related);
  await tick(6500);
  const switchButton = button(independent);
  act(() => { switchButton.click(); switchButton.click(); });
  fireEvent.click(screen.getByRole('button', { name: /^Verify/ }));
  await finish(code === 'success' ? success() : { ok: false, code });
  await tick(31000);
  expect(screen.getByText('What are you relying on?')).toBeTruthy();
  expect(document.body.textContent).not.toMatch(/Synthetic evidence|No close match|permission/);
  click('Back');
  click('Back');
  expect(button(related)).toBeTruthy();
  expect(bridge.send).toHaveBeenCalledOnce();
});

it('times out once, ignores late success and retries only on explicit request', async () => {
  const finish = wait();
  render(<App related />);
  click(related);
  await tick(31000);
  await finish(success());
  expect(screen.getByRole('alert').textContent).toMatch(/couldn’t check history/);
  expect(screen.getAllByRole('button')).toEqual([button(independent), button('Try again'), button('Close')]);
  expect(bridge.send).toHaveBeenCalledOnce();
  bridge.send.mockRejectedValueOnce(new Error('transport'));
  const retry = button('Try again');
  act(() => { retry.click(); retry.click(); });
  await tick();
  expect(button('Try again')).toBeTruthy();
  click(independent);
  expect(screen.getByText('What would you do next?')).toBeTruthy();
  expect(bridge.send).toHaveBeenCalledTimes(2);
});

it.each(['resolver', 'bridge'])('keeps %s cooldown across independent practice and Back', async source => {
  if (source === 'resolver') bridge.send.mockResolvedValueOnce({ ok: false, code: 'RATE_LIMITED', retryAfterSeconds: 4 });
  else bridge.send.mockRejectedValueOnce({ status: 429, headers: new Headers({ 'Retry-After': '4' }) });
  render(<App related />);
  click(related);
  await tick();
  expect(button('Retry in 4 s')).toHaveProperty('disabled', true);
  click(independent);
  await tick(2000);
  click('Back');
  expect(button('Retry in 2 s')).toHaveProperty('disabled', true);
  await tick(1000);
  expect(button('Retry in 1 s')).toHaveProperty('disabled', true);
  await tick(1000);
  expect(bridge.send).toHaveBeenCalledOnce();
  bridge.send.mockResolvedValueOnce(success());
  click('Try again');
  await tick();
  expect(screen.getByText('Synthetic evidence')).toBeTruthy();
  expect(bridge.send).toHaveBeenCalledTimes(2);
});

it.each(['AUTH', 'UNAVAILABLE'])('ends pending UI on %s without an automatic read', async code => {
  bridge.send.mockResolvedValueOnce({ ok: false, code });
  render(<App />);
  click(find);
  await tick(12000);
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(screen.queryByText(slow)).toBeNull();
  expect(bridge.send).toHaveBeenCalledTimes(1);
});

it('invalidates on history restoration, return home and unmount', async () => {
  const first = wait();
  const second = wait();
  const third = wait();
  const view = render(<App />);
  click(find);
  await tick();
  fireEvent(window, new Event('popstate'));
  await first(success());
  click(find);
  await tick();
  click('Return to start');
  await second(success());
  click(find);
  await tick();
  view.unmount();
  await third(success());
  await tick(20);
  expect(vi.getTimerCount()).toBe(0);
});
