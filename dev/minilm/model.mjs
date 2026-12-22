// Offline ML4 singleton. The trusted asset directory is supplied only by the local runner.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const manifest = 'ab7187af187fd3ca5ececb98c4de810dbd7d5c68ef9b854c0b7e8d3366a8ad04';
const fitted = 'b75b72d4e5dcedf9d72b313b15a70f281b2e396452baa7d2fb34f38977111551';
export const threshold = 0.14420223363570778;
export const identity = manifest + fitted;

function verify(root) {
  if (!root || !isAbsolute(root)) throw Error('Set FIVE_CASES_ML4 to the absolute trusted asset directory');
  function checked(file, expected) {
    const bytes = readFileSync(join(root, file));
    if (digest(bytes) !== expected) throw Error('ML4 asset mismatch');
    return bytes;
  }
  const head = JSON.parse(checked('head.json', fitted));
  if (head.threshold !== threshold || head.weights.length !== 384) throw Error('ML4 head mismatch');
  const files = JSON.parse(checked('runtime.json', manifest));
  const assets = new Map();
  for (const [file, hash] of Object.entries(files)) {
    const bytes = checked(file, hash);
    if (file.startsWith('pkg/')) assets.set(file.slice(4), bytes);
  }
  return { head, assets };
}

function tokenizer(Tokenizer, assets) {
  const config = JSON.parse(assets.get('tokenizer.json'));
  if (config.truncation.max_length !== 128 ||
      JSON.parse(assets.get('config.json')).max_position_embeddings < 128) throw Error('Token bound');
  config.truncation = config.padding = null;
  const tok = new Tokenizer(config, JSON.parse(assets.get('tokenizer_config.json')));
  return (before, group) => {
    const all = [...before, ...group];
    if (!group.length || all.length > 3 || all.some(s => !s.trim() || [...s].length > 420 ||
        /\[(?:SEP|CLS|UNK|MASK|PAD)\]/i.test(s))) return;
    const prefix = before.length ? before.join(' [SEP] ') + ' [SEP] [SEP] ' : '';
    const { ids } = tok.encode(prefix + group.join(' [SEP] '));
    if (ids.length > 128 || ids.length < 3 || ids[0] !== 101 || ids.at(-1) !== 102 ||
        ids.includes(100) || ids.includes(0)) return;
    if (ids.filter(id => id === 102).length !== all.length + Number(!!before.length)) throw Error('Separator');
    return ids;
  };
}

async function encode(ort, session, head, ids) {
  const width = ids.length;
  const mask = ids.map(() => 1);
  const tensor = a => new ort.Tensor('int64', BigInt64Array.from(a, BigInt), [1, width]);
  const feed = {};
  let out = {};
  try {
    feed.input_ids = tensor(ids);
    feed.attention_mask = tensor(mask);
    feed.token_type_ids = tensor(ids.map(() => 0));
    out = await session.run(feed);
    const { data, dims } = out.last_hidden_state;
    if (dims.join() !== '1,' + width + ',384' || !data.every(Number.isFinite)) throw Error('Shape');
    const mean = Float64Array.from({ length: 384 }, (_, d) =>
      mask.reduce((sum, bit, i) => sum + bit * data[i * 384 + d], 0) / width);
    const norm = Math.hypot(...mean);
    const vector = Float32Array.from(mean, value => value / norm);
    let score = head.bias;
    for (let i = 0; i < vector.length; i++) score += vector[i] * head.weights[i];
    if (!Number.isFinite(score) || Math.abs(Math.hypot(...vector) - 1) > 1e-5) throw Error('Invalid vector');
    return { score, vector, mask };
  } finally {
    for (const value of [...Object.values(feed), ...Object.values(out)]) value.dispose();
  }
}

export async function initialize(root, learned) {
  const { assets, head } = verify(root);
  const url = name => pathToFileURL(join(root, 'pkg', name)).href;
  const { default: { Tokenizer } } = await import(url('tokenizers.cjs'));
  const tokens = tokenizer(Tokenizer, assets);
  if (!learned) return { tokens };
  const ort = await import(url('ort.node.min.mjs'));
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.proxy = false;
  ort.env.wasm.wasmPaths = { mjs: url('ort-wasm-simd-threaded.mjs') };
  ort.env.wasm.wasmBinary = assets.get('ort-wasm-simd-threaded.wasm');
  const session = await ort.InferenceSession.create(assets.get('model_quantized.onnx'),
    { executionProviders: ['wasm'], executionMode: 'sequential' });
  assets.clear();
  return Object.freeze({ tokens, infer: ids => encode(ort, session, head, ids), close: () => session.release() });
}

// A single session per resolver process. Reject excess work instead of growing an unbounded queue.
let ready, tail = Promise.resolve(), pending = 0;
export function acquire(root, learned) {
  if (!ready) ready = initialize(root, learned).catch(error => { ready = undefined; throw error; });
  return ready;
}
export async function serial(work) {
  if (pending >= 4) throw Error('Model busy');
  pending++;
  const job = tail.then(work);
  tail = job.then(() => {}, () => {});
  try { return await job; } finally { pending--; }
}
