const assert=require('node:assert/strict');
const Core=require('../js/core.js');
const questions=require('../data/questions.js');
const tahsili=require('../data/tahsili.js');

// الدول والأسعار
assert.equal(Core.COUNTRIES.length,6);
assert.deepEqual(Core.COUNTRIES.map(c=>c.id),['sa','ae','kw','qa','om','bh']);
assert.equal(Core.priceLabel('sa','monthly'),'49 ريال');
assert.equal(Core.priceLabel('ae','yearly'),'299 درهم');
assert.equal(Core.priceLabel('kw','quarterly'),'15 دينار');
assert.equal(Core.priceLabel('qa','monthly'),'49 ريال');
assert.equal(Core.priceLabel('om','yearly'),'39 ريال');
assert.equal(Core.priceLabel('bh','monthly'),'7 دينار');

// بنك الأسئلة
assert.equal(questions.length,350);
assert.equal(questions.filter(q=>q.type==='verbal').length,190);
assert.equal(questions.filter(q=>q.type==='quant').length,160);
assert.equal(new Set(questions.map(q=>q.text.trim()+'|'+q.options.slice().sort().join('|'))).size,questions.length,'لا تكرار في بنك القدرات');
assert.equal(new Set(questions.map(q=>q.id)).size,questions.length);
for(const q of questions){
  assert.equal(q.options.length,4,q.id);
  assert.equal(new Set(q.options).size,4,q.id);
  assert.ok(q.answer>=0&&q.answer<4,q.id);
  assert.ok(q.explanation.length>5,q.id);
}
for(const [skill,meta] of Object.entries(Core.SKILLS)){
  assert.equal(questions.filter(q=>q.skill===skill).length,meta.type==='verbal'?38:32,skill);
}
// التحصيلي: 180 سؤالًا، 45 لكل مادة، دون تكرار
assert.equal(tahsili.length,180);
assert.equal(new Set(tahsili.map(q=>q.text.trim()+'|'+q.options.slice().sort().join('|'))).size,tahsili.length,'لا تكرار في بنك التحصيلي');
assert.equal(new Set(tahsili.map(q=>q.id)).size,tahsili.length);
for(const subject of Object.keys(Core.TAHSILI_SUBJECTS)){
  const items=tahsili.filter(q=>q.subject===subject);
  assert.equal(items.length,45,subject);
  for(const q of items){
    assert.equal(q.exam,'tahsili'); assert.equal(q.country,'sa'); assert.ok(q.topic);
    assert.equal(q.options.length,4,q.id); assert.equal(new Set(q.options).size,4,q.id);
    assert.ok(q.answer>=0&&q.answer<4,q.id); assert.ok(q.explanation.length>5,q.id);
  }
}

// المحاكاة ونسب المسارين
for(const track of ['scientific','theoretical']){
  const sim=Core.buildSimulation(questions,track,42);
  assert.equal(sim.total,120);
  assert.equal(sim.sections.length,5);
  assert.ok(sim.sections.every(s=>s.length===24));
  const flat=sim.sections.flat();
  assert.equal(new Set(flat.map(q=>q.id)).size,120);
  assert.equal(flat.filter(q=>q.type==='verbal').length,Core.simulationCounts(track).verbal);
  assert.equal(flat.filter(q=>q.type==='quant').length,Core.simulationCounts(track).quant);
  if(track==='theoretical')assert.ok(flat.every(q=>q.skill!=='algebra'));
}

// الأكواد والتفعيل
const code=Core.makeCode('kw','yearly','abcd1234');
assert.equal(code,'JG-KWY-ABCD-1234');
const codes=[{code,countryId:'kw',planId:'yearly',usesLeft:1}];
assert.equal(Core.redeemCode(codes,code,'sa').ok,false);
const redeemed=Core.redeemCode(codes,code.toLowerCase(),'kw',1000);
assert.equal(redeemed.ok,true);
assert.equal(redeemed.premiumUntil,1000+365*86400000);
assert.equal(Core.redeemCode(codes,code,'kw').ok,false);
assert.equal(Core.shouldWarnExpiry(Date.now()+2*86400000),true);
assert.equal(Core.shouldWarnExpiry(Date.now()+3*86400000),false);

// مظهر ومدن ومواقيت تقريبية لكل دولة ومدينة
for(const c of Core.COUNTRIES){
  assert.ok(c.theme.brand&&c.theme.hero2&&c.theme.motif&&c.theme.welcome&&c.theme.tagline,c.id+' theme');
  assert.ok(c.cities.length>=5,c.id+' cities');
  assert.equal(new Set(c.cities.map(x=>x.id)).size,c.cities.length,c.id+' city ids');
  for(const city of c.cities){
    assert.ok(Number.isFinite(city.lat)&&Number.isFinite(city.lon),city.id);
    const p=Core.prayerTimes(c.id,new Date('2026-12-30T12:00:00Z'),city.id);
    assert.equal(p.city,city.name); assert.equal(p.cityId,city.id); assert.equal(p.timezone,c.timezone);
    for(const k of ['fajr','sunrise','dhuhr','asr','maghrib','isha'])assert.match(p[k],/^\d+:\d{2} [صم]$/,c.id+' '+city.id+' '+k);
  }
}
assert.equal(Core.cityById('sa','jeddah').name,'جدة');
assert.equal(Core.cityById('ae','unknown').id,'abu-dhabi');


// منهج الثانوية السعودي وبقية دول الخليج (الدفعة الثالثة)
const curriculum=require('../data/curriculum.js');
const gulf=require('../data/gulf-exams.js');
assert.equal(curriculum.country,'sa');assert.equal(curriculum.exam,'secondary');
assert.deepEqual(curriculum.grades.map(g=>g.id),['g10','g11','g12']);
for(const grade of curriculum.grades){
  assert.equal(grade.tracks.length,6,grade.id);
  for(const track of grade.tracks){
    assert.ok(track.subjects.length>=5,track.id);
    for(const sub of track.subjects){
      assert.equal(sub.units.length,3,sub.id);
      for(const unit of sub.units)for(const lesson of unit.lessons){
        assert.ok(lesson.title&&lesson.goal&&lesson.tasks.length===2&&lesson.card.front&&lesson.card.back,lesson.id);
      }
    }
  }
}
assert.deepEqual(Object.keys(gulf.meta).sort(),['ae','bh','kw','om','qa']);
assert.equal(gulf.questions.length,160);
for(const country of Object.keys(gulf.meta)){
  const items=gulf.questions.filter(q=>q.country===country);
  assert.equal(items.length,32,country);
  assert.ok(gulf.meta[country].note.includes('مراجعة منهجية'),country);
  for(const subject of Object.keys(gulf.subjects))
    assert.equal(items.filter(q=>q.subject===subject).length,8,country+' '+subject);
  for(const q of items){
    assert.equal(q.exam,gulf.meta[country].exam);assert.ok(q.topic);
    assert.equal(q.options.length,4,q.id);assert.equal(new Set(q.options).size,4,q.id);
    assert.ok(q.answer>=0&&q.answer<4&&q.explanation.length>5,q.id);
  }
}
assert.equal(new Set(gulf.questions.map(q=>q.id)).size,160);
assert.equal(new Set(gulf.questions.map(q=>q.text.trim()+'|'+q.options.slice().sort().join('|'))).size,160,'لا تكرار في بنك بقية الدول');

// حماية التطبيق العام: لا توليد أكواد إداري محلي، والمحاكاة للتطوير المحلي فقط
const fs=require('node:fs');const path=require('node:path');
const appSource=fs.readFileSync(path.join(__dirname,'../js/app.js'),'utf8');
assert.ok(!appSource.includes('codeForm'),'لا نموذج توليد أكواد في التطبيق العام');
assert.ok(appSource.includes('const DEMO_MODE=IS_LOCAL_DEV'));
assert.ok(appSource.includes('وضع إنتاج: لا توليد أكواد ولا محاكاة دفع'));
assert.ok(appSource.includes('/api/auth/password-reset/request'));
const swSource=fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8');
assert.ok(swSource.includes("jadwaly-gulf-v6")&&swSource.includes("(api|admin)")&&swSource.includes("mode==='navigate'"));
assert.ok(appSource.includes('/api/me/export')&&appSource.includes('/api/me/delete'));
assert.ok(appSource.includes('/api/me/sessions/revoke'));
assert.ok(appSource.includes('/api/auth/email-verification/request'));
assert.ok(appSource.includes('مسودة تحتاج مراجعة قانونية'));


// لا تكرار حرفي عبر البنوك الثلاثة (الدفعة السادسة)
const allBank=[...questions,...tahsili,...gulf.questions];
assert.equal(new Set(allBank.map(q=>q.text.trim()+'|'+q.options.slice().sort().join('|'))).size,allBank.length,'لا تكرار عبر البنوك');
// علامات QA الواجهة: تركيز وsafe-area وتباين ليلي
const cssSource=fs.readFileSync(path.join(__dirname,'../css/styles.css'),'utf8');
const indexSource=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
assert.ok(indexSource.includes('lang="ar"')&&indexSource.includes('dir="rtl"'));
assert.ok(cssSource.includes('safe-area-inset-bottom')&&cssSource.includes('--brand-text')&&cssSource.includes('forced-colors'));
assert.ok(appSource.includes('aria-current')&&appSource.includes('inert'));

// ميزانية أداء موبايل ضعيف: أصول PWA الأساسية (من دون admin/server/tests)
const zlib=require('node:zlib');
const shellAssets=['index.html','css/styles.css','js/core.js','js/app.js','data/questions.js','data/tahsili.js','data/curriculum.js','data/gulf-exams.js','manifest.webmanifest','icons/icon.svg'];
let rawTotal=0,gzipTotal=0;
for(const rel of shellAssets){
  const buf=fs.readFileSync(path.join(__dirname,'..',rel));
  rawTotal+=buf.length;gzipTotal+=zlib.gzipSync(buf).length;
  assert.ok(buf.length<90000,rel+' يتجاوز ميزانية ملف واحد 90KB: '+buf.length);
}
assert.ok(rawTotal<=260000,'حجم أصول التطبيق الخام يتجاوز 260KB: '+rawTotal);
assert.ok(gzipTotal<=90000,'حجم أصول التطبيق المضغوط يتجاوز 90KB: '+gzipTotal);
console.log(`ميزانية الأداء: خام ${rawTotal} بايت، gzip ${gzipTotal} بايت`);
console.log('✓ كل اختبارات جدولي الخليج نجحت');
