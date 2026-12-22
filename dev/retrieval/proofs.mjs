import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { rolldown } from 'rolldown';
import { setup, call, payment, method, timing } from '../matching/controls.mjs';
import { choice } from '../minilm/cases.mjs';
import { billing, delivery } from './corpus.mjs';

async function timeline() {
  const require = createRequire(import.meta.url);
  const build = await rolldown({
    input: fileURLToPath(new URL('../../static/app/src/Record.tsx', import.meta.url)),
    platform: 'node', external: ['react', 'react/jsx-runtime'],
    plugins: [{ name: 'offline-bridge', resolveId(id) { if (id === './bridge') return 'mock'; },
      load(id) { if (id === 'mock') return 'export function openIssue() { throw Error() }'; } }],
  });
  try {
    const { output } = await build.generate({ format: 'esm', paths: id => pathToFileURL(require.resolve(id)).href });
    const { Timeline } = await import('data:text/javascript;base64,' + Buffer.from(output[0].code).toString('base64'));
    return (early, record) => require('react-dom/server').renderToStaticMarkup(require('react').createElement(
      Timeline, { early, record, pin: choice.pin, source: 'jira', pinHeight: 0 }));
  } finally { await build.close(); }
}

async function start(api, { hint, rows }, study) {
  const h = setup(api, hint, rows);
  h.study = study;
  const { reply, stats: s } = await call(api, h);
  assert.equal(h.reads, s.calls);
  assert.equal(s.query, 1);
  assert(h.peak <= 3 && s.title <= 16 && s.charged === 1 + s.title + s.candidate);
  assert.deepEqual(s.inspected, [...new Set(s.inspected)].sort());
  assert(s.inspected.length <= 8);
  return { reply, s, h };
}

async function replay(api, { h, reply }) {
  assert(reply.ok);
  const { sessionId, case: early } = reply.value;
  const slot = { sessionId, index: 0 };
  const responses = [reply];
  async function step(key, payload) {
    const reads = h.reads;
    const result = await call(api, h, 'SS', key, payload);
    assert.equal(h.reads - reads, 3);
    assert.equal(result.stats.charged, 0);
    assert(result.reply.ok);
    responses.push(result.reply);
    return result.reply.value;
  }
  assert.deepEqual((await step('open', slot)).case, early);
  const render = await timeline();
  const imagined = render(early);
  const clue = early.evidence[0].text;
  if (early.evidence.length > 1) {
    assert(imagined.includes('E1 is out of the picture') && !imagined.includes(clue));
  } else assert(imagined.includes('unconfirmed report'));
  const record = await step('reveal', { ...slot, ...choice });
  assert.deepEqual(await step('reveal', { ...slot, ...choice }), record);
  const restored = render(early, record);
  assert(restored.includes('Restored') && restored.includes(clue));
  assert((await step('checkRelated', slot)).verified);
  assert.equal(h.searches, 3);
  const observed = JSON.stringify([responses, [...api.storage], imagined, restored]);
  assert(!/cursor-|titlecanary|MOCK-|embedding|cosine|summary|rankOrigin|nextPageToken/i.test(observed));
  assert(!observed.includes(h.origin.fields.summary));
  return restored;
}

export async function proofs(api) {
  api.storage.clear();
  const story = delivery(api, 237);
  const shallow = await start(api, story, { depth: 24 });
  assert.equal(shallow.reply.code, 'EMPTY');
  assert.equal(shallow.h.reads, 10);
  const distant = await start(api, story);
  assert.equal(distant.s.selected, '8237');
  assert.equal(distant.h.reads, 15);
  assert.equal(distant.reply.value.case.evidence.length, 2);
  assert((await replay(api, distant)).includes(story.rows[236][3]));

  const data = billing(237, 'Payment of supplier bill ahead of receipt');
  for (let i = 0; i < 12; i++) data.rows[i][0] = 'Invoice verification for delivery of ' + data.rows[i][0];
  const off = await start(api, data, { zero: true });
  const hybrid = await start(api, data);
  const { s, h } = hybrid;
  assert.equal(off.reply.code, 'EMPTY');
  assert.equal(off.s.title, 0);
  assert.equal(off.h.reads, 12);
  assert.deepEqual(off.s.short, s.short);
  assert(off.s.short.includes('8237') && !off.s.inspected.includes('8237'));
  assert.equal(h.query, off.h.query);
  assert.match(h.query, /summary ~ "invoice"/);
  assert.deepEqual(s.batches, [100, 100, 100]);
  assert.equal(h.members.length, 301);
  assert(s.truncated && s.raw === 300 && s.ids.length === 300);
  assert.equal(s.title, 16);
  assert.equal(s.candidate, 1);
  assert.equal(s.selected, '8237');
  assert.equal(h.reads, 15);
  assert((await replay(api, hybrid)).includes(timing[2]));

  const late = billing(301);
  assert.equal((await start(api, late)).reply.code, 'EMPTY');
  const excluded = await start(api, billing(1, 'Vendor disbursement ahead of verified receipt'));
  assert(!excluded.h.members.includes('8001') && excluded.reply.code === 'EMPTY');
  const short = await start(api, billing(237));
  const edited = await start(api, billing(237, 'Invoice'));
  assert(short.reply.ok && !edited.reply.ok && !edited.s.inspected.includes('8237'));
  const snapshot = r => [r.s.short, r.s.inspected, r.s.compiled, r.s.scores, r.s.selected, r.reply.value.case];
  const opposing = billing(237);
  opposing.rows[236][2] = 'We paused the vendor payment.';
  assert.deepEqual(snapshot(short), snapshot(await start(api, opposing)));
  opposing.rows[236][2] = 'The team confirmed a workshop booking.';
  const adverse = await start(api, opposing);
  assert(!adverse.s.compiled.some(([id]) => id === '8237') && adverse.reply.code === 'EMPTY');
  // Reassign two competing titles after selection. The same eight must reach the
  // compiler in their canonical order even when the winner's title loses rank.
  const swap = billing(8, undefined, 9);
  swap.rows[0][0] = swap.rows[8][0] = 'Invoice';
  const fixed = await start(api, swap);
  [swap.rows[1][0], swap.rows[7][0]] = [swap.rows[7][0], swap.rows[1][0]];
  const permuted = await start(api, swap);
  assert.equal(fixed.s.title, 7);
  assert.notDeepEqual(fixed.s.short, permuted.s.short);
  assert.deepEqual(snapshot(fixed).slice(1), snapshot(permuted).slice(1));
  const pair = { hint: payment, rows: [method, timing] };
  const original = await start(api, pair);
  assert.equal(original.s.title, 0);
  assert.equal(original.s.candidate, 2);
  assert.equal(original.s.selected, '8002');
  const changed = await start(api, { ...pair, rows: [
    ['Supplier payment before receiving goods', ...method.slice(1)],
    ['Invoice printing and label formatting', ...timing.slice(1)],
  ] });
  assert.deepEqual(snapshot(original), snapshot(changed));
  return { depth: 237, returned: s.raw, pages: s.batches, encoded: s.title, early: s.candidate,
    query: s.query, charged: s.charged, inspected: s.inspected, compiled: s.compiled.length,
    served: s.selected, withoutCosine: off.reply.code, shallowDelivery: shallow.reply.code,
    delivery: distant.s.selected, restored: true, retried: true, returnedToAction: true };
}
