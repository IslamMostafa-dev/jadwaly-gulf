(function(){
'use strict';
const Core=window.JadwalyCore;
let QUESTIONS=window.JadwalyQuestions||[], TAHSILI=window.JadwalyTahsili||[];
let CURRICULUM=window.JadwalyCurriculum||null, GULF=window.JadwalyGulfExams||{meta:{},subjects:{},questions:[]};
const loadedDataScripts=new Set();
function loadDataScript(src){if(loadedDataScripts.has(src))return Promise.resolve();return new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=src;script.async=true;script.onload=()=>{loadedDataScripts.add(src);resolve();};script.onerror=()=>{script.remove();reject(new Error('تعذر تحميل بيانات التدريب. تحقق من الاتصال ثم أعد المحاولة.'));};document.head.appendChild(script);});}
async function ensureViewData(target){if(target==='qudrat'){await loadDataScript('data/questions.js');await loadDataScript('data/tahsili.js');await loadDataScript('data/gulf-exams.js');QUESTIONS=window.JadwalyQuestions||[];TAHSILI=window.JadwalyTahsili||[];GULF=window.JadwalyGulfExams||{meta:{},subjects:{},questions:[]};}}
const KEY='jadwaly-gulf-v1';
// محاكاة الدفع وتوليد الأكواد المحلي للتطوير المحلي فقط. أي نطاق منشور يعمل بوضع إنتاج:
// لا توليد أكواد داخل التطبيق العام، ولا تفعيل إلا بكود خادم/لوحة مالك أو دفع حقيقي لاحقًا.
const IS_LOCAL_DEV=['localhost','127.0.0.1','::1'].includes(location.hostname)||location.protocol==='file:';
const DEMO_MODE=IS_LOCAL_DEV&&new URLSearchParams(location.search).get('demo')!=='0';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function confirmAction(message,{title='تأكيد العملية',confirmText='تأكيد',cancelText='إلغاء',danger=false}={}){
  return new Promise(resolve=>{
    const dialog=document.createElement('dialog');
    dialog.className='confirm-dialog';
    const content=document.createElement('div');content.className='confirm-dialog__content';
    const heading=document.createElement('h2');heading.id='confirmDialogTitle';heading.textContent=title;
    const description=document.createElement('p');description.id='confirmDialogDescription';description.textContent=message;
    dialog.setAttribute('aria-labelledby',heading.id);
    dialog.setAttribute('aria-describedby',description.id);
    const form=document.createElement('form');form.method='dialog';
    const actions=document.createElement('div');actions.className='row confirm-dialog__actions';
    const cancel=document.createElement('button');cancel.type='submit';cancel.value='cancel';cancel.className='btn secondary';cancel.textContent=cancelText;
    const accept=document.createElement('button');accept.type='submit';accept.value='confirm';accept.className=danger?'btn danger':'btn gold';accept.textContent=confirmText;
    actions.append(cancel,accept);form.append(actions);content.append(heading,description,form);dialog.append(content);
    dialog.addEventListener('close',()=>{const accepted=dialog.returnValue==='confirm';dialog.remove();resolve(accepted);},{once:true});
    document.body.append(dialog);dialog.showModal();cancel.focus();
  });
}
const today=()=>Core.localDateKey(new Date());
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
let state=load();
const VIEWS=['home','lessons','tasks','focus','plan','more','smart','print','exams','grades','calendar','notes','qudrat','curriculum','cards','premium','settings','guide','prayer','library'];
let view=VIEWS.includes(location.hash.slice(1))?location.hash.slice(1):'home';
let training=null, simulation=null, timer=null, simTimer=null, prayerAttempted='', deferredInstall=null, notificationTimer=null;
let focus={mode:'focus',remaining:25*60,total:25*60,running:false,deadline:0,cycle:1,subject:''};
let focusHeading=false;

function defaults(){return {
  schemaVersion:4, profileName:'', countryId:null, cityByCountry:{}, theme:'light', preferences:Core.normalizePreferences({}), trialUsed:false,trialStartedAt:0,trialUntil:0,notificationLog:[], track:'scientific', examTab:'qudrat',
  curriculumGrade:'g10', curriculumTrack:'general', apiBase:'', account:null, apiToken:'', syncUpdatedAt:0,
  tasks:[],
  lessons:[],
  subjectPlan:[],
  focusHistory:[], focusMinutesTotal:0, focusSettings:{focusMinutes:25,breakMinutes:5,longBreakMinutes:15,cyclesBeforeLong:4,autoStartBreak:false},
  cards:[],
  cardIndex:0, cardFlipped:false, exams:[], grades:[], notes:[], smartSessions:[],
  smartSettings:{startDate:today(),durationDays:14,dayStart:'08:00',dayEnd:'22:00',sessionMinutes:25,breakMinutes:5,seed:1},
  printSettings:{period:'week',template:'color',date:today(),title:'جدول المذاكرة',phrase:'خطوة صغيرة كل يوم تصنع فرقًا كبيرًا.'},
  stats:{}, mistakes:[], trainingDay:today(), trainingCount:0, simulationsUsed:0,
  premiumUntil:0, codes:[], orders:[], focusSessions:0, prayerCache:null
};}
function normalizeApiBase(value){
  const raw=String(value||'').trim();if(!raw)return '';
  let url;try{url=new URL(raw);}catch(e){return null;}
  const local=['localhost','127.0.0.1','::1','[::1]'].includes(url.hostname);
  if(url.username||url.password||url.search||url.hash)return null;
  if(url.protocol!=='https:'&&!(local&&url.protocol==='http:'))return null;
  return (url.origin+url.pathname).replace(/\/+$/,'');
}
function apiOrigin(value){try{return new URL(value).origin;}catch(e){return '';}}
function sanitizePrayerCache(cache,countryId,cityId){
  if(!cache||typeof cache!=='object'||!cache.data||typeof cache.data!=='object')return null;
  if(cache.countryId!==countryId||cache.cityId!==cityId||!Core.parseDateKey(cache.date))return null;
  const d=cache.data,minutes={};
  for(const k of ['fajr','sunrise','dhuhr','asr','maghrib','isha']){
    const m=d.minutes?.[k];
    if(!Number.isFinite(m)||m<0||m>1439)return null;
    minutes[k]=Math.round(m);
  }
  if(!Core.PRAYER_METHODS.some(m=>m.id===d.methodId&&m.id!=='auto'))return null;
  if(!['standard','hanafi'].includes(d.asrSchool))return null;
  const data={minutes,methodId:d.methodId,asrSchool:d.asrSchool,
    methodName:String(d.methodName||'').slice(0,80),source:String(d.source||'').slice(0,80),
    city:String(d.city||'').slice(0,60),cityId,timezone:String(d.timezone||'').slice(0,60),
    accuracy:String(d.accuracy||'').slice(0,240)};
  for(const k of Object.keys(minutes))data[k]=Core.formatPrayerMinutes(minutes[k]);
  return {countryId,cityId,date:cache.date,data};
}
function normalizeState(input,imported=false){
  const base=defaults();const src=input&&typeof input==='object'?input:{};
  const merged=Object.assign(base,src);
  for(const k of ['tasks','lessons','cards','mistakes','codes','orders','subjectPlan','focusHistory','exams','grades','notes','smartSessions'])
    if(!Array.isArray(merged[k]))merged[k]=base[k]||[];
  if(!merged.stats||typeof merged.stats!=='object'||Array.isArray(merged.stats))merged.stats={};
  if(!merged.cityByCountry||typeof merged.cityByCountry!=='object'||Array.isArray(merged.cityByCountry))merged.cityByCountry={};
  const migrated=Core.migratePlannerState(merged);
  migrated.preferences=Core.normalizePreferences(migrated.preferences);
  if(!['light','night','sand'].includes(migrated.theme))migrated.theme='light';
  // تنقية الحقول الحساسة/الهيكلية عند التحميل والاستيراد مع الحفاظ على البيانات السليمة
  migrated.countryId=Core.COUNTRIES.some(c=>c.id===migrated.countryId)?migrated.countryId:null;
  const cities={};
  for(const c of Core.COUNTRIES){
    const cityId=migrated.cityByCountry?.[c.id];
    if(c.cities.some(ct=>ct.id===cityId))cities[c.id]=cityId;
  }
  migrated.cityByCountry=cities;
  migrated.track=['scientific','theoretical'].includes(migrated.track)?migrated.track:'scientific';
  migrated.examTab=['qudrat','tahsili','gulf'].includes(migrated.examTab)?migrated.examTab:'qudrat';
  if(migrated.countryId==='sa'&&migrated.examTab==='gulf')migrated.examTab='qudrat';
  const stats={};
  for(const [k,v] of Object.entries(migrated.stats||{})){
    if(!/^[a-z0-9:_-]{1,60}$/i.test(k)||!v||typeof v!=='object')continue;
    const total=Math.max(0,Math.min(100000,Math.round(+v.total)||0));
    const correct=Math.max(0,Math.min(total,Math.round(+v.correct)||0));
    if(total>0)stats[k]={correct,total};
  }
  migrated.stats=stats;
  const knownIds=new Set(QUESTIONS.concat(TAHSILI,GULF.questions).map(q=>q.id));
  const seenMistakes=new Set();
  migrated.mistakes=(migrated.mistakes||[]).filter(m=>m&&typeof m==='object'&&typeof m.id==='string'&&(!knownIds.size||knownIds.has(m.id))&&!seenMistakes.has(m.id)&&seenMistakes.add(m.id))
    .map(m=>({id:m.id,at:Number.isFinite(+m.at)?+m.at:0})).slice(0,500);
  migrated.orders=(migrated.orders||[]).filter(o=>o&&typeof o==='object'&&Core.PLANS[o.planId])
    .map(o=>({id:String(o.id||'').slice(0,80),planId:o.planId,price:String(o.price||'').slice(0,60),
      code:String(o.code||'').slice(0,80),at:Number.isFinite(+o.at)?+o.at:0,demo:!!o.demo})).slice(-50);
  migrated.codes=(migrated.codes||[]).filter(c=>c&&typeof c==='object'&&typeof c.code==='string'&&Core.PLANS[c.planId])
    .map(c=>({code:c.code.slice(0,80),countryId:Core.COUNTRIES.some(x=>x.id===c.countryId)?c.countryId:null,
      planId:c.planId,usesLeft:Math.max(0,Math.round(+c.usesLeft)||0),
      createdAt:Number.isFinite(+c.createdAt)?+c.createdAt:0,
      expiresAt:Number.isFinite(+c.expiresAt)?+c.expiresAt:0,source:String(c.source||'').slice(0,40)}));
  const rawApiBase=String(migrated.apiBase||'').trim();
  const cleanApiBase=normalizeApiBase(rawApiBase);
  migrated.apiBase=cleanApiBase||'';
  if(rawApiBase&&!cleanApiBase){migrated.apiToken='';migrated.account=null;migrated.syncUpdatedAt=0;}
  migrated.apiToken=typeof migrated.apiToken==='string'?migrated.apiToken.slice(0,500):'';
  migrated.account=(migrated.account&&typeof migrated.account==='object'&&typeof migrated.account.email==='string'&&migrated.account.email.includes('@'))
    ?{email:migrated.account.email.slice(0,160),emailVerified:!!migrated.account.emailVerified,
      name:String(migrated.account.name||'').slice(0,80),
      countryId:Core.COUNTRIES.some(c=>c.id===migrated.account.countryId)?migrated.account.countryId:null,
      premiumUntil:Number.isFinite(+migrated.account.premiumUntil)?+migrated.account.premiumUntil:0}
    :null;
  if(!migrated.apiToken)migrated.account=null;
  migrated.syncUpdatedAt=Number.isFinite(+migrated.syncUpdatedAt)?+migrated.syncUpdatedAt:0;
  if(imported){migrated.apiToken='';migrated.account=null;migrated.syncUpdatedAt=0;}
  migrated.premiumUntil=Math.max(0,Number.isFinite(+migrated.premiumUntil)?+migrated.premiumUntil:0);
  migrated.trainingCount=Math.max(0,Math.min(100000,Math.round(+migrated.trainingCount)||0));
  migrated.simulationsUsed=Math.max(0,Math.min(100000,Math.round(+migrated.simulationsUsed)||0));
  migrated.trainingDay=Core.parseDateKey(migrated.trainingDay)?migrated.trainingDay:today();
  const currentCity=migrated.countryId?Core.cityById(migrated.countryId,cities[migrated.countryId]).id:null;
  migrated.prayerCache=migrated.countryId?sanitizePrayerCache(migrated.prayerCache,migrated.countryId,currentCity):null;
  if(!DEMO_MODE){migrated.codes=[];migrated.orders=(migrated.orders||[]).filter(o=>!o.demo);}
  return migrated;
}
function load(){
  try{const raw=localStorage.getItem(KEY);if(raw)return normalizeState(JSON.parse(raw));}catch(e){}
  return normalizeState(defaults());
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){toast('تعذر الحفظ المحلي على هذا الجهاز.');}}
function country(){return Core.countryById(state.countryId||'sa');}
function city(){return Core.cityById(state.countryId||'sa',(state.cityByCountry||{})[state.countryId||'sa']);}
function effectiveTheme(){
  const mode=Core.normalizePreferences(state.preferences).appearance.mode;
  const dark=mode==='dark'||(mode==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);
  if(dark)return 'night';
  // الرملي ثيم بريميوم: بعد انتهاء الاشتراك يعود للفاتح الأساسي حتى التجديد
  if(state.theme==='sand'&&isPremium())return 'sand';
  return 'light';
}
function applyAppearance(){document.body.dataset.theme=effectiveTheme();applyCountryTheme();}
function applyCountryTheme(){
  const c=country(), pref=Core.normalizePreferences(state.preferences), t=pref.appearance.countryTheme?(c.theme||{}):{brand:'#0b6e5d',brand2:'#0a8a72',hero2:'#123f63',accent:'#c8a95b'};
  document.body.dataset.country=c.id;
  const root=document.documentElement.style;
  root.setProperty('--brand',t.brand||'#006c35'); root.setProperty('--brand2',t.brand2||'#0a8a4b');
  root.setProperty('--hero2',t.hero2||'#123f2a'); root.setProperty('--accent',t.accent||'#c8a95b');
  const meta=document.querySelector('#themeColor'); if(meta)meta.content=t.brand||'#006c35';
}
function updateOnlineStatus(){const el=$('#offlineAlert'); if(el)el.hidden=navigator.onLine;}
function isPremium(){return Core.premiumStatus(state).active;}
function toast(msg){const t=$('#toast');clearTimeout(t._h);t.hidden=false;t.textContent='';requestAnimationFrame(()=>{t.textContent=msg;});t._h=setTimeout(()=>t.hidden=true,Math.max(3500,Math.min(8000,msg.length*70)));}
function scrollTop(){window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'instant'});}
function fmtDate(ts){return new Intl.DateTimeFormat('ar',{dateStyle:'long'}).format(new Date(ts));}
function daysLabel(value){const n=Math.max(0,Math.floor(Number(value)||0));if(n===0)return 'اليوم';if(n===1)return 'يوم واحد';if(n===2)return 'يومان';if(n>=3&&n<=10)return n+' أيام';return n+' يومًا';}

function init(){
  applyAppearance(); updateOnlineStatus();
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',()=>{applyAppearance();});
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;if(view==='settings'||view==='guide')render();});
  window.addEventListener('appinstalled',()=>{deferredInstall=null;toast('تم تثبيت جدولي Plus.');render();});
  startNotificationScheduler();
  window.addEventListener('online',()=>{updateOnlineStatus();toast('عاد الاتصال.');});
  window.addEventListener('offline',updateOnlineStatus);
  if(location.hash!=='#'+view)history.replaceState(null,'','#'+view);
  renderGate(); updateHeader(); render();
  document.querySelectorAll('.bottom-nav button').forEach(b=>b.addEventListener('click',()=>goView(b.dataset.view)));
  window.addEventListener('hashchange',()=>{const next=location.hash.slice(1);if(next==='app'){history.replaceState(null,'','#'+view);return;}if(VIEWS.includes(next)&&next!==view){view=next;focusHeading=true;render();scrollTop();}else if(next&&!VIEWS.includes(next)){history.replaceState(null,'','#'+view);toast('هذا القسم غير موجود؛ بقيت في مكانك.');}});
  if('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(()=>{});
}
function renderGate(){
  const gate=$('#countryGate'); gate.hidden=!!state.countryId;
  $('#countryChoices').innerHTML=Core.COUNTRIES.map(c=>`<button type="button" data-country="${c.id}" style="--choice:${c.theme.brand};--choice2:${c.theme.hero2}"><span aria-hidden="true">${c.flag}</span>${c.name}<small>${c.theme.motif} ${c.theme.welcome}</small><small class="muted">${Core.priceLabel(c.id,'monthly')} / شهريًا</small></button>`).join('');
  gate.querySelectorAll('[data-country]').forEach(b=>{const preview=()=>{const old=state.countryId;state.countryId=b.dataset.country;applyCountryTheme();state.countryId=old;};b.onmouseenter=preview;b.onfocus=preview;b.onmouseleave=applyCountryTheme;b.onblur=applyCountryTheme;b.onclick=()=>{state.countryId=b.dataset.country;state.prayerCache=null;prayerAttempted='';
    if(state.countryId==='sa'&&state.examTab==='gulf')state.examTab='qudrat';save();gate.hidden=true;syncGate();applyCountryTheme();updateHeader();focusHeading=true;render();toast('تم اختيار '+country().name);};});
  syncGate();
  if(!gate.hidden){const first=gate.querySelector('[data-country]');if(first&&!gate.contains(document.activeElement))first.focus();}
}
function syncGate(){const open=!$('#countryGate').hidden;document.querySelectorAll('.topbar,#app,.bottom-nav,.skip-link').forEach(el=>{if('inert' in el)el.inert=open;});}
function updateHeader(){
  applyCountryTheme(); $('#countryLabel').textContent=state.countryId?`${country().flag} ${country().name} • ${city().name}`:'دول الخليج';
  $('#premiumBadge').hidden=!isPremium();
  const alert=$('#expiryAlert');
  if(isPremium()&&Core.shouldWarnExpiry(state.premiumUntil)){
    alert.hidden=false;alert.textContent=`تنبيه: ينتهي اشتراكك البريميوم خلال ${daysLabel(Core.daysLeft(state.premiumUntil))} (${fmtDate(state.premiumUntil)}).`;
  }else alert.hidden=true;
}
function focusKey(el){
  if(!el||el===document.body||!$('#app').contains(el))return null;
  if(el.id)return '#'+CSS.escape(el.id);
  const d=Object.keys(el.dataset||{})[0];
  return d?`[data-${d.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())}="${CSS.escape(el.dataset[d])}"]`:null;
}
function render(){
  updateHeader();
  document.querySelectorAll('.bottom-nav button').forEach(b=>{const on=b.dataset.view===view||(b.dataset.view==='more'&&['smart','print','exams','grades','calendar','notes','qudrat','curriculum','cards','premium','settings','guide','prayer','library'].includes(view));b.classList.toggle('active',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  const app=$('#app');
  if(!state.countryId){app.innerHTML='';return;}
  if(view==='qudrat'&&!window.JadwalyQuestions){app.innerHTML='<section class="card"><h1>جارٍ تحميل بنك الأسئلة…</h1><p class="muted" role="status">سيتم تحميل بيانات الاختبارات عند فتح هذا القسم فقط.</p></section>';ensureViewData(view).then(()=>render()).catch(err=>{app.innerHTML='<section class="card"><h1>تعذر فتح الاختبارات</h1><p class="muted" role="alert">'+esc(err.message)+'</p><button type="button" class="btn" id="retryExamData">إعادة المحاولة</button></section>';$('#retryExamData').onclick=()=>{loadedDataScripts.clear();render();};});return;}
  const ae=document.activeElement;
  const key=focusHeading?null:focusKey(ae);
  const focusText=!focusHeading&&!key&&app.contains(ae)?ae.textContent.trim():'';
  const hadFocus=!!key||!!focusText;
  ({home:Organizer.renderHome,lessons:Organizer.renderLessons,tasks:Organizer.renderTasks,plan:Organizer.renderPlan,more:Organizer.renderMore,smart:Half.renderSmart,print:Half.renderPrint,exams:Half.renderExams,grades:Half.renderGrades,calendar:Half.renderCalendar,notes:Half.renderNotes,qudrat:renderQudrat,curriculum:renderCurriculum,focus:renderFocus,cards:Half.renderCards,premium:renderPremium,settings:renderSettings,guide:Quarter.renderGuide,prayer:Quarter.renderPrayer,library:Quarter.renderLibrary}[view]||Organizer.renderHome)(app);
  bindCommon(app);renderFloatingZaghlool();
  if(focusHeading){focusHeading=false;const h=app.querySelector('h1');if(h){h.tabIndex=-1;h.focus({preventScroll:true});}}
  else if(hadFocus){const el=key?app.querySelector(key):[...app.querySelectorAll('button,summary')].find(x=>x.textContent.trim()===focusText);if(el)el.focus({preventScroll:true});
    else{const h=app.querySelector('h1,h2');if(h){h.tabIndex=-1;h.focus({preventScroll:true});}}}
}
function goView(next){if(!VIEWS.includes(next))next='home';view=next;if(location.hash!=='#'+next)history.pushState(null,'','#'+next);focusHeading=true;render();scrollTop();}
function bindCommon(app){
  app.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>goView(b.dataset.go));
}

const Organizer=(window.JadwalyOrganizerFactory||(()=>{const fallback=app=>{app.innerHTML='<section class="card"><h1>تعذر تحميل المنظم</h1><p class="muted">حدّث الصفحة أو تحقق من الاتصال ثم حاول مجددًا. بياناتك المحلية محفوظة.</p><button class="btn" onclick="location.reload()">إعادة التحميل</button></section>';};return{renderHome:fallback,renderLessons:fallback,renderTasks:fallback,renderPlan:fallback,renderMore:fallback};}))({
  Core,$,esc,today,uid,save,render,toast,country,city,prayerData,fetchPrayer,isPremium,fmtDate,nextPrayerInfo:()=>Quarter.nextPrayerInfo(),countdownLabel:m=>Quarter.countdownLabel(m),
  get state(){return state;},set state(v){state=v;},
  go:goView
});

const Half=(window.JadwalyHalfFactory||(()=>{const fallback=app=>{app.innerHTML='<section class="card"><h1>تعذر تحميل أقسام النصف</h1><p class="muted">حدّث الصفحة أو تحقق من الاتصال. بياناتك المحلية محفوظة.</p><button class="btn" onclick="location.reload()">إعادة التحميل</button></section>';};return{renderSmart:fallback,renderPrint:fallback,renderExams:fallback,renderGrades:fallback,renderCalendar:fallback,renderNotes:fallback,renderCards:fallback};}))({
  Core,$,esc,today,uid,save,render,toast,go:goView,isPremium,
  get state(){return state;},set state(v){state=v;},
  startFocusSession(subject,minutes){
    stopFocus();state.focusSettings.focusMinutes=Math.max(5,Math.min(120,Math.round(minutes)||25));
    focus={mode:'focus',remaining:state.focusSettings.focusMinutes*60,total:state.focusSettings.focusMinutes*60,running:false,deadline:0,cycle:focus.cycle||1,subject:subject||''};
    save();goView('focus');toast('جهّزنا جلسة تركيز '+esc(subject||'')+' لمدة '+state.focusSettings.focusMinutes+' دقيقة.');
  },
  allQuestions:()=>QUESTIONS.concat(TAHSILI,GULF.questions),
  subjectLabel:q=>q.exam==='tahsili'?'تحصيلي — '+Core.TAHSILI_SUBJECTS[q.subject].name:(q.type==='gulf-training'?(GULF.subjects[q.subject]?.name||q.subject):Core.SKILLS[q.skill].name)
});

const Quarter=(window.JadwalyQuarterFactory||(()=>{const fallback=app=>{app.innerHTML='<section class="card"><h1>تعذر تحميل أقسام الربع الثالث</h1><p class="muted">حدّث الصفحة أو تحقق من الاتصال. بياناتك المحلية محفوظة.</p><button class="btn" onclick="location.reload()">إعادة التحميل</button></section>';};return{renderGuide:fallback,renderPrayer:fallback,renderLibrary:fallback,prayerSettingsHtml:()=>'',bindPrayerSettings:()=>{},nextPrayerInfo:()=>({name:'الصلاة',time:'--:--',remainingMinutes:0}),countdownLabel:m=>m+' دقيقة',libraryItems:()=>[]};}))({
  Core,$,esc,today,uid,save,render,toast,country,city,prayerData,fetchPrayer,isPremium,fmtDate,go:goView,
  curriculum:CURRICULUM,gulf:GULF,tahsili:TAHSILI,questions:QUESTIONS,
  get state(){return state;},set state(v){state=v;},
  installState,requestInstall,requestNotifications
});
function installState(){return {installed:matchMedia('(display-mode: standalone)').matches||navigator.standalone===true,available:!!deferredInstall};}
async function requestInstall(){
  if(installState().installed)return toast('التطبيق مثبّت بالفعل.');
  if(!deferredInstall)return toast('افتح قائمة المتصفح واختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».');
  deferredInstall.prompt();const choice=await deferredInstall.userChoice.catch(()=>null);deferredInstall=null;
  toast(choice?.outcome==='accepted'?'بدأ تثبيت التطبيق.':'يمكنك التثبيت لاحقًا من قائمة المتصفح.');render();
}
async function requestNotifications(onlyPrayer=false){
  if(!('Notification' in window))return toast('هذا المتصفح لا يدعم إشعارات الويب.');
  const permission=await Notification.requestPermission().catch(()=>'denied');
  if(!onlyPrayer){
    const pref=Core.normalizePreferences(state.preferences);
    pref.notifications.enabled=permission==='granted';state.preferences=pref;save();
  }
  toast(permission==='granted'?(onlyPrayer?'تم تفعيل تذكير الصلاة أثناء فتح التطبيق.':'تم تفعيل إشعارات المتصفح أثناء فتح التطبيق.'):'لم يُمنح إذن الإشعارات؛ ستبقى التنبيهات داخل التطبيق فقط.');
  scheduleNotifications();render();return permission;
}
function notifyNow(title,body,tag,type){
  const pref=Core.normalizePreferences(state.preferences);
  const allowed=pref.notifications.enabled||(type==='prayer'&&pref.prayer.notify);
  if(!allowed||!('Notification' in window)||Notification.permission!=='granted')return false;
  try{new Notification(title,{body,tag,icon:'icons/icon-192.png'});return true;}catch(e){return false;}
}
function scheduleNotifications(){
  clearTimeout(notificationTimer);
  if(!state.countryId)return;
  const pref=Core.normalizePreferences(state.preferences);
  if(!pref.notifications.enabled&&!pref.prayer.notify)return;
  const tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1);
  const tomorrowPrayer=Core.prayerTimes(state.countryId,tomorrow,city().id,{method:pref.prayer.method,asr:pref.prayer.asr});
  const now=Date.now();
  const events=Core.notificationEvents(state,new Date(),prayerData(),tomorrowPrayer)
    .filter(e=>pref.notifications[e.type==='lesson'?'lessons':e.type==='task'?'tasks':e.type==='exam'?'exams':'prayer']||e.type==='prayer'&&pref.prayer.notify)
    .filter(e=>!(state.notificationLog||[]).includes(e.id));
  const due=events.filter(e=>e.at<=now&&e.eventAt>=now-10*60000);
  for(const e of due){if(notifyNow(e.title,e.body,e.id,e.type)){state.notificationLog=[...(state.notificationLog||[]),e.id].slice(-200);}}
  if(due.length)save();
  const next=events.find(e=>e.at>now);
  const delay=next?Math.min(60000,Math.max(1000,next.at-now)):60000;
  notificationTimer=setTimeout(scheduleNotifications,delay);
}
function startNotificationScheduler(){
  scheduleNotifications();
  setInterval(()=>{
    if(!state.countryId)return;
    const next=Quarter.nextPrayerInfo();
    document.querySelectorAll('[data-prayer-countdown]').forEach(el=>el.textContent=Quarter.countdownLabel(next.remainingMinutes));
    document.querySelectorAll('[data-prayer-next-name]').forEach(el=>el.textContent=next.name+(next.tomorrow?' غدًا':''));
    document.querySelectorAll('[data-prayer-next-time]').forEach(el=>el.textContent=next.time);
  },30000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleNotifications();});
}
function renderFloatingZaghlool(){
  let el=$('#floatingZaghlool');
  const pref=Core.normalizePreferences(state.preferences).zaghlool;
  if(!state.countryId||!pref.show||pref.position!=='floating'){if(el)el.remove();return;}
  if(!el){el=document.createElement('button');el.id='floatingZaghlool';el.type='button';el.className='floating-zaghlool';document.body.appendChild(el);}
  el.setAttribute('aria-label','زغلول رفيق المذاكرة — فتح الدليل');
  el.innerHTML='<span aria-hidden="true">🐻</span>'+(pref.messages?'<small>زغلول معك</small>':'');
  el.onclick=()=>goView('guide');
}

/* الصلاة */
function prayerData(){
  const c=state.prayerCache,pref=Core.normalizePreferences(state.preferences).prayer;
  const method=Core.prayerMethod(state.countryId,pref.method);
  if(c&&c.countryId===state.countryId&&c.cityId===city().id&&c.date===today()&&c.data.methodId===method.id&&c.data.asrSchool===pref.asr)return c.data;
  return Core.prayerTimes(state.countryId,new Date(),city().id,{method:pref.method,asr:pref.asr});
}
async function fetchPrayer(force=false){
  const c=country(), ct=city(), pref=Core.normalizePreferences(state.preferences).prayer, method=Core.prayerMethod(state.countryId,pref.method);
  const key=[state.countryId,ct.id,today(),method.id,pref.asr].join('|');
  if(!force&&prayerAttempted===key)return false; prayerAttempted=key;
  if(!navigator.onLine)return false;
  try{
    const url=`https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(ct.cityEn)}&country=${encodeURIComponent(c.countryEn)}&method=${method.aladhan}&school=${pref.asr==='hanafi'?1:0}`;
    const ctl=new AbortController(); const to=setTimeout(()=>ctl.abort(),6000);
    const res=await fetch(url,{signal:ctl.signal}); clearTimeout(to);
    if(!res.ok)throw new Error('bad response');
    const json=await res.json(); const t=json.data.timings;
    const minutes={fajr:t.Fajr,sunrise:t.Sunrise,dhuhr:t.Dhuhr,asr:t.Asr,maghrib:t.Maghrib,isha:t.Isha};
    for(const k of Object.keys(minutes)){const m=/^(\d{1,2}):(\d{2})/.exec(String(minutes[k]||''));minutes[k]=m?Number(m[1])*60+Number(m[2]):null;}
    const data={minutes,source:'Aladhan عند الاتصال',city:ct.name,cityId:ct.id,timezone:c.timezone,methodId:method.id,methodName:method.name,asrSchool:pref.asr,
      accuracy:'مواقيت من Aladhan بالطريقة والمذهب المختارين؛ قد تختلف عن تقويم المسجد المحلي بدقائق.'};
    for(const k of Object.keys(minutes))data[k]=Core.formatPrayerMinutes(minutes[k]);
    state.prayerCache={countryId:state.countryId,cityId:ct.id,date:today(),data};save();
    if(view==='home'||view==='prayer')render();scheduleNotifications();
    return true;
  }catch(e){return false;/* يبقى الحساب المحلي التقريبي */}
}
/* القدرات */
function availableQuestions(skill){
  return QUESTIONS.filter(q=>(!skill||q.skill===skill)&&(state.track!=='theoretical'||q.skill!=='algebra'));
}
function recordAnswer(q,correct){
  const key=q.type==='gulf-training'?`gulf:${q.country}:${q.subject}`:q.skill;
  state.stats[key]=state.stats[key]||{correct:0,total:0};
  state.stats[key].total++; if(correct)state.stats[key].correct++;
  if(!correct && !state.mistakes.some(m=>m.id===q.id))state.mistakes.unshift({id:q.id,at:Date.now()});
  if(correct)state.mistakes=state.mistakes.filter(m=>m.id!==q.id);
  save();
}
function presentQuestion(q,seed){
  const order=Core.seededShuffle(q.options.map((_,i)=>i),(seed||1)+[...String(q.id)].reduce((a,c)=>a+c.charCodeAt(0)*31,0));
  return {...q,options:order.map(i=>q.options[i]),answer:order.indexOf(q.answer)};
}
function presentPool(pool,seed){return pool.map(q=>presentQuestion(q,seed));}
function questionHtml(q,selected,checked){
  return `<p class="question">${esc(q.text)}</p><div class="options">${q.options.map((o,i)=>{
    let cls='option'; if(selected===i)cls+=' selected'; if(checked&&i===q.answer)cls+=' correct'; if(checked&&selected===i&&i!==q.answer)cls+=' wrong';
    const note=checked&&i===q.answer?'<span class="sr-only"> (الإجابة الصحيحة)</span>':(checked&&selected===i?'<span class="sr-only"> (إجابتك، غير صحيحة)</span>':'');
    return `<button type="button" class="${cls}" data-option="${i}" aria-pressed="${selected===i}" ${checked?'disabled':''}>${'أبجد'[i]}. ${esc(o)}${note}</button>`;
  }).join('')}</div>`;
}
function renderQudrat(app){
  if(simulation)return renderSimulation(app);
  if(training)return renderTraining(app);
  const counts=Core.simulationCounts(state.track);
  const examTab=(state.countryId==='sa'&&state.examTab==='gulf')?'qudrat':state.examTab;
  app.innerHTML=`
  <section class="hero country-hero"><div class="hero-motif" aria-hidden="true">${country().theme.motif}</div><h1>🎯 الاختبارات — ${country().name}</h1><p>بنك بداية أصلي على نمط قياس: ${QUESTIONS.length} سؤالًا (${QUESTIONS.filter(q=>q.type==='verbal').length} لفظي و${QUESTIONS.filter(q=>q.type==='quant').length} كمي). المحتوى قابل للتوسع، وليس بنكًا نهائيًا بعد.</p></section>
  <div class="tabs" role="group" aria-label="نوع التدريب">
    <button type="button" class="btn ${examTab==='qudrat'?'':'secondary'}" data-exam-tab="qudrat" aria-pressed="${examTab==='qudrat'}">🎯 قدرات سعودي</button>
    <button type="button" class="btn ${examTab==='tahsili'?'':'secondary'}" data-exam-tab="tahsili" aria-pressed="${examTab==='tahsili'}">📘 تحصيلي سعودي</button>
    ${state.countryId!=='sa'?`<button type="button" class="btn ${examTab==='gulf'?'':'secondary'}" data-exam-tab="gulf" aria-pressed="${examTab==='gulf'}">${country().flag} تدريب ${country().name}</button>`:''}
    <button class="btn secondary" data-go="curriculum">🎓 منهج الثانوية</button>
  </div>
  ${examTab==='tahsili'?tahsiliHtml():''}
  ${examTab==='gulf'&&state.countryId!=='sa'?gulfHtml():''}
  <div class="grid">
    <section class="card"><h2>اختر المسار</h2>
      <div class="row"><button type="button" class="btn ${state.track==='scientific'?'':'secondary'}" data-track="scientific" aria-pressed="${state.track==='scientific'}">علمي — 55% لفظي / 45% كمي</button>
      <button type="button" class="btn ${state.track==='theoretical'?'':'secondary'}" data-track="theoretical" aria-pressed="${state.track==='theoretical'}">نظري — 75% لفظي / 25% كمي</button></div>
      <p class="muted">المسار النظري يستبعد الجبر. المحاكاة: 120 سؤالًا (${counts.verbal} لفظي + ${counts.quant} كمي)، 5 أقسام × 24، و25 دقيقة لكل قسم، ولا رجوع لقسم منتهٍ.</p>
      <button class="btn gold" id="startSim">بدء محاكاة كاملة</button>
      ${!isPremium()?`<p class="muted small">المجاني: محاكاة واحدة. استخدمت ${state.simulationsUsed}.</p>`:''}</section>

    <section class="card"><h2>تدريب بالمهارة</h2>
      <label class="field">المهارة<select class="input" id="skillSelect"><option value="">كل المهارات</option>
      ${Object.entries(Core.SKILLS).filter(([id,s])=>state.track!=='theoretical'||id!=='algebra').map(([id,s])=>`<option value="${id}">${s.name} (${availableQuestions(id).length})</option>`).join('')}</select></label>
      <button class="btn" id="startTraining">بدء التدريب</button>
      <p class="muted small">${isPremium()?'تدريب غير محدود مع الشرح.':`المجاني: 10 أسئلة يوميًا. أجبت اليوم عن ${state.trainingDay===today()?state.trainingCount:0}. الشرح الكامل للبريميوم.`}</p></section>

    <section class="card ${isPremium()?'':'locked'}"><h2>📉 تقدم المهارات</h2>
      ${isPremium()?progressHtml():'<p class="muted">منحنى التقدم لكل مهارة متاح في البريميوم.</p><button class="btn gold" data-go="premium">تفعيل البريميوم</button>'}</section>

    <section class="card ${isPremium()?'':'locked'}"><h2>❌ غلطاتي (${state.mistakes.length})</h2>
      ${isPremium()?(state.mistakes.length?state.mistakes.slice(0,10).map(m=>{const q=QUESTIONS.concat(TAHSILI,GULF.questions).find(x=>x.id===m.id);return q?`<div class="task"><div><strong>${q.exam==='tahsili'?'تحصيلي — '+Core.TAHSILI_SUBJECTS[q.subject].name:(q.type==='gulf-training'?(GULF.subjects[q.subject]?.name||q.subject)+' • '+esc(q.topic):Core.SKILLS[q.skill].name)}</strong><div>${esc(q.text)}</div><div class="muted">الإجابة: ${esc(q.options[q.answer])} — ${esc(q.explanation)}</div></div></div>`:'';}).join(''):'<p class="muted">لا أخطاء محفوظة. أحسنت!</p>'):'<p class="muted">حفظ الغلطات ومراجعتها دائمًا من مزايا البريميوم.</p><button class="btn gold" data-go="premium">عرض البريميوم</button>'}</section>

    <section class="card"><h2>🤖 مساعد الشرح</h2>
      ${isPremium()?`<form id="assistantForm"><label class="field">اسأل عن مهارة أو طريقة حل<input class="input" id="assistantInput" autocomplete="off" placeholder="مثال: كيف أحل التناظر؟"></label><button class="btn" id="askAssistant">اشرح لي</button></form><p id="assistantOut" class="muted" role="status"></p>`:'<p class="muted">مساعد الشرح متاح في البريميوم.</p><button class="btn gold" data-go="premium">تفعيل البريميوم</button>'}</section>

    <section class="card"><h2>منهج الثانوية وبقية الدول</h2><p class="muted">هيكل منهج الثانوية السعودي جاهز بالصفوف والمسارات، ولكل دولة خليجية أخرى تدريب بداية بهيكل موحد. المحتوى يحتاج مراجعة منهجية محلية قبل الإطلاق التجاري.</p><button class="btn secondary" data-go="curriculum">فتح منهج الثانوية السعودي</button></section>
  </div>`;
  app.querySelectorAll('[data-track]').forEach(b=>b.onclick=()=>{state.track=b.dataset.track;save();render();});
  app.querySelectorAll('[data-exam-tab]').forEach(b=>b.onclick=()=>{state.examTab=b.dataset.examTab;save();render();});
  const startTahsili=$('#startTahsili'); if(startTahsili)startTahsili.onclick=()=>{
    if(state.trainingDay!==today()){state.trainingDay=today();state.trainingCount=0;}
    if(!isPremium()&&state.trainingCount>=10)return toast('وصلت لحد التدريب المجاني اليومي المشترك بين القدرات والتحصيلي.');
    const subject=$('#tahsiliSubject').value;
    const pool=Core.seededShuffle(TAHSILI.filter(q=>!subject||q.subject===subject),Date.now());
    training={kind:'tahsili',pool:presentPool(pool,Date.now()),index:0,selected:null,checked:false,correct:0};render();
  };
  const startGulf=$('#startGulf'); if(startGulf)startGulf.onclick=()=>{
    if(state.trainingDay!==today()){state.trainingDay=today();state.trainingCount=0;}
    if(!isPremium()&&state.trainingCount>=10)return toast('وصلت لحد التدريب المجاني اليومي المشترك.');
    const subject=$('#gulfSubject').value;
    const pool=Core.seededShuffle(GULF.questions.filter(q=>q.country===state.countryId&&(!subject||q.subject===subject)),Date.now());
    training={kind:'gulf',pool:presentPool(pool,Date.now()),index:0,selected:null,checked:false,correct:0};render();
  };
  $('#startTraining').onclick=()=>{
    if(state.trainingDay!==today()){state.trainingDay=today();state.trainingCount=0;}
    if(!isPremium()&&state.trainingCount>=10)return toast('وصلت لحد التدريب المجاني اليومي.');
    const skill=$('#skillSelect').value; const pool=Core.seededShuffle(availableQuestions(skill),Date.now());
    training={kind:'qudrat',pool:presentPool(pool,Date.now()),index:0,selected:null,checked:false,correct:0};render();
  };
  $('#startSim').onclick=async()=>{
    if(!isPremium()&&state.simulationsUsed>=1)return toast('استخدمت المحاكاة المجانية. البريميوم يفتح محاكيات غير محدودة.');
    if(!await confirmAction(isPremium()?'بدء محاكاة كاملة: 120 سؤالًا في 5 أقسام، 25 دقيقة لكل قسم، ولا رجوع لقسم منتهٍ. هل تبدأ الآن؟':'بدء المحاكاة المجانية الوحيدة: 120 سؤالًا في 5 أقسام. ستُحتسب مستخدمة فور البدء حتى لو توقفت. هل تبدأ الآن؟',{title:'بدء المحاكاة',confirmText:'ابدأ المحاكاة'}))return;
    try{
      const simSeed=Date.now(),built0=Core.buildSimulation(QUESTIONS,state.track,simSeed),built={...built0,sections:built0.sections.map(sec=>presentPool(sec,simSeed))};
      simulation={...built,section:0,index:0,answers:{},finished:false,deadline:Date.now()+25*60000};
      state.simulationsUsed++;save();startSimTimer();render();
    }catch(e){toast(e.message);}
  };
  const assistantForm=$('#assistantForm');
  if(assistantForm)assistantForm.onsubmit=e=>{e.preventDefault();
    const q=$('#assistantInput').value.trim();
    $('#assistantOut').textContent=q?assistantReply(q):'اكتب سؤالك أولًا، مثل: كيف أحل التناظر؟';
  };
}
function tahsiliHtml(){
  const bySubject=Object.entries(Core.TAHSILI_SUBJECTS).map(([id,s])=>`${s.icon} ${s.name}: ${TAHSILI.filter(q=>q.subject===id).length}`).join(' • ');
  return `<section class="card" style="margin-top:14px"><h2>📘 التحصيلي — السعودية</h2>
  <p class="muted">بنك بداية أصلي: ${TAHSILI.length} سؤالًا بشرح (${bySubject}). هذا بداية قابلة للتوسع، وليس تغطية كاملة لمنهج الثانوية بعد.</p>
  <label class="field">المادة<select class="input" id="tahsiliSubject"><option value="">كل المواد</option>
  ${Object.entries(Core.TAHSILI_SUBJECTS).map(([id,s])=>`<option value="${id}">${s.icon} ${s.name} (${TAHSILI.filter(q=>q.subject===id).length})</option>`).join('')}</select></label>
  <button class="btn" id="startTahsili">بدء تدريب التحصيلي</button>
  <p class="muted small">${isPremium()?'تدريب غير محدود مع شرح كل إجابة وغلطاتي وتقدم المواد.':`المجاني: 10 أسئلة تدريب يوميًا مشتركة مع القدرات. أجبت اليوم عن ${state.trainingDay===today()?state.trainingCount:0}. الشرح الكامل وغلطاتي للبريميوم.`}</p>
  <p class="muted small">هيكل البيانات منفصل حسب الدولة والامتحان والمادة والموضوع، فيمكن إضافة منهج الثانوية وبقية دول الخليج دون إعادة بناء.</p>
  ${isPremium()?`<h3>تقدم مواد التحصيلي</h3>${Object.entries(Core.TAHSILI_SUBJECTS).map(([id,sub])=>{const st=state.stats[id]||{correct:0,total:0};const pct=st.total?Math.round(st.correct/st.total*100):0;return `<div style="margin:10px 0"><div class="row spread"><strong>${sub.icon} ${sub.name}</strong><span>${st.correct}/${st.total} • ${pct}%</span></div><div class="progress" aria-hidden="true"><i style="width:${pct}%"></i></div></div>`;}).join('')}
  <h3>غلطاتي في التحصيلي (${state.mistakes.filter(m=>TAHSILI.some(q=>q.id===m.id)).length})</h3>
  ${state.mistakes.filter(m=>TAHSILI.some(q=>q.id===m.id)).slice(0,10).map(m=>{const q=TAHSILI.find(x=>x.id===m.id);return `<div class="task"><div><strong>${Core.TAHSILI_SUBJECTS[q.subject].name} • ${esc(q.topic)}</strong><div>${esc(q.text)}</div><div class="muted">الإجابة: ${esc(q.options[q.answer])} — ${esc(q.explanation)}</div></div></div>`;}).join('')||'<p class="muted">لا أخطاء تحصيلي محفوظة بعد.</p>'}`:''}
  </section>`;
}
function progressHtml(){
  const rows=Object.entries(Core.SKILLS).concat(Object.entries(Core.TAHSILI_SUBJECTS).map(([id,s])=>[id,{name:'تحصيلي — '+s.name}])).map(([id,s])=>{const st=state.stats[id]||{correct:0,total:0};const pct=st.total?Math.round(st.correct/st.total*100):0;
    return `<div style="margin:12px 0"><div class="row spread"><strong>${s.name}</strong><span>${st.correct}/${st.total} • ${pct}%</span></div><div class="progress" aria-hidden="true"><i style="width:${pct}%"></i></div></div>`;}).join('');
  return rows;
}
function assistantReply(q){
  q=String(q||'');
  if(q.includes('تناظر'))return 'في التناظر: حدد العلاقة بين الكلمتين بجملة قصيرة، ثم طبّق الجملة نفسها على الخيارات واحذف ما لا يطابق الاتجاه.';
  if(q.includes('مقروء')||q.includes('نص'))return 'في استيعاب المقروء: اقرأ السؤال أولًا، حدد موضع المعلومة في النص، واختر ما يقوله النص لا ما تعرفه من خارجه.';
  if(q.includes('هندسة')||q.includes('مساحة'))return 'في الهندسة: ارسم الشكل، اكتب القانون، عوّض بالأرقام، وانتبه لوحدات المساحة والمحيط.';
  if(q.includes('نسب')||q.includes('مئو'))return 'في النسب: حوّل النسبة إلى كسر من 100، ثم اضرب في العدد الكلي واقسم على 100.';
  if(q.includes('وقت')||q.includes('محاكاة'))return 'في المحاكاة: لا تعلق بسؤال واحد؛ علّم عليه داخل القسم وعد إليه قبل انتهاء 25 دقيقة، لأنك لن ترجع لقسم منتهٍ.';
  return 'ابدأ بتحديد نوع السؤال والمهارة، واستبعد خيارين واضحي الخطأ، ثم قارن بين الباقيين بسبب واحد محدد. جرّب كلمات مثل: تناظر، مقروء، هندسة، نسب، محاكاة.';
}
function renderTraining(app){
  const q=training.pool[training.index];
  if(!q){if(!training.pool.length){app.innerHTML=`<section class="card"><h1>لا أسئلة متاحة</h1><p class="muted">لا توجد أسئلة في هذا الاختيار بعد. جرّب مادة أو مهارة أخرى.</p><button class="btn" id="exitTraining">عودة للاختبارات</button></section>`;$('#exitTraining').onclick=()=>{training=null;render();};return;}
    app.innerHTML=`<section class="card"><h1>انتهى التدريب</h1><p>نتيجتك في هذه الجولة: ${training.correct} إجابة صحيحة.</p><button class="btn" id="exitTraining">عودة للاختبارات</button></section>`;
    $('#exitTraining').onclick=()=>{training=null;render();};return;}
  app.innerHTML=`<section class="card"><h1 class="sr-only">سؤال تدريبي</h1><div class="row spread"><span class="pill">${q.exam==='tahsili'?Core.TAHSILI_SUBJECTS[q.subject].name+' • '+esc(q.topic):(q.type==='gulf-training'?(GULF.subjects[q.subject]?.name||q.subject)+' • '+esc(q.topic):Core.SKILLS[q.skill].name)}</span><span class="muted">سؤال ${training.index+1} من ${training.pool.length}</span></div>
  ${questionHtml(q,training.selected,training.checked)}
  <div id="feedback" style="margin-top:14px">${training.checked?feedbackHtml(q,training.selected):''}</div>
  <div class="row" style="margin-top:16px">
    ${training.checked?'<button class="btn" id="nextQ">السؤال التالي</button>':'<button class="btn" id="checkQ">تحقق</button>'}
    <button class="btn secondary" id="exitTraining">إنهاء التدريب</button></div></section>`;
  app.querySelectorAll('[data-option]').forEach(b=>b.onclick=()=>{training.selected=Number(b.dataset.option);render();document.querySelector(`[data-option="${training.selected}"]`)?.focus({preventScroll:true});});
  const check=$('#checkQ'); if(check)check.onclick=()=>{
    if(training.selected==null)return toast('اختر إجابة أولًا.');
    if(state.trainingDay!==today()){state.trainingDay=today();state.trainingCount=0;}
    if(!isPremium()&&state.trainingCount>=10)return toast('وصلت لحد التدريب المجاني اليومي.');
    training.checked=true; const ok=training.selected===q.answer; if(ok)training.correct++;
    state.trainingCount++; recordAnswer(q,ok); render();$('#nextQ')?.focus({preventScroll:true});
  };
  const next=$('#nextQ'); if(next)next.onclick=()=>{
    if(!isPremium()&&state.trainingCount>=10){training=null;toast('انتهى حد التدريب المجاني اليومي.');render();return;}
    training.index++;training.selected=null;training.checked=false;render();
    (document.querySelector('[data-option="0"]')||$('#exitTraining'))?.focus({preventScroll:true});
  };
  $('#exitTraining').onclick=()=>{training=null;render();};
}
function feedbackHtml(q,selected){
  const ok=selected===q.answer;
  return `<div class="alert feedback ${ok?'ok':'bad'}" role="status"><strong>${ok?'إجابة صحيحة ✓':'إجابة غير صحيحة'}</strong><br>الإجابة الصحيحة: ${esc(q.options[q.answer])}${isPremium()?`<br>${esc(q.explanation)}`:'<br><span class="muted">الشرح التفصيلي متاح في البريميوم.</span>'}</div>`;
}
function startSimTimer(){
  clearInterval(simTimer);
  simTimer=setInterval(()=>{
    if(!simulation||simulation.finished){clearInterval(simTimer);return;}
    if(Date.now()>=simulation.deadline){advanceSection(true);}
    else if(view==='qudrat'){const el=$('#simClock'); if(el)el.textContent=clockText(simulation.deadline-Date.now());}
  },500);
}
function clockText(ms){const s=Math.max(0,Math.ceil(ms/1000));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');}
function advanceSection(auto){
  if(!simulation)return;
  if(simulation.section>=4){finishSimulation();}
  else{simulation.section++;simulation.index=0;simulation.deadline=Date.now()+25*60000;if(auto)toast('انتهى وقت القسم، وانتقلت للقسم التالي.');}
  if(view==='qudrat')render();
}
function finishSimulation(){
  simulation.finished=true;clearInterval(simTimer);
  simulation.result=simulation.sections.flat().map(q=>({q,selected:simulation.answers[q.id],correct:simulation.answers[q.id]===q.answer}));
  simulation.result.forEach(r=>{if(r.selected!=null)recordAnswer(r.q,r.correct);});
}
function renderSimulation(app){
  if(simulation.finished){
    const score=simulation.result.filter(r=>r.correct).length;
    const bySkill={}; simulation.result.forEach(r=>{bySkill[r.q.skill]=bySkill[r.q.skill]||{c:0,t:0};bySkill[r.q.skill].t++;if(r.correct)bySkill[r.q.skill].c++;});
    app.innerHTML=`<section class="card"><h1>نتيجة المحاكاة</h1><p class="price">${score} / 120</p>
    ${Object.entries(bySkill).map(([id,s])=>`<div class="row spread"><span>${Core.SKILLS[id].name}</span><strong>${s.c}/${s.t}</strong></div><div class="progress" aria-hidden="true"><i style="width:${Math.round(s.c/s.t*100)}%"></i></div>`).join('')}
    ${isPremium()?'<h2>مراجعة الأخطاء</h2>'+simulation.result.filter(r=>!r.correct).slice(0,15).map(r=>`<div class="task"><div><strong>${esc(r.q.text)}</strong><div class="muted">الصحيحة: ${esc(r.q.options[r.q.answer])} — ${esc(r.q.explanation)}</div></div></div>`).join(''):'<p class="muted">مراجعة شرح الأخطاء متاحة في البريميوم.</p>'}
    <button class="btn" id="exitSim">عودة للقدرات</button></section>`;
    $('#exitSim').onclick=()=>{simulation=null;render();};return;
  }
  const section=simulation.sections[simulation.section]; const q=section[simulation.index];
  const answered=section.filter(x=>simulation.answers[x.id]!=null).length;
  app.innerHTML=`<section class="card"><h1 class="sr-only">محاكاة القدرات</h1><div class="row spread"><span class="pill">القسم ${simulation.section+1} من 5</span><strong id="simClock" dir="ltr" role="timer" aria-label="الوقت المتبقي في القسم">${clockText(simulation.deadline-Date.now())}</strong><span class="muted">أجبت ${answered}/24</span></div>
  <div class="progress" aria-hidden="true" style="margin:12px 0"><i style="width:${answered/24*100}%"></i></div>
  <p class="muted small">سؤال ${simulation.index+1} من 24 • ${Core.SKILLS[q.skill].name}. يمكنك التنقل داخل هذا القسم فقط؛ بعد إنهائه لا يمكن الرجوع إليه.</p>
  ${questionHtml(q,simulation.answers[q.id]??null,false)}
  <div class="row spread" style="margin-top:16px"><button class="btn secondary" id="prevSim" ${simulation.index===0?'disabled':''}>السابق</button>
  <button class="btn secondary" id="nextSim" ${simulation.index===23?'disabled':''}>التالي</button>
  <button class="btn gold" id="submitSection">${simulation.section===4?'إنهاء المحاكاة':'إنهاء القسم والانتقال'}</button></div></section>`;
  app.querySelectorAll('[data-option]').forEach(b=>b.onclick=()=>{simulation.answers[q.id]=Number(b.dataset.option);render();document.querySelector(`[data-option="${simulation.answers[q.id]}"]`)?.focus({preventScroll:true});});
  $('#prevSim').onclick=()=>{simulation.index--;render();document.querySelector('[data-option="0"]')?.focus({preventScroll:true});};
  $('#nextSim').onclick=()=>{simulation.index++;render();document.querySelector('[data-option="0"]')?.focus({preventScroll:true});};
  $('#submitSection').onclick=async()=>{if(await confirmAction('بعد إنهاء القسم لن تستطيع الرجوع إليه. هل أنت متأكد؟',{title:'إنهاء القسم',confirmText:'إنهاء القسم'}))advanceSection(false);};
}


function gulfHtml(){
  const meta=GULF.meta[state.countryId]||{examName:'تدريب '+country().name,note:''};
  const pool=GULF.questions.filter(q=>q.country===state.countryId);
  return `<section class="card" style="margin-top:14px"><h2>${country().flag} ${esc(meta.examName)}</h2>
  <p class="muted">بنك بداية أصلي: ${pool.length} سؤالًا بشرح، مصنفًا بالمادة والموضوع بهيكل موحد (دولة/امتحان/مادة/موضوع).</p>
  <p class="alert" style="margin:10px 0">${esc(meta.note)} لا يدّعي هذا المحتوى مطابقة منهج رسمي أو اختبار قبول بعينه.</p>
  <label class="field">المادة<select class="input" id="gulfSubject"><option value="">كل المواد</option>
  ${Object.entries(GULF.subjects).map(([id,sub])=>`<option value="${id}">${sub.icon} ${sub.name} (${pool.filter(q=>q.subject===id).length})</option>`).join('')}</select></label>
  <button class="btn" id="startGulf">بدء تدريب ${country().name}</button>
  <p class="muted small">${isPremium()?'تدريب غير محدود مع شرح كل إجابة.':`المجاني: 10 أسئلة تدريب يوميًا مشتركة. أجبت اليوم عن ${state.trainingDay===today()?state.trainingCount:0}. الشرح الكامل للبريميوم.`}</p></section>`;
}

/* منهج الثانوية السعودي */
function renderCurriculum(app){
  if(state.countryId!=='sa'){
    const info=window.JadwalyGulfCurriculum?.[state.countryId];
    if(!info){app.innerHTML='<section class="card"><h1>مناهج دولتك</h1><p class="muted">تعذر تحميل بيانات المراجع. حدّث الصفحة وحاول مجددًا.</p></section>';return;}
    app.innerHTML=`
      <section class="hero country-hero compact-curriculum-hero">
        <div class="hero-motif" aria-hidden="true">🎓</div>
        <p class="eyebrow">المسار التعليمي الرسمي</p>
        <h1>مناهج ${esc(info.title)}</h1>
        <p>${esc(info.stage)}</p>
      </section>
      <section class="card curriculum-summary">
        <h2>ملخص النظام الدراسي</h2>
        <p>${esc(info.summary)}</p>
        <p class="muted small">مهم: تختلف المواد حسب الصف والمدرسة ونوع التعليم. هذه الصفحة لا تستبدل الخطة الدراسية المعتمدة من مدرستك.</p>
      </section>
      <section class="card">
        <div class="row spread"><h2>المصادر الرسمية</h2><span class="pill">${info.sources.length} مراجع</span></div>
        <div class="curriculum-source-list">
          ${info.sources.map((item,i)=>`<a class="curriculum-source" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer"><span class="curriculum-source-index">${i+1}</span><span class="grow"><strong>${esc(item.label)}</strong><small>فتح المصدر الحكومي الرسمي</small></span><span aria-hidden="true">↗</span></a>`).join('')}
        </div>
      </section>
      <section class="card">
        <h2>حوّل موادك إلى خطة مذاكرة</h2>
        <p class="muted small">أضف موادك كما تظهر في جدول مدرستك؛ ستظهر في خطة المواد والمنظّم الذكي والتقويم.</p>
        <button type="button" class="btn" data-go="plan">فتح خطة المواد</button>
        <button type="button" class="btn secondary" data-go="lessons">إضافة مواعيد الدروس</button>
      </section>`;
    return;
  }
  if(!CURRICULUM||!CURRICULUM.grades?.length){app.innerHTML='<section class="card"><h1>منهج الثانوية</h1><p class="muted">بيانات المنهج غير متاحة الآن. أعد فتح التطبيق أو تحقق من الاتصال ثم حاول مجددًا.</p><button class="btn" data-go="qudrat">عودة للاختبارات</button></section>';return;}
  const grade=CURRICULUM.grades.find(g=>g.id===state.curriculumGrade)||CURRICULUM.grades[0];
  const track=grade.tracks.find(t=>t.id===state.curriculumTrack)||grade.tracks[0];
  app.innerHTML=`
  <section class="hero country-hero"><div class="hero-motif" aria-hidden="true">🎓</div><h1>🎓 منهج الثانوية — السعودية</h1>
  <p>${esc(CURRICULUM.note)}</p></section>
  <section class="card" style="margin-top:14px"><div class="row">
    <label class="field" style="flex:1">الصف<select class="input" id="currGrade">${CURRICULUM.grades.map(g=>`<option value="${g.id}" ${g.id===grade.id?'selected':''}>${g.name}</option>`).join('')}</select></label>
    <label class="field" style="flex:1">المسار<select class="input" id="currTrack">${grade.tracks.map(t=>`<option value="${t.id}" ${t.id===track.id?'selected':''}>${t.name}</option>`).join('')}</select></label>
  </div>
  <p class="muted">${grade.name} • ${track.name} • ${track.subjects.length} مواد. زر «إضافة خطة المادة» يضيف مهام الدروس وبطاقاتها إلى المنظم والبطاقات دون تكرار.</p></section>
  <div class="grid">
  ${track.subjects.map(sub=>`<section class="card"><h2>${sub.icon} ${esc(sub.name)}</h2>
    ${sub.units.map(u=>`<h3>${esc(u.name)}</h3>${u.lessons.map(l=>`<div class="task"><div style="flex:1"><strong>${esc(l.title)}</strong><div class="muted small">${esc(l.goal)}</div></div></div>`).join('')}`).join('')}
    <button class="btn" data-add-plan="${sub.id}">إضافة خطة ${esc(sub.name)} للمنظم</button></section>`).join('')}
  </div>`;
  $('#currGrade').onchange=e=>{state.curriculumGrade=e.target.value;save();render();};
  $('#currTrack').onchange=e=>{state.curriculumTrack=e.target.value;save();render();};
  app.querySelectorAll('[data-add-plan]').forEach(b=>b.onclick=()=>{
    const sub=track.subjects.find(x=>x.id===b.dataset.addPlan);let added=0;
    sub.units.forEach(u=>u.lessons.forEach(l=>{
      l.tasks.forEach((title,i)=>{
        const sourceId=`${grade.id}-${track.id}-${l.id}-${i}`;
        if(!state.tasks.some(t=>t.sourceId===sourceId)){state.tasks.push(Core.normalizeTask({id:uid(),sourceId,title,subject:sub.name,dueDate:today(),dueTime:'16:00',priority:'normal',estimate:25},0,today()));added++;}
      });
      const cardSource=`${grade.id}-${track.id}-${l.id}-card`;
      if(!state.cards.some(c=>c.sourceId===cardSource))state.cards.push(Core.normalizeCard({id:uid(),sourceId:cardSource,front:l.card.front,back:l.card.back,subject:sub.name,dueDate:today()},0,today()));
    }));
    save();toast(added?`أُضيفت ${added} مهمة من خطة ${sub.name} إلى المنظم.`:'خطة هذه المادة مضافة من قبل.');
  });
}

/* حساب ومزامنة اختيارية عبر خادم جدولي */
function apiUrl(path){return String(state.apiBase||'').replace(/\/$/,'')+path;}
async function apiCall(path,options={}){
  if(!state.apiBase)throw new Error('اضبط عنوان الخادم أولًا.');
  if(!normalizeApiBase(state.apiBase))throw new Error('عنوان الخادم غير آمن أو غير صالح؛ استخدم HTTPS (أو HTTP على localhost فقط).');
  if(!navigator.onLine)throw new Error('أنت غير متصل بالإنترنت. تحقق من الاتصال ثم حاول مجددًا.');
  let res;
  try{res=await fetch(apiUrl(path),{...options,headers:{'Content-Type':'application/json',
    ...(state.apiToken?{Authorization:'Bearer '+state.apiToken}:{}),...(options.headers||{})}});}
  catch(e){throw new Error('تعذر الوصول إلى الخادم. تحقق من عنوان الخادم والاتصال ثم حاول مجددًا.');}
  const json=await res.json().catch(()=>({}));
  if(!res.ok)throw new Error(json.error||('خطأ خادم '+res.status));
  return json;
}
function exportableState(){const copy={...state};delete copy.apiToken;delete copy.codes;return copy;}

/* التركيز والراحة */
function focusTotalSeconds(){return (focus.mode==='break'?(focus.cycle%state.focusSettings.cyclesBeforeLong===0?state.focusSettings.longBreakMinutes:state.focusSettings.breakMinutes):state.focusSettings.focusMinutes)*60;}
function resetFocus(mode='focus'){stopFocus();focus.mode=mode;focus.total=focus.remaining=focusTotalSeconds();focus.deadline=0;}
function renderFocus(app){
  if(!focus.total)resetFocus(focus.mode||'focus');
  const pct=focus.total?Math.max(0,Math.min(100,(1-focus.remaining/focus.total)*100)):0;
  const subjects=[...new Set([...state.subjectPlan.map(s=>s.name),...state.lessons.map(l=>l.subject),...state.tasks.filter(t=>!t.done).map(t=>t.subject),...state.smartSessions.filter(x=>x.kind==='study').map(x=>x.subject)])].filter(Boolean);
  app.innerHTML=`<section class="page-head"><div><p class="eyebrow">جلسة قصيرة وبعدها راحة</p><h1>⏱️ مؤقّت التركيز</h1><p class="muted">ركّز على مهمة واحدة، وخذ راحة عند انتهاء الجلسة. المؤقّت يعمل أثناء فتح الصفحة؛ قد تتأخر مؤقّتات المتصفح في الخلفية.</p></div><span class="pill">${state.focusSessions} جلسة مكتملة</span></section>
  <div class="dashboard-grid">
  <section class="card focus-card span-2"><div class="tabs" role="group" aria-label="وضع المؤقت">
    <button type="button" class="btn ${focus.mode==='focus'?'':'secondary'}" data-focus-mode="focus" aria-pressed="${focus.mode==='focus'}">🎯 تركيز ${state.focusSettings.focusMinutes} د</button>
    <button type="button" class="btn ${focus.mode==='break'?'':'secondary'}" data-focus-mode="break" aria-pressed="${focus.mode==='break'}">🌿 راحة ${focus.cycle%state.focusSettings.cyclesBeforeLong===0?state.focusSettings.longBreakMinutes:state.focusSettings.breakMinutes} د</button></div>
    <div class="timer" id="focusClock" dir="ltr" role="timer" aria-label="الوقت المتبقي">${clockText(focus.remaining*1000)}</div>
    <div class="progress" aria-hidden="true"><i id="focusBar" style="width:${pct}%"></i></div>
    <p class="muted" style="text-align:center">${focus.mode==='focus'?'أبعد الهاتف وركّز على مهمة واحدة.':'اشرب ماء وحرّك جسمك وابعد عينيك عن الشاشة.'} الدورة ${focus.cycle}.</p>
    <label class="field">المادة / المهمة الحالية<select class="input" id="focusSubject"><option value="">جلسة عامة</option>${subjects.map(s=>`<option ${focus.subject===s?'selected':''}>${esc(s)}</option>`).join('')}</select></label>
    <div class="row" style="justify-content:center"><button class="btn" id="focusToggle">${focus.running?'إيقاف مؤقت':(focus.remaining<focus.total?'استئناف':'ابدأ')}</button>
    <button class="btn secondary" id="focusReset">إعادة</button><button class="btn secondary" id="focusSkip">تخطي إلى ${focus.mode==='focus'?'الراحة':'التركيز'}</button></div>
    <div class="row" style="justify-content:center;margin-top:14px">${[15,25,45,60].map(m=>`<button type="button" class="btn ${state.focusSettings.focusMinutes===m?'':'secondary'}" data-focus-min="${m}" aria-pressed="${state.focusSettings.focusMinutes===m}">${m} دقيقة</button>`).join('')}</div>
  </section>
  <section class="card"><h2>إعدادات الجلسات</h2><form id="focusSettingsForm">
    <div class="form-grid"><label class="field">التركيز (دقيقة)<input class="input" name="focusMinutes" type="number" min="5" max="120" value="${state.focusSettings.focusMinutes}"></label>
    <label class="field">الراحة القصيرة<input class="input" name="breakMinutes" type="number" min="1" max="60" value="${state.focusSettings.breakMinutes}"></label>
    <label class="field">الراحة الطويلة<input class="input" name="longBreakMinutes" type="number" min="5" max="90" value="${state.focusSettings.longBreakMinutes}"></label>
    <label class="field">دورات قبل الطويلة<input class="input" name="cyclesBeforeLong" type="number" min="2" max="8" value="${state.focusSettings.cyclesBeforeLong}"></label></div>
    <label class="check-line"><input type="checkbox" name="autoStartBreak" ${state.focusSettings.autoStartBreak?'checked':''}> بدء الراحة تلقائيًا بعد التركيز</label>
    <button class="btn" style="margin-top:12px">حفظ الإعدادات</button></form></section>
  <section class="card"><h2>📈 تركيزك</h2><p>اليوم: <strong>${Core.dashboardStats(state).focusToday} دقيقة</strong></p><p>إجمالي دقائق التركيز: <strong>${state.focusMinutesTotal}</strong></p>
    ${state.focusHistory.slice(-7).reverse().map(x=>`<div class="free-slot"><span>${esc(x.date)} • ${x.mode==='focus'?'تركيز':'راحة'}${x.subject?' • '+esc(x.subject):''}</span><strong>${x.minutes} د</strong></div>`).join('')||'<p class="muted">لا جلسات مسجلة بعد.</p>'}</section>
  </div>`;
  app.querySelectorAll('[data-focus-mode]').forEach(b=>b.onclick=()=>{resetFocus(b.dataset.focusMode);render();});
  app.querySelectorAll('[data-focus-min]').forEach(b=>b.onclick=()=>{state.focusSettings.focusMinutes=Number(b.dataset.focusMin);save();resetFocus('focus');render();});
  $('#focusSubject').onchange=e=>{focus.subject=e.target.value;};
  $('#focusToggle').onclick=()=>focus.running?stopFocus(true):startFocus();
  $('#focusReset').onclick=()=>{resetFocus(focus.mode);render();};
  $('#focusSkip').onclick=()=>{resetFocus(focus.mode==='focus'?'break':'focus');render();};
  $('#focusSettingsForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);
    state.focusSettings={focusMinutes:+f.get('focusMinutes'),breakMinutes:+f.get('breakMinutes'),longBreakMinutes:+f.get('longBreakMinutes'),cyclesBeforeLong:+f.get('cyclesBeforeLong'),autoStartBreak:!!f.get('autoStartBreak')};
    state=Core.migratePlannerState(state);save();resetFocus(focus.mode);render();toast('تم حفظ إعدادات المؤقت.');};
}
function startFocus(){
  focus.running=true;focus.deadline=Date.now()+focus.remaining*1000;clearInterval(timer);
  timer=setInterval(()=>{focus.remaining=Math.max(0,Math.ceil((focus.deadline-Date.now())/1000));
    const el=$('#focusClock'),bar=$('#focusBar');
    if(el)el.textContent=clockText(focus.remaining*1000);if(bar)bar.style.width=(1-focus.remaining/focus.total)*100+'%';
    if(focus.remaining<=0)completeFocus();
  },250);render();
}
function stopFocus(rerender){if(focus.running&&focus.deadline)focus.remaining=Math.max(0,Math.ceil((focus.deadline-Date.now())/1000));focus.running=false;focus.deadline=0;clearInterval(timer);if(rerender)render();}
function completeFocus(){
  const mode=focus.mode,minutes=Math.round(focus.total/60);
  stopFocus();
  state.focusHistory.push({date:today(),minutes,mode,subject:focus.subject||''});
  if(mode==='focus'){state.focusSessions++;state.focusMinutesTotal+=minutes;}
  save();
  if(navigator.vibrate)navigator.vibrate([180,80,180]);
  toast(mode==='focus'?'أحسنت! اكتملت جلسة التركيز. خذ استراحة قصيرة.':'انتهت الراحة. جاهز لجلسة تركيز جديدة؟');
  if(mode==='focus'){focus.cycle++;resetFocus('break');if(state.focusSettings.autoStartBreak&&view==='focus'){startFocus();return;}}
  else resetFocus('focus');
  if(view==='focus')render();
}
/* البطاقات المتباعدة في js/half.js */
/* البريميوم والأكواد والدفع التجريبي */
function renderPremium(app){
  const status=Core.premiumStatus(state);
  app.innerHTML=`<section class="hero"><h1>★ جدولي Plus بريميوم</h1><p>تجربة مجانية لمدة 3 أيام متاحة مرة واحدة، من دون دفع أو بطاقة. الاشتراكات المدفوعة غير متاحة حاليًا في النسخة المنشورة.</p></section>
  <section class="card"><h2>حالة اشتراكك</h2>
    ${status.active?`<p>البريميوم مفعّل حتى <strong>${fmtDate(status.until)}</strong>.</p>`:'<p class="muted">أنت على الخطة المجانية. جميع بياناتك المحلية وميزات التنظيم الأساسية تبقى متاحة.</p>'}
    ${!status.active&&!status.trialUsed?'<button class="btn gold" id="startTrial">بدء تجربة بريميوم 3 أيام</button><p class="muted small">تجربة محلية لمرة واحدة، لا تتطلب بطاقة ولا تتجدد تلقائيًا.</p>':''}
    ${status.trialUsed&&!status.active?'<p class="muted small">استُخدمت التجربة المجانية على هذا الجهاز.</p>':''}
  </section>
  <section class="card"><h2>الاشتراكات والدفع</h2><p class="alert" role="status">الشراء الإلكتروني، أسعار الخطط، واسترداد الأكواد مخفية مؤقتًا حتى نشر خادم آمن وربط بوابة دفع فعلية. لن يُطلب منك إدخال كود أو عنوان خادم غير متاح.</p></section>`;
  const trialBtn=$('#startTrial');
  if(trialBtn)trialBtn.onclick=()=>{
    const res=Core.startPremiumTrial(state);if(!res.ok)return toast(res.error);
    Object.assign(state,{trialUsed:true,trialStartedAt:res.trialStartedAt,trialUntil:res.trialUntil,premiumUntil:res.premiumUntil});
    save();render();toast('بدأت تجربة بريميوم 3 أيام.');
  };
}

/* الإعدادات والمزامنة والإدارة المحلية */
function renderSettings(app){
  app.innerHTML=`<section class="page-head"><div><p class="eyebrow">عام ومتقدم</p><h1>⚙️ الإعدادات</h1><p class="muted">الدولة والصلاة والإشعارات وزغلول والمظهر والتثبيت والنسخ الاحتياطي المحلي.</p></div><button class="btn secondary" data-go="guide">دليل الأقسام</button></section><div class="grid">
  <section class="card"><h2>🌍 الدولة والملف</h2><label class="field">اسمك في الترحيب (اختياري)<input class="input" id="profileName" maxlength="60" autocomplete="name" value="${esc(state.profileName||'')}" placeholder="مثال: نوفا"></label>
    <label class="field">دولتك<select class="input" id="countrySelect">${Core.COUNTRIES.map(c=>`<option value="${c.id}" ${c.id===state.countryId?'selected':''}>${c.flag} ${c.name} — ${Core.priceLabel(c.id,'monthly')} شهريًا</option>`).join('')}</select></label>
    <label class="field">المدينة لمواقيت الصلاة<select class="input" id="settingsCitySelect">${country().cities.map(ct=>`<option value="${ct.id}" ${ct.id===city().id?'selected':''}>${ct.name}</option>`).join('')}</select></label><p class="muted">يتغير مظهر الدولة وسعر البريميوم والمدينة ومواقيت الصلاة فورًا، وتُحفظ مدينة كل دولة على حدة. لكل دولة تدريب بداية خاص بها، والقدرات والتحصيلي ومنهج الثانوية سعودية البداية.</p></section>

  <section class="card"><h2>🎨 المظهر</h2>
    <div class="row">${[['light','فاتح'],['night','ليلي'],['sand','رملي']].map(t=>{const shown=effectiveTheme();return `<button type="button" class="btn ${shown===t[0]?'':'secondary'}" data-theme="${t[0]}" aria-pressed="${shown===t[0]}" ${!isPremium()&&t[0]!=='light'?'disabled title="للبريميوم"':''}>${t[1]}${!isPremium()&&t[0]!=='light'?' ★':''}</button>`;}).join('')}</div>
    <p class="muted small">الثيمات الإضافية للبريميوم، أما الفاتح/الداكن الأساسي فمتاح للجميع.${!isPremium()&&state.theme!=='light'?' ثيمك البريميوم السابق متوقف بعد انتهاء الاشتراك ويعود عند التجديد.':''}</p>
    <form id="appearanceForm"><div class="form-grid">
      <label class="field">الوضع<select class="input" name="mode">
        <option value="system" ${Core.normalizePreferences(state.preferences).appearance.mode==='system'?'selected':''}>حسب النظام</option>
        <option value="light" ${Core.normalizePreferences(state.preferences).appearance.mode==='light'?'selected':''}>فاتح</option>
        <option value="dark" ${Core.normalizePreferences(state.preferences).appearance.mode==='dark'?'selected':''}>داكن</option></select></label>
      <label class="check-line"><input type="checkbox" name="countryTheme" ${Core.normalizePreferences(state.preferences).appearance.countryTheme?'checked':''}> ثيم دولة ${country().name}</label>
    </div><button class="btn">حفظ المظهر</button></form></section>

  <section class="card"><h2>🕌 الصلاة</h2>${Quarter.prayerSettingsHtml('settingsPrayer')}
    <button class="btn secondary" data-go="prayer">فتح صفحة الصلاة والعدّ التنازلي</button></section>

  <section class="card"><h2>🔔 الإشعارات</h2>
    <p class="muted small">للدروس والمهام والامتحانات والصلاة أثناء فتح التطبيق/نشاطه بعد إذن المتصفح. لا ضمان بعد إغلاق التطبيق أو تقييد البطارية؛ استخدم منبه الجهاز للمواعيد الحرجة.</p>
    <p>حالة الإذن: <strong>${'Notification' in window?Notification.permission:'غير مدعوم'}</strong></p>
    <form id="notificationForm">
      <label class="check-line"><input type="checkbox" name="enabled" ${Core.normalizePreferences(state.preferences).notifications.enabled?'checked':''}> تفعيل إشعارات المتصفح</label>
      <div class="form-grid">
        <label class="check-line"><input type="checkbox" name="lessons" ${Core.normalizePreferences(state.preferences).notifications.lessons?'checked':''}> الدروس</label>
        <label class="check-line"><input type="checkbox" name="tasks" ${Core.normalizePreferences(state.preferences).notifications.tasks?'checked':''}> المهام</label>
        <label class="check-line"><input type="checkbox" name="exams" ${Core.normalizePreferences(state.preferences).notifications.exams?'checked':''}> الامتحانات</label>
        <label class="check-line"><input type="checkbox" name="prayer" ${Core.normalizePreferences(state.preferences).notifications.prayer?'checked':''}> الصلاة</label>
        <label class="field">تنبيه قبل الموعد (دقيقة)<input class="input" name="leadMinutes" type="number" min="0" max="180" value="${Core.normalizePreferences(state.preferences).notifications.leadMinutes}"></label>
      </div>
      <div class="row"><button class="btn">حفظ الإشعارات</button><button type="button" class="btn secondary" id="requestNotifications">طلب إذن المتصفح</button></div>
    </form></section>

  <section class="card"><h2>🐻 زغلول</h2><form id="zaghloolForm">
    <label class="check-line"><input type="checkbox" name="show" ${Core.normalizePreferences(state.preferences).zaghlool.show?'checked':''}> إظهار زغلول</label>
    <label class="field">المكان<select class="input" name="position">
      <option value="home" ${Core.normalizePreferences(state.preferences).zaghlool.position==='home'?'selected':''}>الرئيسية</option>
      <option value="floating" ${Core.normalizePreferences(state.preferences).zaghlool.position==='floating'?'selected':''}>عائم فوق الصفحات</option>
      <option value="more" ${Core.normalizePreferences(state.preferences).zaghlool.position==='more'?'selected':''}>قسم المزيد</option></select></label>
    <label class="check-line"><input type="checkbox" name="messages" ${Core.normalizePreferences(state.preferences).zaghlool.messages?'checked':''}> رسائل تشجيع حسب يومك</label>
    <button class="btn">حفظ زغلول</button></form></section>

  <section class="card"><h2>📲 تحميل / تثبيت PWA</h2>
    <p class="muted">${installState().installed?'التطبيق مثبّت ويعمل من الشاشة الرئيسية.':installState().available?'يمكن تثبيته الآن ليعمل كتطبيق ودون اتصال بعد أول تحميل.':'افتح قائمة المتصفح واختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية». يحتاج التثبيت HTTPS أو خادمًا محليًا.'}</p>
    <button class="btn" id="installBtn" ${installState().installed?'disabled':''}>${installState().installed?'مثبّت ✓':'تثبيت جدولي Plus'}</button></section>

  <section class="card"><h2>🧩 إعدادات متقدمة</h2>
    <details><summary><strong>الحساب والخادم والخصوصية</strong></summary><p class="muted small">بطاقات الحساب والمزامنة السحابية والخصوصية والشروط أسفل هذه الصفحة. الوضع المحلي يعمل من غير خادم.</p></details>
    <details><summary><strong>البيانات والنسخ الاحتياطي</strong></summary><p class="muted small">صدّر JSON قبل تغيير الجهاز أو حذف البيانات. الاستيراد يمر بترحيل وتنقية، ولا يشمل رمز جلسة الخادم.</p></details>
    <p class="muted small">إصدار البيانات المحلي v${state.schemaVersion} • ${state.tasks.length} مهمة • ${state.lessons.length} درس • ${state.cards.length} بطاقة.</p></section>

  <section class="card"><h2>🔄 المزامنة المحلية</h2>
    <p class="muted">صدّر بياناتك ملفًا أو كودًا وانقلها يدويًا إلى جهاز آخر. المزامنة السحابية غير متاحة في النسخة المنشورة.</p>
    <div class="row"><button class="btn" id="exportBtn">تصدير ملف</button><label class="btn secondary">استيراد ملف<input type="file" id="importFile" class="sr-only" accept="application/json,.json" aria-label="اختيار ملف استيراد JSON"></label></div>
    <label class="field">كود المزامنة<textarea class="input code" id="syncCode" rows="4" dir="ltr" autocomplete="off" spellcheck="false" placeholder="الصق كودًا هنا للاستيراد"></textarea></label>
    <div class="row"><button class="btn secondary" id="copySync">نسخ كودي</button><button class="btn secondary" id="importSync">استيراد الكود</button></div></section>

  <section class="card"><h2>☁️ الحساب والمزامنة السحابية</h2><p class="alert">تسجيل الدخول والمزامنة عبر الخادم غير متاحين في النسخة المنشورة حاليًا. بياناتك محفوظة محليًا؛ استخدم تصدير/استيراد النسخة الاحتياطية لنقلها بين الأجهزة.</p></section>
  <section class="card" hidden><h2>👤 الحساب والمزامنة السحابية (غير متاحة حاليًا)</h2>
    <p class="muted small">من غير عنوان خادم يبقى التطبيق محليًا بالكامل. عند ضبط خادم جدولي يمكنك إنشاء حساب ومزامنة بياناتك وتفعيل أكواد الخادم.</p>
    <label class="field">عنوان الخادم API<input class="input code" id="apiBase" type="url" inputmode="url" autocomplete="off" spellcheck="false" dir="ltr" placeholder="https://api.example.com" value="${esc(state.apiBase||'')}"></label>
    <button class="btn secondary" id="saveApiBase">حفظ عنوان الخادم</button>
    ${state.account?`<p style="margin-top:12px">مسجل كـ <strong>${esc(state.account.email)}</strong>${state.syncUpdatedAt?' • آخر مزامنة: '+fmtDate(state.syncUpdatedAt):''}</p>
    <p class="muted small">حالة البريد: ${state.account.emailVerified?'✅ موثق':'⚠️ غير موثق بعد — اطلب رمز تحقق صالحًا 24 ساعة. في الإنتاج يصل بالبريد بعد ربط مزود بريد ونطاق موثق (SPF/DKIM/DMARC)؛ ويمكن للمالك إصداره يدويًا من لوحته.'}</p>
    <div class="row"><button class="btn" id="syncPush">رفع بياناتي للخادم</button><button class="btn secondary" id="syncPull">تنزيل من الخادم</button><button class="btn secondary" id="logoutBtn">تسجيل الخروج</button></div>
    ${state.account.emailVerified?'':`<div class="row" style="margin-top:10px"><button class="btn secondary" id="verifyRequestBtn">طلب رمز تحقق البريد</button></div>
    <form id="verifyConfirmForm"><label class="field">رمز تحقق البريد<input class="input code" name="token" required autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" dir="ltr"></label>
    <button class="btn">توثيق البريد</button><p id="verifyOut" class="muted small" role="status"></p></form>`}
    <hr><h3>خصوصية الحساب</h3>
    <div class="row"><button class="btn secondary" id="exportAccountBtn">تصدير بيانات حسابي من الخادم</button></div>
    <form id="revokeSessionsForm"><label class="field">كلمة المرور لإلغاء كل الجلسات<input class="input" name="password" type="password" required autocomplete="current-password"></label>
    <button class="btn secondary">إلغاء كل الجلسات</button></form>
    <form id="deleteAccountForm"><label class="field">كلمة المرور لحذف الحساب<input class="input" name="password" type="password" required autocomplete="current-password"></label>
    <label class="field">اكتب «حذف حسابي» للتأكيد<input class="input" name="confirm" required autocomplete="off"></label>
    <button class="btn danger">حذف حسابي نهائيًا</button>
    <p class="muted small">يحذف الحساب وبيانات المزامنة والجلسات من الخادم، وتُخفى هوية الطلبات المالية. لا يحذف بيانات هذا الجهاز المحلية؛ احذفها من بطاقة بيانات التطبيق إن أردت.</p></form>`
    :`<form id="authForm"><label class="field">البريد الإلكتروني<input class="input" name="email" type="email" required autocomplete="email"></label>
    <label class="field">كلمة المرور<input class="input" name="password" type="password" required minlength="8" autocomplete="current-password"></label>
    <div class="row"><button class="btn" name="mode" value="login">تسجيل الدخول</button><button class="btn secondary" name="mode" value="register">إنشاء حساب</button></div></form>`}
    <hr><h3>استعادة كلمة المرور</h3>
    <p class="muted small">اطلب رمزًا صالحًا 30 دقيقة، ثم أدخله مع كلمة مرور جديدة. في الإنتاج يصل الرمز بالبريد بعد ربط مزود بريد؛ ويمكن للمالك إصداره يدويًا من لوحته.</p>
    <form id="resetRequestForm"><label class="field">البريد الإلكتروني<input class="input" name="email" type="email" required autocomplete="email"></label>
    <button class="btn secondary">طلب رمز الاستعادة</button><p id="resetRequestOut" class="muted small" role="status"></p></form>
    <form id="resetConfirmForm"><label class="field">البريد الإلكتروني<input class="input" name="email" type="email" required autocomplete="email"></label>
    <label class="field">رمز الاستعادة<input class="input code" name="token" required autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" dir="ltr"></label>
    <label class="field">كلمة المرور الجديدة<input class="input" name="password" type="password" required minlength="8" autocomplete="new-password"></label>
    <button class="btn">تغيير كلمة المرور</button></form>
    <p class="muted small">لا يُصدَّر رمز الجلسة في ملف/كود المزامنة المحلي.</p></section>

  <section class="card"><h2>🛠️ إدارة الاشتراكات</h2>
    <p class="muted">توليد الأكواد وإدارة المشتركين خارج التطبيق العام في لوحة المالك المنفصلة على الخادم، ولا تُحفظ مفاتيح المالك هنا.</p>
    <p class="muted small">${DEMO_MODE?'وضع تطوير محلي: محاكاة الدفع موسومة تجريبية وتعمل على هذا الجهاز فقط.':'وضع إنتاج: لا توليد أكواد ولا محاكاة دفع داخل التطبيق.'}</p></section>

  <section class="card"><h2>🔐 الخصوصية والشروط</h2>
    <p class="alert" style="margin-top:0">مسودة تحتاج مراجعة قانونية قبل الإطلاق التجاري؛ ليست سياسة نهائية.</p>
    <details><summary><strong>سياسة الخصوصية (مسودة)</strong></summary>
    <p class="muted small">الوضع الافتراضي محلي: تُحفظ المهام والبطاقات والتقدم على جهازك ولا تُرسل لخادم جدولي إلا إذا ضبطت عنوان خادم وأنشأت حسابًا ورفعت المزامنة. عند إنشاء حساب يحفظ الخادم بريدك واسمك الاختياري ودولتك وبصمة كلمة المرور وحالة البريميوم وبيانات المزامنة التي ترفعها وطلبات الاشتراك. لا تُحفظ أكواد الاشتراك أو رموز الجلسات/الاستعادة/التحقق بصورتها الكاملة، بل ببصمات. يمكنك تصدير بيانات حسابك وحذف حسابك من هذه الصفحة. مواقيت الصلاة عند الاتصال تُجلب من خدمة Aladhan باسم المدينة والدولة. قبل الإطلاق يجب تحديد جهة التحكم ووسيلة التواصل ومدة الاحتفاظ ومزودي الاستضافة/البريد/الدفع وحقوق المستخدم حسب دول الإطلاق.</p></details>
    <details><summary><strong>شروط الاستخدام (مسودة)</strong></summary>
    <p class="muted small">جدولي Plus أداة تنظيم وتدريب؛ المحتوى بنوك بداية أصلية لا يدّعي مطابقة منهج أو اختبار رسمي، ويجب مراجعته مع معلمك/مدرستك. مواقيت الصلاة تقريبية عند الحساب المحلي ويجب التحقق من تقويم مدينتك. البريميوم يُفعّل بكود خادم أو Webhook دفع موقّع فقط، ولا يُفعّل من صفحة نجاح متصفح وحدها. قبل البيع يجب إكمال سياسة الاسترجاع والإلغاء والضرائب والفواتير وحدود المسؤولية وقانون دولة البيع بمراجعة قانونية ومحاسبية.</p></details></section>

  <section class="card"><h2>بيانات التطبيق</h2>
    <p class="muted">نسخة ويب/PWA خفيفة تعمل دون مكتبات خارجية وتحفظ البيانات على الجهاز.</p>
    <button class="btn danger" id="resetBtn">حذف كل البيانات المحلية</button></section>
  </div>`;
  Quarter.bindPrayerSettings('settingsPrayer');
  $('#appearanceForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),pref=Core.normalizePreferences(state.preferences);
    pref.appearance={mode:String(f.get('mode')),countryTheme:!!f.get('countryTheme')};state.preferences=pref;
    if(pref.appearance.mode==='dark'&&isPremium())state.theme='night';
    if(pref.appearance.mode==='light'&&state.theme==='night')state.theme='light';
    save();applyAppearance();render();toast('تم حفظ المظهر.');};
  $('#notificationForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),pref=Core.normalizePreferences(state.preferences);
    pref.notifications={enabled:!!f.get('enabled'),lessons:!!f.get('lessons'),tasks:!!f.get('tasks'),exams:!!f.get('exams'),prayer:!!f.get('prayer'),leadMinutes:Number(f.get('leadMinutes'))};
    state.preferences=pref;save();scheduleNotifications();render();toast('تم حفظ إعدادات الإشعارات.');};
  $('#requestNotifications').onclick=()=>requestNotifications();
  $('#zaghloolForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),pref=Core.normalizePreferences(state.preferences);
    pref.zaghlool={show:!!f.get('show'),position:String(f.get('position')),messages:!!f.get('messages')};
    state.preferences=pref;save();render();toast('تم حفظ إعدادات زغلول.');};
  $('#installBtn').onclick=()=>requestInstall();
  $('#saveApiBase').onclick=()=>{
    const clean=normalizeApiBase($('#apiBase').value);
    if(clean===null)return toast('عنوان خادم غير صالح؛ استخدم HTTPS كاملًا (HTTP مسموح على localhost فقط للتطوير).');
    const originChanged=apiOrigin(state.apiBase)!==apiOrigin(clean);
    state.apiBase=clean;
    if(originChanged&&(state.apiToken||state.account)){state.apiToken='';state.account=null;state.syncUpdatedAt=0;}
    save();toast(clean?(originChanged?'تم حفظ عنوان الخادم وإنهاء جلسة الخادم السابق؛ سجل الدخول من جديد.':'تم حفظ عنوان الخادم.'):'وضع محلي من غير خادم.');render();
  };
  $('#resetRequestForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);
    try{const r=await apiCall('/api/auth/password-reset/request',{method:'POST',body:JSON.stringify({email:f.get('email')})});
      $('#resetRequestOut').textContent=r.devResetToken?('رمز تطوير محلي: '+r.devResetToken):r.message;
      toast('تم إرسال طلب الاستعادة.');}catch(err){toast(err.message);}};
  $('#resetConfirmForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);
    try{await apiCall('/api/auth/password-reset/confirm',{method:'POST',body:JSON.stringify({email:f.get('email'),token:f.get('token'),password:f.get('password')})});
      state.apiToken='';state.account=null;save();render();toast('تم تغيير كلمة المرور. سجل الدخول من جديد.');}catch(err){toast(err.message);}};
  const authForm=$('#authForm'); if(authForm)authForm.onsubmit=async e=>{e.preventDefault();
    const f=new FormData(e.target),mode=e.submitter?.value||'login';
    try{
      if(mode==='register')await apiCall('/api/auth/register',{method:'POST',body:JSON.stringify({email:f.get('email'),password:f.get('password'),countryId:state.countryId})});
      const r=await apiCall('/api/auth/login',{method:'POST',body:JSON.stringify({email:f.get('email'),password:f.get('password')})});
      state.apiToken=r.token;state.account=r.user;if(r.user.premiumUntil)state.premiumUntil=Math.max(state.premiumUntil,r.user.premiumUntil);
      save();render();toast('تم تسجيل الدخول.');
    }catch(err){toast(err.message);}
  };
  const logoutBtn=$('#logoutBtn'); if(logoutBtn)logoutBtn.onclick=async()=>{try{await apiCall('/api/auth/logout',{method:'POST',body:'{}'});}catch(e){}
    state.apiToken='';state.account=null;save();render();toast('تم تسجيل الخروج.');};
  const verifyRequestBtn=$('#verifyRequestBtn'); if(verifyRequestBtn)verifyRequestBtn.onclick=async()=>{try{
      const r=await apiCall('/api/auth/email-verification/request',{method:'POST',body:'{}'});
      const out=$('#verifyOut'); if(out)out.textContent=r.devEmailVerificationToken?('رمز تطوير محلي: '+r.devEmailVerificationToken):r.message;
      toast(r.message);
    }catch(err){toast(err.message);}};
  const verifyConfirmForm=$('#verifyConfirmForm'); if(verifyConfirmForm)verifyConfirmForm.onsubmit=async e=>{e.preventDefault();
    const f=new FormData(e.target);
    try{const r=await apiCall('/api/auth/email-verification/confirm',{method:'POST',body:JSON.stringify({token:f.get('token')})});
      state.account=r.user;save();render();toast('تم توثيق البريد.');
    }catch(err){toast(err.message);}};
  const exportAccountBtn=$('#exportAccountBtn'); if(exportAccountBtn)exportAccountBtn.onclick=async()=>{try{
      const r=await apiCall('/api/me/export');
      const blob=new Blob([JSON.stringify(r,null,2)],{type:'application/json'});
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='jadwaly-gulf-account-export.json';a.click();URL.revokeObjectURL(a.href);
      toast('تم تصدير بيانات حسابك من الخادم.');
    }catch(err){toast(err.message);}};
  const revokeSessionsForm=$('#revokeSessionsForm'); if(revokeSessionsForm)revokeSessionsForm.onsubmit=async e=>{e.preventDefault();
    const f=new FormData(e.target);
    try{await apiCall('/api/me/sessions/revoke',{method:'POST',body:JSON.stringify({password:f.get('password')})});
      state.apiToken='';state.account=null;save();render();toast('أُلغيت كل الجلسات. سجل الدخول من جديد.');
    }catch(err){toast(err.message);}};
  const deleteAccountForm=$('#deleteAccountForm'); if(deleteAccountForm)deleteAccountForm.onsubmit=async e=>{e.preventDefault();
    const f=new FormData(e.target);
    if(!await confirmAction('سيُحذف حسابك وبيانات مزامنتك من الخادم نهائيًا. هل أنت متأكد؟',{title:'حذف الحساب',confirmText:'حذف الحساب',danger:true}))return;
    try{await apiCall('/api/me/delete',{method:'POST',body:JSON.stringify({password:f.get('password'),confirm:f.get('confirm')})});
      state.apiToken='';state.account=null;state.syncUpdatedAt=0;save();render();toast('حُذف حسابك من الخادم.');
    }catch(err){toast(err.message);}};
  const syncPush=$('#syncPush'); if(syncPush)syncPush.onclick=async()=>{try{
      const r=await apiCall('/api/sync',{method:'PUT',body:JSON.stringify({data:exportableState(),baseUpdatedAt:state.syncUpdatedAt||0})});
      state.syncUpdatedAt=r.updatedAt;save();render();toast('تم رفع البيانات إلى الخادم.');
    }catch(err){toast(err.message+' يمكنك التنزيل أولًا ثم الرفع.');}};
  const syncPull=$('#syncPull'); if(syncPull)syncPull.onclick=async()=>{try{
      const r=await apiCall('/api/sync');if(!r.data)return toast('لا بيانات على الخادم بعد.');
      const token=state.apiToken,base=state.apiBase,account=state.account;importState(r.data);state.apiToken=token;state.apiBase=base;state.account=account;state.syncUpdatedAt=r.updatedAt;save();render();
    }catch(err){toast(err.message);}};
  $('#profileName').onchange=e=>{state.profileName=e.target.value.trim().slice(0,60);save();toast('تم حفظ الاسم.');};
  $('#countrySelect').onchange=e=>{state.countryId=e.target.value;state.prayerCache=null;prayerAttempted='';
    if(state.countryId==='sa'&&state.examTab==='gulf')state.examTab='qudrat';save();applyAppearance();scheduleNotifications();render();toast('تم تغيير الدولة إلى '+country().name);};
  $('#settingsCitySelect').onchange=e=>{state.cityByCountry=state.cityByCountry||{};state.cityByCountry[state.countryId]=e.target.value;state.prayerCache=null;prayerAttempted='';save();scheduleNotifications();render();toast('تم تغيير المدينة إلى '+city().name);};
  app.querySelectorAll('[data-theme]').forEach(b=>b.onclick=()=>{
    state.theme=b.dataset.theme;
    const pref=Core.normalizePreferences(state.preferences);
    pref.appearance.mode=state.theme==='night'?'dark':'light';state.preferences=pref;
    save();applyAppearance();render();
  });
  $('#exportBtn').onclick=()=>{
    const blob=new Blob([JSON.stringify(exportableState(),null,2)],{type:'application/json'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='jadwaly-gulf-backup.json';a.click();URL.revokeObjectURL(a.href);
  };
  $('#importFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{importState(JSON.parse(await f.text()));}catch(err){toast('ملف الاستيراد غير صالح.');}};
  $('#copySync').onclick=async()=>{const code=btoa(unescape(encodeURIComponent(JSON.stringify(exportableState()))));$('#syncCode').value=code;
    try{await navigator.clipboard.writeText(code);toast('تم نسخ كود المزامنة.');}catch(e){toast('انسخ الكود الظاهر يدويًا.');}};
  $('#importSync').onclick=()=>{try{importState(JSON.parse(decodeURIComponent(escape(atob($('#syncCode').value.trim())))));}catch(e){toast('كود المزامنة غير صالح.');}};
  $('#resetBtn').onclick=async()=>{if(await confirmAction('سيتم حذف كل البيانات المحلية. هل أنت متأكد؟',{title:'حذف البيانات المحلية',confirmText:'حذف البيانات',danger:true})){localStorage.removeItem(KEY);state=normalizeState(defaults());training=null;simulation=null;focus={mode:'focus',remaining:25*60,total:25*60,running:false,deadline:0,cycle:1,subject:''};renderGate();render();}};
}
function importState(data){
  if(!data||typeof data!=='object'||!Array.isArray(data.tasks))throw new Error('invalid');
  state=normalizeState(data,true);prayerAttempted='';applyAppearance();save();renderGate();scheduleNotifications();render();toast('تم استيراد البيانات بنجاح.');
}

document.addEventListener('DOMContentLoaded',init);
})();
