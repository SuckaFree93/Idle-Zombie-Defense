// Builds the single-file game: src/template.html + src/style.css + src/js/*.js -> index.html
// Zero dependencies. Run: node build.mjs   (add --check to verify index.html is up to date)
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const src = join(root, 'src');
const js = readdirSync(join(src, 'js')).filter(f => f.endsWith('.js')).sort()
  .map(f => readFileSync(join(src, 'js', f), 'utf8').replace(/\n$/, '')).join('\n');
const css = readFileSync(join(src, 'style.css'), 'utf8').replace(/\n+$/, '');
const out = readFileSync(join(src, 'template.html'), 'utf8')
  .replace('/*@STYLE@*/', () => css)
  .replace('/*@SCRIPT@*/', () => js);

const target = join(root, 'index.html');
if (process.argv.includes('--check')) {
  if (readFileSync(target, 'utf8') !== out) { console.error('index.html is out of date: run `node build.mjs`'); process.exit(1); }
  console.log('index.html is up to date');
} else {
  writeFileSync(target, out);
  console.log(`Built index.html (${(out.length / 1024).toFixed(1)} KB)`);
}
