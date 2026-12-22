import { compile } from '../domain/compiler';
import { compareIds } from '../domain/values';
import { exception } from '../domain/contrast';
import { admit, describe, expansion, grounded } from '../domain/intent';
import { fail, type Origin, type Budget } from '../runtime';
import { scan } from './discovery';
import { cosine, Encoder } from './encoder';
import { retrieve } from './retrieval';
import type { Candidate } from './digest';

type Project = Origin & { type: 'business' | 'software' };

export async function choose(hint: string, origin: Project, budget: Budget) {
  const current = admit(hint);
  if (!current) fail('NO_MATCH');
  const model = new Encoder(budget);
  try {
    const { vector, intent } = await model.route(hint);
    const terms = expansion(current, intent);
    const histories = await retrieve(origin, budget, hint, terms, model, vector);
    const inputs = await scan('recent', budget, undefined, origin, histories);
    const pool = inputs.map(compile).filter(item => item !== undefined);
    const ranked: { item: Candidate; score: number }[] = [];
    for (const item of pool) {
      const rows = item.early.map(row => row.text);
      const evidence = describe(rows.join('. '));
      const lexical = grounded(current, evidence, intent);
      if (lexical === undefined) continue;
      const early = await model.vector(rows, 'candidate');
      if (!early) fail('RETRY');
      const similarity = Math.min(1, Math.max(0, cosine(vector, early)));
      const score = .25 * lexical + .75 * similarity;
      ranked.push({ item, score });
    }
    model.guard();
    ranked.sort((a, b) => b.score - a.score);
    const first = ranked[0];
    if (!first || first.score < .55) fail('NO_MATCH');
    // Identical prefixes and an exact contrast are the same choice, not rival intents.
    for (const next of ranked.slice(1)) {
      if (first.score - next.score >= .05) break;
      if (exception(first.item, next.item)) continue;
      const text = (item: Candidate) => item.early.map(row => row.text).join(' ');
      if (text(first.item) !== text(next.item)) fail('NO_MATCH');
    }
    const equivalent = ranked.filter(({ item, score }) => score >= .55 && first.score - score < .05 &&
      (item === first.item || exception(first.item, item)));
    equivalent.sort((a, b) => b.item.score - a.item.score || compareIds(a.item.issueId, b.item.issueId));
    return { inputs, pool, selected: equivalent[0]!.item };
  } finally {
    model.finish();
  }
}
