// Cache busting for GitHub Pages (which serves everything with max-age=600).
// A normal reload re-fetches the HTML but reuses cached CSS/JS/iframes, so every local
// stylesheet, script and iframe page referenced from an HTML file gets ?v=<content hash>.
// The hash only changes when that file changes. Runs from .githooks/pre-commit.
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, relative } from 'node:path';

const root = join(dirname(new URL(import.meta.url).pathname), '..');
const skip = new Set(['.git', 'node_modules', '.githooks', 'tools']);
const htmlFiles = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (skip.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (name.endsWith('.html')) htmlFiles.push(p);
  }
})(root);

// href="x.css", src="x.js", src/data-src="x.html" (iframes) — never <a href="page.html">
const re = /\b(href|src|data-src)="(?!https?:|\/\/|data:|#|mailto:)([^"?#]+\.(css|js|html))(\?v=[^"#]*)?"/g;
const hashOf = file => createHash('md5').update(readFileSync(file)).digest('hex').slice(0, 8);

// An iframe page's own stamps change its hash, so repeat until nothing moves.
const changed = new Set();
for (let pass = 0; pass < 4; pass++) {
  let moved = false;
  for (const html of htmlFiles) {
    const src = readFileSync(html, 'utf8');
    const out = src.replace(re, (m, attr, path, ext) => {
      if (ext === 'html' && attr === 'href') return m;
      const file = join(dirname(html), decodeURI(path));
      if (!existsSync(file) || file === html) return m;
      return `${attr}="${path}?v=${hashOf(file)}"`;
    });
    if (out !== src) { writeFileSync(html, out); changed.add(relative(root, html)); moved = true; }
  }
  if (!moved) break;
}
// prints the files it touched, one per line (the pre-commit hook stages exactly these)
if (changed.size) console.log([...changed].join('\n'));
