import { acquire, serial, digest } from '../minilm/model.mjs';
import { catalog } from './catalog.mjs';

// Only immutable generic examples and the offline WASM session outlive a request.
export function checked(vector) {
  if (!(vector instanceof Float32Array) || vector.length !== 384 || !vector.every(Number.isFinite) ||
      Math.abs(Math.hypot(...vector) - 1) > 1e-5) throw Error('Invalid embedding');
  return vector;
}
export function unpack(data) {
  const bytes = Buffer.from(data, 'base64');
  if (digest(bytes) !== TABLE_HASH || bytes.length !== catalog.length * 3 * 384 * 4) throw Error('Catalog drift');
  const matrix = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4);
  return Array.from({ length: catalog.length * 3 }, (_, i) => checked(matrix.subarray(i * 384, (i + 1) * 384)));
}
export const cosine = (left, right) => left.reduce((total, n, i) => total + n * right[i], 0);
let table;
export class Encoder {
  #memo = new Map();
  constructor(stats) { this.stats = stats; }

  async measure(key, work) {
    const s = this.stats;
    const start = performance.now(), cpu = process.cpuUsage();
    const result = await work();
    const elapsed = performance.now() - start, cost = process.cpuUsage(cpu);
    s[key] = (s[key] ?? 0) + elapsed;
    s.wall += elapsed;
    s.cpu += (cost.system + cost.user) / 1000;
    if (s.preflight > 2000 || s.wall > 4000 || s.cpu > 5000) throw Error('Inference budget');
    return result;
  }

  async vector(rows, stage) {
    if (!this.model) {
      this.model = await this.measure('preflight', async () => {
        table ??= unpack(TABLE_DATA);
        return acquire(process.env.FIVE_CASES_ML4, true);
      });
    }
    const ids = await this.measure('tokenizeMs', () => this.model.tokens([], rows));
    if (!ids) throw Error('Unsupported or overflowing input');
    const key = ids.join(',');
    if (this.#memo.has(key)) return this.#memo.get(key);
    if (++this.stats.charged > 9) throw Error('Evaluation cap');
    const vector = await this.measure(stage + 'Ms', () => serial(async () => {
      if (this.stats.fault === stage) throw Error('Synthetic fault');
      return checked((await this.model.infer(ids)).vector);
    }));
    this.stats[stage]++;
    this.stats.maxTokens = Math.max(this.stats.maxTokens, ids.length);
    this.#memo.set(key, vector);
    return vector;
  }

  async compare(vector) {
    return this.measure('lookup', () => catalog.map((row, i) => {
      const scores = table.slice(i * 3, i * 3 + 3).map(other => cosine(vector, other)).sort((a, b) => b - a);
      return { row, mean: (scores[0] + scores[1]) / 2 };
    }).sort((a, b) => b.mean - a.mean));
  }
}
