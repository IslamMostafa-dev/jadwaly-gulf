'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const app=read('js/app.js');
const css=read('css/premium.css');
const html=read('index.html');
const core=read('js/core.js');
const quarter=read('js/quarter.js');
assert.ok(app.includes("const examTab=(state.countryId==='sa'&&state.examTab==='gulf')?'qudrat':state.examTab;"),'Saudi exam tab must not reference itself in its initializer');
assert.ok(!app.includes("const examTab=state.countryId==='sa'&&examTab==='gulf'"),'Temporal-dead-zone examTab regression');
assert.ok(css.includes('.bottom-nav{inset-inline:9px;width:auto;max-width:820px;margin-inline:auto;left:auto;right:auto;transform:none}'),'Mobile nav must use logical insets and no centering transform');
assert.ok(css.includes('#app h1[tabindex=\'-1\']:focus{outline:none;box-shadow:none}'),'Programmatic page-heading focus must not draw a decorative outline');
assert.ok(app.includes('tasks:[],')&&app.includes('lessons:[],')&&app.includes('subjectPlan:[],')&&app.includes('cards:[]'),'New users must start without unlabeled demo records');
assert.ok(app.includes('الاشتراكات المدفوعة غير متاحة حاليًا')&&app.includes('استرداد الأكواد مخفية مؤقتًا'),'Unavailable paid features must not be presented as actionable');
assert.ok(app.includes('تعذر تحميل بيانات التدريب'),'Lazy data loading must show an Arabic recovery message');
assert.ok(!html.includes('data/questions.js')&&!html.includes('data/tahsili.js')&&!html.includes('data/gulf-exams.js'),'Exam banks must not be loaded on initial page boot');
assert.ok(!core.includes('🇸🇦')&&!core.includes('🇦🇪')&&!core.includes('🇰🇼')&&!core.includes('🇶🇦')&&!core.includes('🇧🇭')&&!core.includes('🇴🇲'),'Country selection must not depend on emoji flags');
console.log('App regression checks passed.');

assert.ok(app.includes("state.countryId!=='sa'")&&app.includes('JadwalyGulfCurriculum'),'Non-Saudi users must not be shown Saudi-only curriculum data');
assert.ok(read('data/gulf-curriculum.js').includes("https://www.edu.gov.qa/ar/Content/QatariSecondaryCertificate"),'Qatar official curriculum source must be present');
assert.ok(read('index.html').includes('data/gulf-curriculum.js'),'Country curriculum data must load before the app');
assert.ok(css.includes('.curriculum-source-list')&&css.includes('.compact-curriculum-hero'),'Compact curriculum resource layout must be styled');

assert.ok(quarter.includes('function qiblaBearing')&&quarter.includes('function hijriDateInfo'),'Prayer page must provide Qibla bearing and Hijri date');
assert.ok(quarter.includes('ramadan-note'),'Prayer page must include a contextual Ramadan state');

assert.ok(quarter.includes('function useCurrentLocation')&&quarter.includes('navigator.geolocation.getCurrentPosition'),'Prayer page must offer explicit opt-in geolocation');
assert.ok(quarter.includes('function startCompass')&&quarter.includes('DeviceOrientationEvent.requestPermission'),'Prayer page must request permission before using device compass');
assert.ok(quarter.includes('data-qibla-arrow')&&quarter.includes('function nearestCity'),'Live compass must rotate Qibla relative to heading and match nearby supported cities');
