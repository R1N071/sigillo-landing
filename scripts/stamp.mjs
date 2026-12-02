// Stamp content hashes onto asset URLs in index.html so a deploy never
// pairs new HTML with a cached old bundle or stylesheet.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const hash = (f) => createHash('md5').update(readFileSync(f)).digest('hex').slice(0, 10);
let html = readFileSync('index.html', 'utf8');
for (const f of ['css/style.css', 'js/bundle.js', 'favicon.svg']) {
  const re = new RegExp(`${f.replace(/[./]/g, '\\$&')}(\\?v=[0-9a-f]+)?"`, 'g');
  html = html.replace(re, `${f}?v=${hash(f)}"`);
}
writeFileSync('index.html', html);
console.log('stamped asset versions');
