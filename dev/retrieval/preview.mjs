// Synthetic integration only. The builder exits before the singleton resolver starts.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { bundle } from './assemble.mjs';
import { proofs } from './proofs.mjs';
import { guards } from './guards.mjs';
import { checks } from '../matching/checks.mjs';

assert.equal(process.version, 'v24.24.0');
assert(process.env.FIVE_CASES_ML4, 'Trusted offline assets required');
const builder = fileURLToPath(new URL('../matching/builder.mjs', import.meta.url));
const table = JSON.parse(execFileSync(process.execPath, [builder], { encoding: 'utf8' }));
const code = await bundle(table);
assert(!code.includes('head.weights[i]'));
const api = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
const trace = await proofs(api);
await guards(api);
await checks(api);
console.log(JSON.stringify({ result: 'PASS synthetic only', trace, harnessPeakKiB: process.resourceUsage().maxRSS }));
