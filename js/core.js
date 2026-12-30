(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.JadwalyCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const COUNTRIES = [
    { id:'sa', name:'السعودية', flag:'🇸🇦', currency:'ريال', currencyCode:'SAR', capital:'الرياض', cityEn:'Riyadh', countryEn:'Saudi Arabia', lat:24.7136, lon:46.6753, tz:3, timezone:'Asia/Riyadh', prices:{monthly:49,quarterly:119,yearly:299},
      theme:{brand:'#006c35',brand2:'#0a8a4b',hero2:'#123f2a',accent:'#c8a95b',motif:'🌴',welcome:'حيّاك الله',tagline:'من الرياض إلى جدة ومكة والمدينة، خطتك الدراسية في مكان واحد.'},
      cities:[{id:'riyadh',name:'الرياض',cityEn:'Riyadh',lat:24.7136,lon:46.6753},{id:'jeddah',name:'جدة',cityEn:'Jeddah',lat:21.4858,lon:39.1925},{id:'makkah',name:'مكة المكرمة',cityEn:'Makkah',lat:21.3891,lon:39.8579},{id:'madinah',name:'المدينة المنورة',cityEn:'Madinah',lat:24.5247,lon:39.5692},{id:'dammam',name:'الدمام',cityEn:'Dammam',lat:26.4207,lon:50.0888},{id:'abha',name:'أبها',cityEn:'Abha',lat:18.2164,lon:42.5053},{id:'tabuk',name:'تبوك',cityEn:'Tabuk',lat:28.3838,lon:36.5662}] },
    { id:'ae', name:'الإمارات', flag:'🇦🇪', currency:'درهم', currencyCode:'AED', capital:'أبوظبي', cityEn:'Abu Dhabi', countryEn:'United Arab Emirates', lat:24.4539, lon:54.3773, tz:4, timezone:'Asia/Dubai', prices:{monthly:49,quarterly:119,yearly:299},
      theme:{brand:'#006b6b',brand2:'#009999',hero2:'#123a5c',accent:'#d64541',motif:'🏙️',welcome:'يا مرحبا بك',tagline:'طموح الإمارات يبدأ بخطة يومية واضحة وتدريب ثابت.'},
      cities:[{id:'abu-dhabi',name:'أبوظبي',cityEn:'Abu Dhabi',lat:24.4539,lon:54.3773},{id:'dubai',name:'دبي',cityEn:'Dubai',lat:25.2048,lon:55.2708},{id:'sharjah',name:'الشارقة',cityEn:'Sharjah',lat:25.3463,lon:55.4209},{id:'ajman',name:'عجمان',cityEn:'Ajman',lat:25.4052,lon:55.5136},{id:'al-ain',name:'العين',cityEn:'Al Ain',lat:24.2075,lon:55.7447},{id:'ras-al-khaimah',name:'رأس الخيمة',cityEn:'Ras Al Khaimah',lat:25.6741,lon:55.9804},{id:'fujairah',name:'الفجيرة',cityEn:'Fujairah',lat:25.1288,lon:56.3265}] },
    { id:'kw', name:'الكويت', flag:'🇰🇼', currency:'دينار', currencyCode:'KWD', capital:'مدينة الكويت', cityEn:'Kuwait City', countryEn:'Kuwait', lat:29.3759, lon:47.9774, tz:3, timezone:'Asia/Kuwait', prices:{monthly:6,quarterly:15,yearly:35},
      theme:{brand:'#005eb8',brand2:'#007a87',hero2:'#17365d',accent:'#d64541',motif:'🗼',welcome:'حيّاك الله',tagline:'من مدينة الكويت إلى الأحمدي والجهراء، نظّم يومك بثقة.'},
      cities:[{id:'kuwait-city',name:'مدينة الكويت',cityEn:'Kuwait City',lat:29.3759,lon:47.9774},{id:'hawalli',name:'حولي',cityEn:'Hawalli',lat:29.3327,lon:48.0286},{id:'farwaniya',name:'الفروانية',cityEn:'Farwaniya',lat:29.2775,lon:47.9585},{id:'ahmadi',name:'الأحمدي',cityEn:'Ahmadi',lat:29.0769,lon:48.0838},{id:'jahra',name:'الجهراء',cityEn:'Jahra',lat:29.3375,lon:47.6581}] },
    { id:'qa', name:'قطر', flag:'🇶🇦', currency:'ريال', currencyCode:'QAR', capital:'الدوحة', cityEn:'Doha', countryEn:'Qatar', lat:25.2854, lon:51.5310, tz:3, timezone:'Asia/Qatar', prices:{monthly:49,quarterly:119,yearly:299},
      theme:{brand:'#8a1538',brand2:'#a61c4a',hero2:'#3d1024',accent:'#c8a95b',motif:'🌊',welcome:'حيّاك الله',tagline:'على كورنيش الدوحة أو في الوكرة والخور، تقدمك خطوة بخطوة.'},
      cities:[{id:'doha',name:'الدوحة',cityEn:'Doha',lat:25.2854,lon:51.5310},{id:'al-rayyan',name:'الريان',cityEn:'Al Rayyan',lat:25.2919,lon:51.4244},{id:'al-wakrah',name:'الوكرة',cityEn:'Al Wakrah',lat:25.1715,lon:51.6034},{id:'lusail',name:'لوسيل',cityEn:'Lusail',lat:25.4198,lon:51.4904},{id:'al-khor',name:'الخور',cityEn:'Al Khor',lat:25.6804,lon:51.4969}] },
    { id:'om', name:'عمان', flag:'🇴🇲', currency:'ريال', currencyCode:'OMR', capital:'مسقط', cityEn:'Muscat', countryEn:'Oman', lat:23.5880, lon:58.3829, tz:4, timezone:'Asia/Muscat', prices:{monthly:7,quarterly:17,yearly:39},
      theme:{brand:'#9e2a2b',brand2:'#007a3d',hero2:'#40251f',accent:'#d9a441',motif:'⛰️',welcome:'أهلًا وسهلًا بك',tagline:'من مسقط وصلالة إلى صحار ونزوى، تعلّم بهدوء واستمرارية.'},
      cities:[{id:'muscat',name:'مسقط',cityEn:'Muscat',lat:23.5880,lon:58.3829},{id:'salalah',name:'صلالة',cityEn:'Salalah',lat:17.0197,lon:54.0897},{id:'sohar',name:'صحار',cityEn:'Sohar',lat:24.3461,lon:56.7075},{id:'nizwa',name:'نزوى',cityEn:'Nizwa',lat:22.9333,lon:57.5333},{id:'sur',name:'صور',cityEn:'Sur',lat:22.5667,lon:59.5289}] },
    { id:'bh', name:'البحرين', flag:'🇧🇭', currency:'دينار', currencyCode:'BHD', capital:'المنامة', cityEn:'Manama', countryEn:'Bahrain', lat:26.2285, lon:50.5860, tz:3, timezone:'Asia/Bahrain', prices:{monthly:7,quarterly:17,yearly:39},
      theme:{brand:'#b4232a',brand2:'#7a1e2b',hero2:'#40202e',accent:'#d9a441',motif:'🦪',welcome:'حيّاك الله',tagline:'من المنامة والمحرق إلى الرفاع، خطة صغيرة كل يوم تصنع فرقًا.'},
      cities:[{id:'manama',name:'المنامة',cityEn:'Manama',lat:26.2285,lon:50.5860},{id:'muharraq',name:'المحرق',cityEn:'Muharraq',lat:26.2572,lon:50.6119},{id:'riffa',name:'الرفاع',cityEn:'Riffa',lat:26.1299,lon:50.5550},{id:'isa-town',name:'مدينة عيسى',cityEn:'Isa Town',lat:26.1736,lon:50.5478},{id:'hamad-town',name:'مدينة حمد',cityEn:'Hamad Town',lat:26.1147,lon:50.5068}] }
  ];

  const PLANS = {
    monthly:{ id:'monthly', name:'شهري', days:30 },
    quarterly:{ id:'quarterly', name:'ثلاثة أشهر', days:90 },
    yearly:{ id:'yearly', name:'سنوي', days:365 }
  };

  const SKILLS = {
    analogy:{ name:'التناظر اللفظي', type:'verbal' },
    completion:{ name:'إكمال الجمل', type:'verbal' },
    contextual:{ name:'الخطأ السياقي', type:'verbal' },
    reading:{ name:'استيعاب المقروء', type:'verbal' },
    odd:{ name:'المفردة الشاذة', type:'verbal' },
    arithmetic:{ name:'الحساب', type:'quant' },
    geometry:{ name:'الهندسة', type:'quant' },
    algebra:{ name:'الجبر', type:'quant', scientificOnly:true },
    data:{ name:'تحليل البيانات', type:'quant' },
    comparison:{ name:'المقارنات', type:'quant' }
  };

  function countryById(id){ return COUNTRIES.find(c=>c.id===id) || COUNTRIES[0]; }
  function cityById(countryId,cityId){ const c=countryById(countryId); return c.cities.find(x=>x.id===cityId) || c.cities[0]; }
  const TAHSILI_SUBJECTS={
    math:{name:'الرياضيات',icon:'∑'},physics:{name:'الفيزياء',icon:'⚛️'},
    chemistry:{name:'الكيمياء',icon:'🧪'},biology:{name:'الأحياء',icon:'🧬'}
  };
  function priceLabel(countryId, planId){
    const c=countryById(countryId); const p=PLANS[planId]||PLANS.monthly;
    return `${c.prices[p.id]} ${c.currency}`;
  }
  function seededShuffle(items, seed){
    const a=items.slice(); let s=(seed>>>0)||123456789;
    const rnd=()=>{ s=(1664525*s+1013904223)>>>0; return s/4294967296; };
    for(let i=a.length-1;i>0;i--){ const j=Math.floor(rnd()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
    return a;
  }
  function simulationCounts(track){
    return track==='theoretical' ? {verbal:90,quant:30} : {verbal:66,quant:54};
  }
  function buildSimulation(questions, track, seed){
    const counts=simulationCounts(track);
    const verbal=seededShuffle(questions.filter(q=>q.type==='verbal'), seed||Date.now());
    const quantPool=questions.filter(q=>q.type==='quant' && (track!=='theoretical' || q.skill!=='algebra'));
    const quant=seededShuffle(quantPool, (seed||Date.now())+7919);
    if(verbal.length<counts.verbal || quant.length<counts.quant){
      throw new Error(`بنك الأسئلة غير كافٍ للمحاكاة: لفظي ${verbal.length}/${counts.verbal}، كمي ${quant.length}/${counts.quant}`);
    }
    const selected=seededShuffle(verbal.slice(0,counts.verbal).concat(quant.slice(0,counts.quant)), (seed||Date.now())+104729);
    const sections=[];
    for(let i=0;i<5;i++) sections.push(selected.slice(i*24,(i+1)*24));
    return {track, counts, total:selected.length, sections};
  }
  function makeCode(countryId, planId, randomPart){
    const c=countryById(countryId).id.toUpperCase();
    const p={monthly:'M',quarterly:'Q',yearly:'Y'}[planId]||'M';
    const raw=(randomPart||Math.random().toString(36).slice(2,10)).toUpperCase().replace(/[^A-Z0-9]/g,'').padEnd(8,'0').slice(0,8);
    return `JG-${c}${p}-${raw.slice(0,4)}-${raw.slice(4)}`;
  }
  function normalizeCode(code){ return String(code||'').trim().toUpperCase().replace(/\s+/g,''); }
  function redeemCode(codes, input, countryId, now){
    const code=normalizeCode(input); const at=now||Date.now();
    const rec=(codes||[]).find(x=>normalizeCode(x.code)===code);
    if(!rec) return {ok:false,error:'الكود غير موجود.'};
    if(rec.countryId!==countryId) return {ok:false,error:'هذا الكود مخصص لدولة أخرى.'};
    if(rec.usesLeft<=0) return {ok:false,error:'انتهت مرات استخدام هذا الكود.'};
    if(rec.expiresAt && rec.expiresAt<at) return {ok:false,error:'انتهت صلاحية هذا الكود.'};
    rec.usesLeft-=1; rec.lastUsedAt=at;
    const plan=PLANS[rec.planId]||PLANS.monthly;
    return {ok:true,record:rec,plan,premiumUntil:at+plan.days*86400000};
  }
  function daysLeft(until, now){ return Math.ceil(((until||0)-(now||Date.now()))/86400000); }
  function shouldWarnExpiry(until, now){ const d=daysLeft(until,now); return d>0 && d<=2; }

  // Approximate prayer calculation (solar position), used only as offline fallback.
  function prayerTimes(countryId, date, cityId){
    const country=countryById(countryId); const city=cityById(countryId,cityId); const c={...country,...city}; const d=date||new Date();
    const rad=Math.PI/180, deg=180/Math.PI;
    const start=new Date(d.getFullYear(),0,0);
    const doy=Math.floor((d-start)/86400000);
    const decl=-23.44*Math.cos(rad*(360/365)*(doy+10));
    const b=rad*(360/365)*(doy-81);
    const eot=9.87*Math.sin(2*b)-7.53*Math.cos(b)-1.5*Math.sin(b); // minutes
    const noon=12 + c.tz - c.lon/15 - eot/60;
    function hourAngle(altDeg){
      const cosH=(Math.sin(rad*altDeg)-Math.sin(rad*c.lat)*Math.sin(rad*decl))/(Math.cos(rad*c.lat)*Math.cos(rad*decl));
      if(cosH<-1||cosH>1) return null;
      return deg*Math.acos(cosH)/15;
    }
    function fmt(hours){
      if(hours==null||!isFinite(hours)) return '--:--';
      hours=((hours%24)+24)%24;
      let h=Math.floor(hours), m=Math.round((hours-h)*60);
      if(m===60){h=(h+1)%24;m=0;}
      const suffix=h<12?'ص':'م'; const h12=h%12||12;
      return `${h12}:${String(m).padStart(2,'0')} ${suffix}`;
    }
    const fajrA=hourAngle(-18.5), sunriseA=hourAngle(-0.833), maghribA=hourAngle(-0.833), ishaA=hourAngle(-17.5);
    const asrAlt=deg*Math.atan(1/(1+Math.tan(rad*Math.abs(c.lat-decl))));
    const asrA=hourAngle(asrAlt);
    return {
      fajr:fmt(noon-fajrA), sunrise:fmt(noon-sunriseA), dhuhr:fmt(noon+2/60),
      asr:fmt(noon+asrA), maghrib:fmt(noon+maghribA), isha:fmt(noon+ishaA),
      source:'حساب تقريبي محلي', city:city.name, cityId:city.id, timezone:country.timezone
    };
  }


  /* المنظّم: دروس ومهام وخطة مواد (منطق نقي قابل للاختبار) */
  const DAYS=[
    {id:0,name:'الأحد',short:'أحد'},{id:1,name:'الاثنين',short:'اثنين'},{id:2,name:'الثلاثاء',short:'ثلاثاء'},
    {id:3,name:'الأربعاء',short:'أربعاء'},{id:4,name:'الخميس',short:'خميس'},{id:5,name:'الجمعة',short:'جمعة'},
    {id:6,name:'السبت',short:'سبت'}
  ];
  const WEEK_ORDER=[6,0,1,2,3,4,5];
  const DAY_BY_NAME=Object.fromEntries(DAYS.map(d=>[d.name,d.id]));
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,Number.isFinite(+n)?+n:a));
  const cleanText=(v,max=120)=>String(v??'').trim().slice(0,max);
  function localDateKey(date){
    const d=date instanceof Date?date:new Date(date||Date.now());
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }
  function parseDateKey(key){
    const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key||''));
    if(!m)return null; const d=new Date(+m[1],+m[2]-1,+m[3]);
    return localDateKey(d)===key?d:null;
  }
  function addDaysKey(key,days){const d=parseDateKey(key)||new Date();d.setDate(d.getDate()+days);return localDateKey(d);}
  function weekdayOfKey(key){const d=parseDateKey(key);return d?d.getDay():new Date().getDay();}
  function timeToMinutes(time){
    const m=/^(\d{1,2}):(\d{2})$/.exec(String(time||'')); if(!m)return null;
    const h=+m[1],min=+m[2]; return h>=0&&h<24&&min>=0&&min<60?h*60+min:null;
  }
  function minutesToTime(mins){
    mins=((Math.round(mins)%1440)+1440)%1440;
    return `${String(Math.floor(mins/60)).padStart(2,'0')}:${String(mins%60).padStart(2,'0')}`;
  }
  function normalizeDays(days,legacyDay,fallbackDay){
    let out=[];
    if(Array.isArray(days))out=days.map(Number).filter(d=>Number.isInteger(d)&&d>=0&&d<=6);
    if(!out.length&&legacyDay in DAY_BY_NAME)out=[DAY_BY_NAME[legacyDay]];
    if(!out.length&&Number.isInteger(fallbackDay))out=[fallbackDay];
    return [...new Set(out)].sort((a,b)=>WEEK_ORDER.indexOf(a)-WEEK_ORDER.indexOf(b));
  }
  function normalizeLesson(raw,index,fallbackDay){
    raw=raw&&typeof raw==='object'?raw:{};
    const start=timeToMinutes(raw.start||raw.time)!=null?(raw.start||raw.time):'16:00';
    let end=raw.end||minutesToTime(timeToMinutes(start)+60);
    if(timeToMinutes(end)==null||timeToMinutes(end)<=timeToMinutes(start))end=minutesToTime(timeToMinutes(start)+60);
    return {
      id:cleanText(raw.id,80)||`lesson-${index+1}`,
      subject:cleanText(raw.subject,90)||'درس',
      teacher:cleanText(raw.teacher,90), location:cleanText(raw.location,90),
      days:normalizeDays(raw.days,raw.day,fallbackDay), start, end,
      color:/^#[0-9a-f]{6}$/i.test(raw.color||'')?raw.color:'#0b6e5d',
      notes:cleanText(raw.notes,240), sourceId:cleanText(raw.sourceId,120)||undefined
    };
  }
  function normalizeTask(raw,index,todayKey){
    raw=raw&&typeof raw==='object'?raw:{};
    const dueDate=parseDateKey(raw.dueDate||raw.date)?(raw.dueDate||raw.date):todayKey;
    const dueTime=timeToMinutes(raw.dueTime||raw.time)!=null?(raw.dueTime||raw.time):'';
    return {
      id:cleanText(raw.id,80)||`task-${index+1}`,
      title:cleanText(raw.title,140)||'مهمة', subject:cleanText(raw.subject,90)||'عام',
      dueDate, dueTime, priority:['high','normal','low'].includes(raw.priority)?raw.priority:'normal',
      estimate:Math.round(clamp(raw.estimate??25,5,480)), done:!!raw.done,
      completedAt:raw.done&&Number.isFinite(+raw.completedAt)?+raw.completedAt:null,
      createdAt:Number.isFinite(+raw.createdAt)?+raw.createdAt:null,
      sourceId:cleanText(raw.sourceId,140)||undefined, notes:cleanText(raw.notes,300)
    };
  }
  function normalizeSubjectPlan(raw,index){
    raw=raw&&typeof raw==='object'?raw:{};
    return {
      id:cleanText(raw.id,80)||`subject-${index+1}`,
      name:cleanText(raw.name||raw.subject,90)||'مادة',
      level:Math.round(clamp(raw.level??3,1,5)),
      weeklySessions:Math.round(clamp(raw.weeklySessions??3,1,14)),
      sessionMinutes:Math.round(clamp(raw.sessionMinutes??25,15,120)),
      goal:cleanText(raw.goal,180), days:normalizeDays(raw.days),
      color:/^#[0-9a-f]{6}$/i.test(raw.color||'')?raw.color:'#0b6e5d'
    };
  }
  function migratePlannerState(input,options={}){
    const src=input&&typeof input==='object'?input:{};
    const now=options.now||new Date(); const todayKey=localDateKey(now);
    const fallbackDay=now.getDay();
    const dedupe=(items,prefix)=>{const seen=new Set();return items.map((item,i)=>{let id=item.id;if(seen.has(id))id=`${prefix}-${i+1}-${id}`;seen.add(id);return {...item,id};});};
    const lessons=dedupe((Array.isArray(src.lessons)?src.lessons:[]).map((l,i)=>normalizeLesson(l,i,fallbackDay)),'lesson');
    const tasks=dedupe((Array.isArray(src.tasks)?src.tasks:[]).map((t,i)=>normalizeTask(t,i,todayKey)),'task');
    const subjectPlan=dedupe((Array.isArray(src.subjectPlan)?src.subjectPlan:[]).map(normalizeSubjectPlan),'subject');
    const focusHistory=(Array.isArray(src.focusHistory)?src.focusHistory:[]).filter(x=>x&&parseDateKey(x.date)).slice(-365).map(x=>({
      date:x.date,minutes:Math.round(clamp(x.minutes,0,1440)),mode:x.mode==='break'?'break':'focus',subject:cleanText(x.subject,90)
    }));
    const focusSettings={
      focusMinutes:Math.round(clamp(src.focusSettings?.focusMinutes??25,5,120)),
      breakMinutes:Math.round(clamp(src.focusSettings?.breakMinutes??5,1,60)),
      longBreakMinutes:Math.round(clamp(src.focusSettings?.longBreakMinutes??15,5,90)),
      cyclesBeforeLong:Math.round(clamp(src.focusSettings?.cyclesBeforeLong??4,2,8)),
      autoStartBreak:!!src.focusSettings?.autoStartBreak
    };
    return {...src,schemaVersion:2,profileName:cleanText(src.profileName,60),lessons,tasks,subjectPlan,focusHistory,focusSettings,
      focusSessions:Math.max(0,Math.round(+src.focusSessions)||0),
      focusMinutesTotal:Math.max(0,Math.round(+src.focusMinutesTotal)||focusHistory.filter(x=>x.mode==='focus').reduce((a,x)=>a+x.minutes,0))};
  }
  function lessonsForDay(lessons,day){
    return (lessons||[]).filter(l=>(l.days||[]).includes(day)).slice().sort((a,b)=>timeToMinutes(a.start)-timeToMinutes(b.start));
  }
  function lessonConflicts(lessons,candidate,ignoreId){
    const out=[];
    for(const day of candidate.days||[]){
      for(const other of lessons||[]){
        if(other.id===(ignoreId||candidate.id)||!(other.days||[]).includes(day))continue;
        if(timeToMinutes(candidate.start)<timeToMinutes(other.end)&&timeToMinutes(other.start)<timeToMinutes(candidate.end))
          out.push({day,lesson:other});
      }
    }
    return out;
  }
  function allLessonConflicts(lessons){
    const out=[]; const seen=new Set();
    for(const lesson of lessons||[])for(const c of lessonConflicts(lessons,lesson)){
      const key=[lesson.id,c.lesson.id].sort().join('|')+'|'+c.day;
      if(!seen.has(key)){seen.add(key);out.push({day:c.day,a:lesson,b:c.lesson});}
    }
    return out;
  }
  function freeSlots(lessons,day,windowStart='08:00',windowEnd='22:00',minMinutes=30){
    let cursor=timeToMinutes(windowStart),end=timeToMinutes(windowEnd);
    if(cursor==null||end==null||end<=cursor)return[];
    const busy=lessonsForDay(lessons,day).map(l=>[Math.max(cursor,timeToMinutes(l.start)),Math.min(end,timeToMinutes(l.end))])
      .filter(x=>x[1]>x[0]).sort((a,b)=>a[0]-b[0]);
    const slots=[];
    for(const [start,finish] of busy){
      if(start-cursor>=minMinutes)slots.push({day,start:minutesToTime(cursor),end:minutesToTime(start),minutes:start-cursor});
      cursor=Math.max(cursor,finish);
    }
    if(end-cursor>=minMinutes)slots.push({day,start:minutesToTime(cursor),end:minutesToTime(end),minutes:end-cursor});
    return slots;
  }
  function taskPriorityScore(task,todayKey){
    if(task.done)return -1000;
    const days=Math.round((parseDateKey(task.dueDate)-parseDateKey(todayKey))/86400000);
    return (task.priority==='high'?60:task.priority==='low'?10:35)+(days<0?80:days===0?50:days===1?30:Math.max(0,20-days*2));
  }
  function sortTasks(tasks,todayKey){
    return (tasks||[]).slice().sort((a,b)=>taskPriorityScore(b,todayKey)-taskPriorityScore(a,todayKey)||
      String(a.dueDate).localeCompare(String(b.dueDate))||String(a.dueTime||'99:99').localeCompare(String(b.dueTime||'99:99')));
  }
  function subjectPriority(subject){
    const weakness=6-clamp(subject.level,1,5);
    return Math.round(weakness*20+clamp(subject.weeklySessions,1,14)*4+clamp(subject.sessionMinutes,15,120)/10);
  }
  function distributeSubjectSessions(subjectPlan,lessons){
    const subjects=(subjectPlan||[]).map(s=>({...s,priority:subjectPriority(s)})).sort((a,b)=>b.priority-a.priority);
    const occupied=Object.fromEntries(WEEK_ORDER.map(day=>[day,lessonsForDay(lessons,day).map(l=>[timeToMinutes(l.start),timeToMinutes(l.end)])]));
    const load=Object.fromEntries(WEEK_ORDER.map(d=>[d,0]));
    const sessions=[];
    const findGap=(day,minutes)=>{
      const busy=occupied[day].slice().sort((a,b)=>a[0]-b[0]);let cursor=8*60;
      for(const [start,end] of busy){
        if(start-cursor>=minutes)return cursor;
        cursor=Math.max(cursor,end+10);
      }
      return 22*60-cursor>=minutes?cursor:null;
    };
    for(const subject of subjects){
      const preferred=subject.days?.length?subject.days:WEEK_ORDER;
      for(let i=0;i<subject.weeklySessions;i++){
        const candidates=preferred.slice().sort((a,b)=>load[a]-load[b]||WEEK_ORDER.indexOf(a)-WEEK_ORDER.indexOf(b));
        let chosen=null;
        for(const day of candidates){
          const start=findGap(day,subject.sessionMinutes);
          if(start!=null){chosen={day,start,end:start+subject.sessionMinutes};break;}
        }
        if(!chosen){const day=candidates[0]??6;chosen={day,start:16*60,end:16*60+subject.sessionMinutes,crowded:true};}
        occupied[chosen.day].push([chosen.start,chosen.end]);
        load[chosen.day]+=subject.sessionMinutes+10;
        sessions.push({subjectId:subject.id,subject:subject.name,day:chosen.day,start:minutesToTime(chosen.start),end:minutesToTime(chosen.end),
          minutes:subject.sessionMinutes,priority:subject.priority,crowded:!!chosen.crowded,color:subject.color});
      }
    }
    return sessions.sort((a,b)=>WEEK_ORDER.indexOf(a.day)-WEEK_ORDER.indexOf(b.day)||timeToMinutes(a.start)-timeToMinutes(b.start));
  }
  function dashboardStats(state,now=new Date()){
    const todayKey=localDateKey(now),day=now.getDay();
    const todayLessons=lessonsForDay(state.lessons,day);
    const busy=todayLessons.reduce((sum,l)=>sum+Math.max(0,timeToMinutes(l.end)-timeToMinutes(l.start)),0);
    const todayTasks=(state.tasks||[]).filter(t=>t.dueDate===todayKey);
    const overdue=(state.tasks||[]).filter(t=>!t.done&&t.dueDate<todayKey);
    const focusToday=(state.focusHistory||[]).filter(x=>x.date===todayKey&&x.mode==='focus').reduce((a,x)=>a+x.minutes,0);
    return {todayKey,day,todayLessons,registeredLessons:(state.lessons||[]).length,
      weeklyLessonSlots:(state.lessons||[]).reduce((a,l)=>a+(l.days||[]).length,0),
      busyMinutes:busy,freeSlots:freeSlots(state.lessons,day),freeMinutes:freeSlots(state.lessons,day).reduce((a,x)=>a+x.minutes,0),
      todayTasks,doneToday:todayTasks.filter(t=>t.done).length,overdue,
      openTasks:(state.tasks||[]).filter(t=>!t.done).length,focusToday,
      conflicts:allLessonConflicts(state.lessons)};
  }
  function achievements(state){
    const done=(state.tasks||[]).filter(t=>t.done).length;
    const answers=Object.values(state.stats||{}).reduce((a,s)=>a+(s.total||0),0);
    const defs=[
      ['first-lesson','📚','أول درس','سجّل درسًا في جدولك',(state.lessons||[]).length>=1],
      ['week-ready','🗓️','أسبوع منظم','5 مواعيد دروس أسبوعية',(state.lessons||[]).reduce((a,l)=>a+(l.days||[]).length,0)>=5],
      ['task-starter','✅','بداية الإنجاز','أكمل 3 مهام',done>=3],
      ['task-pro','🏆','منجز المهام','أكمل 20 مهمة',done>=20],
      ['focus-starter','⏱️','أول تركيز','أكمل جلسة تركيز',(state.focusSessions||0)>=1],
      ['focus-10','🔥','عشر جلسات','أكمل 10 جلسات تركيز',(state.focusSessions||0)>=10],
      ['plan-builder','🎯','صاحب خطة','أضف 3 مواد لخطة المذاكرة',(state.subjectPlan||[]).length>=3],
      ['exam-practice','✍️','متدرب','أجب عن 50 سؤالًا',answers>=50]
    ];
    return defs.map(([id,icon,name,description,unlocked])=>({id,icon,name,description,unlocked}));
  }

  return {COUNTRIES,PLANS,SKILLS,TAHSILI_SUBJECTS,countryById,cityById,priceLabel,seededShuffle,simulationCounts,buildSimulation,makeCode,normalizeCode,redeemCode,daysLeft,shouldWarnExpiry,prayerTimes,DAYS,WEEK_ORDER,localDateKey,parseDateKey,addDaysKey,weekdayOfKey,timeToMinutes,minutesToTime,normalizeLesson,normalizeTask,normalizeSubjectPlan,migratePlannerState,lessonsForDay,lessonConflicts,allLessonConflicts,freeSlots,sortTasks,subjectPriority,distributeSubjectSessions,dashboardStats,achievements};
});
