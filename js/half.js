(function(){
'use strict';
window.JadwalyHalfFactory=function(deps){
const {Core,$,esc,today,uid,save,render,toast,go,startFocusSession,allQuestions,subjectLabel}=deps;
const isPremium=deps.isPremium||(()=>false);
const state=new Proxy({},{get:(_,k)=>deps.state[k],set:(_,k,v)=>{deps.state[k]=v;return true;}});
const DAY_NAMES=Object.fromEntries(Core.DAYS.map(d=>[d.id,d.name]));
const EXAM_TYPES={quiz:'اختبار قصير',monthly:'شهري',final:'نهائي',qudrat:'قدرات',tahsili:'تحصيلي',other:'أخرى'};
let editingSessionId=null,editingExamId=null,editingGradeId=null,editingNoteId=null,editingCardId=null;
let calendarCursor=null,calendarSelected=today(),noteQuery='',noteSubject='all',cardSubject='all',cardFlipped=false,cardQueueId=null;
const NOTE_DRAFT_KEY='jadwaly-gulf-note-draft';
let noteDraft=null;
try{const raw=localStorage.getItem(NOTE_DRAFT_KEY);if(raw){const d=JSON.parse(raw);
  if(d&&typeof d==='object')noteDraft={title:String(d.title||'').slice(0,140),subject:String(d.subject||'').slice(0,90),content:String(d.content||'').slice(0,5000)};}}catch(e){}
function saveNoteDraft(d){noteDraft=d&&(d.title||d.subject||d.content)?d:null;
  try{if(noteDraft)localStorage.setItem(NOTE_DRAFT_KEY,JSON.stringify(noteDraft));else localStorage.removeItem(NOTE_DRAFT_KEY);}catch(e){}}
function fmtTime(time){const mins=Core.timeToMinutes(time);if(mins==null)return time||'—';let h=Math.floor(mins/60),m=mins%60;const s=h<12?'ص':'م';h=h%12||12;return `${h}:${String(m).padStart(2,'0')} ${s}`;}
function fmtDay(date){const parsed=Core.parseDateKey(date);return new Intl.DateTimeFormat('ar',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(parsed);}
function subjects(){return [...new Set([...state.subjectPlan.map(s=>s.name),...state.lessons.map(l=>l.subject),...state.exams.map(e=>e.subject),...state.grades.map(g=>g.subject),...state.notes.map(n=>n.subject),...state.cards.map(c=>c.subject)].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));}
function subjectOptions(selected){return subjects().map(s=>`<option value="${esc(s)}" ${s===selected?'selected':''}>${esc(s)}</option>`).join('');}
function pageHead(eyebrow,title,desc,pill){return `<section class="page-head"><div><p class="eyebrow">${eyebrow}</p><h1>${title}</h1><p class="muted">${desc}</p></div>${pill?`<span class="pill">${pill}</span>`:''}</section>`;}
function syncSessionTask(session){
  const sourceId='smart-'+session.id;
  const existing=state.tasks.find(t=>t.sourceId===sourceId);
  const data={id:existing?.id||uid(),sourceId,title:'جلسة مذاكرة: '+session.subject,subject:session.subject,
    dueDate:session.date,dueTime:session.start,priority:'normal',estimate:session.minutes,
    done:existing?.done||false,completedAt:existing?.completedAt||null,createdAt:existing?.createdAt||Date.now(),notes:session.notes||''};
  const task=Core.normalizeTask(data,0,today());
  if(existing)Object.assign(existing,task);else state.tasks.push(task);
  return existing?'updated':'added';
}
function removeSessionTask(session){
  const sourceId='smart-'+session.id;
  state.tasks=state.tasks.filter(t=>!(t.sourceId===sourceId&&!t.done));
}

/* 1) المنظّم الذكي */
function sessionRow(x){
  const linked=state.tasks.some(t=>t.sourceId==='smart-'+x.id);
  return `<article class="schedule-item" style="--item:${esc(x.color)}"><span class="schedule-dot" aria-hidden="true"></span>
  <div class="grow"><strong>${x.kind==='break'?'🌿 راحة':'📖 مذاكرة '+esc(x.subject)}</strong>
  <div class="muted small">${fmtDay(x.date)} • ${fmtTime(x.start)}–${fmtTime(x.end)} • ${x.minutes} دقيقة • ${x.manual?'يدوية':'مولّدة ذكيًا'}${linked?' • في المهام':''}</div>
  ${x.notes?`<div class="small">${esc(x.notes)}</div>`:''}</div>
  <div class="row compact">
    ${x.kind==='study'?`<button type="button" class="btn small-btn" data-session-focus="${x.id}">ابدأ تركيز</button>
    <button type="button" class="btn secondary small-btn" data-session-task="${x.id}">${linked?'تحديث المهمة':'أضف للمهام'}</button>`:''}
    <button type="button" class="btn secondary small-btn" data-edit-session="${x.id}">تعديل</button>
    <button type="button" class="btn secondary small-btn" data-del-session="${x.id}" aria-label="حذف جلسة ${esc(x.subject)}">حذف</button>
  </div></article>`;
}
function renderSmart(app){
  const cfg=state.smartSettings,editing=state.smartSessions.find(x=>x.id===editingSessionId);
  const sessions=state.smartSessions.slice().sort((a,b)=>a.date.localeCompare(b.date)||Core.timeToMinutes(a.start)-Core.timeToMinutes(b.start));
  const byDate={};sessions.forEach(x=>{(byDate[x.date]=byDate[x.date]||[]).push(x);});
  const study=sessions.filter(x=>x.kind==='study');
  app.innerHTML=pageHead('جدول يبني نفسه حول دروسك','🧠 منظّم المذاكرة الذكي',
    'حدد المدة وتاريخ البداية وبداية/نهاية اليوم ومدة الجلسة والراحة؛ نولّد جلسات من خطة المواد بعيدًا عن الدروس والجلسات اليدوية.',
    `${study.length} جلسة • ${study.reduce((a,x)=>a+x.minutes,0)} دقيقة`)+`
  <div class="dashboard-grid">
    <section class="card"><h2>⚙️ إعدادات التوليد</h2>
      ${state.subjectPlan.length?'':'<p class="alert conflict-alert">أضف موادك أولًا في «خطة المواد» حتى يعرف المنظّم أولوياتك وأيامك المفضلة. <button type="button" class="btn secondary small-btn" data-go="plan">فتح خطة المواد</button></p>'}
      <form id="smartSettingsForm"><div class="form-grid">
        <label class="field">تاريخ البداية<input class="input" name="startDate" type="date" required value="${cfg.startDate}"></label>
        <label class="field">المدة (يوم)<input class="input" name="durationDays" type="number" min="1" max="90" required value="${cfg.durationDays}"></label>
        <label class="field">بداية اليوم<input class="input" name="dayStart" type="time" required value="${cfg.dayStart}"></label>
        <label class="field">نهاية اليوم<input class="input" name="dayEnd" type="time" required value="${cfg.dayEnd}"></label>
        <label class="field">مدة الجلسة (دقيقة)<input class="input" name="sessionMinutes" type="number" min="10" max="180" step="5" required value="${cfg.sessionMinutes}"></label>
        <label class="field">الراحة بعد الجلسة<input class="input" name="breakMinutes" type="number" min="0" max="60" step="5" required value="${cfg.breakMinutes}"></label>
      </div>
      <div class="row"><button class="btn" name="action" value="generate">توليد الجلسات</button>
      <button class="btn secondary" name="action" value="regenerate">إعادة توليد بتوزيع مختلف</button>
      ${study.length?'<button type="button" class="btn secondary" id="smartAddTasks">إضافة كل الجلسات للمهام</button>':''}</div>
      <p class="muted small">إعادة التوليد تستبدل الجلسات المولّدة فقط وتحفظ اليدوية. عدد الجلسات لكل مادة يتناسب مع هدفها الأسبوعي ومدة الخطة، والأضعف أولوية أعلى.</p></form>
    </section>
    <section class="card"><h2>${editing?'تعديل جلسة':'إضافة جلسة يدوية'}</h2><form id="manualSessionForm">
      <label class="field">المادة<input class="input" name="subject" list="subjectList" required maxlength="90" autocomplete="off" value="${esc(editing?.subject||'')}" placeholder="مثال: رياضيات"><datalist id="subjectList">${subjectOptions('')}</datalist></label>
      <div class="form-grid">
        <label class="field">النوع<select class="input" name="kind"><option value="study" ${editing?.kind!=='break'?'selected':''}>مذاكرة</option><option value="break" ${editing?.kind==='break'?'selected':''}>راحة</option></select></label>
        <label class="field">التاريخ<input class="input" name="date" type="date" required value="${esc(editing?.date||cfg.startDate)}"></label>
        <label class="field">البداية<input class="input" name="start" type="time" required value="${esc(editing?.start||'16:00')}"></label>
        <label class="field">المدة (دقيقة)<input class="input" name="minutes" type="number" min="5" max="480" step="5" required value="${editing?.minutes||cfg.sessionMinutes}"></label>
        <label class="field">اللون<input class="input color-input" name="color" type="color" value="${esc(editing?.color||'#0b6e5d')}"></label>
      </div>
      <label class="field">ملاحظات<textarea class="input" name="notes" maxlength="240" rows="2">${esc(editing?.notes||'')}</textarea></label>
      <div class="row"><button class="btn">${editing?'حفظ التعديل':'إضافة جلسة'}</button>${editing?'<button type="button" class="btn secondary" id="cancelSessionEdit">إلغاء</button>':''}</div>
    </form></section>
    <section class="card span-2"><div class="row spread"><h2>🗓️ الجلسات حسب اليوم</h2><button type="button" class="btn secondary small-btn" data-go="print">طباعة الجدول</button></div>
      ${sessions.length?Object.entries(byDate).map(([date,items])=>`<h3>${fmtDay(date)}${date===today()?' • اليوم':''}</h3>${items.map(sessionRow).join('')}`).join(''):'<p class="muted">لا جلسات بعد. ولّد جدولًا من خطة المواد أو أضف جلسة يدوية.</p>'}
    </section>
  </div>`;
  $('#smartSettingsForm').onsubmit=e=>{
    e.preventDefault();const f=new FormData(e.target);const action=e.submitter?.value||'generate';
    if(Core.timeToMinutes(f.get('dayEnd'))==null||Core.timeToMinutes(f.get('dayStart'))==null||
      Core.timeToMinutes(f.get('dayEnd'))<=Core.timeToMinutes(f.get('dayStart')))
      return toast('نهاية اليوم يجب أن تكون بعد بدايته؛ عدّل النافذة الزمنية ثم حاول مجددًا.');
    let next=Core.normalizeSmartSettings({startDate:f.get('startDate'),durationDays:f.get('durationDays'),dayStart:f.get('dayStart'),
      dayEnd:f.get('dayEnd'),sessionMinutes:f.get('sessionMinutes'),breakMinutes:f.get('breakMinutes'),
      seed:action==='regenerate'?cfg.seed+1:cfg.seed},today());
    if(Core.timeToMinutes(next.dayEnd)<=Core.timeToMinutes(next.dayStart))return toast('نهاية اليوم يجب أن تكون بعد بدايته.');
    if(!state.subjectPlan.length)return toast('أضف مادة واحدة على الأقل في خطة المواد أولًا.');
    const manual=state.smartSessions.filter(x=>x.manual);
    const result=Core.generateSmartSchedule(state.subjectPlan,state.lessons,next,manual);
    state.smartSessions.filter(x=>!x.manual&&x.kind==='study').forEach(removeSessionTask);
    state.smartSettings=result.settings;
    state.smartSessions=manual.concat(result.sessions);
    save();render();
    toast(`تم توليد ${result.sessions.filter(x=>x.kind==='study').length} جلسة${result.unplaced?`، وتعذر وضع ${result.unplaced} لضيق الوقت`:''}.`);
  };
  const addTasks=$('#smartAddTasks');
  if(addTasks)addTasks.onclick=()=>{let added=0;study.forEach(x=>{if(syncSessionTask(x)==='added')added++;});save();render();toast(added?`أُضيفت ${added} جلسة للمهام من غير تكرار.`:'كل الجلسات موجودة في المهام وتم تحديثها.');};
  app.querySelectorAll('[data-session-task]').forEach(b=>b.onclick=()=>{const x=state.smartSessions.find(s=>s.id===b.dataset.sessionTask);if(!x)return;const r=syncSessionTask(x);save();render();toast(r==='added'?'أُضيفت الجلسة إلى المهام.':'حُدثت مهمة الجلسة من غير تكرار.');});
  app.querySelectorAll('[data-session-focus]').forEach(b=>b.onclick=()=>{const x=state.smartSessions.find(s=>s.id===b.dataset.sessionFocus);if(x)startFocusSession(x.subject,x.minutes);});
  app.querySelectorAll('[data-edit-session]').forEach(b=>b.onclick=()=>{editingSessionId=b.dataset.editSession;render();});
  app.querySelectorAll('[data-del-session]').forEach(b=>b.onclick=()=>{const x=state.smartSessions.find(s=>s.id===b.dataset.delSession);if(x)removeSessionTask(x);state.smartSessions=state.smartSessions.filter(s=>s.id!==b.dataset.delSession);if(editingSessionId===b.dataset.delSession)editingSessionId=null;save();render();});
  const cancel=$('#cancelSessionEdit');if(cancel)cancel.onclick=()=>{editingSessionId=null;render();};
  $('#manualSessionForm').onsubmit=e=>{
    e.preventDefault();const f=new FormData(e.target);const start=f.get('start'),minutes=+f.get('minutes');
    if(!String(f.get('subject')||'').trim())return toast('اكتب اسم المادة.');
    if(Core.timeToMinutes(start)==null||!isFinite(minutes)||minutes<5)return toast('تحقق من وقت بداية الجلسة ومدتها.');
    if(Core.timeToMinutes(start)+minutes>1439)return toast('الجلسة تعبر منتصف الليل؛ قصّر مدتها أو قدّم بدايتها حتى تنتهي قبل 12 ليلًا.');
    const plan=state.subjectPlan.find(s=>s.name===String(f.get('subject')).trim());
    const candidate=Core.normalizeSmartSession({id:editing?.id||uid(),kind:f.get('kind'),subject:f.get('subject'),subjectId:plan?.id,
      date:f.get('date'),start,end:Core.minutesToTime(Core.timeToMinutes(start)+minutes),minutes,manual:true,color:f.get('color'),notes:f.get('notes')},0,today());
    const conflicts=Core.smartSessionConflicts(candidate,state.lessons,state.smartSessions,editing?.id);
    if(conflicts.length&&!confirm('تنبيه تعارض مع: '+conflicts.map(c=>c.label).join('، ')+'\nهل تريد الحفظ رغم التعارض؟'))return;
    if(editing)state.smartSessions=state.smartSessions.map(x=>x.id===editing.id?candidate:x);else state.smartSessions.push(candidate);
    if(candidate.kind==='study'&&state.tasks.some(t=>t.sourceId==='smart-'+candidate.id))syncSessionTask(candidate);
    editingSessionId=null;save();render();toast(editing?'تم تعديل الجلسة.':'أُضيفت الجلسة اليدوية.');
  };
}

/* 2) طباعة الجداول */
function renderPrint(app){
  const cfg=state.printSettings,days=Core.printScheduleDays(state,cfg);
  const periodName={day:'يومي',week:'أسبوعي',month:'شهري'}[cfg.period];
  app.innerHTML=pageHead('جدولك على الورق','🖨️ طباعة الجداول',
    'اختر يوميًا أو أسبوعيًا أو شهريًا وقالبًا خفيفًا، ثم اطبع أو احفظ PDF من المتصفح. المعاينة من بيانات المنظّم فقط: الدروس وجلسات المذاكرة والراحات.','معاينة قبل الطباعة')+`
  <section class="card no-print"><form id="printForm"><div class="form-grid">
    <label class="field">الفترة<select class="input" name="period">${[['day','يومي'],['week','أسبوعي'],['month','شهري']].map(x=>`<option value="${x[0]}" ${cfg.period===x[0]?'selected':''}>${x[1]}</option>`).join('')}</select></label>
    <label class="field">القالب<select class="input" name="template">${[['classic','كلاسيكي'],['color','ملون'],['minimal','بسيط'],['ocean','بحري'],['desert','صحراوي'],['palm','نخيل'],['royal','ملكي'],['mono','أحادي'],['soft','ناعم'],['bold','جريء']].map(x=>`<option value="${x[0]}" ${cfg.template===x[0]?'selected':''}>${x[1]}</option>`).join('')}</select></label>
    <label class="field">التاريخ<input class="input" name="date" type="date" required value="${cfg.date}"></label>
    <label class="field">عنوان الجدول<input autocomplete="off" class="input" name="title" maxlength="100" value="${esc(cfg.title)}"></label>
  </div><label class="field">عبارة تحفيزية<input autocomplete="off" class="input" name="phrase" maxlength="160" value="${esc(cfg.phrase)}"></label>
  <div class="row"><button class="btn secondary">تحديث المعاينة</button><button type="button" class="btn" id="printNow">طباعة / حفظ PDF</button></div>
  <p class="muted small">في نافذة الطباعة اختر «حفظ كـPDF» إن أردت ملفًا. القوالب خفيفة بلا صور.</p></form></section>
  <section class="print-sheet template-${cfg.template}" aria-label="معاينة الجدول للطباعة">
    <header class="print-head"><div><h2>${esc(cfg.title)}</h2><p>${periodName} • يبدأ ${fmtDay(days[0].date)}${days.length>1?' إلى '+fmtDay(days[days.length-1].date):''}</p></div><strong>جدولي Plus</strong></header>
    <p class="print-phrase">“${esc(cfg.phrase)}”</p>
    <div class="print-days ${cfg.period==='month'?'print-month':''}">
    ${days.map(day=>`<article class="print-day"><h3>${DAY_NAMES[day.weekday]} <small>${day.date}</small></h3>
      ${day.items.length?day.items.map(item=>`<div class="print-item" style="--item:${esc(item.color)}"><strong>${item.kind==='lesson'?'📚':item.kind==='break'?'🌿':'📖'} ${esc(item.title)}</strong><span>${fmtTime(item.start)}–${fmtTime(item.end)}${item.meta?' • '+esc(item.meta):''}</span></div>`).join(''):'<p class="print-empty">لا دروس أو جلسات</p>'}
    </article>`).join('')}
    </div><footer class="print-foot">جدولي Plus — دول الخليج • ${esc(cfg.phrase)}</footer>
  </section>`;
  $('#printForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);
    state.printSettings=Core.normalizePrintSettings({period:f.get('period'),template:f.get('template'),date:f.get('date'),title:f.get('title'),phrase:f.get('phrase')},today());
    save();render();};
  $('#printNow').onclick=()=>window.print();
}

/* 3) الامتحانات والمراجعة */
function examRow(e){
  const left=Core.dateDiffDays(today(),e.date);
  const label=left<0?`منذ ${Math.abs(left)} يوم`:left===0?'اليوم':left===1?'غدًا':`بعد ${left} يوم`;
  return `<article class="schedule-item"><span class="schedule-dot" aria-hidden="true"></span><div class="grow">
    <strong>${esc(e.subject)}${e.title?' — '+esc(e.title):''}</strong> <span class="pill">${EXAM_TYPES[e.type]}</span> <span class="pill ${left>=0&&left<=3?'priority-high':''}">${label}</span>
    <div class="muted small">${fmtDay(e.date)}${e.time?' • '+fmtTime(e.time):''}</div>${e.notes?`<div class="small">${esc(e.notes)}</div>`:''}</div>
    <div class="row compact">${left>=0?`<button type="button" class="btn secondary small-btn" data-exam-review="${e.id}">مهام مراجعة</button>`:''}
    <button type="button" class="btn secondary small-btn" data-edit-exam="${e.id}">تعديل</button>
    <button type="button" class="btn secondary small-btn" data-del-exam="${e.id}">حذف</button></div></article>`;
}
function renderExams(app){
  const editing=state.exams.find(e=>e.id===editingExamId);
  const upcoming=state.exams.filter(e=>e.date>=today()).sort((a,b)=>a.date.localeCompare(b.date));
  const past=state.exams.filter(e=>e.date<today()).sort((a,b)=>b.date.localeCompare(a.date));
  app.innerHTML=pageHead('استعد قبل الموعد','📝 الامتحانات والمراجعة',
    'سجّل المادة والتاريخ والنوع، وشاهد الأيام المتبقية، وولّد مهام مراجعة موزعة قبل الامتحان من غير تكرار.',
    upcoming.length?`الأقرب بعد ${Core.dateDiffDays(today(),upcoming[0].date)} يوم`:'لا امتحانات قادمة')+`
  <div class="dashboard-grid">
    <section class="card"><h2>${editing?'تعديل امتحان':'امتحان جديد'}</h2><form id="examForm">
      <label class="field">المادة<input class="input" name="subject" list="examSubjects" required maxlength="90" autocomplete="off" value="${esc(editing?.subject||'')}"><datalist id="examSubjects">${subjectOptions('')}</datalist></label>
      <label class="field">عنوان / وصف<input autocomplete="off" class="input" name="title" maxlength="140" value="${esc(editing?.title||'')}" placeholder="مثال: الوحدة الثالثة"></label>
      <div class="form-grid"><label class="field">التاريخ<input class="input" name="date" type="date" required value="${esc(editing?.date||today())}"></label>
      <label class="field">الوقت (اختياري)<input class="input" name="time" type="time" value="${esc(editing?.time||'')}"></label>
      <label class="field">النوع<select class="input" name="type">${Object.entries(EXAM_TYPES).map(x=>`<option value="${x[0]}" ${editing?.type===x[0]?'selected':''}>${x[1]}</option>`).join('')}</select></label></div>
      <label class="field">ملاحظات<textarea class="input" name="notes" maxlength="300" rows="2">${esc(editing?.notes||'')}</textarea></label>
      <div class="row"><button class="btn">${editing?'حفظ التعديل':'إضافة امتحان'}</button>${editing?'<button type="button" class="btn secondary" id="cancelExamEdit">إلغاء</button>':''}</div>
    </form></section>
    <section class="card"><h2>⏳ القادمة (${upcoming.length})</h2>${upcoming.length?upcoming.map(examRow).join(''):'<p class="muted">لا امتحانات قادمة مسجلة.</p>'}
      <button type="button" class="btn secondary" data-go="calendar">عرضها في التقويم</button></section>
    <section class="card span-2"><h2>السابقة (${past.length})</h2>${past.length?past.map(examRow).join(''):'<p class="muted">لا امتحانات سابقة بعد.</p>'}</section>
  </div>`;
  app.querySelectorAll('[data-edit-exam]').forEach(b=>b.onclick=()=>{editingExamId=b.dataset.editExam;render();});
  app.querySelectorAll('[data-del-exam]').forEach(b=>b.onclick=()=>{state.exams=state.exams.filter(e=>e.id!==b.dataset.delExam);if(editingExamId===b.dataset.delExam)editingExamId=null;save();render();});
  app.querySelectorAll('[data-exam-review]').forEach(b=>b.onclick=()=>{
    const exam=state.exams.find(e=>e.id===b.dataset.examReview);if(!exam)return;
    const dates=Core.examReviewDates(exam,today());let added=0;
    dates.forEach((date,i)=>{
      const sourceId=`exam-review-${exam.id}-${date}`;
      if(!state.tasks.some(t=>t.sourceId===sourceId)){
        state.tasks.push(Core.normalizeTask({id:uid(),sourceId,title:`مراجعة ${exam.subject} للامتحان (${i+1}/${dates.length})`,
          subject:exam.subject,dueDate:date,dueTime:'16:00',priority:Core.dateDiffDays(today(),exam.date)<=3?'high':'normal',estimate:30,
          notes:exam.title||EXAM_TYPES[exam.type]},0,today()));added++;
      }
    });
    save();render();toast(added?`أُضيفت ${added} مهمة مراجعة موزعة قبل الامتحان.`:'مهام مراجعة هذا الامتحان موجودة بالفعل.');
  });
  const cancel=$('#cancelExamEdit');if(cancel)cancel.onclick=()=>{editingExamId=null;render();};
  $('#examForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);
    if(!String(f.get('subject')||'').trim())return toast('اكتب اسم المادة.');
    const candidate=Core.normalizeExam({id:editing?.id||uid(),subject:f.get('subject'),title:f.get('title'),date:f.get('date'),time:f.get('time'),type:f.get('type'),notes:f.get('notes'),createdAt:editing?.createdAt||Date.now()},0,today());
    if(editing){state.tasks=state.tasks.filter(t=>!(String(t.sourceId||'').startsWith('exam-review-'+editing.id+'-')&&!t.done));state.exams=state.exams.map(x=>x.id===editing.id?candidate:x);}else state.exams.push(candidate);
    editingExamId=null;save();render();toast(editing?'تم تعديل الامتحان.':'تمت إضافة الامتحان.');
  };
}

/* 4) الدرجات */
function renderGrades(app){
  const editing=state.grades.find(g=>g.id===editingGradeId),stats=Core.gradeStats(state.grades);
  const rows=state.grades.slice().sort((a,b)=>b.date.localeCompare(a.date));
  app.innerHTML=pageHead('تقدّمك بالأرقام','🏅 الدرجات والإحصاءات',
    'سجّل الدرجة والنهاية العظمى والتاريخ؛ نحسب النسبة والمتوسط وإحصاءات كل مادة واتجاه التطور.',
    stats.count?`المتوسط ${stats.average}%`:'لا درجات بعد')+`
  <section class="stat-grid grade-stats">
    ${[[stats.count,'درجة مسجلة','🧾'],[stats.average+'%','المتوسط العام','📊'],[stats.best+'%','أفضل نسبة','⭐'],[(stats.trend>0?'+':'')+stats.trend+'%','اتجاه التطور','📈']].map(x=>`<article class="stat-card"><span aria-hidden="true">${x[2]}</span><strong>${x[0]}</strong><small>${x[1]}</small></article>`).join('')}
  </section>
  <div class="dashboard-grid">
    <section class="card"><h2>${editing?'تعديل درجة':'درجة جديدة'}</h2><form id="gradeForm">
      <label class="field">المادة<input class="input" name="subject" list="gradeSubjects" required maxlength="90" autocomplete="off" value="${esc(editing?.subject||'')}"><datalist id="gradeSubjects">${subjectOptions('')}</datalist></label>
      <label class="field">عنوان الاختبار<input autocomplete="off" class="input" name="title" maxlength="140" value="${esc(editing?.title||'')}" placeholder="مثال: اختبار الوحدة الأولى"></label>
      <div class="form-grid"><label class="field">الدرجة<input class="input" name="score" type="number" min="0" step="0.25" required value="${editing?.score??''}"></label>
      <label class="field">النهاية العظمى<input class="input" name="maxScore" type="number" min="0.25" step="0.25" required value="${editing?.maxScore??100}"></label>
      <label class="field">التاريخ<input class="input" name="date" type="date" required value="${esc(editing?.date||today())}"></label></div>
      <label class="field">ملاحظات<textarea class="input" name="notes" maxlength="240" rows="2">${esc(editing?.notes||'')}</textarea></label>
      <div class="row"><button class="btn">${editing?'حفظ التعديل':'إضافة درجة'}</button>${editing?'<button type="button" class="btn secondary" id="cancelGradeEdit">إلغاء</button>':''}</div>
    </form></section>
    <section class="card"><h2>إحصاءات المواد</h2>
      ${stats.subjects.length?stats.subjects.map(s=>`<div class="grade-subject"><div class="row spread"><strong>${esc(s.subject)}</strong><span>${s.average}% • ${s.count} درجة</span></div>
        <div class="progress" aria-hidden="true"><i style="width:${Math.min(100,s.average)}%"></i></div>
        <p class="muted small">الأفضل ${s.best}% • الأحدث ${s.latest}% (${esc(s.latestDate)})</p></div>`).join(''):'<p class="muted">أضف درجة لتظهر إحصاءات موادك.</p>'}
      ${stats.chronological.length>1?`<h3>تطور النسب زمنيًا</h3><div class="trend-bars" aria-label="رسم تطور النسب">${stats.chronological.slice(-14).map(g=>`<span title="${esc(g.subject)} ${g.date}: ${g.percentage}%" style="height:${Math.max(6,g.percentage)}%"></span>`).join('')}</div>`:''}
    </section>
    <section class="card span-2"><h2>سجل الدرجات (${rows.length})</h2>
      ${rows.length?rows.map(g=>{const pct=Core.gradePercentage(g);return `<article class="schedule-item"><span class="schedule-dot" aria-hidden="true"></span><div class="grow">
        <strong>${esc(g.subject)}${g.title?' — '+esc(g.title):''}</strong> <span class="pill">${pct}%</span>
        <div class="muted small">${g.score} من ${g.maxScore} • ${fmtDay(g.date)}</div>${g.notes?`<div class="small">${esc(g.notes)}</div>`:''}</div>
        <div class="row compact"><button type="button" class="btn secondary small-btn" data-edit-grade="${g.id}">تعديل</button><button type="button" class="btn secondary small-btn" data-del-grade="${g.id}">حذف</button></div></article>`;}).join(''):'<p class="muted">لا درجات مسجلة بعد.</p>'}
    </section>
  </div>`;
  app.querySelectorAll('[data-edit-grade]').forEach(b=>b.onclick=()=>{editingGradeId=b.dataset.editGrade;render();});
  app.querySelectorAll('[data-del-grade]').forEach(b=>b.onclick=()=>{state.grades=state.grades.filter(g=>g.id!==b.dataset.delGrade);if(editingGradeId===b.dataset.delGrade)editingGradeId=null;save();render();});
  const cancel=$('#cancelGradeEdit');if(cancel)cancel.onclick=()=>{editingGradeId=null;render();};
  $('#gradeForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);
    if(!String(f.get('subject')||'').trim())return toast('اكتب اسم المادة.');
    const candidate=Core.normalizeGrade({id:editing?.id||uid(),subject:f.get('subject'),title:f.get('title'),score:f.get('score'),maxScore:f.get('maxScore'),date:f.get('date'),notes:f.get('notes')},0,today());
    const error=Core.validateGrade(candidate);if(error)return toast(error);
    if(editing)state.grades=state.grades.map(g=>g.id===editing.id?candidate:g);else state.grades.push(candidate);
    editingGradeId=null;save();render();toast(editing?'تم تعديل الدرجة.':'تمت إضافة الدرجة.');
  };
}

/* 5) التقويم الشهري */
function renderCalendar(app){
  if(!calendarCursor){const d=new Date();calendarCursor={year:d.getFullYear(),month:d.getMonth()};}
  const {year,month,cells}=Core.calendarMonth(calendarCursor.year,calendarCursor.month);
  const monthName=new Intl.DateTimeFormat('ar',{month:'long',year:'numeric'}).format(new Date(year,month,1));
  const selected=Core.calendarEventsForDate(state,calendarSelected);
  app.innerHTML=pageHead('شهرك في نظرة واحدة','📅 التقويم الشهري',
    'تنقّل بين الشهور وشاهد الدروس المتكررة وجلسات المذاكرة والامتحانات والمهام، واضغط أي يوم لتفاصيله.')+`
  <section class="card"><div class="row spread calendar-head">
    <button type="button" class="btn secondary" id="calPrev" aria-label="الشهر السابق">‹ السابق</button>
    <h2>${monthName}</h2>
    <div class="row compact"><button type="button" class="btn secondary" id="calToday">اليوم</button><button type="button" class="btn secondary" id="calNext" aria-label="الشهر التالي">التالي ›</button></div></div>
    <div class="calendar-weekdays">${Core.WEEK_ORDER.map(d=>`<span title="${DAY_NAMES[d]}">${Core.DAYS[d].short}</span>`).join('')}</div>
    <div class="calendar-grid" role="grid" aria-label="تقويم ${monthName}">
    ${cells.map(cell=>{const ev=Core.calendarEventsForDate(state,cell.date);const count=ev.lessons.length+ev.sessions.length+ev.exams.length+ev.tasks.length;
      return `<button type="button" role="gridcell" class="calendar-day ${cell.inMonth?'':'outside'} ${cell.date===today()?'today':''} ${cell.date===calendarSelected?'selected':''}" data-cal-day="${cell.date}" aria-pressed="${cell.date===calendarSelected}" aria-label="${fmtDay(cell.date)}، ${count} عنصر">
      <strong>${cell.day}</strong><span class="calendar-dots">${ev.lessons.length?'<i class="dot-lesson" title="دروس"></i>':''}${ev.sessions.length?'<i class="dot-session" title="جلسات"></i>':''}${ev.exams.length?'<i class="dot-exam" title="امتحانات"></i>':''}${ev.tasks.length?'<i class="dot-task" title="مهام"></i>':''}</span>
      ${ev.exams.length?`<small>📝 ${esc(ev.exams[0].subject)}</small>`:''}</button>`;}).join('')}
    </div>
    <p class="muted small calendar-legend"><i class="dot-lesson"></i> دروس <i class="dot-session"></i> جلسات <i class="dot-exam"></i> امتحانات <i class="dot-task"></i> مهام</p>
  </section>
  <section class="card" style="margin-top:14px"><h2>تفاصيل ${fmtDay(calendarSelected)}${calendarSelected===today()?' • اليوم':''}</h2>
    ${selected.lessons.length?`<h3>📚 الدروس</h3>${selected.lessons.map(l=>`<div class="free-slot"><span>${esc(l.subject)}${l.teacher?' • '+esc(l.teacher):''}</span><strong>${fmtTime(l.start)}–${fmtTime(l.end)}</strong></div>`).join('')}`:''}
    ${selected.sessions.length?`<h3>🧠 جلسات المذاكرة والراحة</h3>${selected.sessions.map(x=>`<div class="free-slot"><span>${x.kind==='break'?'🌿 راحة':'📖 '+esc(x.subject)}</span><strong>${fmtTime(x.start)}–${fmtTime(x.end)}</strong></div>`).join('')}`:''}
    ${selected.exams.length?`<h3>📝 الامتحانات</h3>${selected.exams.map(e=>`<div class="free-slot"><span>${esc(e.subject)} — ${EXAM_TYPES[e.type]}${e.title?' • '+esc(e.title):''}</span><strong>${e.time?fmtTime(e.time):'طوال اليوم'}</strong></div>`).join('')}`:''}
    ${selected.tasks.length?`<h3>✅ المهام</h3>${selected.tasks.map(t=>`<div class="free-slot"><span>${t.done?'✓':'○'} ${esc(t.title)} • ${esc(t.subject)}</span><strong>${t.dueTime?fmtTime(t.dueTime):t.estimate+' د'}</strong></div>`).join('')}`:''}
    ${!selected.lessons.length&&!selected.sessions.length&&!selected.exams.length&&!selected.tasks.length?'<p class="muted">لا عناصر في هذا اليوم.</p>':''}
    <div class="row"><button type="button" class="btn secondary" data-go="smart">المنظّم الذكي</button><button type="button" class="btn secondary" data-go="exams">الامتحانات</button><button type="button" class="btn secondary" data-go="tasks">المهام</button></div>
  </section>`;
  const move=n=>{const d=new Date(year,month+n,1);calendarCursor={year:d.getFullYear(),month:d.getMonth()};render();};
  $('#calPrev').onclick=()=>move(-1);$('#calNext').onclick=()=>move(1);
  $('#calToday').onclick=()=>{const d=new Date();calendarCursor={year:d.getFullYear(),month:d.getMonth()};calendarSelected=today();render();};
  app.querySelectorAll('[data-cal-day]').forEach(b=>b.onclick=()=>{calendarSelected=b.dataset.calDay;const d=Core.parseDateKey(calendarSelected);calendarCursor={year:d.getFullYear(),month:d.getMonth()};render();});
}

/* 6) الملاحظات */
function renderNotes(app){
  const editing=state.notes.find(n=>n.id===editingNoteId);
  const draft=editing?null:noteDraft;
  const noteSubjectsList=[...new Set(state.notes.map(n=>n.subject).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));
  if(noteSubject!=='all'&&!noteSubjectsList.includes(noteSubject))noteSubject='all';
  const q=noteQuery.trim().toLowerCase();
  const list=state.notes.filter(n=>(noteSubject==='all'||n.subject===noteSubject)&&(!q||(n.title+' '+n.subject+' '+n.content).toLowerCase().includes(q)))
    .sort((a,b)=>b.updatedAt-a.updatedAt);
  app.innerHTML=pageHead('أفكارك محفوظة','🗒️ الملاحظات',
    'عنوان ومادة ومحتوى، مع حفظ تلقائي أثناء الكتابة وبحث وتصفية حسب المادة.',`${state.notes.length} ملاحظة`)+`
  <div class="dashboard-grid">
    <section class="card"><h2>${editing?'تعديل ملاحظة':'ملاحظة جديدة'}</h2><form id="noteForm">
      <label class="field">العنوان<input class="input" name="title" required maxlength="140" autocomplete="off" value="${esc(editing?.title||draft?.title||'')}" placeholder="مثال: قواعد التناظر"></label>
      <label class="field">المادة<input class="input" name="subject" list="noteSubjects" maxlength="90" autocomplete="off" value="${esc(editing?.subject||draft?.subject||'')}"><datalist id="noteSubjects">${subjectOptions('')}</datalist></label>
      <label class="field">المحتوى<textarea class="input note-content" name="content" maxlength="5000" rows="9" placeholder="اكتب ملاحظتك هنا…">${esc(editing?.content||draft?.content||'')}</textarea></label>
      <p class="muted small" id="noteSaveStatus" role="status">${editing?'يُحفظ تلقائيًا أثناء الكتابة.':(draft?'مسودة محفوظة على هذا الجهاز؛ أكملها أو احذفها.':'تُحفظ مسودتك على هذا الجهاز أثناء الكتابة حتى تضيفها.')}</p>
      <div class="row"><button class="btn">${editing?'حفظ الآن':'إضافة ملاحظة'}</button>${editing?'<button type="button" class="btn secondary" id="cancelNoteEdit">إغلاق التعديل</button>':(draft?'<button type="button" class="btn secondary" id="clearNoteDraft">حذف المسودة</button>':'')}</div>
    </form></section>
    <section class="card"><h2>ملاحظاتي (${list.length})</h2>
      <div class="form-grid"><label class="field">بحث<input class="input" id="noteSearch" type="search" autocomplete="off" value="${esc(noteQuery)}" placeholder="ابحث في العنوان أو المحتوى"></label>
      <label class="field">المادة<select class="input" id="noteSubjectFilter"><option value="all">كل المواد</option>${noteSubjectsList.map(s=>`<option value="${esc(s)}" ${noteSubject===s?'selected':''}>${esc(s)}</option>`).join('')}</select></label></div>
      ${list.length?list.map(n=>`<article class="schedule-item"><span class="schedule-dot" aria-hidden="true"></span><div class="grow">
        <strong>${esc(n.title)}</strong> <span class="pill">${esc(n.subject)}</span>
        <div class="muted small">آخر حفظ: ${new Intl.DateTimeFormat('ar',{dateStyle:'medium',timeStyle:'short'}).format(new Date(n.updatedAt))}</div>
        <p class="note-preview">${esc(n.content.slice(0,220))}${n.content.length>220?'…':''}</p></div>
        <div class="row compact"><button type="button" class="btn secondary small-btn" data-edit-note="${n.id}">فتح/تعديل</button>
        <button type="button" class="btn secondary small-btn" data-del-note="${n.id}">حذف</button></div></article>`).join(''):'<p class="muted">لا ملاحظات مطابقة.</p>'}
    </section>
  </div>`;
  const form=$('#noteForm');
  const autosave=()=>{
    if(!editing)return;const f=new FormData(form);if(!String(f.get('title')||'').trim())return;
    const candidate=Core.normalizeNote({id:editing.id,title:f.get('title'),subject:f.get('subject'),content:f.get('content'),
      createdAt:editing.createdAt,updatedAt:Date.now()},0);
    state.notes=state.notes.map(n=>n.id===editing.id?candidate:n);save();
    const status=$('#noteSaveStatus');if(status)status.textContent='تم الحفظ تلقائيًا الآن ✓';
  };
  form.addEventListener('input',()=>{
    if(editing){autosave();return;}
    const f=new FormData(form);
    saveNoteDraft({title:String(f.get('title')||''),subject:String(f.get('subject')||''),content:String(f.get('content')||'')});
    const status=$('#noteSaveStatus');if(status)status.textContent='مسودة محفوظة على هذا الجهاز ✓';
  });
  const clearDraft=$('#clearNoteDraft');if(clearDraft)clearDraft.onclick=()=>{saveNoteDraft(null);render();toast('حُذفت المسودة.');};
  form.onsubmit=e=>{e.preventDefault();const f=new FormData(form);
    if(!String(f.get('title')||'').trim())return toast('اكتب عنوان الملاحظة.');
    const candidate=Core.normalizeNote({id:editing?.id||uid(),title:f.get('title'),subject:f.get('subject'),content:f.get('content'),
      createdAt:editing?.createdAt||Date.now(),updatedAt:Date.now()},0);
    if(editing)state.notes=state.notes.map(n=>n.id===editing.id?candidate:n);else{state.notes.unshift(candidate);editingNoteId=candidate.id;saveNoteDraft(null);}
    save();render();toast(editing?'تم حفظ الملاحظة.':'أُضيفت الملاحظة ويُحفظ تعديلها تلقائيًا.');
  };
  const cancel=$('#cancelNoteEdit');if(cancel)cancel.onclick=()=>{editingNoteId=null;render();};
  $('#noteSearch').oninput=e=>{noteQuery=e.target.value;const pos=e.target.selectionStart;render();const el=$('#noteSearch');el.focus();el.setSelectionRange(pos,pos);};
  $('#noteSubjectFilter').onchange=e=>{noteSubject=e.target.value;render();};
  app.querySelectorAll('[data-edit-note]').forEach(b=>b.onclick=()=>{editingNoteId=b.dataset.editNote;render();});
  app.querySelectorAll('[data-del-note]').forEach(b=>b.onclick=()=>{state.notes=state.notes.filter(n=>n.id!==b.dataset.delNote);if(editingNoteId===b.dataset.delNote)editingNoteId=null;save();render();});
}

/* 7) البطاقات المتباعدة */
function renderCards(app){
  const editing=state.cards.find(c=>c.id===editingCardId);
  const cardSubjectsList=[...new Set(state.cards.map(c=>c.subject).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));
  if(cardSubject!=='all'&&!cardSubjectsList.includes(cardSubject))cardSubject='all';
  const visibleCards=state.cards.filter(c=>cardSubject==='all'||c.subject===cardSubject);
  const due=Core.dueCards(state.cards,today()).filter(c=>cardSubject==='all'||c.subject===cardSubject);
  if(!due.some(c=>c.id===cardQueueId))cardQueueId=due[0]?.id||null;
  const card=due.find(c=>c.id===cardQueueId)||due[0];
  const mistakeQuestions=(state.mistakes||[]).map(m=>allQuestions().find(q=>q.id===m.id)).filter(Boolean);
  const importable=mistakeQuestions.filter(q=>!state.cards.some(c=>c.sourceId==='mistake-'+q.id));
  app.innerHTML=pageHead('مراجعة في وقتها','🃏 البطاقات المتباعدة',
    'سؤال وإجابة ومادة. «أعرف» يجدول البطاقة بعد أسبوع ثم تتضاعف المدة حتى 60 يومًا، و«أنسى» يعيدها غدًا.',
    `${due.length} للمراجعة اليوم`)+`
  <section class="card"><div class="row spread"><h2>مراجعة اليوم</h2>
    <label class="field inline-field">المادة<select class="input" id="cardSubjectFilter"><option value="all">كل المواد</option>${cardSubjectsList.map(s=>`<option value="${esc(s)}" ${cardSubject===s?'selected':''}>${esc(s)}</option>`).join('')}</select></label></div>
    ${card?`<p class="muted small">${esc(card.subject)} • مستحقة ${esc(card.dueDate)} • مرات معرفة ${card.reps} • نسيان ${card.lapses}</p>
      <button type="button" class="card flashcard" id="flashcard" aria-pressed="${cardFlipped}" aria-label="${cardFlipped?'الإجابة':'السؤال'}: ${esc(cardFlipped?card.back:card.front)}. اضغط لقلب البطاقة">
      ${esc(cardFlipped?card.back:card.front)}<small class="muted">اضغط لقلب البطاقة (${cardFlipped?'الإجابة':'السؤال'})</small></button>
      <div class="row spread" style="margin-top:14px">
        <button type="button" class="btn secondary" id="cardForgot">أنسى — غدًا</button>
        <button type="button" class="btn secondary" id="cardSkip">تخطي الآن</button>
        <button type="button" class="btn" id="cardKnow">أعرف — بعد ${card.intervalDays?Math.min(60,Math.max(7,card.intervalDays*2)):7} أيام</button>
      </div>`:'<p class="muted">🎉 لا بطاقات مستحقة اليوم في هذا التصفية. أضف بطاقة أو راجع غلطاتك.</p>'}
    ${importable.length?(isPremium()?`<div class="row" style="margin-top:14px"><button type="button" class="btn secondary" id="importMistakes">تحويل ${importable.length} من غلطاتك إلى بطاقات</button></div>`:`<div class="row" style="margin-top:14px"><button type="button" class="btn gold" data-go="premium">★ تحويل غلطاتك (${importable.length}) إلى بطاقات — للبريميوم</button></div>`):''}
    <p class="muted small">خوارزمية بسيطة موثقة: معرفة أولى = 7 أيام، ثم مضاعفة المدة (14، 28…) بحد أقصى 60 يومًا؛ النسيان = غدًا وتصفير سلسلة المعرفة.</p>
  </section>
  <div class="dashboard-grid">
    <section class="card"><h2>${editing?'تعديل بطاقة':'بطاقة جديدة'}</h2><form id="cardForm">
      <label class="field">السؤال / الوجه<textarea class="input" name="front" required maxlength="500" rows="3">${esc(editing?.front||'')}</textarea></label>
      <label class="field">الإجابة / الظهر<textarea class="input" name="back" required maxlength="1000" rows="3">${esc(editing?.back||'')}</textarea></label>
      <label class="field">المادة<input class="input" name="subject" list="cardSubjects" maxlength="90" autocomplete="off" value="${esc(editing?.subject||'')}"><datalist id="cardSubjects">${subjectOptions('')}</datalist></label>
      <div class="row"><button class="btn">${editing?'حفظ التعديل':'إضافة بطاقة'}</button>${editing?'<button type="button" class="btn secondary" id="cancelCardEdit">إلغاء</button>':''}</div>
    </form></section>
    <section class="card"><h2>كل البطاقات (${visibleCards.length}${cardSubject==='all'?'':' من '+state.cards.length})</h2>
      ${visibleCards.length?visibleCards.slice().sort((a,b)=>a.dueDate.localeCompare(b.dueDate)).map(c=>`<article class="schedule-item"><span class="schedule-dot" aria-hidden="true"></span><div class="grow">
        <strong>${esc(c.front)}</strong> <span class="pill">${esc(c.subject)}</span>
        <div class="muted small">الإجابة: ${esc(c.back)} • المراجعة القادمة: ${esc(c.dueDate)}${c.dueDate<=today()?' • مستحقة':''}</div></div>
        <div class="row compact"><button type="button" class="btn secondary small-btn" data-edit-card="${c.id}">تعديل</button>
        <button type="button" class="btn secondary small-btn" data-del-card="${c.id}">حذف</button></div></article>`).join(''):'<p class="muted">لا بطاقات في هذا التصفية.</p>'}
    </section>
  </div>`;
  $('#cardSubjectFilter').onchange=e=>{cardSubject=e.target.value;cardQueueId=null;cardFlipped=false;render();};
  if(card){
    $('#flashcard').onclick=()=>{cardFlipped=!cardFlipped;render();};
    const review=known=>{
      const updated=Core.scheduleCardReview(card,known,today());
      state.cards=state.cards.map(c=>c.id===card.id?updated:c);cardQueueId=null;cardFlipped=false;save();render();
      toast(known?`أحسنت. المراجعة القادمة ${updated.dueDate}.`:'لا بأس. ستعود البطاقة غدًا.');
    };
    $('#cardKnow').onclick=()=>review(true);
    $('#cardForgot').onclick=()=>review(false);
    $('#cardSkip').onclick=()=>{const i=due.findIndex(c=>c.id===card.id);cardQueueId=due[(i+1)%due.length]?.id||null;cardFlipped=false;render();};
  }
  const imp=$('#importMistakes');
  if(imp)imp.onclick=()=>{
    if(!isPremium())return toast('تحويل الغلطات إلى بطاقات من مزايا البريميوم.');
    let added=0;
    for(const q of importable){
      const sourceId='mistake-'+q.id;
      if(state.cards.some(c=>c.sourceId===sourceId))continue;
      state.cards.push(Core.normalizeCard({id:uid(),sourceId,front:q.text,
        back:q.options[q.answer]+' — '+q.explanation,subject:subjectLabel(q),dueDate:today()},0,today()));added++;
    }
    save();render();toast(added?`حُوّلت ${added} غلطة إلى بطاقات من غير تكرار.`:'غلطاتك محوّلة إلى بطاقات بالفعل.');
  };
  app.querySelectorAll('[data-edit-card]').forEach(b=>b.onclick=()=>{editingCardId=b.dataset.editCard;render();});
  app.querySelectorAll('[data-del-card]').forEach(b=>b.onclick=()=>{state.cards=state.cards.filter(c=>c.id!==b.dataset.delCard);if(editingCardId===b.dataset.delCard)editingCardId=null;save();render();});
  const cancel=$('#cancelCardEdit');if(cancel)cancel.onclick=()=>{editingCardId=null;render();};
  $('#cardForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);
    if(!String(f.get('front')||'').trim()||!String(f.get('back')||'').trim())return toast('اكتب سؤال البطاقة وإجابتها.');
    const candidate=Core.normalizeCard({...(editing||{}),id:editing?.id||uid(),front:f.get('front'),back:f.get('back'),subject:f.get('subject'),
      dueDate:editing?.dueDate||today()},0,today());
    if(editing)state.cards=state.cards.map(c=>c.id===editing.id?candidate:c);else state.cards.push(candidate);
    editingCardId=null;save();render();toast(editing?'تم تعديل البطاقة.':'أُضيفت البطاقة لمراجعة اليوم.');
  };
}

return {renderSmart,renderPrint,renderExams,renderGrades,renderCalendar,renderNotes,renderCards};
};
})();
