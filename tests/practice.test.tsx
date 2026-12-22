// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../static/app/src/App';
import { compile } from '../src/domain/compiler';
import { samples } from '../src/fixtures/threads';
import { action, actionContext, host, http, invoke, issue, normal, now, ok, origin, pairReads, relatedReads, storage } from './forge';
import { comment, thread } from './threads';
import { carrier, deadline, investigationThread, paused, released, situation } from './investigation';

const bridge = vi.hoisted(() => ({ send: vi.fn(), open: vi.fn(), close: vi.fn() }));
const rovo = vi.hoisted(() => ({ isEnabled: vi.fn(), open: vi.fn() }));
vi.mock('@forge/bridge', () => ({ makeInvoke: () => bridge.send, router: { open: bridge.open }, view: { close: bridge.close }, rovo }));

const fictional = 'Try one fictional case';
const searchLimit = 'This search checks up to eight Done items. We need a choice and a later update.';
const reason = '<b>ReasonCanary</b> 🚲';
const check = 'CheckCanary <img src=x>';
const secret = /ReasonCanary|CheckCanary|ApplicationCanary|RuleCanary|RevisionCanary|physical dispatch/;
const ending = /LaterCanary|both parcels arrived|HIDDEN-12|L1|label voided|compareWithFirst|confidence|score|detector|implicit|broad query/i;
const button = (name: string) => screen.getByRole('button', { name });
const click = (name: string) => fireEvent.click(button(name));
const radio = (name: RegExp) => fireEvent.click(screen.getByRole('radio', { name }));
const write = (value: string) => fireEvent.change(screen.getByRole('textbox'), { target: { value } });
const html = () => document.body.innerHTML;
const decide = () => screen.findByText('What would you do next?', {}, { timeout: 3000 });
const review = () => screen.findByText('Check your reasoning');

beforeEach(() => {
  // jsdom has a different Uint8Array constructor. The backend reads native Node Buffers.
  vi.stubGlobal('Uint8Array', Object.getPrototypeOf(Buffer));
  bridge.send.mockImplementation(invoke);
  render(<App />);
  expect(bridge.send).not.toHaveBeenCalled();
});
afterEach(() => {
  const bytes = JSON.stringify([bridge.send.mock.calls, bridge.open.mock.calls, bridge.close.mock.calls,
    rovo.open.mock.calls, rovo.isEnabled.mock.calls,
    host.request.mock.calls, host.set.mock.calls, [...storage], location.href, localStorage, sessionStorage]);
  cleanup();
  vi.unstubAllGlobals();
  expect(bytes).not.toMatch(secret);
  expect(bytes).not.toMatch(/DiscardCanary|Independent next check|Independent reason/);
});

function mountRelated(read = relatedReads) {
  cleanup();
  host.moduleKey = actionContext.moduleKey;
  host.request.mockImplementation(read);
  bridge.send.mockImplementation(action);
  render(<App related />);
}

function startRelated(read = relatedReads) {
  mountRelated(read);
  click('Find a related case');
}

function withSummary(summary: string) {
  return (path: string) => path.includes('/issue/' + origin.id + '?')
    ? ok({ ...origin, fields: { ...origin.fields, summary } }) : pairReads(path);
}

function onlyPrimary(name: string) {
  expect([...document.querySelectorAll('button.primary')]).toEqual([button(name)]);
}

it.each(['keep', 'change'])('completes one related case by keyboard with %s and returns without copying', async stance => {
  const user = userEvent.setup();
  mountRelated(withSummary('Customer requests a replacement parcel before dispatch'));
  await user.keyboard('{Tab}{Enter}');
  await decide();
  expect(screen.getByText('Past Jira discussion')).toBeTruthy();
  expect(document.querySelectorAll('.evidence time')).toHaveLength(2);
  expect(html()).not.toMatch(/both parcels|receiving one parcel|Break my rule|Rovo|HIDDEN/);
  await user.keyboard('{Tab}{Tab} {ArrowDown}{Tab} {ArrowRight}{Tab}');
  expect(document.activeElement).toBe(screen.getByRole('textbox'));
  await user.keyboard('ReasonCanary{Tab}{Tab}{Enter}');
  expect(screen.getByText('E2 is out of the picture')).toBeTruthy();
  expect(html()).not.toMatch(/pickup scan|label voided|both parcels|receiving one parcel/);
  await user.keyboard('{Tab}{Tab} ' + (stance === 'change' ? '{ArrowDown}' : '') + '{Tab}CheckCanary{Tab}{Tab}{Enter}');
  await review();
  expect(screen.getByText('Restored')).toBeTruthy();
  expect(document.querySelectorAll('.later time')).toHaveLength(2);
  expect(bridge.send.mock.calls[1]).toEqual(['reveal', {
    sessionId: expect.any(String), index: 0, move: 'verify', pin: 'E2', stance,
  }]);
  await user.keyboard('{Tab}{Tab}');
  onlyPrimary('Plan my next check');
  expect(document.activeElement).toBe(button('Plan my next check'));
  await user.keyboard('{Enter}');
  const field = await screen.findByRole('textbox', { name: 'What might be different here? Name one fact to verify.' });
  expect(screen.getByText('Current issue')).toBeTruthy();
  onlyPrimary('Back to issue');
  expect(field).toHaveProperty('value', '');
  expect(html()).not.toMatch(/Canary|pickup scan|label voided|both parcels|receiving one parcel/);
  await user.tab();
  expect(document.activeElement).toBe(field);
  await user.keyboard('Ask the depot to confirm physical dispatch.');
  expect(field).toHaveProperty('value', 'Ask the depot to confirm physical dispatch.');
  await user.keyboard('{Tab}{Tab}');
  expect(document.activeElement).toBe(button('Back to issue'));
  await user.keyboard('{Enter}');
  await waitFor(() => expect(bridge.close).toHaveBeenCalledWith());
  expect(html()).not.toContain('physical dispatch');
  expect(bridge.send.mock.calls.map(([name]) => name)).toEqual(['discoverRelated', 'reveal', 'checkRelated', 'checkRelated']);
  expect(rovo.isEnabled).not.toHaveBeenCalled();
});

it('closes an unrelated open issue without offering a past case or examples', async () => {
  startRelated(withSummary('Schedule the sales training workshop next week'));
  await screen.findByText('No close match in the history checked.');
  await decide();
  expect(html()).not.toMatch(/Past Jira discussion|Plan my next check|Break my rule|Rovo|example|HIDDEN/);
  expect(storage.size).toBe(0);
  click('Close');
  await waitFor(() => expect(bridge.close).toHaveBeenCalledWith());
  expect(bridge.send.mock.calls).toEqual([['discoverRelated', {}]]);
});

it('reaches a private check after a complete search with no Done issues and closes without a session', async () => {
  startRelated(path => path.endsWith('search/jql') ? ok({ issues: [], isLast: true }) : relatedReads(path));
  await screen.findByText('No close match in the history checked.');
  const reads = host.request.mock.calls.length;
  expect(host.request.mock.calls.filter(([path]) => path.endsWith('search/jql'))).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: /^Verify/ }));
  click('There is time to wait');
  click('Keep my move');
  expect(screen.getByText(/latest safe time/)).toBeTruthy();
  write(check);
  click('Back to issue');
  await waitFor(() => expect(bridge.close).toHaveBeenCalledWith());
  expect(html()).not.toMatch(secret);
  expect(host.request).toHaveBeenCalledTimes(reads);
  expect(bridge.send.mock.calls).toEqual([['discoverRelated', {}]]);
  expect(storage.size).toBe(0);
  expect(rovo.isEnabled).not.toHaveBeenCalled();
});

it('offers an explicit retry or independent exercise on an incomplete comment page', async () => {
  startRelated(path => path.includes('/comment?')
    ? ok({ startAt: 0, total: 3, maxResults: 3, comments: [] }) : relatedReads(path));
  await screen.findByText('We couldn’t check history.');
  expect(button('Try again')).toBeTruthy();
  expect(screen.queryByText(/No close match/)).toBeNull();
  click('Rehearse without history');
  await decide();
  expect(bridge.send.mock.calls).toEqual([['discoverRelated', {}]]);
  expect(storage.size).toBe(0);
});

it('drops a related case on revocation during reveal and allows only fictional practice or exit', async () => {
  startRelated();
  await decide();
  choose();
  host.request.mockReturnValue(http(403));
  click('Reveal the record');
  await screen.findByText(/couldn’t verify access/);
  expect(html()).not.toMatch(/Canary|dashboard|pickup scan|both parcels|HIDDEN/);
  expect(screen.getAllByRole('button')).toEqual([button('Try a fictional exercise'), button('Close')]);
  click('Try a fictional exercise');
  expect(screen.getByText('Fictional exercise')).toBeTruthy();
  expect(bridge.send.mock.calls.map(([method]) => method)).toEqual(['discoverRelated', 'reveal']);
});

it('keeps the related commitment for an explicit identical reveal retry', async () => {
  startRelated();
  await decide();
  choose();
  bridge.send.mockRejectedValueOnce(new Error('LaterCanary'));
  click('Reveal the record');
  await screen.findByText('Retry same submission');
  expect(screen.getByText(check)).toBeTruthy();
  expect(html()).not.toMatch(ending);
  expect(screen.queryByText('Rehearse without history')).toBeNull();
  click('Retry same submission');
  await review();
  expect(bridge.send.mock.calls[2]).toEqual(bridge.send.mock.calls[1]);
});

it('clears the check even if the host rejects closing the action', async () => {
  await application();
  bridge.close.mockRejectedValueOnce(new Error('unavailable'));
  click('Back to issue');
  await screen.findByText(/Use Jira’s close control/);
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(html()).not.toMatch(secret);
});

async function application() {
  startRelated();
  await decide();
  expect(screen.getByText('Case 1 of 1')).toBeTruthy();
  expect(html()).not.toMatch(/OriginCanary|both parcels|HIDDEN|Plan my next check/);
  choose();
  click('Reveal the record');
  await review();
  expect(screen.getByText(/both parcels arrived/)).toBeTruthy();
  expect(html()).not.toMatch(/Open HIDDEN|Next case|supported exception|Break my rule/);
  expect(rovo.isEnabled).not.toHaveBeenCalled();
  click('Plan my next check');
  const field = await screen.findByRole('textbox', { name: 'What might be different here? Name one fact to verify.' });
  expect(html()).not.toMatch(secret);
  expect((field as HTMLTextAreaElement).value).toBe('');
  write('ApplicationCanary');
  return field;
}

it('copies only on request, selects on denial, checks both records again and closes without payload', async () => {
  const field = await application();
  const copy = vi.fn().mockRejectedValueOnce(new Error('denied')).mockResolvedValueOnce(undefined);
  vi.stubGlobal('navigator', { clipboard: { writeText: copy } });
  expect(copy).not.toHaveBeenCalled();
  click('Copy');
  await screen.findByText(/Copy is unavailable/);
  expect(document.activeElement).toBe(field);
  expect(field).toMatchObject({ selectionStart: 0, selectionEnd: 17 });
  write('ApplicationCanary edited');
  click('Copy');
  await screen.findByText('Copied.');
  expect(copy).toHaveBeenLastCalledWith('ApplicationCanary edited');
  click('Back to issue');
  await waitFor(() => expect(bridge.close).toHaveBeenCalledWith());
  expect(bridge.send.mock.calls.map(([name]) => name)).toEqual(['discoverRelated', 'reveal', 'checkRelated', 'checkRelated']);
  expect(bridge.send.mock.calls[0]).toEqual(['discoverRelated', {}]);
  expect(html()).not.toMatch(secret);
  expect(bridge.open).not.toHaveBeenCalled();
});

it('clears an overlong draft immediately while return is pending and rechecks on retry', async () => {
  await application();
  write('ApplicationCanary' + '🚲'.repeat(224));
  expect(screen.getByText('241 / 240 characters')).toBeTruthy();
  expect(button('Copy')).toHaveProperty('disabled', true);
  const pending = pendingReply();
  bridge.send.mockReturnValueOnce(pending.promise);
  click('Back to issue');
  expect(html()).not.toMatch(secret);
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(bridge.close).not.toHaveBeenCalled();
  await act(async () => pending.resolve({ ok: false, code: 'RETRY' }));
  expect(html()).not.toMatch(secret);
  click('Retry');
  await waitFor(() => expect(bridge.close).toHaveBeenCalledWith());
  expect(bridge.send.mock.calls.at(-1)).toEqual(['checkRelated', {
    sessionId: expect.any(String), index: 0,
  }]);
  expect(html()).not.toMatch(secret);
});

it('clears a live draft on return failure without closing over changed evidence', async () => {
  await application();
  host.request.mockImplementation(normal);
  click('Back to issue');
  await screen.findByText('Try a fictional exercise');
  expect(html()).not.toMatch(secret);
  expect(bridge.close).not.toHaveBeenCalled();
  expect(screen.queryByText('Find a related case')).toBeNull();
});

it('clears a local draft when the host hides the page', async () => {
  await application();
  fireEvent(window, new Event('pagehide'));
  expect(html()).not.toMatch(secret);
  expect(button('Find a related case')).toBeTruthy();
});

it('drops the application draft at the original deadline', async () => {
  await application();
  vi.mocked(Date.now).mockReturnValue(now + 1800000);
  fireEvent(window, new Event('focus'));
  expect(html()).not.toMatch(secret);
  expect(screen.getByText(/session has ended/)).toBeTruthy();
});

it('cancels an outstanding search without accepting a stale response', async () => {
  const pending = pendingReply();
  bridge.send.mockReturnValueOnce(pending.promise);
  startRelated();
  click('Close');
  await act(async () => pending.resolve(await action('discoverRelated', {})));
  await waitFor(() => expect(bridge.close).toHaveBeenCalledOnce());
  expect(html()).not.toMatch(/dashboard|Verify/);
});

it('treats an unexpected EMPTY as incomplete without automatic sample or navigation', async () => {
  bridge.send.mockResolvedValueOnce({ ok: false, code: 'EMPTY' });
  startRelated();
  await screen.findByText(/couldn’t check history/);
  expect(button('Try again')).toBeTruthy();
  expect(bridge.send).toHaveBeenCalledTimes(1);
  expect(html()).not.toMatch(/Try examples|Try one fictional case|Search older/);
  click('Close');
  await waitFor(() => expect(bridge.close).toHaveBeenCalledOnce());
});

function pendingReply() {
  let resolve!: (reply: unknown) => void;
  const promise = new Promise<unknown>(done => { resolve = done; });
  return { promise, resolve };
}

function choose() {
  radio(/E2/);
  radio(/^Verify/);
  write(reason);
  click('Lock my call');
  expect(html()).not.toMatch(ending);
  expect(screen.getByText('E2 is out of the picture')).toBeTruthy();
  radio(/Keep my call/);
  write(check);
}

const coach = 'Challenge my assumption with Rovo';
async function coachReview() {
  click('Find a case');
  await decide();
  choose();
  expect(rovo.isEnabled).not.toHaveBeenCalled();
  click('Reveal the record');
  await review();
  await waitFor(() => expect(rovo.isEnabled).toHaveBeenCalledWith());
  expect(rovo.open).not.toHaveBeenCalled();
}

it('previews the exact fixed message, restores focus on Cancel and opens only on explicit consent', async () => {
  rovo.isEnabled.mockResolvedValue(true);
  const pending = pendingReply();
  rovo.open.mockReturnValue(pending.promise);
  await coachReview();
  expect(screen.getByText('Optional · Try a fictional variation')).toBeTruthy();
  click(coach);
  const prompt = 'Give me a fictional practice case. Lens repeat, move verify, response keep. Ask one question.';
  const notice = screen.getByText('Five Cases sends only the categories shown. Rovo may have other context, uses credits and may retain chats beyond visible history. Authorized reviewers may see transcripts. Use fictional details only.');
  expect(screen.getByText(prompt).compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(notice.compareDocumentPosition(button('Open Rovo')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(html()).not.toMatch(/30 days|12 months|28 days/);
  expect(rovo.open).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(screen.getByText(/Send this message/));
  click('Cancel');
  expect(document.activeElement).toBe(button(coach));
  expect(rovo.open).not.toHaveBeenCalled();
  click(coach);
  click('Open Rovo');
  expect(rovo.open.mock.calls).toStrictEqual([[{
    type: 'forge', agentName: 'Five Cases Coach', agentKey: 'five-cases-coach', prompt,
  }]]);
  click('Finish');
  expect(html()).not.toMatch(/Five Cases Coach|Rovo|ReasonCanary/);
  await act(async () => pending.resolve(undefined));
  expect(screen.getByText(check)).toBeTruthy();
});

it('sends only the current categories after a rule comparison and treats launch resolution as a return to idle', async () => {
  rovo.isEnabled.mockResolvedValue(true);
  rovo.open.mockResolvedValue(undefined);
  click('Try five examples');
  await offer();
  click('Test this rule');
  await secondReview();
  await screen.findByRole('button', { name: coach });
  const debrief = document.body.textContent;
  click(coach);
  const prompt = 'Give me a fictional practice case. Lens repeat, move verify, response unsure. Ask one question.';
  expect(screen.getByText(prompt)).toBeTruthy();
  expect(rovo.open).not.toHaveBeenCalled();
  click('Open Rovo');
  await waitFor(() => expect(button(coach)).toHaveProperty('disabled', false));
  expect(rovo.open.mock.calls).toStrictEqual([[{
    type: 'forge', agentName: 'Five Cases Coach', agentKey: 'five-cases-coach', prompt,
  }]]);
  expect(document.body.textContent).toBe(debrief);
  expect(screen.getByRole('textbox')).toHaveProperty('value', 'RevisionCanary');
  click('Finish now');
  expect(screen.getByText('Independent next check')).toBeTruthy();
});

it.each(['disabled', 'rejected', 'unexpected'])('keeps review usable with %s capability', async mode => {
  if (mode === 'rejected') rovo.isEnabled.mockRejectedValue(Error('unavailable'));
  else rovo.isEnabled.mockResolvedValue(mode === 'disabled' ? false : 'true');
  await coachReview();
  expect(html()).not.toMatch(/Rovo/);
  expect(rovo.open).not.toHaveBeenCalled();
  click('Finish');
  expect(screen.getByText(check)).toBeTruthy();
});

it('ignores a late capability result after the case ends', async () => {
  const pending = pendingReply();
  rovo.isEnabled.mockReturnValue(pending.promise);
  await coachReview();
  click('Finish');
  await act(async () => pending.resolve(true));
  expect(html()).not.toMatch(/Rovo/);
  expect(rovo.open).not.toHaveBeenCalled();
});

it('continues normally without the bridge launch method', async () => {
  const original = rovo.open;
  try {
    Object.defineProperty(rovo, 'open', { value: undefined });
    click('Try five examples');
    await decide();
    choose();
    click('Reveal the record');
    await review();
    expect(html()).not.toMatch(/Rovo/);
    click('Next case');
    await decide();
    expect(screen.getByText('Case 2 of 5')).toBeTruthy();
  } finally {
    Object.defineProperty(rovo, 'open', { value: original });
  }
});

it('keeps the debrief after launch failure and expires an open preview without resending', async () => {
  rovo.isEnabled.mockResolvedValue(true);
  rovo.open.mockRejectedValue(Error('PrivateFailure'));
  await coachReview();
  click(coach);
  click('Open Rovo');
  await screen.findByText(/Rovo couldn’t open/);
  expect(document.activeElement).toBe(button(coach));
  expect(html()).not.toMatch(/PrivateFailure/);
  expect(button('Finish')).toBeTruthy();
  click(coach);
  vi.mocked(Date.now).mockReturnValue(now + 1800000);
  click('Open Rovo');
  fireEvent(window, new Event('focus'));
  expect(html()).not.toMatch(/Rovo|Canary/);
  expect(rovo.open).toHaveBeenCalledOnce();
});

async function offer() {
  await decide();
  expect(html()).not.toMatch(/Break my rule|supported exception/);
  radio(/E2/);
  radio(/^Verify/);
  write(reason);
  click('Lock my call');
  radio(/Keep my call/);
  write(check);
  click('Reveal the record');
  await review();
  click('Break my rule');
  expect(document.activeElement).toBe(screen.getByRole('radio', { name: /dashboard is blank/ }));
  radio(/requested before a cutoff/);
  radio(/^Hold$/);
  expect(screen.getByText('hold the replacement')).toBeTruthy();
  write('RuleCanary');
}

async function secondReview() {
  await decide();
  expect(html()).not.toMatch(/Canary|What changed|Break my rule|Hold the replacement|condition belongs/);
  radio(/E1/);
  radio(/^Verify/);
  write('Independent reason');
  click('Lock my call');
  expect(html()).not.toMatch(/What changed|carrier reported|receiving one parcel|both parcels arrived/);
  radio(/I’m unsure/);
  write('Independent next check');
  click('Reveal the record');
  await review();
  expect(screen.getByText('Verify · E2')).toBeTruthy();
  expect(screen.getByText('Verify · E1')).toBeTruthy();
  expect(screen.getByText('hold the replacement')).toBeTruthy();
  expect(screen.getByText('What condition belongs in your rule now?')).toBeTruthy();
  expect(document.querySelector('.contrast')?.textContent).toMatch(/pickup scan|label voided/);
  expect(html()).not.toMatch(secret);
  write('RevisionCanary');
}

it('keeps wording and revision private and allows the same move twice, even after a lost challenge reply', async () => {
  click('Try five examples');
  await offer();
  expect(html()).not.toMatch(/label voided|receiving one parcel|What changed/);
  bridge.send.mockImplementationOnce(async (method, input) => {
    await invoke(method, input);
    throw Error('lost');
  });
  click('Test this rule');
  await screen.findByText('Retry');
  expect(html()).not.toMatch(secret);
  click('Retry');
  await screen.findByText(/label voided/);
  expect(html()).not.toMatch(/pickup scan|both parcels|receiving one parcel/);
  expect(bridge.send.mock.calls.slice(-2)).toEqual(Array(2).fill(['challenge',
    { sessionId: expect.any(String), condition: 'cutoff' }]));
  await secondReview();
  expect(document.querySelector('.reports')?.textContent).toMatch(/Case 1.*pickup scan.*Case 2.*label voided/);
  click('Finish now');
  expect(html()).not.toMatch(/Canary|pickup scan|label voided|Independent reason/);
  expect(screen.getByText('Independent next check')).toBeTruthy();
  expect(host.request).not.toHaveBeenCalled();
});

it('keeps Next case available, dismisses the optional draft and clears the editor on page hide', async () => {
  click('Try five examples');
  await offer();
  click('Skip');
  expect(document.activeElement).toBe(button('Break my rule'));
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(button('Next case')).toBeTruthy();
  click('Break my rule');
  expect(screen.getByRole('textbox')).toHaveProperty('value', '');
  write('RuleCanary');
  fireEvent(window, new Event('pagehide'));
  expect(html()).not.toMatch(/Canary|Break my rule|pickup scan/);
  expect(bridge.send.mock.calls.map(([method]) => method)).toEqual(['discover', 'reveal']);
});

it('does not offer a challenge or fill an unmatched live set with examples', async () => {
  click('Find a case');
  await lock();
  click('Reveal the record');
  await review();
  expect(screen.getByText('No supported exception in this set.')).toBeTruthy();
  expect(html()).not.toMatch(/Break my rule|label voided|Next case/);
  click('Finish');
  expect(bridge.send).toHaveBeenCalledTimes(2);
});

it.each(['first', 'skip', 'both'])('can plan a check in the issue action after %s with a reserved challenger', async path => {
  startRelated(pairReads);
  await offer();
  onlyPrimary('Plan my next check');
  expect(screen.getByText('Case 1 of 1')).toBeTruthy();
  expect(html()).not.toMatch(/pickup scan|both parcels|Next case|Open HIDDEN/);
  if (path === 'first') click('Plan my next check');
  else {
    click('Test this rule');
    await screen.findByText('Case 2 of 2');
    expect(html()).not.toMatch(/label voided|both parcels|Canary|What changed/);
    if (path === 'skip') click('Skip and plan my next check');
    else {
      await secondReview();
      expect(html()).not.toMatch(/Next case|Open HIDDEN/);
      click('Plan my next check');
    }
  }
  const field = await screen.findByRole('textbox', { name: 'What might be different here? Name one fact to verify.' });
  expect(field).toHaveProperty('value', '');
  expect(html()).not.toMatch(/Canary|pickup scan|label voided|What changed|Independent/);
  click('Back to issue');
  await waitFor(() => expect(bridge.close).toHaveBeenCalledOnce());
  expect(bridge.send.mock.calls.slice(-2)).toEqual(Array(2).fill(['checkRelated',
    { sessionId: expect.any(String), index: path === 'both' ? 1 : 0 }]));
});

async function lock() {
  await decide();
  choose();
}

const allEvidence = 'See all available evidence';
const askCarrier = 'What does the carrier report?';
const askDeadline = 'What is the dispatch deadline?';

function investigationReads(path: string) {
  return path.includes('/comment?') ? ok(investigationThread().page) : relatedReads(path);
}

it('asks once by keyboard, restores the original IDs and lets a different clue drive the only receipt', async () => {
  const user = userEvent.setup();
  host.request.mockImplementation(investigationReads);
  click('Find a case');
  await screen.findByText(situation);
  const reads = host.request.mock.calls.length;
  const response = JSON.stringify(await bridge.send.mock.results[0]?.value);
  expect(response).toContain(deadline);
  expect(response).toContain(carrier);
  expect(response).not.toContain(released);
  expect(html()).not.toMatch(ending);
  expect(html()).not.toContain(carrier);
  expect(html()).not.toContain(deadline);
  expect(screen.queryByRole('radio')).toBeNull();
  expect(screen.queryByRole('textbox')).toBeNull();
  await user.tab();
  expect(document.activeElement).toBe(button('End session'));
  await user.tab();
  expect(document.activeElement).toBe(button(askDeadline));
  await user.tab();
  expect(document.activeElement).toBe(button(askCarrier));
  await user.keyboard('{Enter}');
  const answer = screen.getByText(carrier).closest('li');
  expect(document.activeElement).toBe(answer);
  expect(answer?.querySelector('time')?.dateTime).toBe('2026-12-01T00:03:00.000Z');
  expect(screen.getByText(situation)).toBeTruthy();
  expect(html()).not.toContain(deadline);
  expect(html()).not.toContain(released);
  expect(html()).not.toContain(askDeadline);
  expect(screen.queryByRole('radio')).toBeNull();
  await user.tab();
  expect(document.activeElement).toBe(button(allEvidence));
  await user.keyboard(' ');
  expect(document.activeElement).toBe(screen.getByText('What was known'));
  expect([...document.querySelectorAll('.evidence .excerpt')].map(node => node.textContent))
    .toEqual([situation, deadline, carrier]);
  expect(screen.getByRole('radio', { name: /E2.*dispatch deadline/ })).toBeTruthy();
  expect(screen.getByRole('radio', { name: /E3.*no pickup scan/ })).toBeTruthy();
  expect(document.querySelector(':checked')).toBeNull();
  await user.tab();
  expect(document.activeElement).toBe(screen.getByRole('radio', { name: /E1/ }));
  choose();
  expect(html()).not.toContain(deadline);
  expect(html()).toContain(carrier);
  expect(html()).not.toContain(released);
  expect(host.request).toHaveBeenCalledTimes(reads);
  expect(bridge.send).toHaveBeenCalledTimes(1);
  click('Reveal the record');
  await review();
  expect(bridge.send.mock.calls[1]).toEqual(['reveal', {
    sessionId: expect.any(String), index: 0, pin: 'E2', move: 'verify', stance: 'keep',
  }]);
  expect(html()).toContain(deadline);
  expect(html()).toContain(released);
  const stored = JSON.stringify([...storage]);
  for (const text of [situation, deadline, carrier, released, askCarrier, askDeadline]) expect(stored).not.toContain(text);
});

it('offers a direct bypass in the issue action without changing its rechecks or application path', async () => {
  startRelated(investigationReads);
  await screen.findByText(situation);
  const reads = host.request.mock.calls.length;
  click(allEvidence);
  expect(screen.getByText(carrier)).toBeTruthy();
  expect(screen.getByText(deadline)).toBeTruthy();
  choose();
  expect(host.request).toHaveBeenCalledTimes(reads);
  click('Reveal the record');
  await review();
  click('Plan my next check');
  await screen.findByRole('textbox', { name: 'What might be different here? Name one fact to verify.' });
  expect(bridge.send.mock.calls.map(([method]) => method)).toEqual(['discoverRelated', 'reveal', 'checkRelated']);
  expect(html()).not.toContain(situation);
});

it('clears a selected excerpt on restart, expiry and skip', async () => {
  host.request.mockImplementation(investigationReads);
  for (const exit of ['End session', 'Skip this case', 'expiry']) {
    click('Find a case');
    await screen.findByText(situation);
    expect(html()).not.toContain(deadline);
    click(askDeadline);
    expect(screen.getByText(deadline)).toBeTruthy();
    expect(html()).not.toContain(carrier);
    if (exit === 'expiry') {
      vi.mocked(Date.now).mockReturnValue(now + 1800000);
      fireEvent(window, new Event('focus'));
      expect(screen.getByText(/session has ended/)).toBeTruthy();
    } else click(exit);
    for (const text of [situation, deadline, carrier, askDeadline, allEvidence]) expect(html()).not.toContain(text);
  }
});

it('renders identical questions, moves and hypothetical prompts with opposing continuations', async () => {
  async function prompts(ending: string) {
    host.request.mockImplementation((path: string) => path.includes('/comment?')
      ? ok(investigationThread(ending).page) : normal(path));
    click('Find a case');
    await screen.findByText(situation);
    const views = [html()];
    click(askDeadline);
    views.push(html());
    click(allEvidence);
    views.push(html());
    choose();
    views.push(html());
    click('End session');
    click('Discard draft');
    return views;
  }
  expect(await prompts(released)).toEqual(await prompts(paused));
});

it('completes the implicit broad result through P2, restoring the pin and opening only the revealed key', async () => {
  const page = thread(
    comment(1, 'The order details are unavailable on the warehouse screen.'),
    comment(2, 'The driver is due back at the depot in ten minutes.'),
    comment(3, 'The warehouse reported that the driver collected the order. LaterCanary'),
  ).page;
  let searches = 0;
  host.request.mockImplementation((path: string) => {
    if (path.endsWith('/search/jql')) return ok({ issues: searches++ ? [issue] : [] });
    return path.includes('/comment?') ? ok(page) : normal(path);
  });
  click('Find a case');
  await decide();
  expect(searches).toBe(2);
  expect(screen.getByText('Case 1 of 1')).toBeTruthy();
  expect(html()).not.toMatch(ending);
  expect(JSON.stringify(await bridge.send.mock.results[0]?.value)).not.toMatch(ending);
  await lock();
  expect(html()).not.toMatch(/ten minutes|<b>|<img/);
  expect(bridge.send).toHaveBeenCalledTimes(1);
  click('Reveal the record');
  await review();
  expect(screen.getByText(/ten minutes/)).toBeTruthy();
  expect(screen.getByText(/LaterCanary/)).toBeTruthy();
  expect(screen.getByText(/You chose Verify/)).toBeTruthy();
  expect(screen.getByText(check)).toBeTruthy();
  expect(bridge.open).not.toHaveBeenCalled();
  click('Open HIDDEN-12 in Jira');
  await waitFor(() => expect(bridge.open).toHaveBeenCalledWith('/browse/HIDDEN-12'));
  click('Finish');
  expect(html()).not.toMatch(/ReasonCanary|LaterCanary|ten minutes|HIDDEN-12/);
  expect(screen.getByText(check)).toBeTruthy();
  click('Return to start');
  expect(html()).not.toMatch(secret);
});

it('keeps a long, negated implicit report intact when only its reliability changes', async () => {
  const report = 'A customer needs the replacement shipment before the last collection at four. ' +
    'The order details are unavailable on the warehouse screen. The team has checked the paper manifest ' +
    'and the depot schedule but the warehouse desk is still waiting for a reply from the driver. ' +
    'The carrier has not confirmed collection of the first parcel and the dispatch desk cannot tell ' +
    'whether the original delivery is still in transit.';
  expect(compile(thread(comment(1, report), comment(2, 'The depot confirmed a delay. LaterCanary')))).toBeUndefined();
  const page = thread(comment(1, report), comment(2, 'The depot paused the replacement shipment. LaterCanary')).page;
  host.request.mockImplementation((path: string) => path.includes('/comment?') ? ok(page) : normal(path));
  click('Find a case');
  await decide();
  expect(screen.getByText(report)).toBeTruthy();
  radio(/E1/);
  radio(/^Verify/);
  write(reason);
  click('Lock my call');
  expect(screen.getByText(report)).toBeTruthy();
  expect(screen.getByText('Imagine E1 is unconfirmed.')).toBeTruthy();
  expect(html()).not.toMatch(/out of the picture|LaterCanary/);
  radio(/unsure/);
  write(check);
  click('Reveal the record');
  await review();
  expect(screen.getByText(report)).toBeTruthy();
  expect(screen.getByText(/LaterCanary/)).toBeTruthy();
});

it('keeps the selected row in place while removing its text until the reveal succeeds', async () => {
  click('Try five examples');
  await decide();
  radio(/E1/);
  radio(/^Hold/);
  write(reason);
  const selected = screen.getByRole('radio', { name: /E1/ }).closest('li')!;
  vi.spyOn(selected, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 300, 215));
  click('Lock my call');
  expect(screen.getByText('E1 is out of the picture').closest('li')?.style.minHeight).toBe('215px');
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Reconsider' }));
  expect(screen.getByText('Your original call and reason')).toBeTruthy();
  expect(screen.getByText('Imagine deciding without E1.')).toBeTruthy();
  expect(html()).not.toMatch(/4 pm cutoff|both parcels/);
  const pending = pendingReply();
  bridge.send.mockReturnValueOnce(pending.promise);
  radio(/Keep/);
  write(check);
  click('Reveal the record');
  expect(html()).not.toMatch(/4 pm cutoff|both parcels/);
  await waitFor(() => expect(bridge.send).toHaveBeenCalledTimes(2));
  await act(async () => pending.resolve(await invoke('reveal', bridge.send.mock.calls.at(-1)?.[1])));
  await review();
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Review' }));
  expect(screen.getByText(/4 pm cutoff/)).toBeTruthy();
  expect(screen.getByText(/both parcels/)).toBeTruthy();
  expect(screen.getByText('Restored')).toBeTruthy();
});

it('offers one fictional case first on empty Recent, then returns to a fresh live search', async () => {
  const user = userEvent.setup();
  host.request.mockReturnValueOnce(ok({ issues: [] })).mockReturnValueOnce(ok({ issues: [] }));
  click('Find a case');
  await screen.findByText(searchLimit);
  expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
  onlyPrimary(fictional);
  await user.tab();
  expect(document.activeElement).toBe(button(fictional));
  expect(bridge.send.mock.calls).toEqual([['discover', { source: 'jira', window: 'recent' }]]);
  await user.keyboard('{Enter}');
  await decide();
  expect(bridge.send).toHaveBeenLastCalledWith('discover', { source: 'sample', window: 'recent' });
  expect(screen.getByText('Fictional example')).toBeTruthy();
  choose();
  radio(/Change my call/);
  click('Reveal the record');
  await review();
  expect(screen.getByText('Original record restored')).toBeTruthy();
  expect(screen.getByText(/pickup scan/)).toBeTruthy();
  click('Finish now');
  expect(screen.getByRole('heading', { name: 'Your check from the hypothetical.' })).toBe(document.activeElement);
  expect(screen.getByText('Does it still fit now that the clue is back?')).toBeTruthy();
  expect(screen.getAllByText(check)).toHaveLength(1);
  expect(html()).not.toMatch(/ReasonCanary|pickup scan|both parcels/);
  expect(screen.queryByRole('textbox')).toBeNull();
  click('Return to start');
  expect(button('Try five examples')).toBeTruthy();
  expect(html()).not.toMatch(secret);
  click('Find a case');
  await screen.findByText('Recorded in Jira');
  expect(html()).not.toMatch(secret);
  expect(screen.getByRole('textbox')).toHaveProperty('value', '');
});

it.each([
  [http(403), /no longer available/],
  [http(429), /temporarily limited/],
  [ok({ issues: [], errors: { comment: 'PartialCanary' } }), /couldn’t check/],
] as const)('keeps failed searches distinct from empty results %#', async (response, message) => {
  host.request.mockReturnValueOnce(response);
  click('Find a case');
  expect((await screen.findByText(message)).getAttribute('role')).toBe('alert');
  expect(html()).not.toMatch(/No usable case|PartialCanary|Search older work|Try one fictional case/);
  expect(screen.queryByText(searchLimit)).toBeNull();
  expect(bridge.send).toHaveBeenCalledTimes(1);
  expect(host.request).toHaveBeenCalledTimes(1);
});

it('explains incomplete exclusions without claiming there were zero Jira results', async () => {
  host.request.mockImplementation((path: string) => path.includes('/comment?')
    ? ok({ ...samples[0].page, total: 25 }) : normal(path));
  click('Find a case');
  await screen.findByText(searchLimit);
  expect(screen.getByText('No usable case found')).toBeTruthy();
  expect(screen.getByText(/skip incomplete discussions/)).toBeTruthy();
  expect(html()).not.toMatch(/pickup scan|both parcels/);
});

it('rejects routine updates, searches older only on demand and opens five examples without Jira', async () => {
  const routine = thread(comment(1, 'The weekly report was sent to the client.'),
    comment(2, 'The customer received a copy of the weekly report.')).page;
  host.request.mockImplementation((path: string) => path.includes('/comment?') ? ok(routine) : normal(path));
  click('Find a case');
  await screen.findByText('Search older work');
  expect(screen.getByText(searchLimit).getAttribute('role')).toBe('status');
  onlyPrimary(fictional);
  expect(html()).not.toMatch(/weekly report|broad|score|signal|targeted/i);
  expect(bridge.send).toHaveBeenCalledTimes(1);
  click('Search older work');
  await screen.findByText(searchLimit);
  onlyPrimary(fictional);
  expect(bridge.send).toHaveBeenLastCalledWith('discover', { source: 'jira', window: 'wide' });
  expect(screen.queryByText('Search older work')).toBeNull();
  host.request.mockClear();
  click(fictional);
  await lock();
  expect(screen.getByText('Case 1 of 5')).toBeTruthy();
  expect(screen.getByText('Fictional example')).toBeTruthy();
  expect(html()).not.toContain('pickup scan');
  click('Reveal the record');
  await review();
  expect(screen.getByText(/both parcels arrived/)).toBeTruthy();
  expect(screen.queryByText(/Open .* in Jira/)).toBeNull();
  click('Next case');
  await screen.findByText(/label voided/);
  expect(bridge.send).toHaveBeenLastCalledWith('open', { sessionId: expect.any(String), index: 1 });
  expect(html()).not.toMatch(secret);
  for (let i = 3; i <= 5; i++) {
    click('Skip this case');
    await screen.findByText('Case ' + i + ' of 5');
  }
  radio(/E1/);
  radio(/^Act/);
  write('This date matters');
  click('Lock my call');
  expect(screen.getByText(/only an unconfirmed report/)).toBeTruthy();
  expect(screen.getByText(/supplier request/)).toBeTruthy();
  radio(/Change my call/);
  write('Confirm available capacity');
  click('Reveal the record');
  await review();
  expect(screen.getByText(/You chose Act.*unconfirmed report/)).toBeTruthy();
  expect(screen.getByText('Original record restored')).toBeTruthy();
  expect(screen.getByText('Restored').closest('li')?.textContent).toContain('supplier request');
  expect(screen.queryByText('Imagine E1 is unconfirmed.')).toBeNull();
  expect(document.querySelector('.what-if')).toBeNull();
  click('Finish');
  expect(screen.getByText('Confirm available capacity')).toBeTruthy();
  expect(screen.getByText('With one clue, the text stayed visible. Its original reliability is restored.')).toBeTruthy();
  expect(html()).not.toMatch(/supplier request|This date matters/);
  expect(html()).not.toMatch(secret);
  expect(host.request).not.toHaveBeenCalled();
});

it('T09/T22 labels all five examples and withholds each ending until its own reveal with Chat off', async () => {
  rovo.isEnabled.mockResolvedValue(false);
  click('Try five examples');
  const endings = samples.map(({ page }, i) => page.comments.slice(i === 4 ? 1 : 2)
    .map(row => row.body.content[0]!.content[0]!.text));
  for (const [i, expected] of endings.entries()) {
    await screen.findByText('Case ' + (i + 1) + ' of 5');
    expect(screen.getByText('Fictional example')).toBeTruthy();
    for (const text of endings.flat()) expect(document.body.textContent).not.toContain(text);
    radio(/E1/);
    radio(/^Verify/);
    write(reason);
    click('Lock my call');
    expect(screen.getByText('Fictional example')).toBeTruthy();
    for (const text of endings.flat()) expect(document.body.textContent).not.toContain(text);
    radio(/Keep my call/);
    write(check);
    click('Reveal the record');
    await review();
    expect(screen.getByText('Fictional example')).toBeTruthy();
    expect(screen.getByText('What happened in this example')).toBeTruthy();
    for (const text of endings.flat()) expect(document.body.textContent?.includes(text)).toBe(expected.includes(text));
    expect(screen.queryByText(/Open .* in Jira|Challenge my assumption with Rovo/)).toBeNull();
    click(i === 4 ? 'Finish' : 'Next case');
  }
  click('Return to start');
  expect(html()).not.toMatch(secret);
  expect(host.request).not.toHaveBeenCalled();
  expect(rovo.open).not.toHaveBeenCalled();
});

it('drops stale discovery after a mode switch and stale reveal after a confirmed exit', async () => {
  const pending = pendingReply();
  bridge.send.mockReturnValueOnce(pending.promise);
  click('Find a case');
  click('Try examples');
  await lock();
  await act(async () => pending.resolve(await invoke('discover', { source: 'jira', window: 'recent' })));
  expect(screen.getByText('Fictional example')).toBeTruthy();
  const reveal = pendingReply();
  bridge.send.mockReturnValueOnce(reveal.promise);
  click('Reveal the record');
  await waitFor(() => expect(bridge.send).toHaveBeenCalledTimes(3));
  click('End session');
  click('Discard draft');
  await act(async () => reveal.resolve(await invoke('reveal', bridge.send.mock.calls[2]?.[1])));
  expect(html()).not.toMatch(ending);
  expect(html()).not.toMatch(secret);
  expect(button('Find a case')).toBeTruthy();
});

it('locks before sending, ignores double clicks, and retries the exact receipt after a lost response', async () => {
  const user = userEvent.setup();
  await user.dblClick(button('Find a case'));
  await lock();
  bridge.send.mockImplementationOnce(async (method, input) => {
    await invoke(method, input);
    throw new Error('LaterCanary');
  });
  await user.dblClick(button('Reveal the record'));
  await screen.findByText('Retry same submission');
  expect(html()).not.toMatch(ending);
  expect(bridge.send).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.getByText(reason)).toBeTruthy();
  click('Retry same submission');
  await review();
  expect(bridge.send.mock.calls[1]).toEqual(['reveal', {
    index: 0, sessionId: expect.any(String), pin: 'E2', move: 'verify', stance: 'keep',
  }]);
  expect(bridge.send.mock.calls[2]).toStrictEqual(bridge.send.mock.calls[1]);
  expect(storage.size).toBe(2);
});

it('validates in order, counts trimmed Unicode and escapes private text', async () => {
  click('Find a case');
  await decide();
  click('Lock my call');
  expect(document.activeElement).toBe(screen.getByRole('radio', { name: /E1/ }));
  radio(/E1/);
  click('Lock my call');
  expect(document.activeElement).toBe(screen.getByRole('radio', { name: /^Act/ }));
  radio(/^Hold/);
  for (const invalid of ['   ', '🚲'.repeat(241)]) {
    write(invalid);
    click('Lock my call');
    expect(document.activeElement).toBe(screen.getByRole('textbox'));
    expect(screen.getByRole('alert')).toBeTruthy();
  }
  write('  ' + '🚲'.repeat(240));
  click('Lock my call');
  click('Reveal the record');
  expect(document.activeElement).toBe(screen.getByRole('radio', { name: /Keep/ }));
  radio(/unsure/);
  for (const invalid of ['\n ', '🚲'.repeat(241)]) {
    write(invalid);
    click('Reveal the record');
    expect(screen.getByRole('alert')).toBeTruthy();
  }
  write('🚲'.repeat(240) + '  ');
  click('Reveal the record');
  await review();
  expect(screen.getByText(/You chose Hold.*smallest check/)).toBeTruthy();
});

it('confirms skipping a draft, restores focus on cancel and never resurrects an earlier check', async () => {
  click('Try five examples');
  await lock();
  click('Reveal the record');
  await review();
  click('Next case');
  await decide();
  write('DiscardCanary');
  button('Skip this case').focus();
  click('Skip this case');
  expect(document.activeElement).toBe(button('Keep working'));
  click('Keep working');
  await waitFor(() => expect(document.activeElement).toBe(button('Skip this case')));
  click('Skip this case');
  click('Discard draft');
  for (let i = 3; i <= 5; i++) {
    await decide();
    expect(html()).not.toMatch(/Canary/);
    click('Skip this case');
  }
  expect(button('Find a case')).toBeTruthy();
  expect(html()).not.toMatch(/Canary|Your check from the hypothetical/);
});

it.each(['pagehide', 'pageshow', 'popstate'])('clears on %s without confirmation', async event => {
  click('Find a case');
  await lock();
  fireEvent(window, new PageTransitionEvent(event, { persisted: true }));
  expect(html()).not.toMatch(secret);
  expect(button('Find a case')).toBeTruthy();
});

it.each(['UNAVAILABLE', 'AUTH', 'CONFLICT', 'INVALID', 'EXPIRED'])('clears on %s during reveal', async code => {
  click('Find a case');
  await lock();
  bridge.send.mockResolvedValueOnce({ ok: false, code });
  click('Reveal the record');
  await screen.findByText('Start over');
  expect(html()).not.toMatch(secret);
  expect(html()).not.toMatch(/dashboard|LaterCanary/);
  click('Start over');
  expect(button('Find a case')).toBeTruthy();
});

it('expires while the response is in flight and ignores it', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  vi.setSystemTime(now);
  const pending = pendingReply();
  await act(async () => { click('Find a case'); });
  choose();
  bridge.send.mockReturnValueOnce(pending.promise);
  await act(async () => { click('Reveal the record'); });
  const result = await invoke('reveal', bridge.send.mock.calls[1]?.[1]);
  await act(() => vi.advanceTimersByTimeAsync(1800000));
  await act(async () => pending.resolve(result));
  expect(screen.getByText(/session has ended/)).toBeTruthy();
  expect(html()).not.toMatch(secret);
  expect(html()).not.toMatch(ending);
});

it('honors a cooldown on a locked submission', async () => {
  click('Find a case');
  await lock();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  vi.setSystemTime(now);
  bridge.send.mockResolvedValueOnce({ ok: false, code: 'RATE_LIMITED', retryAfterSeconds: 2 });
  await act(async () => { click('Reveal the record'); });
  expect(button('Retry in 2 s').hasAttribute('disabled')).toBe(true);
  expect(screen.getByText(check)).toBeTruthy();
  await act(() => vi.advanceTimersByTimeAsync(1000));
  await act(() => vi.advanceTimersByTimeAsync(1000));
  await act(async () => { click('Retry same submission'); });
  expect(screen.getByText(/both parcels arrived/)).toBeTruthy();
});

it('offers a manual retry after consent failure and clears the record on a changed source', async () => {
  bridge.send.mockRejectedValueOnce(Object.assign(new Error('LaterCanary'), { name: 'NEEDS_AUTHENTICATION_ERR' }));
  click('Find a case');
  await screen.findByText(/permission to read Jira/);
  expect(screen.queryByText(searchLimit)).toBeNull();
  onlyPrimary('Retry');
  expect(html()).not.toMatch(ending);
  click('Retry');
  await lock();
  host.request.mockImplementation((path: string) => path.includes('/comment?') ?
    ok(thread(comment(1, 'SourceChangedCanary')).page) : normal(path));
  click('Reveal the record');
  await screen.findByText(/no longer available/);
  expect(html()).not.toMatch(/Canary|dashboard/);
  expect(storage.size).toBe(1);
});

it('keeps only the current check on early finish until the original deadline', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  vi.setSystemTime(now);
  await act(async () => { click('Try five examples'); });
  choose();
  await act(() => vi.advanceTimersByTimeAsync(120000));
  await act(async () => { click('Reveal the record'); });
  click('Finish now');
  expect(screen.getByText(check)).toBeTruthy();
  expect(html()).not.toMatch(/ReasonCanary|both parcels|pickup scan/);
  await act(() => vi.advanceTimersByTimeAsync(1680000));
  expect(html()).not.toMatch(secret);
  expect(button('Start over')).toBeTruthy();
});

it('clears the first case on skip, then permits ending and restarting in another mode', async () => {
  click('Try five examples');
  await decide();
  click('Skip this case');
  await screen.findByText('Case 2 of 5');
  expect(html()).not.toMatch(/pickup scan|What changed/);
  click('End session');
  click('Find a case');
  await screen.findByText('Recorded in Jira');
  expect(screen.getByText('Case 1 of 1')).toBeTruthy();
  click('Skip this case');
  expect(button('Find a case')).toBeTruthy();
});

it.each(['both', 'skipped', 'unpaired'])('T15/T25 requires both local completion and a qualified second reveal (%s)', async path => {
  click('Try five examples');
  await decide();
  if (path !== 'skipped') {
    choose();
    click('Reveal the record');
    await review();
    expect(html()).not.toContain('What changed?');
    click('Next case');
  } else click('Skip this case');
  await screen.findByText(/label voided/);
  expect(html()).not.toMatch(/Canary|pickup scan|What changed|both parcels|receiving one parcel/);
  radio(/E1/);
  radio(/^Act/);
  write('The dispatch window matters.');
  click('Lock my call');
  radio(/Change my call/);
  write('Look for a dispatch receipt.');
  expect(html()).not.toMatch(/What changed|receiving one parcel/);
  // Even a positive server flag cannot supply missing first-case UI state.
  if (path !== 'both') bridge.send.mockImplementationOnce(async (method, payload) => {
    const result = await invoke(method, payload);
    if (!result || typeof result !== 'object' || !('value' in result) ||
        !result.value || typeof result.value !== 'object') throw new Error('Expected reveal');
    return { ...result, value: { ...result.value, compareWithFirst: path === 'skipped' } };
  });
  click('Reveal the record');
  await review();
  expect(!!screen.queryByText('What changed?')).toBe(path === 'both');
  if (path === 'both') {
    expect(screen.getByText('Verify · E2')).toBeTruthy();
    expect(screen.getByText('Act · E1')).toBeTruthy();
  }
  expect(html()).not.toMatch(/Canary|pickup scan|both parcels/);
  click('Next case');
  await decide();
  expect(html()).not.toMatch(/What changed|receipt|Canary|pickup scan|both parcels/);
});
