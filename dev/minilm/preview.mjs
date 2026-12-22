import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';
import { assemble } from './assemble.mjs';
import { thread, recent, older, choice, limit, ask, single, distributed, indirect, yes, no } from './cases.mjs';

const last = api => api.observations.at(-1);
const slot = value => ({ sessionId: value.sessionId, index: 0 });
function pass(result) {
  assert(result.ok, 'Unexpected resolver refusal ' + result.code);
  return result.value;
}
function refused(reply, code) {
  assert(!reply.ok && reply.code === code, 'Expected ' + code + ', got ' + (reply.code ?? 'offer'));
}

// Render the actual client timeline separately, with the exact returned DTOs.
async function timeline() {
  const require = createRequire(import.meta.url);
  const { createElement } = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');
  const ui = await rolldown({
    input: fileURLToPath(new URL('../../static/app/src/Record.tsx', import.meta.url)),
    platform: 'node', external: ['react', 'react/jsx-runtime'],
    plugins: [{
      name: 'offline-link',
      resolveId(id) { if (id === './bridge') return 'no-host'; },
      load(id) { if (id === 'no-host') return 'export function openIssue(){throw Error()}'; },
    }],
  });
  try {
    const paths = id => pathToFileURL(require.resolve(id)).href;
    const { output } = await ui.generate({ format: 'esm', paths });
    const { Timeline } = await import('data:text/javascript;base64,' + Buffer.from(output[0].code).toString('base64'));
    return (early, record) => renderToStaticMarkup(createElement(Timeline, {
      early, record, pin: 'E1', source: 'jira', pinHeight: 0,
    }));
  } finally { await ui.close(); }
}

async function play(api, rows, request, render) {
  const host = api.site([thread(rows)]);
  const reply = await api.invoke('discover', request);
  const stats = last(api);
  assert(!stats.fallback, 'Model preflight failed or exceeded 2 seconds');
  const value = pass(reply);
  assert(stats.loaded && stats.encoded && stats.proposed && stats.accepted && stats.selected === 1);
  assert(!stats.fallback && stats.hits >= 2 && host.pages === 2 && host.searches === 1);
  const requestSlot = slot(value);
  const early = pass(await api.invoke('open', requestSlot)).case;
  assert(last(api).reopened && last(api).encoded);
  assert.deepEqual(value.case, early);
  assert.equal(early.evidence.length, rows.length - 1);
  assert(!/MOCK-|weights|score|model|lens|later|threshold|vector/i.test(JSON.stringify(value)));
  assert(!JSON.stringify([...api.storage]).includes(rows[0]));
  const hypothetical = render(early);
  const only = early.evidence.length === 1;
  assert(hypothetical.includes(only ? 'unconfirmed report' : 'E1 is out of the picture'));
  assert.equal(hypothetical.includes(rows[0]), only);
  assert(!hypothetical.includes(rows.at(-1)));
  const payload = { ...requestSlot, ...choice };
  const record = pass(await api.invoke('reveal', payload));
  assert(last(api).revealed && last(api).encoded);
  assert.equal(record.issueKey, 'MOCK-1');
  const restored = render(early, record);
  assert(restored.includes('Restored') && restored.includes(rows[0]) && restored.includes(rows.at(-1)));
  assert.deepEqual(pass(await api.invoke('reveal', payload)), record);
  refused(await api.invoke('reveal', { ...payload, stance: 'change' }), 'CONFLICT');
  assert.equal(host.pages, 6);
  return { early, payload, host, requestSlot, stats };
}

async function controls(api) {
  const wrong = 'The July refund was approved.';
  const cases = [
    [limit, ask], [limit, ask, wrong], [limit, ask, 'The team confirmed the venue.'],
    [limit, ask, 'Was the June refund approved?'], [limit, ask, 'The request was approved.'],
    [limit, ask, 'The agent wrote "The June refund was approved."'],
    [limit, ask, 'The June refund was approved last year.'],
    [limit, ask, 'The June refund was released.'],
    [limit, ask, wrong, wrong + ' Again.', yes, 'The auditor confirmed the venue.'],
    [limit, ask, 'Should we send the order today before the final collection leaves the warehouse?',
      'The warehouse sent the order.'],
    ['The June refund was already approved. ' + ask, yes],
    [limit, 'We risk losing them if we wait.', yes],
    [limit, 'Should the team avoid approving it now or reject it?', yes],
    ['The invoice revision 2 must be approved before noon.', ask, 'The invoice revision 3 was approved.'],
    [limit, 'It cannot be approved until after midnight.', yes],
  ];
  for (const rows of cases) {
    api.site([thread(rows)]);
    refused(await api.invoke('discover', older), 'EMPTY');
    assert(!last(api).fallback);
  }
  for (const rows of [single, distributed]) {
    const competing = rows.map(s => s.replace('reject it', 'reject the July refund'));
    api.site([thread(competing)]);
    refused(await api.invoke('discover', recent), 'EMPTY');
    assert(last(api).proposed && last(api).refused.unlinked);
  }
  const invoice = 'The July invoice must be approved before noon.';
  const fork = 'Should the team approve the July invoice now or reject the July invoice?';
  for (const other of [fork, fork.replace('reject the July', 'reject the August')]) {
    api.site([thread([invoice, other, 'The July invoice was approved.'])]);
    const result = await api.invoke('discover', older);
    if (other === fork) pass(result);
    else refused(result, 'EMPTY');
  }
  const tie = thread(distributed);
  const [first, second] = tie.page.comments;
  second.created = second.updated = first.created;
  api.site([tie]);
  refused(await api.invoke('discover', older), 'EMPTY');
  const explicit = thread([invoice, fork, 'The July invoice was approved.']);
  const [a, b] = explicit.page.comments;
  b.created = b.updated = a.created;
  api.site([explicit]);
  assert.equal(pass(await api.invoke('discover', older)).case.evidence.length, 2);
  for (const edit of [
    t => { t.page.comments[0].visibility = { type: 'role' }; },
    t => { t.page.comments[1].updated = t.page.comments[2].updated; },
    t => { t.page.comments[2].visibility = {}; },
    t => { t.issue.fields.security = {}; },
    t => { t.page.total++; },
    t => { t.issue.fields.project.projectTypeKey = 'service_desk'; },
  ]) {
    const t = thread(distributed);
    edit(t);
    api.site([t]);
    refused(await api.invoke('discover', older), 'EMPTY');
  }
}

async function isolation(api) {
  const sample = pass(await api.invoke('discover', { source: 'sample', window: 'recent' }));
  assert.equal(sample.count, 5);
  for (let index = 0; index < 5; index++) {
    const location = { ...slot(sample), index };
    pass(await api.invoke('open', location));
    pass(await api.invoke('reveal', { ...location, ...choice }));
  }
  const host = api.site([api.samples[0]]);
  const related = pass(await api.invoke('discoverRelated', {}, true));
  const payload = slot(related);
  pass(await api.invoke('reveal', { ...payload, ...choice }, true));
  pass(await api.invoke('checkRelated', payload, true));
  host.origin.fields.summary += ' changed';
  refused(await api.invoke('checkRelated', payload, true), 'UNAVAILABLE');
  assert(api.observations.slice(-15).every(s => !s.charged && !s.fallback));
}

async function failures(api, session) {
  const { host, payload, requestSlot } = session;
  refused(await api.invoke('open', requestSlot, false, 'other'), 'UNAVAILABLE');
  const saved = [...api.storage.values()].find(row => row.refs && row.compilerVersion === api.policy);
  saved.compilerVersion = 'different';
  refused(await api.invoke('open', requestSlot), 'EXPIRED');
  saved.compilerVersion = api.policy;
  const start = api.Detector.prototype.start;
  api.Detector.prototype.start = async function () {};
  refused(await api.invoke('open', requestSlot), 'UNAVAILABLE');
  api.Detector.prototype.start = start;
  host.denied = true;
  refused(await api.invoke('reveal', payload), 'UNAVAILABLE');
  host.denied = false;
  host.pool[0].page.comments.at(-1).body.content[0].content[0].text = no;
  refused(await api.invoke('open', requestSlot), 'UNAVAILABLE');
  refused(await api.invoke('reveal', payload), 'UNAVAILABLE');
  const now = Date.now;
  Date.now = () => now() + 1800001;
  try { refused(await api.invoke('open', requestSlot), 'EXPIRED'); } finally { Date.now = now; }
  const vote = api.Detector.prototype.vote;
  api.Detector.prototype.vote = async () => { throw Error('Mid-request failure'); };
  const state = api.site([thread(single)]);
  refused(await api.invoke('discover', recent), 'RETRY');
  assert.equal(state.searches, 1);
  api.Detector.prototype.vote = vote;
}

async function fallback() {
  // Fresh process, genuinely missing assets. Never permit a silent pass on the active route.
  process.env.FIVE_CASES_ML4 = fileURLToPath(new URL('./absent-assets', import.meta.url));
  const api = await assemble('N');
  const host = api.site([api.samples[0]]);
  const base = pass(await api.invoke('discover', recent));
  assert(last(api).fallback && !last(api).loaded && host.searches === 1);
  pass(await api.invoke('open', slot(base)));
  assert(!last(api).charged && !last(api).fallback);
  api.site([thread(distributed)]);
  refused(await api.invoke('discover', older), 'EMPTY');
  assert(last(api).fallback && !last(api).encoded);
  console.log('Missing model forced whole-request B. Sticky reopen passed. No recovery.');
}

async function preview() {
  assert.equal(process.version, 'v24.24.0');
  if (process.argv[2] === '--fallback') return fallback();
  const render = await timeline();
  const api = await assemble('N');
  const first = await play(api, distributed, recent, render);
  await failures(api, first);
  const opposite = await play(api, [limit, ask, no], older, render);
  assert.equal(JSON.stringify(first.early), JSON.stringify(opposite.early));
  await play(api, single, older, render);
  await play(api, indirect, recent, render);
  await play(api, ['The June refund is under review.', 'It must be approved before noon.', ask, yes], older, render);
  await play(api, ['The August shipment must be released before noon.',
    'Should the team release it now or hold it?', 'The August shipment was released.'], recent, render);
  api.site([thread([limit, ask, 'The team confirmed the venue.', yes])]);
  const late = pass(await api.invoke('discover', older));
  assert.deepEqual(pass(await api.invoke('reveal', { ...slot(late), ...choice })).later.map(row => row.text), [yes]);
  await controls(api);
  await isolation(api);
  const base = await assemble('B'), validator = await assemble('V');
  // B treats "not approve" plus time pressure as an implicit gap. Preserve and identify its priority.
  for (const arm of [base, api]) {
    arm.site([thread([limit, 'Should the team not approve it now or reject it?', yes])]);
    pass(await arm.invoke('discover', older));
  }
  assert.equal(last(api).encoded, 0);
  for (const rows of [single, distributed, indirect]) {
    base.site([thread(rows)]);
    refused(await base.invoke('discover', older), 'EMPTY');
    validator.site([thread(rows)]);
    pass(await validator.invoke('discover', older));
    assert(!last(validator).encoded && !last(validator).fallback);
  }
  console.log('MiniLM active. Three paired recoveries including an indirect choice. B 0/3, V 3/3, N 3/3.');
  console.log('Conflicting transactions and wrong-month reveal refused. Reopen, clue treatment, restoration and retry passed.');
  console.log(JSON.stringify({ discovery: first.stats, peakKiB: process.resourceUsage().maxRSS }));
}

preview().catch(error => {
  console.error('Preview failed. Check FIVE_CASES_ML4, Node version and active proof.');
  console.error(error.name, error.message.slice(0, 130), error.stack.split('\n').filter(line => line.includes('/preview.mjs:')).map(s => s.slice(-40)));
  process.exitCode = 1;
});
