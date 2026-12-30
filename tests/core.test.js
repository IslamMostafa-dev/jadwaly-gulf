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
assert.ok(swSource.includes("jadwaly-gulf-v8")&&swSource.includes("(api|admin)")&&swSource.includes("mode==='navigate'"));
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
const shellAssets=['index.html','css/styles.css','js/core.js','js/organizer.js','js/half.js','js/app.js','data/questions.js','data/tahsili.js','data/curriculum.js','data/gulf-exams.js','manifest.webmanifest','icons/icon.svg'];
let rawTotal=0,gzipTotal=0;
for(const rel of shellAssets){
  const buf=fs.readFileSync(path.join(__dirname,'..',rel));
  rawTotal+=buf.length;gzipTotal+=zlib.gzipSync(buf).length;
  assert.ok(buf.length<100000,rel+' يتجاوز ميزانية ملف واحد 100KB: '+buf.length);
}
assert.ok(rawTotal<=390000,'حجم أصول التطبيق الخام يتجاوز 390KB: '+rawTotal);
assert.ok(gzipTotal<=130000,'حجم أصول التطبيق المضغوط يتجاوز 130KB: '+gzipTotal);

// الربع الأول: ترحيل المنظم والدروس والمهام وخطة المواد
const migrated=Core.migratePlannerState({
  lessons:[{id:'old-lesson',subject:'رياضيات',day:'السبت',time:'16:00'}],
  tasks:[{id:'old-task',title:'واجب',subject:'فيزياء',date:'2026-12-30',time:'18:00',done:true}],
  subjectPlan:[{name:'كيمياء',level:1,weeklySessions:4}],
  focusSessions:2,stats:{},premiumUntil:123
},{now:new Date(2026,11,30,12)});
assert.equal(migrated.schemaVersion,3);
assert.deepEqual(migrated.lessons[0].days,[6]);
assert.equal(migrated.lessons[0].start,'16:00');assert.equal(migrated.lessons[0].end,'17:00');
assert.equal(migrated.tasks[0].dueDate,'2026-12-30');assert.equal(migrated.tasks[0].dueTime,'18:00');
assert.equal(migrated.tasks[0].priority,'normal');assert.equal(migrated.tasks[0].estimate,25);
assert.equal(migrated.subjectPlan[0].sessionMinutes,25);
assert.equal(migrated.focusSettings.focusMinutes,25);
assert.equal(migrated.premiumUntil,123,'الترحيل لا يمس البريميوم');
const invalid=Core.migratePlannerState({lessons:'bad',tasks:[null],subjectPlan:[{level:99,weeklySessions:99}]},{now:new Date(2026,11,30,12)});
assert.deepEqual(invalid.lessons,[]);assert.equal(invalid.tasks[0].title,'مهمة');
assert.equal(invalid.subjectPlan[0].level,5);assert.equal(invalid.subjectPlan[0].weeklySessions,14);
assert.equal(Core.localDateKey(new Date(2026,0,1,0,30)),'2026-01-01','تاريخ محلي لا UTC');
const lessonA=Core.normalizeLesson({id:'a',subject:'رياضيات',days:[6,0],start:'16:00',end:'17:00'},0);
const lessonB=Core.normalizeLesson({id:'b',subject:'فيزياء',days:[6],start:'16:30',end:'17:30'},1);
assert.equal(Core.lessonConflicts([lessonA],lessonB).length,1);
assert.equal(Core.allLessonConflicts([lessonA,lessonB]).length,1);
assert.deepEqual(Core.freeSlots([lessonA],6,'15:00','18:00',30).map(x=>[x.start,x.end]),[['15:00','16:00'],['17:00','18:00']]);
const sorted=Core.sortTasks([
  Core.normalizeTask({id:'later',title:'لاحق',dueDate:'2027-01-05',priority:'high'},0,'2026-12-30'),
  Core.normalizeTask({id:'overdue',title:'متأخر',dueDate:'2026-12-29',priority:'low'},1,'2026-12-30'),
  Core.normalizeTask({id:'done',title:'منجز',dueDate:'2026-12-29',done:true},2,'2026-12-30')
],'2026-12-30');
assert.deepEqual(sorted.map(t=>t.id),['overdue','later','done']);
const planSessions=Core.distributeSubjectSessions([
  Core.normalizeSubjectPlan({id:'weak',name:'كيمياء',level:1,weeklySessions:2,sessionMinutes:25,days:[6]},0),
  Core.normalizeSubjectPlan({id:'strong',name:'أحياء',level:5,weeklySessions:1,sessionMinutes:25,days:[6]},1)
],[lessonA]);
assert.equal(planSessions.length,3);
assert.ok(planSessions.every(s=>s.day===6&&!(s.start<'17:00'&&s.end>'16:00')),'جلسات الخطة تتجنب الدرس');
assert.ok(Core.subjectPriority({level:1,weeklySessions:3,sessionMinutes:25})>Core.subjectPriority({level:5,weeklySessions:3,sessionMinutes:25}));
const dash=Core.dashboardStats({...migrated,lessons:[lessonA],tasks:sorted,focusHistory:[{date:'2026-12-30',minutes:25,mode:'focus'}]},new Date(2026,11,30,12));
assert.equal(dash.registeredLessons,1);assert.equal(dash.weeklyLessonSlots,2);assert.equal(dash.focusToday,25);
assert.ok(Core.achievements({...migrated,focusSessions:10}).find(a=>a.id==='focus-10').unlocked);
const organizerSource=fs.readFileSync(path.join(__dirname,'../js/organizer.js'),'utf8');
for(const marker of ['renderHome','renderLessons','renderTasks','renderPlan','renderMore','زغلول','جدول الأسبوع','الأوقات المتاحة','إنجازاتك'])
  assert.ok(organizerSource.includes(marker),marker);
for(const view of ['home','lessons','tasks','focus','plan','more'])
  assert.ok(indexSource.includes(`data-view="${view}"`),view);
assert.ok(indexSource.includes('js/organizer.js'));
assert.ok(swSource.includes('./js/organizer.js'));
assert.ok(appSource.includes('normalizeState')&&appSource.includes('Core.migratePlannerState'));
assert.ok(appSource.includes("data-focus-mode")&&appSource.includes('focusHistory'));

// الربع الثاني: ترحيل v3 ومنظّم ذكي وامتحانات ودرجات وتقويم وملاحظات وبطاقات وطباعة
const halfMigrated=Core.migratePlannerState({
  cards:[{id:'old-card',front:'سؤال قديم',back:'جواب'}],
  exams:[{subject:'رياضيات',date:'2027-01-10',type:'final'}],
  grades:[{subject:'رياضيات',score:18,maxScore:20,date:'2026-12-29'}],
  notes:[{title:'قاعدة',subject:'رياضيات',content:'محتوى'}],
  smartSessions:[{subject:'رياضيات',date:'2026-12-31',start:'16:00',minutes:30,manual:true}],
  premiumUntil:456,stats:{arithmetic:{correct:3,total:4}}
},{now:new Date(2026,11,30,12)});
assert.equal(halfMigrated.schemaVersion,3);
assert.equal(halfMigrated.cards[0].subject,'عام');assert.equal(halfMigrated.cards[0].dueDate,'2026-12-30');
assert.equal(halfMigrated.exams[0].type,'final');assert.equal(halfMigrated.grades[0].maxScore,20);
assert.equal(halfMigrated.notes[0].content,'محتوى');assert.equal(halfMigrated.smartSessions[0].end,'16:30');
assert.equal(halfMigrated.smartSettings.durationDays,14);assert.equal(halfMigrated.printSettings.period,'week');
assert.equal(halfMigrated.premiumUntil,456);assert.equal(halfMigrated.stats.arithmetic.correct,3);
const smartSubjects=[
  Core.normalizeSubjectPlan({id:'math',name:'رياضيات',level:1,weeklySessions:3,sessionMinutes:25,days:[6,0,2]},0),
  Core.normalizeSubjectPlan({id:'chem',name:'كيمياء',level:4,weeklySessions:2,sessionMinutes:25,days:[6,1]},1)
];
const smartSettings={startDate:'2026-12-30',durationDays:14,dayStart:'08:00',dayEnd:'12:00',sessionMinutes:25,breakMinutes:5,seed:1};
const manualSession=Core.normalizeSmartSession({id:'manual-1',subject:'يدوية',date:'2027-01-02',start:'10:00',minutes:30,manual:true},0,'2026-12-30');
const generated=Core.generateSmartSchedule(smartSubjects,[lessonA],smartSettings,[manualSession]);
const generatedStudy=generated.sessions.filter(x=>x.kind==='study');
assert.equal(generatedStudy.filter(x=>x.subjectId==='math').length,6,'رياضيات 3 أسبوعيًا × أسبوعين');
assert.equal(generatedStudy.filter(x=>x.subjectId==='chem').length,4,'كيمياء 2 أسبوعيًا × أسبوعين');
assert.ok(generated.sessions.some(x=>x.kind==='break'),'راحات مولدة');
assert.equal(generated.unplaced,0);
for(const session of generated.sessions){
  assert.equal(Core.smartSessionConflicts(session,[lessonA],[manualSession,...generated.sessions],session.id).length,0,session.id+' بلا تعارض درس/يدوي/جلسة');
  assert.ok(session.start>=smartSettings.dayStart&&session.end<=smartSettings.dayEnd,session.id+' داخل اليوم');
}
const regenerated=Core.generateSmartSchedule(smartSubjects,[lessonA],{...smartSettings,seed:2},[manualSession]);
assert.notDeepEqual(regenerated.sessions.map(x=>[x.date,x.start,x.subject]),generated.sessions.map(x=>[x.date,x.start,x.subject]),'إعادة التوليد بتوزيع مختلف');
assert.equal(Core.dateDiffDays('2026-12-30','2027-01-10'),11);
const reviewDates=Core.examReviewDates({date:'2027-01-10'},'2026-12-30');
assert.ok(reviewDates.length>=3&&reviewDates[0]==='2026-12-30'&&reviewDates.every(d=>d<'2027-01-10'));
assert.deepEqual(Core.examReviewDates({date:'2026-12-30'},'2026-12-30'),['2026-12-30']);
assert.equal(Core.validateGrade({subject:'رياضيات',score:21,maxScore:20,date:'2026-12-30'}),'الدرجة أكبر من النهاية العظمى.');
assert.ok(Core.validateGrade({subject:'رياضيات',score:-1,maxScore:20,date:'2026-12-30'}));
const gradeStats=Core.gradeStats([
  {id:'g1',subject:'رياضيات',score:10,maxScore:20,date:'2026-12-01'},
  {id:'g2',subject:'رياضيات',score:18,maxScore:20,date:'2026-12-20'},
  {id:'g3',subject:'كيمياء',score:15,maxScore:20,date:'2026-12-21'}
]);
assert.equal(gradeStats.count,3);assert.equal(gradeStats.average,71.7);assert.equal(gradeStats.best,90);
assert.equal(gradeStats.subjects.find(x=>x.subject==='رياضيات').average,70);assert.ok(gradeStats.trend>0);
const month=Core.calendarMonth(2026,11);
assert.equal(month.cells.length,42);assert.ok(month.cells.some(c=>c.date==='2026-12-30'&&c.inMonth));
assert.equal(month.cells[0].weekday,6,'التقويم يبدأ السبت');
const calEvents=Core.calendarEventsForDate({...halfMigrated,lessons:[lessonA],tasks:[Core.normalizeTask({id:'ct',title:'مهمة',dueDate:'2027-01-02'},0,'2026-12-30')],
  exams:[Core.normalizeExam({id:'ce',subject:'رياضيات',date:'2027-01-02'},0,'2026-12-30')],
  smartSessions:[manualSession]},'2027-01-02');
assert.equal(calEvents.lessons.length,1);assert.equal(calEvents.sessions.length,1);
assert.equal(calEvents.exams.length,1);assert.equal(calEvents.tasks.length,1);
const printWeek=Core.printScheduleDays({...halfMigrated,lessons:[lessonA],smartSessions:[manualSession,...generated.sessions]},
  {period:'week',template:'color',date:'2027-01-02',title:'جدولي',phrase:'عبارة'});
assert.equal(printWeek.length,7);assert.equal(printWeek[0].weekday,6);
assert.ok(printWeek.flatMap(d=>d.items).some(x=>x.kind==='lesson'));
assert.ok(printWeek.flatMap(d=>d.items).some(x=>x.kind==='study'));
assert.equal(Core.printScheduleDays(halfMigrated,{period:'day',date:'2026-12-30'}).length,1);
assert.equal(Core.printScheduleDays(halfMigrated,{period:'month',date:'2026-12-30'}).length,31);
const knownCard=Core.scheduleCardReview({id:'c1',front:'س',back:'ج',subject:'رياضيات',dueDate:'2026-12-30'},true,'2026-12-30');
assert.equal(knownCard.intervalDays,7);assert.equal(knownCard.dueDate,'2027-01-06');
const knownAgain=Core.scheduleCardReview(knownCard,true,'2027-01-06');
assert.equal(knownAgain.intervalDays,14);assert.equal(knownAgain.dueDate,'2027-01-20');
const forgotCard=Core.scheduleCardReview(knownAgain,false,'2027-01-20');
assert.equal(forgotCard.intervalDays,1);assert.equal(forgotCard.dueDate,'2027-01-21');assert.equal(forgotCard.lapses,1);
assert.equal(Core.dueCards([knownCard,forgotCard],'2027-01-21').length,2);
const halfSource=fs.readFileSync(path.join(__dirname,'../js/half.js'),'utf8');
for(const marker of ['renderSmart','renderPrint','renderExams','renderGrades','renderCalendar','renderNotes','renderCards',
  'منظّم المذاكرة الذكي','طباعة / حفظ PDF','مهام مراجعة','إحصاءات المواد','التقويم الشهري','يُحفظ تلقائيًا','البطاقات المتباعدة','تحويل'])
  assert.ok(halfSource.includes(marker),marker);
for(const view of ['smart','print','exams','grades','calendar','notes','cards'])
  assert.ok(appSource.includes("'"+view+"'"),view);
assert.ok(indexSource.includes('js/half.js')&&swSource.includes('./js/half.js'));
assert.ok(cssSource.includes('@media print')&&cssSource.includes('.calendar-grid')&&cssSource.includes('.template-minimal'));
assert.ok(organizerSource.includes('قريبًا في يومك')&&organizerSource.includes('الدراسة الذكية'));

console.log(`ميزانية الأداء: خام ${rawTotal} بايت، gzip ${gzipTotal} بايت`);
console.log('✓ كل اختبارات جدولي الخليج نجحت');
