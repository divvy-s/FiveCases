// Keep the historical developer-only lookup on the original search contract.
// Origin checks, compiler, safety, sessions and projection still come from the app.
export function legacy(code) {
  const seam = "  if (!hint) fail('EMPTY');";
  const end = '  if (!selected)';
  if (!code.includes(seam) || !code.includes(end)) throw Error('Lookup seam changed');
  return code.replace("import { choose } from './choose';", [
    "import { scan } from './discovery';",
    "import { compile } from '../domain/compiler';",
    "import { bestRelated, topic } from '../domain/related';",
  ].join('\n')).replace(code.slice(code.indexOf(seam), code.indexOf(end)), `  const target = hint && topic(hint);
  if (!target) fail('EMPTY');
  const inputs = await scan('recent', budget, undefined, { ...origin, type });
  const pool = inputs.map(compile).filter(item => item !== undefined);
  const selected = bestRelated(target, pool);
`);
}
