import assert from 'node:assert/strict';
import { generic, binding, checkCatalog, hash } from './package.mjs';
import { catalog } from './catalog.mjs';

checkCatalog();
const { initialize } = await import('data:text/javascript;base64,' + Buffer.from(generic()).toString('base64'));
const model = await initialize(process.env.FIVE_CASES_ML4, true);
const probes = [
  [[], ['We need to decide whether to renew the visitor booking before the room is reassigned.']],
  [['The shipping label shows a different origin.'], ['The courier cannot accept this parcel.', 'The depot requires collection today.']],
  [[], ['The file is not ready for the café reopening. We must check the cold store now.']],
  [[], ['a '.repeat(126)]],
];
const golden = [
  '6d1cdb8ab94121c38ce9084e5c55a8fd952869f1d851572563ab670b515e4bdf',
  '89fd91e2fb1aea0bde42f540e3f16a2bcefa47cb16441e7dfe2f5372e487faf6',
  '75c862597c880af5f38e8f649c957234a7c8c70470f6a5e9f104925124db6ccd',
  'd77d6f076836eaf3497d2b49a3fd91e63db645742e3143880466088062bc66eb',
];
for (const [i, args] of probes.entries()) {
  const ids = model.tokens(...args);
  const { vector, mask } = await model.infer(ids);
  assert.equal(hash(Buffer.concat([Buffer.from(vector.buffer), Buffer.from(JSON.stringify([ids, mask]))])), golden[i]);
}
assert.equal(model.tokens(...probes[3]).length, 128);
for (const invalid of ['a '.repeat(127), '[SEP]', '[MASK]']) assert.equal(model.tokens([], [invalid]), undefined);
const vectors = [];
for (const row of catalog) {
  for (const example of row.examples) {
    const { vector } = await model.infer(model.tokens([], [example]));
    assert(vector.length === 384 && vector.every(Number.isFinite) && Math.abs(Math.hypot(...vector) - 1) < 1e-5);
    vectors.push(Buffer.from(vector.buffer));
  }
}
await model.close();
const bytes = Buffer.concat(vectors);
console.log(JSON.stringify({ binding, digest: hash(bytes), data: bytes.toString('base64') }));
