import { compile } from '../../src/domain/compiler';
import { normalize } from '../../src/domain/normalize';
import { continuation, firstPause, revealsOutcome } from '../../src/domain/pause';
import { decisionSignals, transaction, operation, resource, execution, commitment, nextStep } from '../../src/domain/signals';
import { acquire, serial, threshold, digest, identity } from './model.mjs';
import { support, answers } from './evidence';

export const policy = digest(identity + PREVIEW_HASH + PREVIEW_ARM);
export const observations = [];
const learned = PREVIEW_ARM === 'N';

export class Detector {
  active = false;
  memo = new Map();
  stats = { loaded: 0, admitted: 0, encoded: 0, proposed: 0, refused: {}, accepted: 0,
    veto: 0, selected: 0, reopened: 0, revealed: 0, fallback: 0, charged: 0, hits: 0,
    wall: 0, cpu: 0, preflight: 0 };

  async meter(task) {
    const start = performance.now(), cpu = process.cpuUsage();
    try {
      return await task();
    } finally {
      const delta = process.cpuUsage(cpu);
      this.stats.cpu += (delta.user + delta.system) / 1000;
      this.stats.wall += performance.now() - start;
      if (this.stats.cpu > 5000 || this.stats.wall > 4000) throw Error('Inference budget');
    }
  }

  async start() {
    try {
      await this.meter(async () => {
        this.model = await acquire(process.env.FIVE_CASES_ML4, learned);
        if (learned) {
          this.stats.charged++;
          const ids = this.model.tokens([], ['We need to decide whether to renew the visitor booking before the room is reassigned.']);
          const { vector, mask } = await serial(() => this.model.infer(ids));
          const hash = digest(Buffer.concat([Buffer.from(vector.buffer), Buffer.from(JSON.stringify([ids, mask]))]));
          if (hash !== '6d1cdb8ab94121c38ce9084e5c55a8fd952869f1d851572563ab670b515e4bdf') throw Error('Parity');
          this.stats.loaded = 1;
        }
      });
      this.active = this.stats.wall <= 2000;
    } catch {
      this.active = false;
    }
    this.stats.preflight = this.stats.wall;
    if (!this.active) this.stats.fallback++;
  }

  async vote(early, cutoff) {
    return this.meter(async () => {
      if (++this.stats.charged > 48) throw Error('Evaluation budget');
      const before = [], group = [];
      for (const row of early) (row.time < cutoff ? before : group).push(row.text);
      const key = JSON.stringify([policy, before, group]);
      if (this.memo.has(key)) {
        this.stats.hits++;
        return this.memo.get(key);
      }
      const ids = this.model.tokens(before, group);
      if (!ids) return false;
      this.stats.admitted++;
      if (learned) {
        const { score } = await serial(() => this.model.infer(ids));
        this.stats.encoded++;
        if (!(score > threshold)) {
          this.memo.set(key, false);
          return false;
        }
      }
      this.stats.proposed++;
      this.memo.set(key, true);
      return true;
    });
  }

  async compile(input) {
    if (!this.active) return compile(input);
    const thread = normalize(input);
    if (!thread) return;
    const { issueId, projectId, entries } = thread;
    const early = [];
    let length = 0;
    for (const [i, row] of entries.entries()) {
      if (early.length === 3 || revealsOutcome(row.text)) return;
      early.push(row);
      length += [...row.text].length;
      const cutoff = row.time;
      if (entries[i + 1]?.time === cutoff || length < 70) continue;
      // B has priority here, never at a future group. Its own continuation remains unchanged.
      const base = firstPause(early);
      if (base) {
        const record = continuation(entries, cutoff);
        if (record) return { issueId, projectId, ...base, ...record };
        return;
      }
      if (!await this.vote(early, cutoff)) continue;
      const signals = decisionSignals(early.map(r => r.text));
      const proof = support(early, {
        action: v => execution.test(v) || commitment.test(v) || nextStep.test(v),
        object: noun => transaction.test(noun) || operation.test(noun) || resource.test(noun),
      });
      if (!signals || !proof.evidence) {
        const reason = !signals ? 'lens' : proof.refusal;
        const counts = this.stats.refused;
        counts[reason] = (counts[reason] ?? 0) + 1;
        continue;
      }
      this.stats.accepted++;
      const score = (signals.explicit ? 4 : 0) + (early.length >= 2 ? 2 : 0) +
        (signals.uncertain ? 2 : 0) + Number(signals.specific) + Number(signals.contrast);
      const record = continuation(entries, cutoff);
      if (!record || !answers(proof.evidence, record.later)) {
        this.stats.veto++;
        return;
      }
      return { issueId, projectId, early, cutoff, score, lens: signals.lens, ...record };
    }
  }

  finish() {
    this.memo.clear();
    if (observations.length === 128) observations.shift();
    observations.push(this.stats);
  }
}
