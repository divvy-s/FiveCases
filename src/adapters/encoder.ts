import type { Budget } from '../runtime';
import { catalog } from '../domain/catalog';
import { channel } from 'node:diagnostics_channel';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

interface Model {
  tokens(before: string[], group: string[]): number[] | undefined;
  infer(ids: number[]): Promise<Float32Array>;
  close(): Promise<void>;
}

const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

async function initialize() {
  const path = resolve('build/encoder/load.mjs');
  if (digest(readFileSync(path)) !== '824b49241cf2933b398fba1a14cf627086a46f35c0278222d7607a4d0ac9e896' ||
      digest(Buffer.from(JSON.stringify(catalog))) !== '0e1bdc6fcc77ba4b985c652f1f23168a7fe1916441d2868f499bd828a6ca595e') {
    throw Error('Encoder package drift');
  }
  const loader: { initialize(): Promise<Model> } = await import(/* webpackIgnore: true */ pathToFileURL(path).href);
  const model = await loader.initialize();
  try {
    return await verify(model);
  } catch (error) {
    await model.close();
    throw error;
  }
}

async function verify(model: Model) {
  const ids = model.tokens([], ['We need to decide whether to renew the visitor booking before the room is reassigned.']);
  if (!ids) throw Error('Tokenizer drift');
  const vector = await model.infer(ids);
  if (digest(Buffer.concat([Buffer.from(vector.buffer), Buffer.from(JSON.stringify([ids, ids.map(() => 1)]))])) !==
      '6d1cdb8ab94121c38ce9084e5c55a8fd952869f1d851572563ab670b515e4bdf') throw Error('Encoder drift');
  const bytes = readFileSync('build/encoder/catalog.bin');
  if (digest(bytes) !== '62564aadee4344633389e6218808b8886a0b2fb8d4a5167c57f250cbfb444cef') throw Error('Catalog drift');
  return { model, table: new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4) };
}

let ready: Awaited<ReturnType<typeof initialize>> | undefined;
let loading: ReturnType<typeof initialize> | undefined;
async function acquire() {
  if (ready) return ready;
  // Never retain a rejected initialization or a settled invocation's async context.
  loading ??= initialize().then(result => (ready = result)).finally(() => { loading = undefined; });
  return loading;
}

export function cosine(a: Float32Array, b: Float32Array) {
  return a.reduce((sum, value, i) => sum + value * b[i]!, 0);
}

// One thread, bounded queue, no customer vectors retained between calls.
let tail: Promise<void> | undefined, pending = 0;
const observations = channel('five-cases.model');
type Stage = 'query' | 'title' | 'candidate';
export class Encoder {
  private readonly counts = { probe: 0, query: 0, title: 0, candidate: 0, wall: 0, cpu: 0, preflight: 0 };
  private charged = 0;
  private readonly vectors = new Map<string, Float32Array>();
  private coldStart = 0;
  constructor(private readonly budget: Budget) {}

  finish() {
    if (observations.hasSubscribers) observations.publish({ ...this.counts, charged: this.charged });
  }

  guard(wait = 0, cost = 0) {
    const s = this.counts;
    // Keep raw measurements and charge all CPU, including the cold probe.
    if (Date.now() >= this.budget.selectionEnd || s.wall - this.coldStart + wait >= 4000 ||
        s.cpu + cost >= 5000 || (!this.coldStart && s.preflight > 2000)) throw Error('Selection budget');
  }

  private async measure<T>(work: () => T | Promise<T>, startup?: 'cold' | 'warm') {
    this.guard();
    const start = performance.now(), before = process.cpuUsage();
    try {
      return await work();
    } finally {
      const elapsed = performance.now() - start, cpu = process.cpuUsage(before);
      this.counts.wall += elapsed;
      this.counts.cpu += (cpu.system + cpu.user) / 1000;
      if (startup) this.counts.preflight += elapsed;
      if (startup === 'cold') {
        this.coldStart = elapsed;
        this.budget.accountColdStart(elapsed);
      }
      this.guard();
    }
  }

  async route(hint: string) {
    if (!ready && !loading) {
      this.counts.probe++;
      this.charged++;
    }
    // Callers joining the same in-flight initialization wait for verification too.
    const { table } = ready
      ? await this.measure(acquire, 'warm')
      : await this.measure(() => this.budget.wait(acquire, Date.now() + this.budget.coldStartLimit), 'cold');
    const vector = await this.vector([hint], 'query');
    if (!vector) throw Error('Unsupported input');
    const scores = await this.measure(() => catalog.map((row, i) => {
      const values = row.examples.map((_, j) => {
        const start = (i * 3 + j) * 384;
        return cosine(vector, table.subarray(start, start + 384));
      }).sort((a, b) => b - a);
      return { row, mean: (values[0]! + values[1]!) / 2 };
    }).sort((a, b) => b.mean - a.mean));
    const winner = scores[0]!;
    const intent = winner.mean >= .45 && winner.mean - scores[1]!.mean >= .06 ? winner.row : undefined;
    return { intent, vector };
  }

  async vector(rows: string[], stage: Stage) {
    const { model } = await acquire();
    const ids = await this.measure(() => model.tokens([], rows));
    if (!ids) {
      if (stage === 'title') return;
      throw Error('Unsupported input');
    }
    const key = stage + ids.join(',');
    const known = this.vectors.get(key);
    if (known) return known;
    if (++this.charged > 48 || pending >= 4) throw Error('Model busy');
    this.guard(150, 300);
    const result = await this.measure(async () => {
      pending++;
      const start = performance.now(), before = process.cpuUsage();
      const job = (tail ?? Promise.resolve()).then(() => {
        const cpu = process.cpuUsage(before);
        this.guard(performance.now() - start + 150, (cpu.system + cpu.user) / 1000 + 300);
        this.counts[stage]++;
        return model.infer(ids);
      });
      tail = job.then(() => {}, () => {});
      try { return await job; } finally { if (--pending === 0) tail = undefined; }
    });
    if (stage !== 'title') this.vectors.set(key, result);
    return result;
  }
}
