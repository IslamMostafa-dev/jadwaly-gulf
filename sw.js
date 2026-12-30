const CACHE='jadwaly-gulf-v10';
const ASSETS=['./','./index.html','./css/styles.css','./js/core.js','./js/organizer.js','./js/half.js','./js/quarter.js','./js/app.js','./data/questions.js','./data/tahsili.js','./data/curriculum.js','./data/gulf-exams.js','./manifest.webmanifest','./icons/icon.svg','./icons/icon-192.png'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  // لا تخزين للوحة المالك أو API أو مواقيت الصلاة الخارجية (يعمل أيضًا تحت مسار فرعي).
  if(url.origin!==self.location.origin||/(^|\/)(api|admin)\//.test(url.pathname))return;
  // التنقل: الشبكة أولًا حتى لا تعلق نسخة قديمة، والكاش عند عدم الاتصال.
  if(event.request.mode==='navigate'){
    event.respondWith(fetch(event.request).then(res=>{
      if(res.ok){const copy=res.clone();caches.open(CACHE).then(cache=>cache.put('./index.html',copy));}
      return res;
    }).catch(()=>caches.match('./index.html',{ignoreSearch:true})));
    return;
  }
  // الأصول: الكاش فورًا مع تحديث خلفي، ولا بديل HTML لملفات JS/CSS عند الفشل.
  event.respondWith(caches.match(event.request,{ignoreSearch:true}).then(hit=>{
    const network=fetch(event.request).then(res=>{
      if(res.ok&&res.type==='basic'){const copy=res.clone();caches.open(CACHE).then(cache=>cache.put(event.request,copy));}
      return res;
    }).catch(()=>hit);
    return hit||network;
  }));
});
