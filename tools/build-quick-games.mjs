// Build one self-contained file for devices without a web server.
import { build } from '../cloudflare/chess-worker/node_modules/esbuild/lib/main.js';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const source = fileURLToPath(new URL('../quick-games/', import.meta.url));
const output = process.argv[2];
if (!output) throw new Error('Supply an output HTML path');
const bundle = await build({
  entryPoints: [source + 'games.js', source + 'games.css'],
  outdir: 'dist',
  bundle: true,
  format: 'iife',
  minify: true,
  legalComments: 'inline',
  write: false,
});
const code = (ext) => bundle.outputFiles.find((f) => f.path.endsWith(ext)).text;
const html = (await readFile(source + 'index.html', 'utf8'))
  .replace('<link rel="stylesheet" href="games.css" />', () => '<style>' + code('.css') + '</style>')
  .replace('<script type="module" src="games.js"></script>', () => '<script>' + code('.js') + '</script>');
if (/<(?:link|script)\s[^>]*(href|src)=/i.test(html)||!html.includes('<style>')||!html.includes('<script>'))
  throw new Error('Expected all CSS and JavaScript to be bundled');
await writeFile(output, html);
