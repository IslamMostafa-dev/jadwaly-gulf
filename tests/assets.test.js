'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const exists = (relative) => fs.existsSync(path.resolve(root, relative));
const read = (relative) => fs.readFileSync(path.resolve(root, relative), 'utf8');

function checkHtmlAssets(file) {
  const html = read(file);
  const base = path.posix.dirname(file);
  let count = 0;
  for (const match of html.matchAll(/<(?:script|link)[^>]*?(?:src|href)=["']([^"']+)["'][^>]*>/gi)) {
    const ref = match[1];
    if (/^(?:https?:|data:|#|mailto:|tel:|javascript:)/i.test(ref)) continue;
    const clean = ref.split(/[?#]/, 1)[0];
    if (!clean) continue;
    const relative = path.posix.normalize(path.posix.join(base === '.' ? '' : base, clean));
    assert.ok(exists(relative), `${file} references missing asset: ${ref}`);
    count++;
  }
  return count;
}

const manifest = JSON.parse(read('manifest.webmanifest'));
assert.equal(manifest.lang, 'ar');
assert.equal(manifest.dir, 'rtl');
assert.equal(manifest.scope, './');
assert.equal(manifest.start_url, './index.html');
assert.ok(Array.isArray(manifest.icons) && manifest.icons.length > 0, 'PWA icon is required');
for (const icon of manifest.icons) {
  assert.ok(icon.src && exists(icon.src), `Missing PWA icon: ${icon.src}`);
}
for (const shortcut of manifest.shortcuts || []) {
  assert.ok(shortcut.url.startsWith('./index.html#'), `Shortcut must remain inside the app: ${shortcut.url}`);
  for (const icon of shortcut.icons || []) assert.ok(exists(icon.src), `Missing shortcut icon: ${icon.src}`);
}

const htmlRefs = checkHtmlAssets('index.html') + checkHtmlAssets('admin/index.html');
const sw = read('sw.js');
const start = sw.indexOf('const ASSETS=[');
const end = sw.indexOf('];', start);
assert.ok(start >= 0 && end > start, 'Service Worker asset list is missing or malformed');
const assets = [...sw.slice(start, end).matchAll(/['"]([^'"]+)['"]/g)].map(match => match[1]);
assert.ok(assets.length >= 8, 'Service Worker cache list is unexpectedly small');
for (const asset of assets) {
  const clean = asset.replace(/^\.\//, '');
  assert.ok(exists(clean), `Service Worker references missing asset: ${asset}`);
  assert.ok(!/(^|\/)(admin|server)(\/|$)/.test(clean), `Private asset must not be cached: ${asset}`);
}

console.log(`Asset integrity passed: ${htmlRefs} HTML references, ${assets.length} cached assets, ${manifest.icons.length} PWA icons.`);
