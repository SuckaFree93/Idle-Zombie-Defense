// Packages the game for itch.io: dist/holdfast-itch.zip with index.html at the root.
// Upload it as an HTML game ("This file will be played in the browser"). Zero dependencies.
// Run: node build.mjs && node build-itch.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync, crc32 } from 'node:zlib';

const root = dirname(fileURLToPath(import.meta.url));
// itch serves the game inside an iframe on its own domain: no manifest or service worker there.
const html = readFileSync(join(root, 'index.html'), 'utf8')
  .replace(/<link rel="manifest"[^>]*>\n?/, '')
  .replace(/<link rel="apple-touch-icon"[^>]*>\n?/, '')
  .replace("if ('serviceWorker' in navigator && /^https?:$/", "if (false && /^https?:$/");
if (html.includes('rel="manifest"') || html.includes("'serviceWorker' in navigator && /^https")) throw new Error('itch build: PWA hooks were not stripped');
const files = [
  ['index.html', Buffer.from(html)],
  ['icons/favicon-32.png', readFileSync(join(root, 'icons/favicon-32.png'))],
  ['icons/icon-192.png', readFileSync(join(root, 'icons/icon-192.png'))],
];

// Minimal ZIP writer (deflate, no extra fields).
const local = [], central = [];
let offset = 0;
const dosTime = 0, dosDate = (2026 - 1980) << 9 | 1 << 5 | 1;
for (const [name, data] of files) {
  const nameB = Buffer.from(name), comp = deflateRawSync(data, { level: 9 }), crc = crc32(data);
  const h = Buffer.alloc(30);
  h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0, 6); h.writeUInt16LE(8, 8);
  h.writeUInt16LE(dosTime, 10); h.writeUInt16LE(dosDate, 12); h.writeUInt32LE(crc, 14);
  h.writeUInt32LE(comp.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(nameB.length, 26); h.writeUInt16LE(0, 28);
  local.push(h, nameB, comp);
  const c = Buffer.alloc(46);
  c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0, 8); c.writeUInt16LE(8, 10);
  c.writeUInt16LE(dosTime, 12); c.writeUInt16LE(dosDate, 14); c.writeUInt32LE(crc, 16); c.writeUInt32LE(comp.length, 20);
  c.writeUInt32LE(data.length, 24); c.writeUInt16LE(nameB.length, 28); c.writeUInt32LE(offset, 42);
  central.push(c, nameB);
  offset += 30 + nameB.length + comp.length;
}
const cd = Buffer.concat(central), end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
mkdirSync(join(root, 'dist'), { recursive: true });
const out = join(root, 'dist', 'holdfast-itch.zip');
writeFileSync(out, Buffer.concat([...local, cd, end]));
console.log(`Built dist/holdfast-itch.zip (${files.length} files)`);
