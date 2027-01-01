const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const root=path.resolve(__dirname,'..');
const read=rel=>fs.readFileSync(path.join(root,rel),'utf8');
const exists=rel=>fs.existsSync(path.join(root,rel));
const html=read('index.html');
const manifest=JSON.parse(read('manifest.webmanifest'));
const sw=read('sw.js');
const premiumCss=read('css/premium.css');
const appJs=read('js/app.js');

const refs=[];
for(const match of html.matchAll(/<(?:script|link)[^>]*?(?:src|href)=["']([^"']+)["'][^>]*>/gi)){
  const ref=match[1];
  if(/^(?:https?:|data:|#)/i.test(ref))continue;
  refs.push(ref.split(/[?#]/)[0]);
}
for(const ref of refs)assert.ok(exists(ref),`HTML asset is missing: ${ref}`);
assert.ok(html.includes('css/premium.css'),'Premium stylesheet must be loaded');
assert.ok(premiumCss.includes('@media(min-width:1024px)')&&premiumCss.includes('.bottom-nav'),'Desktop navigation layout must remain responsive');
assert.ok(premiumCss.includes('var(--brand) 0%')&&premiumCss.includes('var(--hero2) 100%'),'Country-specific hero colors must be preserved');
assert.ok(appJs.includes('placeholder="JG-SAM-XXXX-XXXX-XXXX-XXXX"'),'Subscription code example must match the generated code format');

assert.ok(manifest.start_url==='./index.html','PWA start_url must remain relative');
assert.ok(manifest.scope==='./','PWA scope must remain relative');
assert.ok(Array.isArray(manifest.icons)&&manifest.icons.length>0,'PWA must declare an icon');
for(const icon of manifest.icons)assert.ok(exists(icon.src),`Manifest icon is missing: ${icon.src}`);

const marker='const ASSETS=[';
const start=sw.indexOf(marker);
assert.ok(start>=0,'Service Worker ASSETS list must exist');
const end=sw.indexOf('];',start);
assert.ok(end>start,'Service Worker ASSETS list must close');
const raw=sw.slice(start+marker.length,end);
const assets=[...raw.matchAll(/['"]([^'"]+)['"]/g)].map(m=>m[1]);
assert.ok(assets.length>=8,'Service Worker cache list looks unexpectedly small');
for(const asset of assets){
  const clean=asset.startsWith('./')?asset.slice(2):asset;
  assert.ok(exists(clean),`Service Worker asset is missing: ${asset}`);
}
assert.ok(!assets.some(x=>x.includes('admin/')),'Admin files must not enter the app cache');
assert.ok(!assets.some(x=>x.includes('server/')),'Server files must not enter the app cache');

console.log(`Asset integrity passed: ${refs.length} HTML references, ${assets.length} cached assets, ${manifest.icons.length} PWA icons.`);
