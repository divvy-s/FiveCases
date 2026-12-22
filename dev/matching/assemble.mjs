import { legacy } from '../matching/legacy.mjs';
// Developer-only overlay. None of these imports or switches exist in the ordinary resolver.
import { rolldown } from 'rolldown';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { hash, source, generic, expected, binding } from './package.mjs';

const mock = fileURLToPath(new URL('../minilm/mock.mjs', import.meta.url));
const imports = "import { current } from '../../dev/matching/transport.mjs';\n";
const changes = {
  'adapters/related': [
    ['import { sanitized }', imports + "import { admit, prepare, select, linked } from '../../dev/matching/policy.mjs';\nimport { sanitized }"],
    ["if (!target) fail('EMPTY');", [
      'const stats = current();',
      'const revised = stats.arm.length === 2;',
      "if (stats.arm === 'B' ? !target : !admit(hint)) fail('EMPTY');",
      'const state = revised && await prepare(hint, stats);',
    ].join('\n')],
    ['{ ...origin, type }', '{ ...origin, type, terms: state ? state.terms : [] }'],
    ['const selected = bestRelated(target, pool);', [
      'stats.inspected = stats.pages.slice(); stats.scanMs = Date.now() - budget.scanEnd + 10000;',
      "if (revised && stats.scanMs >= 10000) fail('RETRY');",
      'stats.compiled = pool.map(item => [item.issueId, item.cutoff]);',
      'const selected = revised ? await select(hint, state, pool, stats) : target && bestRelated(target, pool);',
      "stats.selectionMs = Date.now() - budget.scanEnd + 10000; if (revised && stats.selectionMs >= 8000) fail('RETRY');",
      'stats.selected = selected?.issueId;',
    ].join('\n')],
    ['const ref = reference(selected);', [
      "if (revised && !linked(selected)) { stats.unlinked = true; fail('EMPTY'); }",
      'const ref = reference(selected);',
    ].join('\n')],
    ['second && exception(selected, second)', 'second && (!revised || linked(second)) && exception(selected, second)'],
  ],
  'adapters/discovery': [['mode, origin?.projectId)', 'mode, origin?.projectId, origin?.terms)']],
  'adapters/jira': [
    ['import api,', "import { clause } from '../../dev/matching/catalog.mjs';\nimport api,"],
    ['projectId?: string)', 'projectId?: string, terms = [])'],
    ["clauses.push('project = ' + projectId);", "clauses.push('project = ' + projectId);\n    if (terms.length) clauses.push(clause(terms));"],
  ],
  'adapters/sessions': [
    ['import { compilerVersion }', imports + 'import { compilerVersion }'],
    ['{ schema, compilerVersion, source', '{ schema, compilerVersion: actor.origin && current().arm.length === 2 ? POLICY + current().arm : compilerVersion, source'],
    ['row.compilerVersion !== compilerVersion', 'row.compilerVersion !== (actor.origin && current().arm.length === 2 ? POLICY + current().arm : compilerVersion)'],
  ],
};
function replace(code, before, after) {
  if (code.split(before).length !== 2) throw Error('Parent changed at ' + before);
  return code.replace(before, () => after);
}
function overlay() {
  const pending = new Set([...Object.keys(changes), 'model', 'host']);
  return {
    name: 'synthetic-action',
    transform(code, id) {
      if (id.replaceAll('\\', '/').endsWith('/src/adapters/related.ts')) code = legacy(code);
      if (id === mock) {
        pending.delete('host');
        code = replace(code, 'const h = host;', 'const h = current().host;');
        code = replace(code, 'return ok({ issues: h.pool.map(row => row.issue) });', 'return search(h, options, ok);');
        code = replace(code, 'h.pages++;', 'h.pages++; current().pages.push(row.issue.id);');
        return "import { current, search } from '../matching/transport.mjs';\n" + code +
          "\nexport * from '../matching/transport.mjs'; export { checked, unpack } from '../matching/encoder.mjs';";
      }
      const path = id.replaceAll('\\', '/');
      if (path.endsWith('/dev/minilm/model.mjs')) {
        pending.delete('model');
        return generic();
      }
      const key = path.split('/src/').at(-1).replace(/\.ts$/, '');
      if (!pending.delete(key)) return;
      for (const edit of changes[key]) code = replace(code, ...edit);
      return code;
    },
    buildEnd(error) { if (!error && pending.size) throw Error('Incomplete assembly'); },
  };
}
export async function bundle(table) {
  if (table.binding !== binding || table.digest !== expected ||
      hash(Buffer.from(table.data, 'base64')) !== expected) throw Error('Invalid catalog');
  const files = ['legacy', 'assemble', 'policy', 'catalog', 'encoder', 'package'].map(id => id + '.mjs');
  files.push(...['runtime', 'index', 'adapters/sessions', 'adapters/discovery', 'adapters/jira',
    'adapters/related', 'adapters/sources', 'domain/normalize', 'domain/signals', 'domain/related',
    'domain/adf', 'domain/contrast', 'domain/compiler', 'domain/pause', 'domain/continuation'].map(id => '../../src/' + id + '.ts'));
  const policy = hash(JSON.stringify([binding, expected, ...files.map(source)]));
  const build = await rolldown({
    input: mock, platform: 'node', external: ['@forge/resolver'],
    resolve: { alias: { '@forge/api': mock, '@forge/kvs': mock } },
    transform: { define: { POLICY: JSON.stringify(policy), TABLE_HASH: JSON.stringify(expected),
      TABLE_DATA: JSON.stringify(table.data) } },
    plugins: [overlay()],
  });
  try {
    const forge = pathToFileURL(createRequire(import.meta.url).resolve('@forge/resolver')).href;
    const { output } = await build.generate({ format: 'esm', paths: { '@forge/resolver': forge } });
    if (output.length !== 1) throw Error('Unexpected chunks');
    return output[0].code;
  } finally { await build.close(); }
}
