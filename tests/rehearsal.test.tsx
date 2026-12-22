// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../static/app/src/App';

const bridge = vi.hoisted(() => ({ send: vi.fn(), close: vi.fn() }));
vi.mock('@forge/bridge', () => ({ makeInvoke: () => bridge.send, view: { close: bridge.close } }));

const noMatch = { ok: false, code: 'NO_MATCH' };
const start = 'Rehearse without history';
const status = 'No close match in the history checked.';
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const heading = (name: string) => expect(document.activeElement).toBe(screen.getByRole('heading', { name }));
const note = 'LocalRehearsalCanary';
const field = () => screen.getByRole('textbox', { name: 'Your own check (optional)' });

async function offer() {
  bridge.send.mockResolvedValueOnce(noMatch);
  const view = render(<App related />);
  click('Find a related case');
  await screen.findByText(status);
  return view;
}

afterEach(() => {
  cleanup();
  expect(JSON.stringify([bridge.send.mock.calls, bridge.close.mock.calls,
    location.href, sessionStorage, localStorage])).not.toContain(note);
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

it.each(['Keep', 'Change'])('rehearses %s by keyboard through return with no further reads or uploads', async choice => {
  const user = userEvent.setup();
  await offer();
  expect(screen.getByText(status).getAttribute('role')).toBe('status');
  heading('What would you do next?');
  await user.keyboard('{Tab}{Enter}');
  heading('What are you relying on?');
  await user.keyboard('{Tab}{Tab}{Enter}');
  heading('Would you keep your move?');
  expect(screen.getByText('Hypothetical').parentElement?.textContent).toContain('Suppose the action cannot be undone.');
  await user.keyboard(choice === 'Keep' ? '{Tab}{Enter}' : '{Tab}{Tab}{Enter}');
  if (choice === 'Change') {
    heading('What would you do instead?');
    expect(screen.queryByRole('button', { name: /^Act/ })).toBeNull();
    await user.keyboard('{Tab}{Enter}');
  }
  heading('Your next check');
  expect(document.querySelector('.summary')?.textContent)
    .toBe('Before · ActAfter the hypothetical · ' + (choice === 'Keep' ? 'Act' : 'Verify'));
  expect(screen.getByText('Who can reverse the action, and how long would it take?')).toBeTruthy();
  expect(document.body.textContent).not.toMatch(/Past Jira discussion|Rovo|Original record|Later entries/);
  await user.tab();
  expect(document.activeElement).toBe(field());
  await user.keyboard(note + '{Tab}{Enter}');
  await waitFor(() => expect(bridge.close).toHaveBeenCalledWith());
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(document.body.innerHTML).not.toContain(note);
  expect(bridge.send.mock.calls).toEqual([['discoverRelated', {}]]);
});

it.each([
  ['The information is current', 'out of date', 'When was the information'],
  ['Approval is still valid', 'approval has expired', 'Who approved this step'],
  ['There is time to wait', 'missing the deadline', 'latest safe time'],
])('challenges only "%s" and drops downstream answers when going back', async (assumption, scenario, check) => {
  await offer();
  click(/^Hold/);
  click(assumption);
  expect(screen.getByText('Hypothetical').parentElement?.textContent).toContain(scenario);
  click('Change my move');
  click(/^Escalate/);
  expect(document.body.textContent).toContain(check);
  fireEvent.change(field(), { target: { value: note } });
  click('Back');
  heading('What would you do instead?');
  expect(document.body.innerHTML).not.toContain(note);
  click('Back');
  click('Keep my move');
  expect(field()).toHaveProperty('value', '');
  click('Back');
  click('Back');
  heading('What are you relying on?');
  click('Back');
  heading('What would you do next?');
  click('Back');
  expect(button(start)).toBeTruthy();
  expect(bridge.send).toHaveBeenCalledOnce();
});

it.each(['pagehide', 'popstate', 'context', 'expiry'])('clears rehearsal on %s', async event => {
  const view = await offer();
  click(/^Act/);
  click('I can undo the action');
  click('Keep my move');
  fireEvent.change(field(), { target: { value: note } });
  if (event === 'context') view.rerender(<App />);
  else if (event === 'expiry') {
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 1_800_000);
    act(() => window.dispatchEvent(new Event('focus')));
    expect(screen.getByText(/This session has ended/)).toBeTruthy();
  } else fireEvent(window, new Event(event));
  expect(document.body.innerHTML).not.toContain(note);
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(bridge.send).toHaveBeenCalledOnce();
});

it.each([
  ...['EMPTY', 'AUTH', 'UNAVAILABLE', 'RETRY', 'INVALID', 'RATE_LIMITED'].map(code => ({ ok: false, code })),
  { code: 'NO_MATCH' }, { ...noMatch, value: {} },
])('never labels an incomplete or failed response as a match decision %#', async reply => {
  bridge.send.mockResolvedValueOnce(reply);
  render(<App related />);
  click('Find a related case');
  await screen.findByRole('alert');
  expect(screen.queryByText(status)).toBeNull();
  expect(screen.queryByText('What would you do next?')).toBeNull();
  expect(bridge.send).toHaveBeenCalledOnce();
});

it('finishes independent practice from entry with every resolver and host close unavailable', async () => {
  bridge.send.mockRejectedValue(new Error('offline'));
  bridge.close.mockRejectedValue(new Error('offline'));
  const user = userEvent.setup();
  render(<App related />);
  heading('Practice this decision');
  expect(screen.getAllByRole('button')).toEqual([button('Find a related case'), button(start), button('Close')]);
  expect(document.querySelector('.primary')).toBe(button('Find a related case'));
  await user.keyboard('{Tab}{Tab}{Enter}');
  heading('What would you do next?');
  expect(screen.queryByText(status)).toBeNull();
  await user.keyboard('{Tab}{Enter}{Tab}{Enter}{Tab}{Tab}{Enter}{Tab}{Enter}');
  heading('Your next check');
  await user.keyboard('{Tab}' + note + '{Tab}{Enter}');
  await screen.findByText(/Use Jira’s close control/);
  expect(document.body.innerHTML).not.toContain(note);
  expect(bridge.send).not.toHaveBeenCalled();
  expect(bridge.close.mock.calls).toEqual([[]]);
});

it.each(['AUTH', 'UNAVAILABLE', 'EXPIRED', 'INVALID', 'CONFLICT', 'forbidden'])(
  'limits %s to fixed fictional practice and close, including after Back', async code => {
    if (code === 'forbidden') bridge.send.mockRejectedValueOnce({ status: 403 });
    else bridge.send.mockResolvedValueOnce({ ok: false, code });
    render(<App related />);
    click('Find a related case');
    await screen.findByRole('alert');
    const safe = 'Try a fictional exercise';
    expect(screen.getAllByRole('button')).toEqual([button(safe), button('Close')]);
    click(safe);
    expect(screen.getByText(/Imagine a teammate/)).toBeTruthy();
    click('Back');
    expect(screen.getAllByRole('button')).toEqual([button(safe), button('Close')]);
    click(safe);
    click(/^Act/);
    click('Approval is still valid');
    click('Keep my move');
    heading('Your next check');
    expect(screen.getByText('Fictional exercise')).toBeTruthy();
    expect(bridge.send).toHaveBeenCalledOnce();
  });
