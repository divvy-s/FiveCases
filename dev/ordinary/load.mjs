import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const manifest = 'ab7187af187fd3ca5ececb98c4de810dbd7d5c68ef9b854c0b7e8d3366a8ad04';
function verify(root) {
  function checked(file, expected) {
    const bytes = readFileSync(join(root, file));
    if (digest(bytes) !== expected) throw Error('ML4 asset mismatch');
    return bytes;
  }
  const files = JSON.parse(checked('runtime.json', manifest));
  const assets = new Map();
  for (const [file, hash] of Object.entries(files)) {
    const bytes = checked(file, hash);
    if (file.startsWith('pkg/')) assets.set(file.slice(4), bytes);
  }
  return assets;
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

async function encode(ort, session, ids) {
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
    if (!vector.every(Number.isFinite) || Math.abs(Math.hypot(...vector) - 1) > 1e-5) throw Error('Invalid vector');
    return vector;
  } finally {
    for (const value of [...Object.values(feed), ...Object.values(out)]) value.dispose();
  }
}

export async function initialize() {
  const root = fileURLToPath(new URL('.', import.meta.url));
  const assets = verify(root);
  const url = name => pathToFileURL(join(root, 'pkg', name)).href;
  const { default: { Tokenizer } } = await import(url('tokenizers.cjs'));
  const tokens = tokenizer(Tokenizer, assets);
  const ort = await import(url('ort.node.min.mjs'));
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.proxy = false;
  ort.env.wasm.wasmPaths = { mjs: url('ort-wasm-simd-threaded.mjs') };
  ort.env.wasm.wasmBinary = assets.get('ort-wasm-simd-threaded.wasm');
  const session = await ort.InferenceSession.create(assets.get('model_quantized.onnx'),
    { executionProviders: ['wasm'], executionMode: 'sequential', graphOptimizationLevel: 'extended' });
  // Session creation copies both files into the runtime. Release the large input
  // buffers now, before a warm invocation can add another request's working set.
  ort.env.wasm.wasmBinary = undefined;
  for (const file of ['model_quantized.onnx', 'ort-wasm-simd-threaded.wasm']) {
    const bytes = assets.get(file);
    if (bytes.byteLength === bytes.buffer.byteLength) bytes.buffer.transfer(0);
  }
  assets.clear();
  return Object.freeze({ tokens, infer: ids => encode(ort, session, ids), close: () => session.release() });
}
