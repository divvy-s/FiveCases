// Offline only. Supply a verified runtime directory at preparation time.
import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { catalog } from '../../src/domain/catalog.ts';

const root = process.argv[2];
if (!root) throw Error('Supply the offline asset directory');
const output = 'build/encoder';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const list = readFileSync(join(root, 'runtime.json'));
if (hash(list) !== 'ab7187af187fd3ca5ececb98c4de810dbd7d5c68ef9b854c0b7e8d3366a8ad04')
  throw Error('Unknown runtime');
for (const [name, expected] of Object.entries(JSON.parse(list))) {
  const data = readFileSync(join(root, name));
  if (hash(data) !== expected) throw Error('Invalid runtime asset');
  const dest = join(output, name);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, data);
}
writeFileSync(join(output, 'runtime.json'), list);
const loader = readFileSync(new URL('load.mjs', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
if (hash(loader) !== '824b49241cf2933b398fba1a14cf627086a46f35c0278222d7607a4d0ac9e896' ||
    hash(JSON.stringify(catalog)) !== '0e1bdc6fcc77ba4b985c652f1f23168a7fe1916441d2868f499bd828a6ca595e') {
  throw Error('Loader or catalog drift');
}
writeFileSync(join(output, 'load.mjs'), loader);
writeFileSync(join(output, 'notice', 'APPLICATION.txt'),
  'Five Cases local backend. The historical trial note is preserved for provenance. ' +
  'This package uses the unchanged public MiniLM assets, tokenizer and ONNX Runtime described there. ' +
  'The .bin table contains normalized vectors of the 63 generic examples. No classifier head is used.');
const { initialize } = await import('../../build/encoder/load.mjs');
const model = await initialize();
const vectors = [];
for (const row of catalog) {
  for (const text of row.examples) {
    const vector = await model.infer(model.tokens([], [text]));
    vectors.push(Buffer.from(vector.buffer));
  }
}
await model.close();
const bytes = Buffer.concat(vectors);
if (hash(bytes) !== '62564aadee4344633389e6218808b8886a0b2fb8d4a5167c57f250cbfb444cef')
  throw Error('Unexpected example vectors');
writeFileSync(join(output, 'catalog.bin'), bytes);
console.log('Verified 63 normalized vectors', hash(bytes), process.resourceUsage().maxRSS);
