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
    const counts=simulationCounts(track), baseSeed=seed||Date.now();
    const verbalSkills=['analogy','completion','contextual','reading','odd'];
    const quantSkills=track==='theoretical'?['arithmetic','geometry','data','comparison']:['arithmetic','geometry','algebra','data','comparison'];
    function quotas(total,skills){const q={},base=Math.floor(total/skills.length),extra=total%skills.length;skills.forEach((skill,i)=>q[skill]=base+(i<extra?1:0));return q;}
    function pick(type,skills,total,offset){
      const wanted=quotas(total,skills),selected=[];
      skills.forEach((skill,i)=>{
        const pool=seededShuffle(questions.filter(q=>q.type===type&&q.skill===skill),baseSeed+offset+i*7919);
        if(pool.length<wanted[skill])throw new Error(`بنك الأسئلة غير كافٍ للمحاكاة في مهارة ${skill}: ${pool.length}/${wanted[skill]}`);
        if(skill==='reading'){
          const seen=new Set(),first=[],rest=[];
          for(const q of pool){const passage=String(q.text).split(/\n\s*\n/)[0];if(seen.has(passage))rest.push(q);else{seen.add(passage);first.push(q);}}
          selected.push(...first.concat(rest).slice(0,wanted[skill]));
        }else selected.push(...pool.slice(0,wanted[skill]));
      });
      return selected;
    }
    const verbal=pick('verbal',verbalSkills,counts.verbal,0);
    const quant=pick('quant',quantSkills,counts.quant,104729);
    const selected=seededShuffle(verbal.concat(quant),baseSeed+209759);
    const sections=[];
    for(let i=0;i<5;i++) sections.push(selected.slice(i*24,(i+1)*24));
    return {track, counts, total:selected.length, sections};
  }
  function makeCode(countryId, planId, randomPart){
    const c=countryById(countryId).id.toUpperCase();
    const p={monthly:'M',quarterly:'Q',yearly:'Y'}[planId]||'M';
    const raw=(randomPart||Array.from({length:16},()=>'0123456789ABCDEF'[Math.floor(Math.random()*16)]).join('')).toUpperCase().replace(/[^A-Z0-9]/g,'').padEnd(16,'0').slice(0,16);
    return `JG-${c}${p}-${raw.slice(0,4)}-${raw.slice(4,8)}-${raw.slice(8,12)}-${raw.slice(12)}`;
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

  const PRAYER_METHODS=[
    {id:'auto',name:'تلقائي حسب الدولة',aladhan:null},
    {id:'makkah',name:'أم القرى — مكة المكرمة',aladhan:4,fajr:18.5,ishaMinutes:90},
    {id:'gulf',name:'منطقة الخليج',aladhan:8,fajr:19.5,isha:17.5},
    {id:'dubai',name:'الإمارات — دبي',aladhan:16,fajr:18.2,isha:18.2},
    {id:'kuwait',name:'الكويت',aladhan:9,fajr:18,isha:17.5},
    {id:'qatar',name:'قطر',aladhan:10,fajr:18,ishaMinutes:90},
    {id:'mwl',name:'رابطة العالم الإسلامي',aladhan:3,fajr:18,isha:17},
    {id:'egypt',name:'الهيئة المصرية العامة للمساحة',aladhan:5,fajr:19.5,isha:17.5},
    {id:'karachi',name:'جامعة العلوم الإسلامية — كراتشي',aladhan:1,fajr:18,isha:18},
    {id:'isna',name:'أمريكا الشمالية ISNA',aladhan:2,fajr:15,isha:15}
  ];
  const DEFAULT_PRAYER_METHOD={sa:'makkah',ae:'dubai',kw:'kuwait',qa:'qatar',om:'gulf',bh:'gulf'};
  function prayerMethod(countryId,methodId){
    const wanted=!methodId||methodId==='auto'?DEFAULT_PRAYER_METHOD[countryId]||'gulf':methodId;
    return PRAYER_METHODS.find(m=>m.id===wanted)||PRAYER_METHODS.find(m=>m.id==='gulf');
  }
  function formatPrayerMinutes(total){
    if(total==null||!isFinite(total))return '--:--';
    total=((Math.round(total)%1440)+1440)%1440;
    const h=Math.floor(total/60),m=total%60,suffix=h<12?'ص':'م';
    return `${h%12||12}:${String(m).padStart(2,'0')} ${suffix}`;
  }
  function prayerMinutesValue(value){
    if(Number.isFinite(value))return value;
    const m=/^(\d{1,2}):(\d{2})(?:\s*([صم]))?$/.exec(String(value||'').trim());
    if(!m)return null;
    let h=+m[1];const min=+m[2];
    if(m[3]==='م'&&h<12)h+=12;if(m[3]==='ص'&&h===12)h=0;
    return h*60+min;
  }
  // Approximate prayer calculation (solar position), used only as offline fallback.
  function prayerTimes(countryId, date, cityId, options={}){
    const country=countryById(countryId); const city=cityById(countryId,cityId); const c={...country,...city}; const d=date||new Date();
    const method=prayerMethod(countryId,options.method);
    const asrSchool=options.asr==='hanafi'?'hanafi':'standard';
    const rad=Math.PI/180, deg=180/Math.PI;
    const start=new Date(d.getFullYear(),0,0);
    const doy=Math.floor((d-start)/86400000);
    const decl=-23.44*Math.cos(rad*(360/365)*(doy+10));
    const b=rad*(360/365)*(doy-81);
    const eot=9.87*Math.sin(2*b)-7.53*Math.cos(b)-1.5*Math.sin(b);
    const noon=12 + c.tz - c.lon/15 - eot/60;
    function hourAngle(altDeg){
      const cosH=(Math.sin(rad*altDeg)-Math.sin(rad*c.lat)*Math.sin(rad*decl))/(Math.cos(rad*c.lat)*Math.cos(rad*decl));
      if(cosH<-1||cosH>1)return null;
      return deg*Math.acos(cosH)/15;
    }
    const mins=hours=>hours==null||!isFinite(hours)?null:Math.round((((hours%24)+24)%24)*60);
    const fajrA=hourAngle(-(method.fajr||18)), sunriseA=hourAngle(-0.833), maghribA=hourAngle(-0.833);
    const ishaA=method.ishaMinutes?null:hourAngle(-(method.isha||17.5));
    const shadowFactor=asrSchool==='hanafi'?2:1;
    const asrAlt=deg*Math.atan(1/(shadowFactor+Math.tan(rad*Math.abs(c.lat-decl))));
    const asrA=hourAngle(asrAlt);
    const minutes={
      fajr:mins(noon-fajrA),sunrise:mins(noon-sunriseA),dhuhr:mins(noon+2/60),
      asr:mins(noon+asrA),maghrib:mins(noon+maghribA),
      isha:method.ishaMinutes?mins(noon+maghribA+method.ishaMinutes/60):mins(noon+ishaA)
    };
    const out={minutes,source:'حساب تقريبي محلي',city:city.name,cityId:city.id,timezone:country.timezone,
      methodId:method.id,methodName:method.name,asrSchool,
      accuracy:'تقريبي محلي؛ قد يختلف عن تقويم المدينة/المسجد بدقائق حسب الطريقة والارتفاع والتقريب.'};
    for(const k of Object.keys(minutes))out[k]=formatPrayerMinutes(minutes[k]);
    return out;
  }
  const PRAYER_NAMES={fajr:'الفجر',sunrise:'الشروق',dhuhr:'الظهر',asr:'العصر',maghrib:'المغرب',isha:'العشاء'};
  function nextPrayer(data,now,tomorrowData){
    const at=now instanceof Date?now:new Date(now||Date.now());
    const current=at.getHours()*60+at.getMinutes()+at.getSeconds()/60;
    const entries=Object.keys(PRAYER_NAMES).filter(id=>id!=='sunrise').map(id=>({id,name:PRAYER_NAMES[id],
      minutes:data?.minutes?.[id]??prayerMinutesValue(data?.[id])})).filter(x=>x.minutes!=null).sort((a,b)=>a.minutes-b.minutes);
    const upcoming=entries.find(x=>x.minutes>current);
    if(upcoming)return {...upcoming,tomorrow:false,remainingMinutes:Math.max(0,Math.ceil(upcoming.minutes-current)),time:formatPrayerMinutes(upcoming.minutes)};
    const fajr=tomorrowData?.minutes?.fajr??prayerMinutesValue(tomorrowData?.fajr)??entries.find(x=>x.id==='fajr')?.minutes??300;
    return {id:'fajr',name:'الفجر',minutes:fajr,tomorrow:true,
      remainingMinutes:Math.max(0,Math.ceil(1440-current+fajr)),time:formatPrayerMinutes(fajr)};
  }
  function normalizePreferences(raw={}){
    raw=raw&&typeof raw==='object'?raw:{};
    const prayer=raw.prayer&&typeof raw.prayer==='object'?raw.prayer:{};
    const notifications=raw.notifications&&typeof raw.notifications==='object'?raw.notifications:{};
    const zaghlool=raw.zaghlool&&typeof raw.zaghlool==='object'?raw.zaghlool:{};
    const appearance=raw.appearance&&typeof raw.appearance==='object'?raw.appearance:{};
    const clampLocal=(n,a,b,f)=>Math.min(b,Math.max(a,Number.isFinite(+n)?+n:f));
    return {
      prayer:{
        method:PRAYER_METHODS.some(m=>m.id===prayer.method)?prayer.method:'auto',
        asr:prayer.asr==='hanafi'?'hanafi':'standard',
        reminderMinutes:Math.round(clampLocal(prayer.reminderMinutes,0,60,10)),
        notify:!!prayer.notify
      },
      notifications:{
        enabled:!!notifications.enabled,
        lessons:notifications.lessons!==false,tasks:notifications.tasks!==false,
        exams:notifications.exams!==false,prayer:notifications.prayer!==false,
        leadMinutes:Math.round(clampLocal(notifications.leadMinutes,0,180,15))
      },
      zaghlool:{
        show:zaghlool.show!==false,
        position:['home','floating','more'].includes(zaghlool.position)?zaghlool.position:'home',
        messages:zaghlool.messages!==false
      },
      appearance:{
        mode:['system','light','dark'].includes(appearance.mode)?appearance.mode:'system',
        countryTheme:appearance.countryTheme!==false
      }
    };
  }
  function premiumStatus(state={},now=Date.now()){
    const until=+state.premiumUntil||0,trialUntil=+state.trialUntil||0;
    const activeUntil=Math.max(until,trialUntil);
    return {active:activeUntil>now,until:activeUntil,paidUntil:until,trialUntil,
      trialActive:trialUntil>now&&trialUntil>=until,trialUsed:!!state.trialUsed||!!state.trialStartedAt,
      daysLeft:activeUntil>now?daysLeft(activeUntil,now):0};
  }
  function startPremiumTrial(state={},now=Date.now(),days=3){
    if(premiumStatus(state,now).trialUsed)return {ok:false,error:'استُخدمت التجربة المجانية من قبل على هذه البيانات.'};
    const until=now+Math.max(1,Math.min(14,days))*86400000;
    return {ok:true,trialStartedAt:now,trialUntil:until,trialUsed:true,premiumUntil:Math.max(+state.premiumUntil||0,until)};
  }
  function notificationEvents(state={},now=new Date(),prayer=null,tomorrowPrayer=null){
    const at=now instanceof Date?now:new Date(now);const todayKey=localDateKey(at);
    const tomorrowKey=addDaysKey(todayKey,1);const lead=normalizePreferences(state.preferences).notifications.leadMinutes;
    const events=[];const atMinutes=(dateKey,time)=>{const d=parseDateKey(dateKey);const mins=timeToMinutes(time);if(!d||mins==null)return null;d.setHours(Math.floor(mins/60),mins%60,0,0);return d;};
    for(const lesson of state.lessons||[])for(const [dateKey,day] of [[todayKey,at.getDay()],[tomorrowKey,(at.getDay()+1)%7]]){
      if(!(lesson.days||[]).includes(day))continue;const when=atMinutes(dateKey,lesson.start);if(!when)continue;
      events.push({id:`lesson-${lesson.id}-${dateKey}`,type:'lesson',title:'درس قريب: '+lesson.subject,
        body:`يبدأ ${lesson.start}${lesson.location?' • '+lesson.location:''}`,at:when.getTime()-lead*60000,eventAt:when.getTime()});
    }
    for(const task of state.tasks||[]){if(task.done||!task.dueTime)continue;const when=atMinutes(task.dueDate,task.dueTime);if(!when)continue;
      events.push({id:`task-${task.id}-${task.dueDate}-${task.dueTime}`,type:'task',title:'مهمة قريبة: '+task.title,
        body:(task.subject||'مهمة')+' • الاستحقاق '+task.dueTime,at:when.getTime()-lead*60000,eventAt:when.getTime()});}
    for(const exam of state.exams||[]){const when=atMinutes(exam.date,exam.time||'08:00');if(!when)continue;
      events.push({id:`exam-${exam.id}-${exam.date}`,type:'exam',title:'امتحان قريب: '+exam.subject,
        body:(exam.title||'امتحان')+' • '+exam.date+(exam.time?' '+exam.time:''),at:when.getTime()-Math.max(lead,60)*60000,eventAt:when.getTime()});}
    const pref=normalizePreferences(state.preferences);
    if(prayer&&(pref.prayer.notify||pref.notifications.prayer)){
      const dayStart=parseDateKey(todayKey);dayStart.setHours(0,0,0,0);
      const prayerEvent=(id,minutes,dateKey,dayOffset)=>{
        if(minutes==null||!isFinite(minutes))return;
        const eventAt=dayStart.getTime()+dayOffset*86400000+minutes*60000;
        events.push({id:`prayer-${id}-${dateKey}`,type:'prayer',
          title:'صلاة '+PRAYER_NAMES[id],body:`${dayOffset?'غدًا ':''}${formatPrayerMinutes(minutes)} • ${prayer.city||''}`,
          at:eventAt-pref.prayer.reminderMinutes*60000,eventAt});
      };
      for(const id of Object.keys(PRAYER_NAMES)){
        if(id==='sunrise')continue;
        prayerEvent(id,prayer.minutes?.[id]??prayerMinutesValue(prayer[id]),todayKey,0);
      }
      prayerEvent('fajr',tomorrowPrayer?.minutes?.fajr??prayerMinutesValue(tomorrowPrayer?.fajr),tomorrowKey,1);
    }
    return events.filter(e=>e.eventAt>=at.getTime()-10*60000).sort((a,b)=>a.at-b.at);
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
    let end=raw.end||minutesToTime(Math.min(1439,timeToMinutes(start)+60));
    if(timeToMinutes(end)==null||timeToMinutes(end)<=timeToMinutes(start))end=minutesToTime(Math.min(1439,timeToMinutes(start)+60));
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
    const cards=dedupe((Array.isArray(src.cards)?src.cards:[]).map((c,i)=>normalizeCard(c,i,todayKey)),'card');
    const exams=dedupe((Array.isArray(src.exams)?src.exams:[]).map((e,i)=>normalizeExam(e,i,todayKey)),'exam');
    const grades=dedupe((Array.isArray(src.grades)?src.grades:[]).map((g,i)=>normalizeGrade(g,i,todayKey)),'grade');
    const notes=dedupe((Array.isArray(src.notes)?src.notes:[]).map((n,i)=>normalizeNote(n,i)),'note');
    const smartSessions=dedupe((Array.isArray(src.smartSessions)?src.smartSessions:[]).map((x,i)=>normalizeSmartSession(x,i,todayKey)),'smart');
    return {...src,schemaVersion:4,profileName:cleanText(src.profileName,60),preferences:normalizePreferences(src.preferences),
      trialUsed:!!src.trialUsed||!!src.trialStartedAt,trialStartedAt:+src.trialStartedAt||0,trialUntil:+src.trialUntil||0,
      notificationLog:(Array.isArray(src.notificationLog)?src.notificationLog:[]).filter(x=>typeof x==='string').slice(-200),
      lessons,tasks,subjectPlan,focusHistory,focusSettings,
      cards,exams,grades,notes,smartSessions,smartSettings:normalizeSmartSettings(src.smartSettings,todayKey),
      printSettings:normalizePrintSettings(src.printSettings,todayKey),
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

  /* الربع الثاني: منظّم ذكي وامتحانات ودرجات وتقويم وملاحظات وبطاقات متباعدة */
  function dateDiffDays(fromKey,toKey){
    const a=parseDateKey(fromKey),b=parseDateKey(toKey);
    return a&&b?Math.round((b-a)/86400000):0;
  }
  function normalizeSmartSettings(raw,todayKey){
    raw=raw&&typeof raw==='object'?raw:{};
    let start=parseDateKey(raw.startDate)?raw.startDate:todayKey;
    let dayStart=timeToMinutes(raw.dayStart)!=null?raw.dayStart:'08:00';
    let dayEnd=timeToMinutes(raw.dayEnd)!=null?raw.dayEnd:'22:00';
    if(timeToMinutes(dayEnd)<=timeToMinutes(dayStart)){dayStart='08:00';dayEnd='22:00';}
    return {startDate:start,durationDays:Math.round(clamp(raw.durationDays??14,1,90)),dayStart,dayEnd,
      sessionMinutes:Math.round(clamp(raw.sessionMinutes??25,10,180)),
      breakMinutes:Math.round(clamp(raw.breakMinutes??5,0,60)),
      seed:Math.max(1,Math.round(+raw.seed)||1)};
  }
  function normalizeSmartSession(raw,index,todayKey){
    raw=raw&&typeof raw==='object'?raw:{};
    const date=parseDateKey(raw.date)?raw.date:todayKey;
    const start=timeToMinutes(raw.start)!=null?raw.start:'16:00';
    const startMins=timeToMinutes(start);
    const minutes=Math.max(1,Math.min(Math.round(clamp(raw.minutes??25,5,480)),1439-startMins));
    let end=timeToMinutes(raw.end)!=null?raw.end:minutesToTime(startMins+minutes);
    if(timeToMinutes(end)<=startMins||timeToMinutes(end)>startMins+minutes)end=minutesToTime(startMins+minutes);
    return {id:cleanText(raw.id,80)||`smart-${index+1}`,kind:raw.kind==='break'?'break':'study',
      subjectId:cleanText(raw.subjectId,80)||undefined,subject:cleanText(raw.subject,90)||(raw.kind==='break'?'راحة':'مذاكرة'),
      date,start,end,minutes:Math.max(5,timeToMinutes(end)-timeToMinutes(start)),
      manual:!!raw.manual,generated:!raw.manual,color:/^#[0-9a-f]{6}$/i.test(raw.color||'')?raw.color:'#0b6e5d',
      notes:cleanText(raw.notes,240)};
  }
  function normalizeExam(raw,index,todayKey){
    raw=raw&&typeof raw==='object'?raw:{};
    return {id:cleanText(raw.id,80)||`exam-${index+1}`,subject:cleanText(raw.subject,90)||'مادة',
      title:cleanText(raw.title,140),date:parseDateKey(raw.date)?raw.date:todayKey,
      time:timeToMinutes(raw.time)!=null?raw.time:'',
      type:['quiz','monthly','final','qudrat','tahsili','other'].includes(raw.type)?raw.type:'quiz',
      notes:cleanText(raw.notes,300),createdAt:Number.isFinite(+raw.createdAt)?+raw.createdAt:null};
  }
  function normalizeGrade(raw,index,todayKey){
    raw=raw&&typeof raw==='object'?raw:{};
    const max=Number(raw.maxScore??raw.max);const score=Number(raw.score);
    return {id:cleanText(raw.id,80)||`grade-${index+1}`,subject:cleanText(raw.subject,90)||'مادة',
      title:cleanText(raw.title,140),date:parseDateKey(raw.date)?raw.date:todayKey,
      score:Number.isFinite(score)?Math.round(score*100)/100:0,
      maxScore:Number.isFinite(max)&&max>0?Math.round(max*100)/100:100,
      notes:cleanText(raw.notes,240)};
  }
  function validateGrade(grade){
    if(!grade||!cleanText(grade.subject))return 'اكتب اسم المادة.';
    if(!parseDateKey(grade.date))return 'اختر تاريخًا صحيحًا للدرجة.';
    if(!Number.isFinite(+grade.maxScore)||+grade.maxScore<=0)return 'النهاية العظمى يجب أن تكون أكبر من صفر.';
    if(!Number.isFinite(+grade.score)||+grade.score<0)return 'الدرجة لا يمكن أن تكون سالبة.';
    if(+grade.score>+grade.maxScore)return 'الدرجة أكبر من النهاية العظمى.';
    return '';
  }
  function normalizeNote(raw,index){
    raw=raw&&typeof raw==='object'?raw:{};
    return {id:cleanText(raw.id,80)||`note-${index+1}`,title:cleanText(raw.title,140)||'ملاحظة',
      subject:cleanText(raw.subject,90)||'عام',content:cleanText(raw.content,5000),
      updatedAt:Number.isFinite(+raw.updatedAt)?+raw.updatedAt:Date.now(),
      createdAt:Number.isFinite(+raw.createdAt)?+raw.createdAt:Date.now()};
  }
  function normalizeCard(raw,index,todayKey){
    raw=raw&&typeof raw==='object'?raw:{};
    return {id:cleanText(raw.id,80)||`card-${index+1}`,front:cleanText(raw.front,500)||'سؤال',
      back:cleanText(raw.back,1000)||'إجابة',subject:cleanText(raw.subject,90)||'عام',
      dueDate:parseDateKey(raw.dueDate)?raw.dueDate:todayKey,
      intervalDays:Math.max(0,Math.round(+raw.intervalDays)||0),
      reps:Math.max(0,Math.round(+raw.reps)||0),lapses:Math.max(0,Math.round(+raw.lapses)||0),
      lastReviewed:parseDateKey(raw.lastReviewed)?raw.lastReviewed:undefined,
      sourceId:cleanText(raw.sourceId,140)||undefined};
  }
  function normalizePrintSettings(raw,todayKey){
    raw=raw&&typeof raw==='object'?raw:{};
    return {period:['day','week','month'].includes(raw.period)?raw.period:'week',
      template:['classic','color','minimal','ocean','desert','palm','royal','mono','soft','bold'].includes(raw.template)?raw.template:'color',
      date:parseDateKey(raw.date)?raw.date:todayKey,
      title:cleanText(raw.title,100)||'جدول المذاكرة',
      phrase:cleanText(raw.phrase,160)||'خطوة صغيرة كل يوم تصنع فرقًا كبيرًا.'};
  }
  function smartSessionConflicts(candidate,lessons,sessions,ignoreId){
    const out=[];const day=weekdayOfKey(candidate.date);
    for(const lesson of lessons||[]){
      if(!(lesson.days||[]).includes(day))continue;
      if(timeToMinutes(candidate.start)<timeToMinutes(lesson.end)&&timeToMinutes(lesson.start)<timeToMinutes(candidate.end))
        out.push({kind:'lesson',item:lesson,label:lesson.subject});
    }
    for(const other of sessions||[]){
      if(other.id===(ignoreId||candidate.id)||other.date!==candidate.date)continue;
      if(timeToMinutes(candidate.start)<timeToMinutes(other.end)&&timeToMinutes(other.start)<timeToMinutes(candidate.end))
        out.push({kind:other.kind,item:other,label:other.subject});
    }
    return out;
  }
  function generateSmartSchedule(subjectPlan,lessons,settings,existingSessions){
    const cfg=normalizeSmartSettings(settings,settings?.startDate||localDateKey(new Date()));
    const subjects=(subjectPlan||[]).map(s=>normalizeSubjectPlan(s,0)).map(s=>({...s,priority:subjectPriority(s)}))
      .sort((a,b)=>b.priority-a.priority);
    const manual=(existingSessions||[]).filter(x=>x.manual).map((x,i)=>normalizeSmartSession(x,i,cfg.startDate));
    const occupied={};
    const addBusy=(date,start,end)=>{(occupied[date]=occupied[date]||[]).push([start,end]);};
    for(let i=0;i<cfg.durationDays;i++){
      const date=addDaysKey(cfg.startDate,i),day=weekdayOfKey(date);
      for(const lesson of lessonsForDay(lessons,day))addBusy(date,timeToMinutes(lesson.start),timeToMinutes(lesson.end));
    }
    for(const x of manual)addBusy(x.date,timeToMinutes(x.start),timeToMinutes(x.end));
    const queue=[];
    for(const subject of subjects){
      const desired=Math.max(1,Math.round(subject.weeklySessions*cfg.durationDays/7));
      for(let occurrence=0;occurrence<desired;occurrence++)queue.push({subject,occurrence,desired});
    }
    queue.sort((a,b)=>(a.occurrence/Math.max(1,a.subject.priority))-(b.occurrence/Math.max(1,b.subject.priority))||b.subject.priority-a.subject.priority);
    const load={};const subjectDay={};const sessions=[];let unplaced=0;
    const findSlot=(date,minutes,seedOffset)=>{
      const startLimit=timeToMinutes(cfg.dayStart),endLimit=timeToMinutes(cfg.dayEnd);
      const busy=(occupied[date]||[]).slice().sort((a,b)=>a[0]-b[0]);
      const starts=[];
      for(let t=startLimit;t+minutes<=endLimit;t+=5)starts.push(t);
      if(!starts.length)return null;
      const rotated=starts.slice(seedOffset%starts.length).concat(starts.slice(0,seedOffset%starts.length));
      for(const start of rotated){
        const end=start+minutes;
        if(busy.every(([a,b])=>end<=a||start>=b))return start;
      }
      return null;
    };
    queue.forEach(({subject,occurrence},queueIndex)=>{
      const dates=Array.from({length:cfg.durationDays},(_,i)=>addDaysKey(cfg.startDate,i));
      const preferred=dates.filter(date=>!subject.days.length||subject.days.includes(weekdayOfKey(date)));
      const rest=dates.filter(date=>!preferred.includes(date));
      const rotate=(arr,n)=>arr.length?arr.slice(n%arr.length).concat(arr.slice(0,n%arr.length)):arr;
      const ordered=rotate(preferred,cfg.seed+occurrence).concat(rotate(rest,cfg.seed+occurrence))
        .sort((a,b)=>(load[a]||0)-(load[b]||0));
      // إعادة ترتيب خفيفة حسب الحمل مع إبقاء التفضيل: جرّب الأقل حملًا أولًا داخل كل مجموعة
      const score=date=>(subjectDay[subject.id+'|'+date]||0)*1000+(load[date]||0);
      const candidates=[...preferred.slice().sort((a,b)=>score(a)-score(b)||ordered.indexOf(a)-ordered.indexOf(b)),
        ...rest.slice().sort((a,b)=>score(a)-score(b)||ordered.indexOf(a)-ordered.indexOf(b))];
      let placed=null;
      for(const date of candidates){
        const offset=Math.floor(((cfg.seed*37)+(queueIndex*17)+(occurrence*29))%120/5);
        const start=findSlot(date,cfg.sessionMinutes,offset);
        if(start!=null){placed={date,start};break;}
      }
      if(!placed){unplaced++;return;}
      const end=placed.start+cfg.sessionMinutes;
      const session=normalizeSmartSession({id:`gen-${cfg.seed}-${queueIndex+1}-${subject.id}`,kind:'study',subjectId:subject.id,
        subject:subject.name,date:placed.date,start:minutesToTime(placed.start),end:minutesToTime(end),
        minutes:cfg.sessionMinutes,manual:false,color:subject.color},queueIndex,cfg.startDate);
      sessions.push(session);addBusy(session.date,placed.start,end);load[session.date]=(load[session.date]||0)+cfg.sessionMinutes;subjectDay[subject.id+'|'+session.date]=(subjectDay[subject.id+'|'+session.date]||0)+1;
      if(cfg.breakMinutes>0&&end+cfg.breakMinutes<=timeToMinutes(cfg.dayEnd)){
        const breakStart=end,breakEnd=end+cfg.breakMinutes;
        const busy=occupied[session.date]||[];
        if(busy.every(([a,b])=>breakEnd<=a||breakStart>=b)){
          const br=normalizeSmartSession({id:session.id+'-break',kind:'break',subject:'راحة',date:session.date,
            start:minutesToTime(breakStart),end:minutesToTime(breakEnd),minutes:cfg.breakMinutes,manual:false,color:'#94a3b8'},queueIndex,cfg.startDate);
          sessions.push(br);addBusy(br.date,breakStart,breakEnd);
        }
      }
    });
    sessions.sort((a,b)=>a.date.localeCompare(b.date)||timeToMinutes(a.start)-timeToMinutes(b.start));
    return {sessions,unplaced,settings:cfg,manualPreserved:manual.length};
  }
  function examReviewDates(exam,todayKey){
    const left=dateDiffDays(todayKey,exam.date);
    if(left<0)return[];
    if(left===0)return[todayKey];
    const count=Math.min(5,Math.max(1,Math.ceil(left/3)));
    const offsets=new Set();
    for(let i=0;i<count;i++)offsets.add(Math.min(left-1,Math.round(i*(left-1)/Math.max(1,count-1||1))));
    if(count===1)offsets.clear(),offsets.add(0);
    return [...offsets].sort((a,b)=>a-b).map(n=>addDaysKey(todayKey,n));
  }
  function gradePercentage(grade){return grade&&grade.maxScore>0?Math.round(grade.score/grade.maxScore*1000)/10:0;}
  function gradeStats(grades){
    const valid=(grades||[]).filter(g=>!validateGrade(g)).slice().sort((a,b)=>a.date.localeCompare(b.date));
    const bySubject={};
    for(const g of valid){
      const row=bySubject[g.subject]||(bySubject[g.subject]={subject:g.subject,count:0,totalPct:0,best:0,latest:0,latestDate:''});
      const pct=gradePercentage(g);row.count++;row.totalPct+=pct;row.best=Math.max(row.best,pct);
      if(g.date>=row.latestDate){row.latest=pct;row.latestDate=g.date;}
    }
    const subjects=Object.values(bySubject).map(r=>({...r,average:Math.round(r.totalPct/r.count*10)/10}))
      .sort((a,b)=>b.average-a.average);
    const average=valid.length?Math.round(valid.reduce((a,g)=>a+gradePercentage(g),0)/valid.length*10)/10:0;
    const firstHalf=valid.slice(0,Math.floor(valid.length/2)),secondHalf=valid.slice(Math.floor(valid.length/2));
    const avg=list=>list.length?list.reduce((a,g)=>a+gradePercentage(g),0)/list.length:0;
    return {count:valid.length,average,best:valid.length?Math.max(...valid.map(gradePercentage)):0,
      subjects,trend:valid.length>1?Math.round((avg(secondHalf)-avg(firstHalf))*10)/10:0,
      chronological:valid.map(g=>({...g,percentage:gradePercentage(g)}))};
  }
  function scheduleCardReview(card,known,todayKey){
    const base=normalizeCard(card,0,todayKey);
    if(known){
      const interval=base.intervalDays?Math.min(60,Math.max(7,base.intervalDays*2)):7;
      return {...base,intervalDays:interval,reps:base.reps+1,lastReviewed:todayKey,dueDate:addDaysKey(todayKey,interval)};
    }
    return {...base,intervalDays:1,reps:0,lapses:base.lapses+1,lastReviewed:todayKey,dueDate:addDaysKey(todayKey,1)};
  }
  function dueCards(cards,todayKey){
    return (cards||[]).filter(c=>c.dueDate<=todayKey).slice()
      .sort((a,b)=>a.dueDate.localeCompare(b.dueDate)||b.lapses-a.lapses);
  }
  function calendarMonth(year,month){
    const first=new Date(year,month,1);const startOffset=(first.getDay()-6+7)%7; // الأسبوع يبدأ السبت
    const start=new Date(year,month,1-startOffset);const cells=[];
    for(let i=0;i<42;i++){const d=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i);
      cells.push({date:localDateKey(d),day:d.getDate(),inMonth:d.getMonth()===month,weekday:d.getDay()});}
    return {year,month,cells};
  }
  function calendarEventsForDate(state,date){
    const day=weekdayOfKey(date);
    return {
      lessons:lessonsForDay(state.lessons,day),
      sessions:(state.smartSessions||[]).filter(x=>x.date===date).sort((a,b)=>timeToMinutes(a.start)-timeToMinutes(b.start)),
      exams:(state.exams||[]).filter(x=>x.date===date),
      tasks:(state.tasks||[]).filter(x=>x.dueDate===date)
    };
  }
  function printScheduleDays(state,settings){
    const cfg=normalizePrintSettings(settings,settings?.date||localDateKey(new Date()));
    let dates=[];
    if(cfg.period==='day')dates=[cfg.date];
    else if(cfg.period==='week'){
      const offset=(weekdayOfKey(cfg.date)-6+7)%7;const start=addDaysKey(cfg.date,-offset);
      dates=Array.from({length:7},(_,i)=>addDaysKey(start,i));
    }else{
      const d=parseDateKey(cfg.date);const count=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
      dates=Array.from({length:count},(_,i)=>localDateKey(new Date(d.getFullYear(),d.getMonth(),i+1)));
    }
    return dates.map(date=>{
      const events=calendarEventsForDate(state,date);
      const items=[
        ...events.lessons.map(l=>({kind:'lesson',title:l.subject,start:l.start,end:l.end,color:l.color,meta:l.teacher||l.location||''})),
        ...events.sessions.map(x=>({kind:x.kind,title:x.kind==='break'?'راحة':'مذاكرة '+x.subject,start:x.start,end:x.end,color:x.color,meta:x.manual?'يدوية':'ذكية'}))
      ].sort((a,b)=>timeToMinutes(a.start)-timeToMinutes(b.start));
      return {date,weekday:weekdayOfKey(date),items};
    });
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

  return {COUNTRIES,PLANS,SKILLS,TAHSILI_SUBJECTS,PRAYER_METHODS,PRAYER_NAMES,countryById,cityById,priceLabel,seededShuffle,simulationCounts,buildSimulation,makeCode,normalizeCode,redeemCode,daysLeft,shouldWarnExpiry,prayerMethod,prayerTimes,nextPrayer,formatPrayerMinutes,normalizePreferences,premiumStatus,startPremiumTrial,notificationEvents,DAYS,WEEK_ORDER,localDateKey,parseDateKey,addDaysKey,weekdayOfKey,timeToMinutes,minutesToTime,normalizeLesson,normalizeTask,normalizeSubjectPlan,migratePlannerState,lessonsForDay,lessonConflicts,allLessonConflicts,freeSlots,sortTasks,subjectPriority,distributeSubjectSessions,dashboardStats,achievements,dateDiffDays,normalizeSmartSettings,normalizeSmartSession,normalizeExam,normalizeGrade,validateGrade,normalizeNote,normalizeCard,normalizePrintSettings,smartSessionConflicts,generateSmartSchedule,examReviewDates,gradePercentage,gradeStats,scheduleCardReview,dueCards,calendarMonth,calendarEventsForDate,printScheduleDays};
});
