// Run from the repository root. Only the existing trusted D2.5 asset directory is allowed.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { bundle } from './assemble.mjs';
import { checks } from './checks.mjs';
import { compare, development, prove, arms } from './compare.mjs';
import { setup, call, rollback, release } from './controls.mjs';

assert.equal(process.version, 'v24.24.0');
assert(process.env.FIVE_CASES_ML4, 'Set FIVE_CASES_ML4 to the trusted local directory');
const builder = fileURLToPath(new URL('builder.mjs', import.meta.url));
const table = JSON.parse(execFileSync(process.execPath, [builder], { encoding: 'utf8' }));
await assert.rejects(bundle({ ...table, data: 'invalid' }), /Invalid catalog/);
await assert.rejects(bundle({ ...table, binding: 'invalid' }), /Invalid catalog/);
const code = await bundle(table);
assert(!code.includes('head.weights[i]'));
const api = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
if (process.argv[2] === '--startup-failure') {
  delete process.env.FIVE_CASES_ML4;
  const h = setup(api, rollback, [release]);
  const { reply } = await call(api, h);
  assert.equal(reply.code, 'RETRY');
  assert.equal(h.searches, 0);
  console.log('PASS startup failure withheld before search');
} else {
  const runs = await compare(api, development(api));
  prove(runs);
  await checks(api);
  const counts = Object.fromEntries(arms.map(arm => [arm, {
    correct: runs.filter(r => r[arm].correct).length,
    offers: runs.filter(r => r[arm].offer).length,
    falseOffers: runs.filter(r => !r.positive && r[arm].offer).length,
  }]));
  console.log(JSON.stringify({ result: 'PASS synthetic only', examples: 63, table: table.digest,
    queryWinRanks: [9, 24, 25], rerankingWin: 'payment timing', displaced: 1,
    positive: runs.filter(r => r.positive).length, total: runs.length, counts, runnerPeakKiB: process.resourceUsage().maxRSS }));
}
