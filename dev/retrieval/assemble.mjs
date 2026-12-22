// Extend the exact matching build in memory. Never load the overlay in the normal app.
import { registerHooks } from 'node:module';
import { source, hash } from '../matching/package.mjs';

function swap(text, from, to) {
  if (text.split(from).length !== 2) throw Error('Unexpected parent source');
  return text.replace(from, () => to);
}

const assembly = new URL('../matching/assemble.mjs', import.meta.url).href;
const hooks = registerHooks({
  load(url, context, next) {
    const result = next(url, context);
    if (url !== assembly + '?retrieval') return result;
    let code = swap(source('assemble.mjs'), 'function bundle(table)', 'function bundle(table, plugin, version)');
    code = swap(code, 'plugins: [overlay()]', 'plugins: [overlay(), plugin]');
    code = swap(code, '[binding, expected,', '[version, binding, expected,');
    return { ...result, source: code };
  },
});
const parent = await import(assembly + '?retrieval').finally(() => hooks.deregister());

function transform(code, id) {
  const path = id.replaceAll('\\', '/');
  if (path.endsWith('/src/adapters/related.ts')) {
    code = swap(code, 'const state = revised', 'stats.until = budget.scanEnd - 2000;\n  const state = revised');
    code = swap(code, 'const ref = reference(selected);', 'delete stats.until;\n  const ref = reference(selected);');
    return swap(code, 'terms: state ? state.terms : []', 'terms: state.terms, state, hint');
  }
  if (path.endsWith('/src/adapters/discovery.ts')) {
    const imported = "import { collect } from '../../dev/retrieval/collect.mjs';\n";
    return imported + swap(code, 'await inspectUpTo(await query(\'reduced\'), 8);',
      'await inspectUpTo(await collect(origin, budget, jira), 8);');
  }
  if (path.endsWith('/src/adapters/jira.ts')) {
    code = "import { current as requestStats } from '../../dev/matching/transport.mjs';\n" +
      swap(code, 'const response = await api.asUser()', [
        'const s = requestStats();',
        's.calls = (s.calls ?? 0) + 1;',
        "if (s.action && s.calls > 18) fail('RETRY');",
        'if (s.until && Date.now() >= s.until) fail(\'RETRY\');',
        'const response = await api.asUser()',
      ].join('\n'));
    code = swap(code, 'terms = [])', 'terms = [], page?: { size: number; token?: string })');
    code = swap(code, "fields: ['project', 'status', 'updated', 'security'], maxResults: 24",
      "fields: ['project', 'status', 'updated', 'security', ...(page ? ['summary'] : [])], " +
      "maxResults: page?.size ?? 24, nextPageToken: page?.token");
    return swap(code, 'if (!object(data) || !Array.isArray(data.issues)', 'if (page) return data;\n  if (!object(data) || !Array.isArray(data.issues)');
  }
  if (path.endsWith('/matching/policy.mjs')) {
    return swap(code, 'const [first, next] = await model.compare(vector);',
      'result.vector = vector;\n    const [first, next] = await model.compare(vector);');
  }
  if (path.endsWith('/matching/encoder.mjs')) {
    code = swap(code, 'const result = await work();', 'guard(s);\n    try { return await work(); } finally {');
    code = swap(code, 'return result;', 'guard(s);\n    }');
    code = swap(code, 'if (!ids) throw', "if (!ids && stage === 'title') return;\n    if (!ids) throw");
    code = swap(code, "const key = ids.join(',');", "const key = (stage === 'title' ? 't' : '') + ids.join(',');");
    code = swap(code, 'if (++this.stats.charged > 9)', "if (!charge(this.stats, stage))");
    code = swap(code, 'const vector = await this.measure', 'guard(this.stats, 150, 300);\n    const queued = performance.now(), usage = process.cpuUsage();\n    const vector = await this.measure');
    code = swap(code, 'if (this.stats.fault === stage)', 'const wait = process.cpuUsage(usage);\n      guard(this.stats, performance.now() - queued, (wait.user + wait.system) / 1000);\n      if (this.stats.fault === stage)');
    return "import { guard, charge } from '../retrieval/limits.mjs';\n" + code;
  }
  if (path.endsWith('/matching/transport.mjs')) {
    code = swap(code, '.slice(0, 24)', '');
    code = swap(code, 'const tokens = h.titles[i].toLowerCase()', "const tokens = (h.titles[i] ?? '').toLowerCase()");
    code = swap(code, 'query: 0,', 'title: 0, query: 0,');
    return "import { page } from '../retrieval/host.mjs';\n" +
      swap(code, 'const stats = current();', 'if (!h.standalone) return page(h, options, ok, simulate, current());\n  const stats = current();');
  }
  if (path.endsWith('/minilm/mock.mjs')) {
    code = swap(code, 'const h = current().host;', 'const h = current().host;\n    h.before?.(path);');
    code = swap(code, "if (path.includes('/issue/9900?'))",
      "if (path.endsWith('/project/7001')) return ok({ id: '7001', projectTypeKey: 'business' });\n    if (path.includes('/issue/9900?'))");
    code = swap(code, "path.includes('/issue/' + x.issue.id)", "path.split('/')[5]?.split('?')[0] === x.issue.id");
    code = swap(code, 'let action = false;', '');
    code = swap(code, 'action ? ', 'current().action ? ');
    return swap(code, 'action = related;', 'current().action = related;');
  }
}

export function bundle(table) {
  const version = hash(JSON.stringify(['assemble', 'collect', 'rank', 'limits', 'host']
    .map(name => source('../retrieval/' + name + '.mjs'))));
  return parent.bundle(table, { name: 'bounded-retrieval', transform }, version);
}
