(function(){
'use strict';
window.JadwalyOrganizerFactory=function(deps){
const {Core,$,esc,today,uid,save,render,toast,country,city,prayerData,fetchPrayer,isPremium,fmtDate,go,nextPrayerInfo,countdownLabel}=deps;
const state=new Proxy({},{get:(_,k)=>deps.state[k],set:(_,k,v)=>{deps.state[k]=v;return true;}});
/* الربع الأول: لوحة ودروس ومهام وخطة مواد */
const DAY_NAMES=Object.fromEntries(Core.DAYS.map(d=>[d.id,d.name]));
let editingLessonId=null,editingTaskId=null,editingSubjectId=null,taskFilter='today';
function fmtTime(time){const mins=Core.timeToMinutes(time);if(mins==null)return time||'—';let h=Math.floor(mins/60),m=mins%60;const s=h<12?'ص':'م';h=h%12||12;return `${h}:${String(m).padStart(2,'0')} ${s}`;}
function durationLabel(mins){mins=Math.max(0,Math.round(mins));if(mins<60)return mins+' دقيقة';const h=Math.floor(mins/60),m=mins%60;return h+(h===1?' ساعة':' ساعات')+(m?' و'+m+' دقيقة':'');}
function zaghloolSvg(size=92){return `<svg class="zaghlool" width="${size}" height="${size}" viewBox="0 0 120 120" role="img" aria-label="زغلول رفيق المذاكرة"><circle cx="38" cy="28" r="17" fill="#b9895b"/><circle cx="82" cy="28" r="17" fill="#b9895b"/><circle cx="38" cy="28" r="8" fill="#e8c39a"/><circle cx="82" cy="28" r="8" fill="#e8c39a"/><ellipse cx="60" cy="62" rx="39" ry="42" fill="#c99a68"/><path d="M25 82q35-24 70 0v28q-35 12-70 0z" fill="#2563eb"/><ellipse cx="60" cy="72" rx="22" ry="17" fill="#f3d7b6"/><circle cx="45" cy="55" r="13" fill="none" stroke="#1d4ed8" stroke-width="5"/><circle cx="75" cy="55" r="13" fill="none" stroke="#1d4ed8" stroke-width="5"/><path d="M58 55h4M32 52l-8-4M88 52l8-4" stroke="#1d4ed8" stroke-width="5" stroke-linecap="round"/><circle cx="45" cy="55" r="3" fill="#263238"/><circle cx="75" cy="55" r="3" fill="#263238"/><ellipse cx="60" cy="68" rx="6" ry="4" fill="#7c4a2d"/><path d="M52 79q8 6 16 0" fill="none" stroke="#7c4a2d" stroke-width="3" stroke-linecap="round"/><path d="M38 96h44" stroke="#93c5fd" stroke-width="5" stroke-linecap="round"/></svg>`;}
function zaghloolPrefs(){return Core.normalizePreferences(state.preferences).zaghlool;}
function zaghloolMessage(stats){
  if(!zaghloolPrefs().messages)return 'زغلول هنا يشجعك بهدوء.';
  if(stats.conflicts.length)return `عندك ${stats.conflicts.length} تعارض في مواعيد الدروس. خلّينا نصلحه قبل ما يلخبط يومك.`;
  if(stats.overdue.length)return `عندك ${stats.overdue.length} مهمة متأخرة. اختر أصغر واحدة وابدأ بها الآن.`;
  if(stats.todayLessons.length)return `عندك ${stats.todayLessons.length} درس اليوم. راجع أول درس وجهّز أدواتك قبل موعده.`;
  if(stats.todayTasks.length&&stats.doneToday===stats.todayTasks.length)return 'أنجزت مهام اليوم كلها. تستحق راحة، أو جلسة مراجعة خفيفة.';
  return 'خلّينا نبدأ بمهمة واحدة صغيرة وننجزها، وبعدها نكمل خطوة بخطوة.';
}
function lessonMeta(l){return `${l.days.map(d=>DAY_NAMES[d]).join('، ')} • ${fmtTime(l.start)}–${fmtTime(l.end)}${l.teacher?' • '+esc(l.teacher):''}${l.location?' • '+esc(l.location):''}`;}
function lessonRow(l,actions=true){return `<article class="schedule-item" style="--item:${esc(l.color)}"><span class="schedule-dot" aria-hidden="true"></span><div class="grow"><strong>${esc(l.subject)}</strong><div class="muted small">${lessonMeta(l)}</div>${l.notes?`<div class="small">${esc(l.notes)}</div>`:''}</div>${actions?`<div class="row compact"><button type="button" class="btn secondary small-btn" data-edit-lesson="${l.id}">تعديل</button><button type="button" class="btn secondary small-btn" data-del-lesson="${l.id}" aria-label="حذف درس ${esc(l.subject)}">حذف</button></div>`:''}</article>`;}
function priorityLabel(p){return p==='high'?'عالية':p==='low'?'منخفضة':'عادية';}
function taskRow(t){const overdue=!t.done&&t.dueDate<today();return `<article class="schedule-item task-item ${t.done?'done':''}"><input type="checkbox" data-task="${t.id}" ${t.done?'checked':''} aria-label="إنجاز ${esc(t.title)}"><div class="grow"><div class="task-title"><strong>${esc(t.title)}</strong></div><div class="row compact"><span class="pill">${esc(t.subject)}</span><span class="pill priority-${t.priority}">${priorityLabel(t.priority)}</span><span class="muted small">${overdue?'متأخرة • ':''}${esc(t.dueDate)}${t.dueTime?' • '+fmtTime(t.dueTime):''} • ${t.estimate} د</span></div>${t.notes?`<div class="small">${esc(t.notes)}</div>`:''}</div><div class="row compact"><button type="button" class="btn secondary small-btn" data-edit-task="${t.id}">تعديل</button><button type="button" class="btn secondary small-btn" data-del-task="${t.id}" aria-label="حذف مهمة ${esc(t.title)}">حذف</button></div></article>`;}
function bindTaskRows(app){
  app.querySelectorAll('[data-task]').forEach(x=>x.onchange=()=>{const t=state.tasks.find(t=>t.id===x.dataset.task);if(!t)return;t.done=x.checked;t.completedAt=x.checked?Date.now():null;save();render();});
  app.querySelectorAll('[data-del-task]').forEach(b=>b.onclick=()=>{state.tasks=state.tasks.filter(t=>t.id!==b.dataset.delTask);if(editingTaskId===b.dataset.delTask)editingTaskId=null;save();render();});
  app.querySelectorAll('[data-edit-task]').forEach(b=>b.onclick=()=>{editingTaskId=b.dataset.editTask;go('tasks');});
}
function bindLessonRows(app){
  app.querySelectorAll('[data-del-lesson]').forEach(b=>b.onclick=()=>{state.lessons=state.lessons.filter(l=>l.id!==b.dataset.delLesson);if(editingLessonId===b.dataset.delLesson)editingLessonId=null;save();render();});
  app.querySelectorAll('[data-edit-lesson]').forEach(b=>b.onclick=()=>{editingLessonId=b.dataset.editLesson;go('lessons');});
}
function dayCheckboxes(selected,name='days'){return `<fieldset class="field"><legend>الأيام</legend><div class="day-picker">${Core.WEEK_ORDER.map(d=>`<label><input type="checkbox" name="${name}" value="${d}" ${selected.includes(d)?'checked':''}><span>${DAY_NAMES[d]}</span></label>`).join('')}</div></fieldset>`;}
function renderHome(app){
  const p=prayerData(),stats=Core.dashboardStats(state),ach=Core.achievements(state),unlocked=ach.filter(a=>a.unlocked);
  const nextTasks=Core.sortTasks(state.tasks.filter(t=>!t.done),today()).slice(0,5);
  app.innerHTML=`
  <section class="hero country-hero dashboard-hero"><div class="hero-motif" aria-hidden="true">${country().theme.motif}</div>
    <div class="dashboard-hero-main"><p class="eyebrow">${country().flag} ${country().name} • ${esc(city().name)}</p>
    <h1>${country().theme.welcome}${state.profileName?' يا '+esc(state.profileName):''} 👋</h1>
    <p>${country().theme.tagline}</p>
    <div class="row" style="margin-top:16px"><button class="btn gold" data-go="tasks">مهام اليوم</button><button class="btn secondary hero-secondary" data-go="focus">جلسة تركيز</button><button class="btn secondary hero-secondary" data-go="qudrat">تدريب الاختبارات</button></div></div>
    ${zaghloolPrefs().show&&zaghloolPrefs().position==='home'?`<div class="companion-card">${zaghloolSvg(96)}<div><strong>زغلول • رفيق المذاكرة</strong><p>${zaghloolMessage(stats)}</p></div></div>`:''}
  </section>

  <section class="stat-grid" aria-label="إحصاءات اليوم">
    ${[[stats.todayLessons.length,'درس اليوم','📚'],[stats.registeredLessons,'درس مسجل','🗓️'],[durationLabel(stats.freeMinutes),'وقت فراغ اليوم','🌤️'],[stats.doneToday+'/'+stats.todayTasks.length,'مهام منجزة اليوم','✅'],[durationLabel(stats.focusToday),'تركيز اليوم','⏱️'],[unlocked.length+'/'+ach.length,'إنجازات مفتوحة','🏆']].map(x=>`<article class="stat-card"><span aria-hidden="true">${x[2]}</span><strong>${x[0]}</strong><small>${x[1]}</small></article>`).join('')}
  </section>
  ${stats.conflicts.length?`<section class="alert conflict-alert" role="alert">⚠️ يوجد ${stats.conflicts.length} تعارض في مواعيد الدروس. <button type="button" class="btn secondary small-btn" data-go="lessons">مراجعة الدروس</button></section>`:''}

  <div class="dashboard-grid">
    <section class="card span-2"><div class="row spread"><h2>🗓️ جدول الأسبوع</h2><button class="btn secondary small-btn" data-go="lessons">إدارة الدروس</button></div>
      <div class="week-grid" tabindex="0" role="region" aria-label="جدول الأسبوع، قابل للتمرير أفقيًا عند الحاجة">${Core.WEEK_ORDER.map(day=>{const items=Core.lessonsForDay(state.lessons,day);return `<article class="week-day ${day===stats.day?'today':''}"><h3>${DAY_NAMES[day]}${day===stats.day?' • اليوم':''}</h3>${items.length?items.map(l=>`<div class="week-lesson" style="--item:${esc(l.color)}"><strong>${esc(l.subject)}</strong><small>${fmtTime(l.start)}–${fmtTime(l.end)}</small></div>`).join(''):'<p class="muted small">لا دروس</p>'}</article>`;}).join('')}</div>
    </section>

    <section class="card"><div class="row spread"><h2>📚 دروس اليوم</h2><span class="pill">${stats.todayLessons.length}</span></div>
      ${stats.todayLessons.length?stats.todayLessons.map(l=>lessonRow(l,false)).join(''):'<p class="muted">لا دروس مسجلة اليوم. استغل الوقت في مراجعة خفيفة أو راحة.</p>'}
      <button class="btn secondary" data-go="lessons">كل الدروس</button></section>

    <section class="card"><h2>🌤️ الأوقات المتاحة اليوم</h2><p class="muted small">بين 8 صباحًا و10 مساءً، بعد استبعاد الدروس.</p>
      ${stats.freeSlots.length?stats.freeSlots.slice(0,6).map(s=>`<div class="free-slot"><strong>${fmtTime(s.start)}–${fmtTime(s.end)}</strong><span>${durationLabel(s.minutes)}</span></div>`).join(''):'<p class="muted">لا فترة متاحة لا تقل عن 30 دقيقة في هذا النطاق.</p>'}
      <button class="btn secondary" data-go="plan">توزيع خطة المواد</button></section>

    <section class="card"><div class="row spread"><h2>✅ التالي في مهامك</h2><button class="btn secondary small-btn" data-go="tasks">كل المهام</button></div>
      ${nextTasks.length?nextTasks.map(taskRow).join(''):'<p class="muted">لا مهام مفتوحة. أضف مهمة صغيرة لتبدأ.</p>'}</section>

    <section class="card"><h2>🏆 إنجازاتك</h2><div class="achievement-grid">${ach.map(a=>`<article class="achievement ${a.unlocked?'unlocked':'locked-achievement'}" title="${esc(a.description)}"><span aria-hidden="true">${a.icon}</span><strong>${a.name}</strong><small>${a.unlocked?'تم فتحه':esc(a.description)}</small></article>`).join('')}</div></section>

    <section class="card"><h2>📈 متابعة الإنجاز</h2>
      <div class="progress-line"><span>مهام اليوم</span><strong>${stats.todayTasks.length?Math.round(stats.doneToday/stats.todayTasks.length*100):0}%</strong></div>
      <div class="progress" aria-hidden="true"><i style="width:${stats.todayTasks.length?stats.doneToday/stats.todayTasks.length*100:0}%"></i></div>
      <p>جلسات تركيز مكتملة: <strong>${state.focusSessions||0}</strong> • إجمالي دقائق التركيز: <strong>${state.focusMinutesTotal||0}</strong></p>
      <p>أسئلة أجبت عنها: <strong>${Object.values(state.stats).reduce((a,s)=>a+s.total,0)}</strong> • المحاكيات: <strong>${state.simulationsUsed||0}</strong></p>
      <button class="btn secondary" data-go="premium">${isPremium()?'★ بريميوم حتى '+fmtDate(state.premiumUntil):'عرض خطط البريميوم من '+Core.priceLabel(state.countryId,'monthly')}</button></section>

    <section class="card"><div class="row spread"><h2>🕌 مواقيت الصلاة — ${esc(p.city)}</h2><button class="btn secondary small-btn" data-go="prayer">الإعدادات</button></div><p class="prayer-next-line">التالية: <strong><span data-prayer-next-name>${nextPrayerInfo().name}${nextPrayerInfo().tomorrow?' غدًا':''}</span> <span data-prayer-next-time>${nextPrayerInfo().time}</span></strong> • متبقي <strong data-prayer-countdown>${countdownLabel(nextPrayerInfo().remainingMinutes)}</strong></p><label class="field">المدينة<select class="input" id="citySelect">${country().cities.map(ct=>`<option value="${ct.id}" ${ct.id===city().id?'selected':''}>${ct.name}</option>`).join('')}</select></label>
      <div class="prayer-grid">${[['الفجر',p.fajr],['الشروق (نهاية الفجر، ليست صلاة)',p.sunrise],['الظهر',p.dhuhr],['العصر',p.asr],['المغرب',p.maghrib],['العشاء',p.isha]].map(x=>`<div class="prayer"><span>${x[0]}</span><strong>${x[1]}</strong></div>`).join('')}</div>
      <p class="muted small">المصدر: ${esc(p.source)} • ${esc(p.timezone||country().timezone)}. تحقق من تقويم مدينتك؛ قد تختلف الدقائق حسب طريقة الحساب.</p>
      <button class="btn secondary" id="refreshPrayer">تحديث عند الاتصال</button></section>

    <section class="card"><h2>🧭 قريبًا في يومك</h2>
      ${(()=>{const upcoming=(state.exams||[]).filter(e=>e.date>=today()).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,3);
        const due=Core.dueCards(state.cards||[],today()).length;
        const todays=(state.smartSessions||[]).filter(x=>x.date===today()&&x.kind==='study');
        return `${upcoming.length?upcoming.map(e=>`<div class="free-slot"><span>📝 ${esc(e.subject)}${e.title?' — '+esc(e.title):''}</span><strong>${Core.dateDiffDays(today(),e.date)===0?'اليوم':'بعد '+Core.dateDiffDays(today(),e.date)+' يوم'}</strong></div>`).join(''):'<p class="muted">لا امتحانات قادمة مسجلة.</p>'}
        <div class="free-slot"><span>🃏 بطاقات للمراجعة اليوم</span><strong>${due}</strong></div>
        <div class="free-slot"><span>🧠 جلسات مذاكرة ذكية اليوم</span><strong>${todays.length}</strong></div>
        <div class="row"><button class="btn secondary small-btn" data-go="exams">الامتحانات</button><button class="btn secondary small-btn" data-go="cards">مراجعة البطاقات</button><button class="btn secondary small-btn" data-go="calendar">التقويم</button></div>`;})()}
    </section>

    <section class="card"><h2>🎓 ${state.countryId==='sa'?'منهج الثانوية':'تدريب '+country().name}</h2>
      <p class="muted">${state.countryId==='sa'?'الصفوف والمسارات والمواد والوحدات والدروس، مع إضافة خطة للمنظم بضغطة.':'تدريب بداية خاص بدولتك، مع تنبيه المراجعة المنهجية المحلية قبل الإطلاق.'}</p>
      <button class="btn" data-go="${state.countryId==='sa'?'curriculum':'qudrat'}">${state.countryId==='sa'?'فتح منهج الثانوية':'فتح تدريب '+country().name}</button></section>
  </div>`;
  bindTaskRows(app);bindLessonRows(app);
  $('#citySelect').onchange=e=>{state.cityByCountry[state.countryId]=e.target.value;state.prayerCache=null;save();render();};
  $('#refreshPrayer').onclick=async()=>{if(!navigator.onLine)return toast('أنت غير متصل؛ المعروض هو الحساب المحلي التقريبي.');toast(await fetchPrayer(true)?'تم تحديث مواقيت الصلاة.':'تعذر جلب المواقيت؛ المعروض هو الحساب المحلي التقريبي.');};
  fetchPrayer();
}
function renderLessons(app){
  const editing=state.lessons.find(l=>l.id===editingLessonId);
  const conflicts=Core.allLessonConflicts(state.lessons);
  app.innerHTML=`<section class="page-head"><div><p class="eyebrow">تنظيم المواعيد</p><h1>📚 كل دروسك في مكان واحد</h1><p class="muted">أضف الدرس وحدد أيامه ووقت البداية والنهاية، وسننبهك عند تعارض المواعيد.</p></div><span class="pill">${state.lessons.length} درس مسجل</span></section>
  ${conflicts.length?`<section class="alert conflict-alert" role="alert"><strong>⚠️ تعارضات حالية:</strong><ul>${conflicts.map(c=>`<li>${DAY_NAMES[c.day]}: ${esc(c.a.subject)} (${fmtTime(c.a.start)}–${fmtTime(c.a.end)}) مع ${esc(c.b.subject)} (${fmtTime(c.b.start)}–${fmtTime(c.b.end)})</li>`).join('')}</ul></section>`:''}
  <div class="dashboard-grid">
    <section class="card span-2"><h2>🗓️ جدول الأسبوع</h2><div class="week-grid" tabindex="0" role="region" aria-label="جدول الأسبوع، قابل للتمرير أفقيًا عند الحاجة">${Core.WEEK_ORDER.map(day=>{const items=Core.lessonsForDay(state.lessons,day);return `<article class="week-day ${day===new Date().getDay()?'today':''}"><h3>${DAY_NAMES[day]}</h3>${items.length?items.map(l=>`<div class="week-lesson" style="--item:${esc(l.color)}"><strong>${esc(l.subject)}</strong><small>${fmtTime(l.start)}–${fmtTime(l.end)}</small></div>`).join(''):'<p class="muted small">لا دروس</p>'}</article>`;}).join('')}</div></section>
    <section class="card"><h2>${editing?'تعديل درس':'إضافة درس'}</h2>
      <form id="lessonForm">
        <label class="field">اسم الدرس / المادة<input class="input" name="subject" required maxlength="90" autocomplete="off" value="${esc(editing?.subject||'')}" placeholder="مثال: رياضيات"></label>
        <div class="form-grid"><label class="field">المعلم (اختياري)<input autocomplete="off" class="input" name="teacher" maxlength="90" value="${esc(editing?.teacher||'')}"></label>
        <label class="field">المكان / الرابط<input autocomplete="off" class="input" name="location" maxlength="90" value="${esc(editing?.location||'')}"></label>
        <label class="field">يبدأ<input class="input" name="start" type="time" required value="${esc(editing?.start||'16:00')}"></label>
        <label class="field">ينتهي<input class="input" name="end" type="time" required value="${esc(editing?.end||'17:00')}"></label>
        <label class="field">لون الدرس<input class="input color-input" name="color" type="color" value="${esc(editing?.color||country().theme.brand)}"></label></div>
        ${dayCheckboxes(editing?.days||[new Date().getDay()])}
        <label class="field">ملاحظات<textarea class="input" name="notes" maxlength="240" rows="2">${esc(editing?.notes||'')}</textarea></label>
        <div class="row"><button class="btn">${editing?'حفظ التعديل':'إضافة درس'}</button>${editing?'<button type="button" class="btn secondary" id="cancelLessonEdit">إلغاء</button>':''}</div>
      </form></section>
    <section class="card"><h2>كل الدروس (${state.lessons.length})</h2>
      ${state.lessons.length?state.lessons.slice().sort((a,b)=>a.subject.localeCompare(b.subject,'ar')).map(l=>lessonRow(l)).join(''):'<p class="muted">لا دروس بعد. أضف أول درس من النموذج.</p>'}
    </section>
  </div>`;
  bindLessonRows(app);
  const cancel=$('#cancelLessonEdit');if(cancel)cancel.onclick=()=>{editingLessonId=null;render();};
  $('#lessonForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);
    if(!String(f.get('subject')||'').trim())return toast('اكتب اسم الدرس أو المادة.');
    const candidate=Core.normalizeLesson({id:editing?.id||uid(),subject:f.get('subject'),teacher:f.get('teacher'),location:f.get('location'),days:f.getAll('days'),start:f.get('start'),end:f.get('end'),color:f.get('color'),notes:f.get('notes')},0,new Date().getDay());
    if(!candidate.days.length)return toast('اختر يومًا واحدًا على الأقل للدرس.');
    if(Core.timeToMinutes(candidate.end)<=Core.timeToMinutes(candidate.start))return toast('وقت نهاية الدرس يجب أن يكون بعد وقت البداية.');
    const found=Core.lessonConflicts(state.lessons,candidate,editing?.id);
    if(found.length&&!confirm('تنبيه تعارض:\n'+found.map(c=>`${DAY_NAMES[c.day]} مع ${c.lesson.subject} (${fmtTime(c.lesson.start)}–${fmtTime(c.lesson.end)})`).join('\n')+'\n\nهل تريد الحفظ رغم التعارض؟'))return;
    if(editing)state.lessons=state.lessons.map(l=>l.id===editing.id?candidate:l);else state.lessons.push(candidate);
    editingLessonId=null;save();render();toast(editing?'تم تعديل الدرس.':'تمت إضافة الدرس.');
  };
}
function renderTasks(app){
  const editing=state.tasks.find(t=>t.id===editingTaskId);
  const filters=[['today','اليوم'],['upcoming','القادمة والمتأخرة'],['done','المنجزة'],['all','الكل']];
  let list=state.tasks;
  if(taskFilter==='today')list=list.filter(t=>t.dueDate===today());
  else if(taskFilter==='upcoming')list=list.filter(t=>!t.done);
  else if(taskFilter==='done')list=list.filter(t=>t.done);
  list=Core.sortTasks(list,today());
  app.innerHTML=`<section class="page-head"><div><p class="eyebrow">قائمة التنفيذ</p><h1>✅ حوّل المطلوب منك لمهام صغيرة</h1><p class="muted">اكتب المهمة والمادة وموعدها وأهميتها والوقت المتوقع، ثم علّم عليها عند الانتهاء.</p></div><span class="pill">${state.tasks.filter(t=>!t.done).length} مفتوحة</span></section>
  <div class="tabs" role="group" aria-label="تصفية المهام">${filters.map(f=>`<button type="button" class="btn ${taskFilter===f[0]?'':'secondary'}" data-task-filter="${f[0]}" aria-pressed="${taskFilter===f[0]}">${f[1]}</button>`).join('')}</div>
  <div class="dashboard-grid">
    <section class="card"><h2>${editing?'تعديل مهمة':'مهمة جديدة'}</h2><form id="taskForm">
      <label class="field">المهمة<input class="input" name="title" required maxlength="140" autocomplete="off" value="${esc(editing?.title||'')}" placeholder="مثال: مراجعة التناظر اللفظي"></label>
      <div class="form-grid"><label class="field">المادة<input autocomplete="off" class="input" name="subject" maxlength="90" value="${esc(editing?.subject||'')}" placeholder="قدرات"></label>
      <label class="field">الأهمية<select class="input" name="priority">${[['high','عالية'],['normal','عادية'],['low','منخفضة']].map(p=>`<option value="${p[0]}" ${editing?.priority===p[0]||(!editing&&p[0]==='normal')?'selected':''}>${p[1]}</option>`).join('')}</select></label>
      <label class="field">تاريخ الاستحقاق<input class="input" name="dueDate" type="date" required value="${esc(editing?.dueDate||today())}"></label>
      <label class="field">الوقت (اختياري)<input class="input" name="dueTime" type="time" value="${esc(editing?.dueTime||'')}"></label>
      <label class="field">الوقت المتوقع (دقيقة)<input class="input" name="estimate" type="number" min="5" max="480" step="5" value="${editing?.estimate||25}"></label></div>
      <label class="field">ملاحظات<textarea class="input" name="notes" maxlength="300" rows="2">${esc(editing?.notes||'')}</textarea></label>
      <div class="row"><button class="btn">${editing?'حفظ التعديل':'إضافة مهمة'}</button>${editing?'<button type="button" class="btn secondary" id="cancelTaskEdit">إلغاء</button>':''}</div>
    </form></section>
    <section class="card"><h2>${filters.find(f=>f[0]===taskFilter)[1]} (${list.length})</h2>
      ${list.length?list.map(taskRow).join(''):'<p class="muted">لا مهام في هذا القسم.</p>'}
      <p class="muted small">الترتيب تلقائي حسب التأخر والاستحقاق والأهمية.</p></section>
  </div>`;
  bindTaskRows(app);
  app.querySelectorAll('[data-task-filter]').forEach(b=>b.onclick=()=>{taskFilter=b.dataset.taskFilter;render();});
  const cancel=$('#cancelTaskEdit');if(cancel)cancel.onclick=()=>{editingTaskId=null;render();};
  $('#taskForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);
    if(!String(f.get('title')||'').trim())return toast('اكتب عنوان المهمة.');
    const candidate=Core.normalizeTask({id:editing?.id||uid(),title:f.get('title'),subject:f.get('subject'),priority:f.get('priority'),dueDate:f.get('dueDate'),dueTime:f.get('dueTime'),estimate:f.get('estimate'),notes:f.get('notes'),done:editing?.done,completedAt:editing?.completedAt,createdAt:editing?.createdAt||Date.now(),sourceId:editing?.sourceId},0,today());
    if(editing)state.tasks=state.tasks.map(t=>t.id===editing.id?candidate:t);else state.tasks.push(candidate);
    editingTaskId=null;save();render();toast(editing?'تم تعديل المهمة.':'تمت إضافة المهمة.');
  };
}
function renderPlan(app){
  const editing=state.subjectPlan.find(s=>s.id===editingSubjectId);
  const sessions=Core.distributeSubjectSessions(state.subjectPlan,state.lessons);
  const totalMinutes=sessions.reduce((a,s)=>a+s.minutes,0);
  app.innerHTML=`<section class="page-head"><div><p class="eyebrow">توزيع المجهود</p><h1>🎯 خطة المواد والمذاكرة</h1><p class="muted">سجّل موادك ومستواك والهدف الأسبوعي؛ المواد الأضعف تأخذ أولوية أعلى، وتتوزع الجلسات في الأوقات المتاحة بعيدًا عن الدروس قدر الإمكان.</p></div><span class="pill">${state.subjectPlan.length} مادة • ${durationLabel(totalMinutes)} أسبوعيًا</span></section>
  <div class="dashboard-grid">
    <section class="card"><h2>${editing?'تعديل مادة':'إضافة مادة'}</h2><form id="subjectForm">
      <label class="field">اسم المادة<input class="input" name="name" required maxlength="90" autocomplete="off" value="${esc(editing?.name||'')}" placeholder="مثال: رياضيات"></label>
      <div class="form-grid"><label class="field">مستواك<select class="input" name="level">${[[1,'ضعيف جدًا'],[2,'ضعيف'],[3,'متوسط'],[4,'جيد'],[5,'ممتاز']].map(x=>`<option value="${x[0]}" ${editing?.level===x[0]||(!editing&&x[0]===3)?'selected':''}>${x[1]}</option>`).join('')}</select></label>
      <label class="field">جلسات أسبوعيًا<input class="input" name="weeklySessions" type="number" min="1" max="14" value="${editing?.weeklySessions||3}"></label>
      <label class="field">مدة الجلسة (دقيقة)<input class="input" name="sessionMinutes" type="number" min="15" max="120" step="5" value="${editing?.sessionMinutes||25}"></label>
      <label class="field">لون المادة<input class="input color-input" name="color" type="color" value="${esc(editing?.color||country().theme.brand)}"></label></div>
      <label class="field">هدفك في المادة (اختياري)<input autocomplete="off" class="input" name="goal" maxlength="180" value="${esc(editing?.goal||'')}" placeholder="مثال: رفع الدقة إلى 80%"></label>
      ${dayCheckboxes(editing?.days||[],'planDays')}
      <p class="muted small">اترك الأيام فارغة لتوزيع الجلسات على الأسبوع كله.</p>
      <div class="row"><button class="btn">${editing?'حفظ التعديل':'إضافة مادة'}</button>${editing?'<button type="button" class="btn secondary" id="cancelSubjectEdit">إلغاء</button>':''}</div>
    </form></section>
    <section class="card"><h2>موادي وأولوياتي</h2>
      ${state.subjectPlan.length?state.subjectPlan.slice().sort((a,b)=>Core.subjectPriority(b)-Core.subjectPriority(a)).map(s=>`<article class="schedule-item" style="--item:${esc(s.color)}"><span class="schedule-dot"></span><div class="grow"><strong>${esc(s.name)}</strong> <span class="pill">أولوية ${Core.subjectPriority(s)}</span><div class="muted small">مستوى ${s.level}/5 • ${s.weeklySessions} جلسات × ${s.sessionMinutes} دقيقة${s.days.length?' • '+s.days.map(d=>DAY_NAMES[d]).join('، '):''}</div>${s.goal?`<div class="small">🎯 ${esc(s.goal)}</div>`:''}<div class="progress" aria-hidden="true"><i style="width:${s.level*20}%"></i></div></div><div class="row compact"><button type="button" class="btn secondary small-btn" data-edit-subject="${s.id}">تعديل</button><button type="button" class="btn secondary small-btn" data-del-subject="${s.id}">حذف</button></div></article>`).join(''):'<p class="muted">لا مواد بعد. أضف أول مادة لبدء الخطة.</p>'}
    </section>
    <section class="card span-2"><div class="row spread"><h2>🗓️ توزيع الجلسات المقترح</h2>${sessions.length?'<button type="button" class="btn" id="addPlanTasks">إضافة جلسات الأسبوع للمهام</button>':''}</div>
      ${sessions.length?`<div class="week-grid" tabindex="0" role="region" aria-label="جدول الأسبوع، قابل للتمرير أفقيًا عند الحاجة">${Core.WEEK_ORDER.map(day=>{const items=sessions.filter(s=>s.day===day);return `<article class="week-day ${day===new Date().getDay()?'today':''}"><h3>${DAY_NAMES[day]}</h3>${items.length?items.map(s=>`<div class="week-lesson" style="--item:${esc(s.color)}"><strong>${esc(s.subject)}</strong><small>${fmtTime(s.start)}–${fmtTime(s.end)}${s.crowded?' • وقت مزدحم':''}</small></div>`).join(''):'<p class="muted small">راحة / لا جلسات</p>'}</article>`;}).join('')}</div><p class="muted small">التوزيع اقتراح قابل للتعديل؛ يراعي الدروس المسجلة والأيام المفضلة ويرتّب المواد الأضعف أولًا.</p>`:'<p class="muted">أضف موادك ليظهر توزيع الجلسات هنا.</p>'}
    </section>
  </div>`;
  app.querySelectorAll('[data-edit-subject]').forEach(b=>b.onclick=()=>{editingSubjectId=b.dataset.editSubject;render();});
  app.querySelectorAll('[data-del-subject]').forEach(b=>b.onclick=()=>{state.subjectPlan=state.subjectPlan.filter(s=>s.id!==b.dataset.delSubject);if(editingSubjectId===b.dataset.delSubject)editingSubjectId=null;save();render();});
  const cancel=$('#cancelSubjectEdit');if(cancel)cancel.onclick=()=>{editingSubjectId=null;render();};
  $('#subjectForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);
    if(!String(f.get('name')||'').trim())return toast('اكتب اسم المادة.');
    const candidate=Core.normalizeSubjectPlan({id:editing?.id||uid(),name:f.get('name'),level:f.get('level'),weeklySessions:f.get('weeklySessions'),sessionMinutes:f.get('sessionMinutes'),goal:f.get('goal'),days:f.getAll('planDays'),color:f.get('color')},0);
    if(editing)state.subjectPlan=state.subjectPlan.map(s=>s.id===editing.id?candidate:s);else state.subjectPlan.push(candidate);
    editingSubjectId=null;save();render();toast(editing?'تم تعديل المادة.':'تمت إضافة المادة للخطة.');
  };
  const add=$('#addPlanTasks');if(add)add.onclick=()=>{
    let added=0;const base=new Date();base.setHours(0,0,0,0);
    for(const s of sessions){
      const diff=(s.day-base.getDay()+7)%7;const date=Core.addDaysKey(today(),diff);
      const sourceId=`plan-${s.subjectId}-${date}-${s.start}`;
      if(!state.tasks.some(t=>t.sourceId===sourceId)){state.tasks.push(Core.normalizeTask({id:uid(),sourceId,title:'جلسة مذاكرة: '+s.subject,subject:s.subject,dueDate:date,dueTime:s.start,priority:s.priority>=90?'high':'normal',estimate:s.minutes},0,today()));added++;}
    }
    save();toast(added?`أُضيفت ${added} جلسة إلى المهام.`:'جلسات هذا الأسبوع موجودة في المهام بالفعل.');render();
  };
}
function renderMore(app){
  const groups=[
    ['🧠 الدراسة الذكية',[['smart','🧠','المنظّم الذكي','جلسات وراحات حول دروسك'],['calendar','📅','التقويم','شهرك: دروس وجلسات وامتحانات ومهام'],['exams','📝','الامتحانات','أيام متبقية ومهام مراجعة موزعة'],['grades','🏅','الدرجات','نسب ومتوسطات وتطور المواد'],['notes','🗒️','الملاحظات','حفظ تلقائي وبحث وتصفية'],['cards','🃏','البطاقات المتباعدة','مراجعة اليوم وغلطاتك كبطاقات'],['print','🖨️','طباعة الجداول','يومي وأسبوعي وشهري بقوالب خفيفة']]],
    ['🎯 التعلم والاختبارات',[['qudrat','🎯','الاختبارات','قدرات وتحصيلي وتدريب دولتك'],['library','📚','المكتبة الخليجية','حسب دولة وصف ومادة'],['prayer','🕌','الصلاة','طريقة ومذهب وعدّ تنازلي'],['guide','🧭','دليل الأقسام','كل قسم وحدود الإشعارات والتثبيت']]],
    ['⚙️ الحساب والتطبيق',[['premium','★','بريميوم','الخطط والأسعار حسب دولتك'],['settings','⚙️','الإعدادات','الدولة والمظهر والحساب والمزامنة']]]
  ];
  if(state.countryId==='sa')groups[1][1].push(['curriculum','🎓','منهج الثانوية','الصفوف والمسارات والمواد والوحدات']);
  app.innerHTML=`<section class="page-head"><div><p class="eyebrow">كل أقسام جدولي</p><h1>🧭 المزيد</h1><p class="muted">أقسام مرتبة في مجموعات من غير ما تزحم التنقل اليومي.</p></div></section>
  ${groups.map(g=>`<section class="more-group"><h2>${g[0]}</h2><div class="more-grid">${g[1].map(x=>`<button type="button" class="more-card" data-go="${x[0]}"><span aria-hidden="true">${x[1]}</span><strong>${x[2]}</strong><small>${x[3]}</small></button>`).join('')}</div></section>`).join('')}
  ${zaghloolPrefs().show&&zaghloolPrefs().position==='more'?`<section class="card companion-strip">${zaghloolSvg(76)}<div><h2>زغلول رفيق المذاكرة</h2><p class="muted">${zaghloolMessage(Core.dashboardStats(state))}</p></div></section>`:''}`;
}

return {renderHome,renderLessons,renderTasks,renderPlan,renderMore};
};
})();
