import { expect, it } from 'vitest';
import { compile, projectEarly } from '../../src/domain/compiler';
import { evidenceKey, normalize } from '../../src/domain/normalize';
import { development } from './development';
import { holdout } from './holdout';
import { blind } from './blind';
import { measure } from './measure';

const cohorts = { development, holdout, blind };

it('keeps evaluation IDs and normalized decision prefixes distinct across cohorts', () => {
  const cases = Object.values(cohorts).flat();
  expect(new Set(cases.map(row => row.id)).size).toBe(cases.length);
  const prefixes = new Set<string>();
  for (const { input, expectedMinute } of cases) {
    const entries = normalize(input)!.entries;
    const cutoff = expectedMinute === null ? Infinity : Date.UTC(2026, 11, 1, 0, expectedMinute);
    const prefix = entries.filter(row => row.time <= cutoff).map(row => evidenceKey(row.text)).join(' ');
    expect(prefixes.has(prefix)).toBe(false);
    prefixes.add(prefix);
  }
});

// Record known misses without preventing a future improvement from passing.
const knownMisses = new Set([
  'dev-05', 'dev-07', 'holdout-02', 'holdout-03', 'holdout-05',
  'blind-01', 'blind-02', 'blind-03', 'blind-04', 'blind-05',
]);

for (const name of Object.keys(cohorts) as (keyof typeof cohorts)[]) {
  const cases = cohorts[name];
  it(`${name} rejects every negative and preserves recovered cases`, () => {
    const metrics = measure(cases, compile);
    console.log(name, JSON.stringify(metrics));
    expect(metrics.falseAlarms).toEqual([]);
    expect(metrics.wrongCuts).toEqual([]);
    expect(metrics.acceptedRecaps).toBe(0);
    expect(metrics.misses.filter(id => !knownMisses.has(id))).toEqual([]);
    expect(metrics.exact).toBe(metrics.tp);
    expect(metrics.tp + metrics.fn + metrics.tn + metrics.fp).toBe(cases.length);
  });

  for (const { id, input, expectedMinute } of cases) {
    it(`${id} has well-formed chronology and cannot leak a later group`, () => {
      const normalized = normalize(input);
      expect(normalized).toBeDefined();
      const item = compile(input);
      expect(compile(input)).toEqual(item);
      if (expectedMinute === null) {
        expect(item).toBeUndefined();
        return;
      }
      const cutoff = Date.UTC(2026, 11, 1, 0, expectedMinute);
      const prefix = normalized!.entries.filter(row => row.time <= cutoff);
      expect(prefix.at(-1)?.time).toBe(cutoff);
      expect(normalized!.entries.at(-1)!.time).toBeGreaterThan(cutoff);
      expect(prefix.length).toBeLessThanOrEqual(3);
      expect(prefix.reduce((n, row) => n + [...row.text].length, 0)).toBeGreaterThanOrEqual(70);
      // A miss counts against recall. Never require that a missed example stay missed.
      if (item) {
        expect(item.cutoff).toBe(cutoff);
        expect(projectEarly(item, 0).evidence.map(row => row.text)).toEqual(prefix.map(row => row.text));
      }
    });
  }
}

it('counts wrong pauses separately from binary positives and handles no predictions', () => {
  const sample = development[0]!;
  expect(measure([sample], () => undefined)).toMatchObject({ fn: 1, precision: null, recall: 0, f1: 0 });
  expect(measure([{ ...sample, expectedMinute: 40 }], compile)).toMatchObject({
    tp: 1, exact: 0, applicable: 1, wrongCuts: [sample.id],
  });
});
