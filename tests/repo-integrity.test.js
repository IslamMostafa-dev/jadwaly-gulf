'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const exists = (file) => fs.existsSync(path.join(root, file));

const html = read('index.html');
const manifest = JSON.parse(read('manifest.webmanifest'));

for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  const asset = match[1];
  if (/^(?:https?:|data:|#|mailto:|tel:)/i.test(asset)) continue;
  const clean = asset.split(/[?#]/, 1)[0];
  if (!clean || clean.startsWith('/')) continue;
  assert.ok(exists(clean), `index.html references a missing local asset: ${clean}`);
}

assert.equal(manifest.lang, 'ar', 'PWA manifest language must remain Arabic');
assert.equal(manifest.dir, 'rtl', 'PWA manifest direction must remain RTL');
assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2, 'PWA manifest must define install icons');

for (const icon of manifest.icons) {
  assert.ok(icon.src, 'Every manifest icon must have a source');
  assert.ok(exists(icon.src.replace(/^\.\//, '')), `Missing PWA icon: ${icon.src}`);
}

for (const required of [
  'js/core.js',
  'js/organizer.js',
  'js/half.js',
  'js/quarter.js',
  'js/app.js',
  'data/questions.js',
  'data/tahsili.js',
  'data/curriculum.js',
  'data/gulf-exams.js',
  'server/server.js',
  'server/storage.js',
  'admin/index.html',
  'tests/core.test.js',
  'tests/server.test.js'
]) {
  assert.ok(exists(required), `Required project file is missing: ${required}`);
}

const packageJson = JSON.parse(read('package.json'));
assert.ok(packageJson.engines?.node, 'Node engine requirement must be declared');
assert.ok(packageJson.scripts?.check, 'Static syntax-check script must be available');

console.log('Repository integrity checks passed.');
