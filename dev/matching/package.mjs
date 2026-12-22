// Offline packaging only. Strip the unused detection readout from the pinned D2.5 encoder.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { catalog, version, clause } from './catalog.mjs';
export const hash = bytes => createHash('sha256').update(bytes).digest('hex');
export const source = path => readFileSync(new URL(path, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
export function generic() {
  const code = source('../minilm/model.mjs');
  if (hash(code) !== '48e894dd8069e0b307b64d3c3b2f88ea55a5c26f8edf523267b413a420e7cefe') throw Error('Encoder drift');
  return code.replace(/    let score = head.bias;[\s\S]*?return \{ score, vector, mask \};/,
    '    return { vector, mask };');
}
export const runtime = '751bff37182d3f1213fa05d7196b954e230abad9';
export const binding = hash(JSON.stringify([version, runtime, catalog, generic(), source('builder.mjs')]));
export const expected = '62564aadee4344633389e6218808b8886a0b2fb8d4a5167c57f250cbfb444cef';
export function checkCatalog() {
  if (new Set(catalog.map(row => row.id)).size !== catalog.length) throw Error('Duplicate IDs');
  for (const row of catalog) {
    clause(row.terms);
    if (row.examples.length !== 3 || row.near.some(id => !catalog.some(other => other.id === id))) throw Error('Catalog');
  }
}
