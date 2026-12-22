import { legacy } from '../matching/legacy.mjs';
// Transform only the local mock bundle. Fail on source drift rather than silently missing a seam.
import { rolldown } from 'rolldown';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = name => fileURLToPath(new URL(name, import.meta.url));
const forge = pathToFileURL(createRequire(import.meta.url).resolve('@forge/resolver')).href;

function overlay() {
  const edits = {
    'domain/pause': [['function revealsOutcome', 'export function revealsOutcome']],
    'domain/signals': [['const transaction =', 'export { transaction, operation, resource, execution, commitment, nextStep };\nconst transaction =']],
    'domain/compiler': [["  if (source === 'jira') {", `  return rank(eligible, source);
}
export function rank(eligible: Candidate[], source: Source) {
  if (source === 'jira') {`]],
    runtime: [
      ['export class Budget {', `import { Detector } from '../dev/minilm/detector.mjs';
export class Budget {
  readonly detector = new Detector();
  selection() {
    if (this.detector.active && Date.now() >= this.start + 8000) fail('RETRY');
  }`],
      ['const value = await work(identity(context), budget);', `let value: T;
    try { value = await work(identity(context), budget); }
    finally { budget.detector.finish(); }`],
    ],
    'adapters/discovery': [
      ['function inspect(input:', 'async function inspect(input:'],
      ['if (compile(input)) {', `const item = await budget.detector.compile(input);
    budget.selection();
    if (item) {`],
      ['else if (pause)', 'else if (!budget.detector.active && pause)'],
      ['!== undefined) inspect(input);', '!== undefined) await inspect(input);'],
      ['counts.searches++;', "if (budget.detector.active && counts.searches) fail('RETRY'); counts.searches++;"],
      ["if (window === 'recent' && !reduced)", "if (!budget.detector.active && window === 'recent' && !reduced)"],
    ],
    'adapters/sources': [
      ['import { compile, selectSet }', 'import { rank }'],
      ['  const inputs = source', "  if (source === 'jira') await budget.detector.start();\n  const inputs = source"],
      ['const { cases, paired } = selectSet(inputs, source);', `const eligible = [];
  for (const input of inputs) {
    const item = await budget.detector.compile(input);
    if (item) eligible.push(item);
  }
  const { cases, paired } = rank(eligible, source);
  budget.selection();
  budget.detector.stats.selected = cases.length;`],
      ['const item = compile(thread);', 'const item = await budget.detector.compile(thread);'],
    ],
    'adapters/sessions': [
      ['import { compilerVersion }', "import { policy } from '../../dev/minilm/detector.mjs';\nimport { compilerVersion }"],
      ['{ schema, compilerVersion, source', '{ schema, compilerVersion: budget.detector.active ? policy : compilerVersion, source'],
      ['row.compilerVersion !== compilerVersion', '(row.compilerVersion !== compilerVersion && row.compilerVersion !== policy)'],
      ['const rules: readonly', `if (row.compilerVersion === policy) {
    if (source !== 'jira' || actor.origin) fail('UNAVAILABLE');
    await budget.detector.start();
    if (!budget.detector.active) fail('UNAVAILABLE');
    active(expiresAt);
  }
  const rules: readonly`],
    ],
    index: [
      ['return { case: projectEarly(item, request.index)', 'budget.detector.stats.reopened++; return { case: projectEarly(item, request.index)'],
      ['return { ...projectLater', 'budget.detector.stats.revealed++; return { ...projectLater'],
    ],
  };
  const pending = new Set(Object.keys(edits));
  return {
    name: 'local-detector',
    transform(code, id) {
      const key = id.replaceAll('\\', '/').split('/src/').at(-1).replace(/\.ts$/, '');
      if (!pending.delete(key)) return;
      for (const [before, after] of edits[key]) {
        if (code.split(before).length !== 2) throw Error('D2 seam changed in ' + key);
        code = code.replace(before, after);
      }
      return code;
    },
    buildEnd(error) {
      if (!error && pending.size) throw Error('Incomplete D2 assembly');
    },
  };
}

export async function bundle(arm) {
  const files = ['../matching/legacy.mjs', 'assemble.mjs', 'detector.mjs', 'evidence.ts', 'model.mjs',
    ...['index', 'runtime', 'domain/adf', 'domain/pause', 'domain/continuation', 'domain/signals', 'domain/normalize',
      'domain/contrast', 'domain/compiler', 'adapters/discovery', 'adapters/sessions',
      'adapters/sources', 'adapters/digest'].map(name => '../../src/' + name + '.ts')];
  const hash = createHash('sha256');
  for (const name of files) hash.update(readFileSync(here(name), 'utf8').replaceAll('\r\n', '\n'));
  const mock = here('mock.mjs');
  const build = await rolldown({
    input: mock, platform: 'node', external: ['@forge/resolver'],
    resolve: { alias: { '@forge/api': mock, '@forge/kvs': mock } },
    transform: { define: { PREVIEW_HASH: JSON.stringify(hash.digest('hex')), PREVIEW_ARM: JSON.stringify(arm) } },
    plugins: [{
      name: 'original-action',
      transform(code, id) {
        if (id.replaceAll('\\', '/').endsWith('/src/adapters/related.ts')) return legacy(code);
      },
    }, ...arm === 'B' ? [] : [overlay(), {
      name: 'diagnostics',
      transform(code, id) {
        if (id === mock) return code + "\nexport * from './detector.mjs';";
      },
    }]],
  });
  try {
    const { output } = await build.generate({ format: 'esm', paths: { '@forge/resolver': forge } });
    if (output.length !== 1) throw Error('Unexpected chunks');
    return output[0].code;
  } finally {
    await build.close();
  }
}

export async function assemble(arm) {
  return import('data:text/javascript;base64,' + Buffer.from(await bundle(arm)).toString('base64'));
}
