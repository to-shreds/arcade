import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
function staticGraph(entry) {
  const seen = new Set();
  (function visit(file) {
    if (seen.has(file)) return;
    seen.add(file);
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(/^\s*(?:import|export)\s[^'"]*?from\s*['"](\.[^'"]+)['"]|^\s*import\s*['"](\.[^'"]+)['"]/gm)) {
      visit(resolve(dirname(file), match[1] ?? match[2]));
    }
  })(resolve(root, entry));
  return [...seen].map(file => relative(root, file)).filter(file => file !== entry).sort();
}

test('index.html preloads exactly the static module graph of app.mjs', () => {
  const html = readFileSync(resolve(root, 'index.html'), 'utf8');
  const preloaded = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map(match => match[1]).sort();
  assert.deepEqual(preloaded, staticGraph('app.mjs'));
});

test('Grown-up-only views stay out of the start-up graph', () => {
  const graph = staticGraph('app.mjs');
  for (const lazy of ['ui/debugger.mjs', 'ui/timeline.mjs', 'ui/gates.mjs']) assert(!graph.includes(lazy), lazy + ' should load on demand');
});
