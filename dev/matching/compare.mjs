import assert from 'node:assert/strict';
import { choice } from '../minilm/cases.mjs';
import { clause } from './catalog.mjs';
import { setup, call, parcelPair, parcel, paraphrase, payment, method, timing, rollback, release, crowded, refund, charge, logo } from './controls.mjs';

export const arms = ['B', 'A', 'LL', 'SL', 'LS', 'SS'];
export const broad = 'statusCategory = Done AND updated >= -180d AND project = 7001 ORDER BY updated DESC';
export const refundHint = 'We cannot wait. Should we issue a refund to the customer before inspection?';
const badEnd = 'The workshop organizer confirmed the workshop booking.';
export function development(api) {
  return [
    ...[1, 8, 9, 24, 25].map(rank => ['crowd-' + rank, paraphrase, rank - 1, ...crowded(rank)]),
    ['displacement', paraphrase, 0, ...crowded(1, 'Operational decision')],
    ['anchor', rollback.replace('update', 'release'), 0, release],
    ['ranking', payment, 1, method, timing],
    ['literal', payment, 8, ...Array(8).fill(['Artwork review', ...logo.slice(1)]), timing],
    ['baseline', parcel, 0, ...parcelPair(api)],
    ['cannot-wait', refundHint, 1, charge, refund],
    ['compilation', payment, 0, ['Supplier payment', timing[1], 'We paid the vendor.']],
    ['unseen', 'Can we repair the centrifuge while calibration remains uncertain?', -1, timing],
    ['negative', 'We cannot refund the customer before inspection. Should we wait?', -1, refund],
    ['direction', 'Should the vendor pay us before the goods arrive or wait for verification?', -1, timing],
    ['settled', 'Should we pay the supplier when the invoice is already paid?', -1, timing],
    ['logo', 'Should we pay the invoice before the supplier responds?', -1, logo],
    ['charge', refundHint, -1, charge],
    ['unrelated', parcel, -1, ['Replacement parcel', ...parcelPair(api)[0].slice(1, 3), badEnd]],
    ['conflict', 'Should we issue a refund or investigate a disputed charge before inspection?', -1, charge, refund],
    ['unsafe', 'Should we pay the supplier before checking the password?', -1, timing],
    ['empty', payment, -1],
  ];
}
function ids(issues) { return issues.map(row => row.id); }
function firstFailure(s, id, correct, offer) {
  if (correct) return 'correct';
  if (!s.jql) return 'admission';
  if (!s.page.includes(id)) return 'membership';
  if (!s.inspected.includes(id)) return 'inspection';
  if (!s.compiled.some(([key]) => id === key)) return 'compilation';
  if (s.selected !== id) return 'scoring';
  if (s.unlinked) return 'continuation';
  return offer ? 'cut-or-reveal' : 'revalidation';
}
export async function compare(api, rows) {
  const runs = [];
  for (const [name, hint, gold, ...stories] of rows) {
    const row = { name, positive: gold >= 0, gold: gold >= 0 ? String(8001 + gold) : null };
    for (const arm of arms) {
      const h = setup(api, hint, stories);
      const { reply, stats: s } = await call(api, h, arm);
      assert(reply.ok || reply.code === 'EMPTY', name + '/' + arm + ' ' + reply.code);
      assert(h.searches <= 1 && h.peak <= 3 && h.reads <= 16 && (s.inspected?.length ?? 0) <= 8);
      assert.equal(s.query, Number(arm.startsWith('S') && !!s.jql));
      if (!arm.endsWith('S')) assert.equal(s.candidate + s.rankOrigin, 0);
      if (arm === 'LS' && s.compiled.length) assert.equal(s.rankOrigin, 1);
      const compiled = s.compiled.some(([key]) => row.gold === key);
      let correct = false;
      if (reply.ok) {
        const { sessionId, case: early } = reply.value;
        const slot = { sessionId, index: 0 };
        const reopened = await call(api, h, arm, 'open', slot);
        assert.deepEqual(reopened.reply.value.case, early);
        const record = await call(api, h, arm, 'reveal', { ...slot, ...choice });
        assert(record.reply.ok);
        const expected = stories[gold];
        const cut = name === 'baseline' ? 2 : 1;
        correct = s.selected === row.gold && early.evidence.length === cut &&
          early.evidence.every((r, i) => r.text === expected[i + 1]) &&
          record.reply.value.later.some(r => r.text === expected[cut + 1]);
        assert.equal(h.searches, 1);
      }
      const broadIDs = ids(api.simulate(h, broad));
      const literal = s.anchors?.length ? broad.replace(' ORDER', ' AND ' + clause(s.anchors) + ' ORDER') : broad;
      const minusRollback = s.jql?.replace(' OR summary ~ "rollback"', '');
      const withoutAdded = s.anchors?.includes('release') ? ids(api.simulate(h, minusRollback)) : undefined;
      row[arm] = { withoutAdded, ...s, broadIDs, anchorsOnly: ids(api.simulate(h, literal)), offer: reply.ok, correct, compiledGold: compiled,
        outcome: row.positive ? firstFailure(s, row.gold, correct, reply.ok) : reply.ok ? 'false-offer' : 'withheld' };
    }
    for (const [a, b] of [['LL', 'LS'], ['SL', 'SS']]) {
      for (const k of ['jql', 'page', 'inspected', 'compiled']) assert.deepEqual(row[a][k], row[b][k]);
    }
    runs.push(row);
  }
  return runs;
}
export function prove(runs) {
  const byName = name => runs.find(row => row.name === name);
  for (const rank of [1, 8, 9, 24, 25]) {
    const { SS, LS, SL, LL, B, A, gold } = byName('crowd-' + rank);
    assert(!B.jql && A.jql === broad && LS.jql === broad && LL.jql === broad);
    assert.equal(SS.jql, broad.replace(' ORDER', ' AND (summary ~ "rollback" OR summary ~ "revert" OR summary ~ "deployment") ORDER'));
    assert.deepEqual(SS.page, [gold]);
    assert(!SS.route.alias && !SS.route.knownAction);
    assert.equal(LS.page.includes(gold), rank <= 24);
    assert.equal(LS.correct, rank <= 8);
    assert.equal(LL.correct, rank <= 8);
    assert(SS.correct && SL.correct && SS.query === 1 && SS.candidate === 1 && !SS.rankOrigin);
  }
  const anchor = byName('anchor');
  assert.deepEqual(anchor.SS.anchors, ['release']);
  assert.deepEqual(anchor.SS.anchorsOnly, []);
  assert.deepEqual(anchor.SS.withoutAdded, []);
  assert.deepEqual(anchor.SS.page, ['8001']);
  assert(anchor.SS.correct && anchor.LS.jql === broad);
  const { SS, SL, LS, LL, gold } = byName('ranking');
  assert(SS.correct && LS.correct && !SL.correct && !LL.correct && SL.offer && LL.offer);
  assert(SS.candidate === 2 && SS.query === 1 && !SS.rankOrigin);
  assert.equal(SS.scores.length, 2);
  assert.equal(SS.selected, gold);
  assert(SS.scores[0].G > SS.scores[1].G && SS.scores[0].S < SS.scores[1].S);
  assert.deepEqual(SS.scores.map(s => s.G), SL.scores.map(s => s.G));
  assert.equal(SS.jql, LS.jql);
  assert(byName('displacement').LS.correct && !byName('displacement').SS.offer);
  assert(byName('literal').LL.correct && !byName('literal').LL.broadIDs.slice(0, 8).includes('8009'));
  assert(byName('cannot-wait').SS.correct && byName('baseline').SS.correct);
  assert.equal(byName('compilation').SS.outcome, 'compilation');
  assert.equal(byName('unseen').SS.jql, broad);
  assert(byName('unseen').SS.route.mean < .45);
  assert.deepEqual(byName('logo').SS.compiled.map(([id]) => id), ['8001']);
  assert.deepEqual(byName('charge').SS.compiled.map(([id]) => id), ['8001']);
  assert.equal(byName('conflict').SS.jql, broad);
  for (const arm of arms) assert(!byName('unrelated')[arm].offer && !byName('unrelated')[arm].compiled.length);
  for (const row of runs.filter(row => !row.positive)) assert(!row.SS.offer, row.name);
  for (const name of ['negative', 'direction', 'settled', 'unsafe']) assert(!byName(name).SS.jql);
}
