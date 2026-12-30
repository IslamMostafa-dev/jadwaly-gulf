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

  return {COUNTRIES,PLANS,SKILLS,TAHSILI_SUBJECTS,countryById,cityById,priceLabel,seededShuffle,simulationCounts,buildSimulation,makeCode,normalizeCode,redeemCode,daysLeft,shouldWarnExpiry,prayerTimes};
});
