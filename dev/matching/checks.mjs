import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { rolldown } from 'rolldown';
import { clause } from './catalog.mjs';
import { setup, call, parcel, parcelPair, payment, timing, method, refund, release, rollback } from './controls.mjs';
import { broad, refundHint } from './compare.mjs';
import { choice, recent, older } from '../minilm/cases.mjs';

async function timeline() {
  const require = createRequire(import.meta.url);
  const build = await rolldown({
    input: fileURLToPath(new URL('../../static/app/src/Record.tsx', import.meta.url)),
    platform: 'node', external: ['react', 'react/jsx-runtime'],
    plugins: [{
      name: 'isolated',
      resolveId(id) { if (id === './bridge') return 'offline'; },
      load(id) { if (id === 'offline') return 'export function openIssue() { throw Error() }'; },
    }],
  });
  try {
    const { output } = await build.generate({ format: 'esm', paths: id => pathToFileURL(require.resolve(id)).href });
    const { Timeline } = await import('data:text/javascript;base64,' + Buffer.from(output[0].code).toString('base64'));
    return (early, record) => require('react-dom/server').renderToStaticMarkup(require('react').createElement(
      Timeline, { early, record, pin: choice.pin, source: 'jira', pinHeight: 0 }));
  } finally { await build.close(); }
}

function value({ reply }) {
  assert(reply.ok, reply.code);
  return reply.value;
}
async function play(api) {
  api.storage.clear();
  const render = await timeline();
  const stories = parcelPair(api);
  const h = setup(api, parcel, stories);
  const invoke = async (key, payload) => {
    const before = h.reads;
    const result = await call(api, h, 'SS', key, payload);
    assert.equal(result.stats.charged, 0);
    if (result.reply.ok) assert(h.reads - before >= 3);
    return result;
  };
  const first = value(await call(api, h));
  assert.equal(first.count, 1);
  const slot = { sessionId: first.sessionId, index: 0 };
  const early = value(await invoke('open', slot)).case;
  assert.deepEqual(early, first.case);
  const imagined = render(early);
  assert(imagined.includes('E1 is out of the picture') && !imagined.includes(stories[0][1]));
  assert(!imagined.includes(stories[0][3]));
  assert(!(await invoke('checkRelated', slot)).reply.ok);
  const next = { sessionId: slot.sessionId, condition: 'blank' };
  assert(!(await invoke('challenge', next)).reply.ok);
  const submission = { ...slot, ...choice };
  const record = value(await invoke('reveal', submission));
  assert(record.conditions.includes('blank'));
  const restored = render(early, record);
  assert(restored.includes('Restored') && restored.includes(stories[0][1]) && restored.includes(stories[0][3]));
  assert.deepEqual(value(await invoke('reveal', submission)), record);
  assert.equal((await invoke('reveal', { ...submission, stance: 'change' })).reply.code, 'CONFLICT');
  assert(value(await invoke('checkRelated', slot)).verified);
  const other = value(await invoke('challenge', next));
  assert.equal(other.case.index, 1);
  const second = { ...submission, index: 1 };
  assert(value(await invoke('reveal', second)).compareWithFirst);
  assert(value(await invoke('checkRelated', { ...slot, index: 1 })).verified);
  assert.equal(h.searches, 1);
  assert(!/vector|score|MOCK-|\borigin\b|summary|later|lens|cosine|rollback/i.test(JSON.stringify(first)));
  assert.deepEqual(Object.keys(first).sort(), ['case', 'count', 'expiresAt', 'sessionId', 'source']);
  assert(!JSON.stringify(first).includes(parcel));
  const stored = JSON.stringify([...api.storage]);
  assert(!stored.includes(parcel) && !stored.includes(stories[0][1]) && !/vector|score|summary|phrase/.test(stored));
  const different = await api.run(h, 'SS', () => api.invoke('open', slot, true, 'other'));
  assert.equal(different.reply.code, 'UNAVAILABLE');
  const original = h.origin.fields.summary;
  h.origin.fields.summary += ' changed';
  for (const [key, body] of [['open', slot], ['reveal', submission], ['checkRelated', slot]]) {
    assert.equal((await invoke(key, body)).reply.code, 'UNAVAILABLE');
  }
  h.origin.fields.summary = original;
  h.denied = true;
  assert.equal((await invoke('reveal', submission)).reply.code, 'UNAVAILABLE');
  h.denied = false;
  const comment = h.pool[0].page.comments.at(-1);
  comment.visibility = { type: 'role' };
  assert.equal((await invoke('checkRelated', slot)).reply.code, 'UNAVAILABLE');
  assert.equal((await invoke('reveal', second)).reply.code, 'UNAVAILABLE');
  delete comment.visibility;
  const row = [...api.storage.values()].find(v => v.refs);
  const version = row.compilerVersion;
  row.compilerVersion = 'drift';
  assert.equal((await invoke('open', slot)).reply.code, 'EXPIRED');
  row.compilerVersion = version;
  row.createdAt -= 1800001;
  row.expiresAt -= 1800001;
  assert.equal((await invoke('open', slot)).reply.code, 'EXPIRED');

  const single = setup(api, payment, [timing]);
  const start = value(await call(api, single));
  assert(render(start.case).includes('unconfirmed report'));
  const answer = { ...choice, sessionId: start.sessionId, index: 0 };
  const pair = await Promise.all(['keep', 'change'].map(stance =>
    call(api, single, 'SS', 'reveal', { ...answer, stance })));
  assert.equal(pair.filter(r => r.reply.ok).length, 1);
  assert.equal(pair.filter(r => r.reply.code === 'CONFLICT').length, 1);
  const noReserve = setup(api, parcel, [stories[0], [stories[1][0], stories[1][1], stories[1][2],
    'The workshop organizer confirmed a workshop booking.']]);
  const only = value(await call(api, noReserve));
  const last = value(await call(api, noReserve, 'SS', 'reveal', { ...answer, sessionId: only.sessionId }));
  assert(!last.conditions);
}

export async function checks(api) {
  await play(api);
  for (const ids of [['x'], ['constructor'], ['refund" OR project'], ['refund', 'refund'], [2], [null]]) {
    assert.throws(() => clause(ids));
  }
  for (const vector of [new Float32Array(383), new Float32Array(384), new Float32Array(384).fill(NaN)]) {
    assert.throws(() => api.checked(vector));
  }
  assert.throws(() => api.unpack('corrupt'));
  const scoped = setup(api, payment, Array(6).fill(timing));
  scoped.pool[0].issue.fields.project.id = '7002';
  scoped.pool[1].issue.fields.updated = '2020-01-01T00:00:00Z';
  scoped.pool[2].issue.fields.status.statusCategory.key = 'new';
  scoped.hidden = ['8004'];
  scoped.pool[4].issue.fields.security = { id: '11' };
  assert.throws(() => api.simulate(scoped, broad.replace(' ORDER', ' OR summary ~ "invoice" ORDER')));
  const scopedResult = await call(api, scoped);
  assert.deepEqual(scopedResult.stats.inspected, ['8006']);
  assert.equal(value(scopedResult).count, 1);

  for (const hint of ['', 'The ticket needs attention today', 'Should we reassign the invoice ticket today?',
    payment + ' The payment was sent.', payment + ' The payment has been released.',
    payment + ' OR project = 88', payment + ' " OR summary ~ "refund', payment + ' user@example.test',
    'Can we avoid paying the supplier while delivery is pending?', 'Should we pay the supplier? ' + 'a '.repeat(135)]) {
    const h = setup(api, hint, [timing]);
    assert(!(await call(api, h)).reply.ok && !h.searches);
  }
  for (const fields of [{ security: {} }, { resolution: {} }, { project: { id: '7001', projectTypeKey: 'service_desk' } }]) {
    const h = setup(api, payment, [timing]);
    Object.assign(h.origin.fields, fields);
    assert(!(await call(api, h)).reply.ok && !h.searches);
  }
  for (const payload of [{ arm: 'SS' }, { terms: ['invoice'] }, { projectId: '7001' }, { vector: [] }]) {
    const h = setup(api, payment, [timing]);
    assert.equal((await call(api, h, 'SS', 'discoverRelated', payload)).reply.code, 'INVALID');
    assert.equal(h.reads, 0);
  }
  for (const error of [400, 403, 429, 500]) {
    const h = setup(api, payment, [timing]);
    h.error = error;
    assert(!(await call(api, h)).reply.ok && h.searches === 1 && !h.pages);
  }
  const fault = setup(api, payment, [timing]);
  assert.equal((await call(api, fault, 'SS', 'discoverRelated', {}, 'candidate')).reply.code, 'RETRY');
  assert.equal(fault.searches, 1);
  const tied = await call(api, setup(api, payment, [timing, timing]));
  assert(!tied.reply.ok && tied.stats.scores.length === 2 && tied.stats.candidate === 1);
  for (const early of [
    'We cannot pay the vendor before goods arrive. Should we wait until the warehouse verifies receipt?',
    'The vendor must pay us before goods arrive. Should we wait until the warehouse verifies receipt?',
    'The vendor payment is settled. Should we pay the vendor before goods arrive or wait until inspection?',
    'Should we pay the vendor before goods arrive or wait while another invoice is checked?',
  ]) {
    let ending = timing[2];
    if (early.includes('pay us')) {
      const reversed = await call(api, setup(api, payment, [[timing[0], early, ending]]));
      assert.equal(reversed.stats.compiled.length, 0);
      assert.equal(reversed.reply.code, 'EMPTY');
      ending = 'The vendor paid us in full.';
    }
    const result = await call(api, setup(api, payment, [[timing[0], early, ending]]));
    assert.equal(result.stats.compiled.length, 1, early);
    assert(!result.reply.ok);
  }

  const vague = 'The coordinator confirmed the workshop booking.';
  const snapshots = [];
  for (const end of [refund[2], 'We rejected the refund.']) {
    const result = await call(api, setup(api, refundHint, [[refund[0], refund[1], vague, end]]));
    snapshots.push([value(result).case, result.stats.scores, result.stats.selected]);
  }
  assert.deepEqual(...snapshots);
  for (const end of [vague, 'The request was approved.', 'We approved the July refund.', 'We approved the invoice.',
    'We confirmed the refund workshop.', 'We approved the refund workshop.']) {
    const result = await call(api, setup(api, refundHint, [[refund[0], refund[1], end]]));
    assert(result.reply.code === 'EMPTY' && (result.stats.unlinked || !result.stats.compiled.length));
  }
  for (const rows of [['For the second refund. We approved the refund.'],
    ['The customer requested another refund.', 'We approved the refund.']]) {
    const result = await call(api, setup(api, refundHint, [[refund[0], refund[1], ...rows]]));
    assert(result.reply.code === 'EMPTY' && (result.stats.unlinked || !result.stats.compiled.length));
  }
  const switched = await call(api, setup(api, payment, [[timing[0], timing[1],
    'On another invoice. We released the vendor payment.']]));
  assert(switched.reply.code === 'EMPTY' && (switched.stats.unlinked || !switched.stats.compiled.length));
  const long = [release[0], release[1] + ' a'.repeat(130), release[2]];
  assert.equal((await call(api, setup(api, rollback, [long]))).reply.code, 'RETRY');
  const host = setup(api, payment, [method, timing]);
  host.standalone = true;
  for (const payload of [recent, older, { ...recent, source: 'sample' }]) {
    const result = await call(api, host, 'SS', 'discover', payload);
    const first = value(result);
    assert.equal(result.stats.charged, 0);
    if (payload.source === 'sample') {
      assert.equal(first.count, 5);
      for (let index = 0; index < 5; index++) {
        const slot = { sessionId: first.sessionId, index };
        value(await call(api, host, 'SS', 'open', slot));
        value(await call(api, host, 'SS', 'reveal', { ...slot, ...choice }));
      }
    }
  }
}
