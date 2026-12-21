import type { compile } from '../../src/domain/compiler';
import type { Scenario } from './scenarios';

export function measure(cases: readonly Scenario[], detect: typeof compile) {
  let tp = 0, fp = 0, tn = 0, fn = 0, exact = 0, recaps = 0, acceptedRecaps = 0;
  const misses: string[] = [], falseAlarms: string[] = [], wrongCuts: string[] = [];
  for (const { input, id, expectedMinute, retrospective } of cases) {
    const result = detect(input);
    if (retrospective) {
      recaps++;
      if (result) acceptedRecaps++;
    }
    if (expectedMinute === null) {
      if (result) {
        fp++;
        falseAlarms.push(id);
      } else tn++;
    } else if (!result) {
      fn++;
      misses.push(id);
    } else {
      tp++;
      if (result.cutoff === Date.UTC(2026, 11, 1, 0, expectedMinute)) exact++;
      else wrongCuts.push(id);
    }
  }
  const ratio = (n: number, d: number) => d ? n / d : null;
  return {
    n: cases.length, tp, fp, tn, fn, precision: ratio(tp, tp + fp), recall: ratio(tp, tp + fn),
    f1: ratio(2 * tp, 2 * tp + fp + fn), exact, applicable: tp + fn, recaps, acceptedRecaps,
    misses, falseAlarms, wrongCuts,
  };
}
