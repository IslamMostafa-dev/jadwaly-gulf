const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const root=path.resolve(__dirname,'..');
const read=rel=>fs.readFileSync(path.join(root,rel),'utf8');
const exists=rel=>fs.existsSync(path.join(root,rel));
const html=read('index.html');
const manifest=JSON.parse(read('manifest.webmanifest'));
const sw=read('sw.js');

const refs=[];
for(const match of html.matchAll(/<(?:script|link)\\b[^>]*?(?:src|href)=["']([^"']+)["'][^>]*>/gi)){
  const ref=match[1];
  if(/^(?:https?:|data:|#)/i.test(ref))continue;
  refs.push(ref.split(/[?#]/)[0]);
}
for(const ref of refs)assert.ok(exists(ref),`HTML asset is missing: ${ref}`);

assert.ok(manifest.start_url==='./index.html','PWA start_url must remain relative');
assert.ok(manifest.scope==='./','PWA scope must remain relative');
assert.ok(Array.isArray(manifest.icons)&&manifest.icons.length>0,'PWA must declare an icon');
for(const icon of manifest.icons)assert.ok(exists(icon.src),`Manifest icon is missing: ${icon.src}`);

const assetsMatch=sw.match(/const ASSETS=\\[([^\\]]*)\\]/);
assert.ok(assetsMatch,'Service Worker ASSETS list must exist');
const assets=[...assetsMatch[1].matchAll(/['"]([^'"]+)['"]/g)].map(m=>m[1]);
assert.ok(assets.length>=8,'Service Worker cache list looks unexpectedly small');
for(const asset of assets){
  const clean=asset.replace(/^\\.\\//,'');
  assert.ok(exists(clean),`Service Worker asset is missing: ${asset}`);
}
assert.ok(!assets.some(x=>/(^|\\/)admin\\//.test(x)),'Admin files must not enter the app cache');
assert.ok(!assets.some(x=>/(^|\\/)server\\//.test(x)),'Server files must not enter the app cache');

console.log(`Asset integrity passed: ${refs.length} HTML references, ${assets.length} cached assets, ${manifest.icons.length} PWA icons.`);
