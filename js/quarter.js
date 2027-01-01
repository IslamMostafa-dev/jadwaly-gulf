(function(){
'use strict';
window.JadwalyQuarterFactory=function(deps){
const {Core,$,esc,today,uid,save,render,toast,country,city,prayerData,fetchPrayer,isPremium,fmtDate,go,curriculum,gulf,tahsili,questions,installState,requestInstall,requestNotifications}=deps;
const state=new Proxy({},{get:(_,k)=>deps.state[k],set:(_,k,v)=>{deps.state[k]=v;return true;}});
let library={country:'selected',grade:'all',subject:'all',query:''};
let gpsLocation=null,compassListener=null,compassActive=false,compassHeading=null;
function bearingFromCoordinates(lat,lon){
  lat=Number(lat);lon=Number(lon);
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return null;
  const rad=Math.PI/180,phi1=lat*rad,phi2=21.422487*rad,delta=(39.826206-lon)*rad;
  const y=Math.sin(delta),x=Math.cos(phi1)*Math.tan(phi2)-Math.sin(phi1)*Math.cos(delta);
  return (Math.atan2(y,x)/rad+360)%360;
}
function nearestCity(lat,lon){
  const rad=Math.PI/180;
  let best=null;
  for(const c of Core.COUNTRIES)for(const place of c.cities){
    const dLat=(place.lat-lat)*rad,dLon=(place.lon-lon)*rad;
    const a=Math.sin(dLat/2)**2+Math.cos(lat*rad)*Math.cos(place.lat*rad)*Math.sin(dLon/2)**2;
    const km=6371*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
    if(!best||km<best.km)best={countryId:c.id,cityId:place.id,cityName:place.name,countryName:c.name,km};
  }
  return best;
}
function stopCompass(){
  if(compassListener){
    window.removeEventListener('deviceorientation',compassListener,true);
    window.removeEventListener('deviceorientationabsolute',compassListener,true);
  }
  compassListener=null;compassActive=false;compassHeading=null;
}
function startCompass(){
  if(!('DeviceOrientationEvent' in window)){
    toast('مستشعر اتجاه الهاتف غير مدعوم في هذا المتصفح.');return;
  }
  const DeviceOrientation=window.DeviceOrientationEvent;
  const permission=typeof DeviceOrientation.requestPermission==='function'
    ?DeviceOrientation.requestPermission():Promise.resolve('granted');
  Promise.resolve(permission).then(result=>{
    if(result!=='granted'){toast('لم يتم السماح باستخدام مستشعر الاتجاه.');return;}
    stopCompass();
    let gotHeading=false;
    compassListener=e=>{
      let heading=null;
      if(Number.isFinite(e.webkitCompassHeading))heading=e.webkitCompassHeading;
      else if(Number.isFinite(e.alpha)&&(e.absolute||e.type==='deviceorientationabsolute')){
        const screenAngle=Number(window.screen?.orientation?.angle||0);
        heading=(360-e.alpha+screenAngle)%360;
      }
      if(heading==null)return;
      gotHeading=true;compassActive=true;compassHeading=heading;
      const bearing=bearingFromCoordinates(gpsLocation?.lat??city().lat,gpsLocation?.lon??city().lon);
      const arrow=$('[data-qibla-arrow]'),status=$('#qiblaCompassStatus'),button=$('#prayerCompassToggle');
      if(arrow&&bearing!=null)arrow.style.transform='rotate('+(bearing-heading)+'deg)';
      if(status)status.textContent='البوصلة مفعّلة؛ السهم يوضح اتجاه القبلة بالنسبة لاتجاه الهاتف.';
      if(button)button.textContent='إيقاف البوصلة';
    };
    window.addEventListener('deviceorientation',compassListener,true);
    window.addEventListener('deviceorientationabsolute',compassListener,true);
    window.setTimeout(()=>{
      if(!gotHeading&&compassListener){
        stopCompass();
        const status=$('#qiblaCompassStatus');
        if(status)status.textContent='لم يصل اتجاه من مستشعر الهاتف. استخدم الاتجاه الثابت أو جرّب متصفحًا يدعم البوصلة.';
        const button=$('#prayerCompassToggle');if(button)button.textContent='تفعيل البوصلة';
      }
    },3500);
  }).catch(()=>toast('تعذر تفعيل مستشعر اتجاه الهاتف.'));
}
function useCurrentLocation(){
  if(!navigator.geolocation){toast('تحديد الموقع غير مدعوم في هذا المتصفح.');return;}
  const button=$('#prayerUseLocation');if(button){button.disabled=true;button.textContent='جارٍ تحديد الموقع…';}
  navigator.geolocation.getCurrentPosition(position=>{
    gpsLocation={lat:position.coords.latitude,lon:position.coords.longitude};
    const nearest=nearestCity(gpsLocation.lat,gpsLocation.lon);
    if(nearest&&nearest.countryId===state.countryId&&nearest.km<=120){
      state.cityByCountry[state.countryId]=nearest.cityId;
      save();
      toast('تم تحديد موقعك بالقرب من '+nearest.cityName+'. مواقيت الصلاة تستخدم المدينة الأقرب.');
    }else{
      toast('تم تحديد موقعك لاتجاه القبلة. لم نغيّر المدينة لأن أقرب مدينة مدعومة بعيدة أو في دولة أخرى؛ اختر مدينتك يدويًا للمواقيت.');
    }
    render();
  },error=>{
    const messages={1:'رفضت إذن الموقع. يمكنك اختيار المدينة يدويًا.',2:'تعذر تحديد موقعك حاليًا.',3:'انتهت مهلة تحديد الموقع. حاول مرة أخرى.'};
    toast(messages[error.code]||'تعذر تحديد الموقع.');
    if(button){button.disabled=false;button.textContent='استخدام موقعي الحالي';}
  },{enableHighAccuracy:true,timeout:12000,maximumAge:300000});
}

function prefs(){state.preferences=Core.normalizePreferences(state.preferences);return state.preferences;}
function countdownLabel(minutes){
  minutes=Math.max(0,Math.round(minutes));
  if(minutes<60)return minutes+' دقيقة';
  const h=Math.floor(minutes/60),m=minutes%60;
  return h+(h===1?' ساعة':' ساعات')+(m?' و'+m+' دقيقة':'');
}
function nextPrayerInfo(){
  const tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1);
  const pref=prefs().prayer;
  const tomorrowData=Core.prayerTimes(state.countryId,tomorrow,city().id,{method:pref.method,asr:pref.asr});
  return Core.nextPrayer(prayerData(),new Date(),tomorrowData);
}
function prayerSettingsHtml(prefix='prayer'){
  const pref=prefs().prayer,method=Core.prayerMethod(state.countryId,pref.method);
  return `<form id="${prefix}SettingsForm" class="settings-form">
    <div class="form-grid">
      <label class="field">الدولة<select class="input" name="country">${Core.COUNTRIES.map(c=>`<option value="${c.id}" ${c.id===state.countryId?'selected':''}>${c.flag} ${c.name}</option>`).join('')}</select></label>
      <label class="field">المدينة<select class="input" name="city">${country().cities.map(ct=>`<option value="${ct.id}" ${ct.id===city().id?'selected':''}>${ct.name}</option>`).join('')}</select></label>
      <label class="field">طريقة الحساب<select class="input" name="method">${Core.PRAYER_METHODS.map(m=>`<option value="${m.id}" ${m.id===pref.method?'selected':''}>${m.name}${m.id==='auto'?' ('+method.name+')':''}</option>`).join('')}</select></label>
      <label class="field">مذهب العصر<select class="input" name="asr"><option value="standard" ${pref.asr==='standard'?'selected':''}>الجمهور — ظل المثل</option><option value="hanafi" ${pref.asr==='hanafi'?'selected':''}>الحنفي — ظل المثلين</option></select></label>
      <label class="field">تنبيه قبل الأذان (دقيقة)<input class="input" name="reminderMinutes" type="number" min="0" max="60" step="1" value="${pref.reminderMinutes}"></label>
    </div>
    <label class="check-line"><input type="checkbox" name="notify" ${pref.notify?'checked':''}> تذكير المتصفح بالصلاة أثناء فتح التطبيق</label>
    <p class="muted small">المتصفح لا يضمن تنبيهًا بعد إغلاق التطبيق أو إيقافه من النظام؛ الإشعارات هنا تعمل أثناء فتح الصفحة/تثبيتها ونشاطها، وليست بديلًا عن تطبيق أذان أو منبه الجهاز.</p>
    <div class="row"><button class="btn">حفظ إعدادات الصلاة</button><button type="button" class="btn secondary" id="${prefix}Refresh">تحديث المواقيت عند الاتصال</button></div>
  </form>`;
}
function bindPrayerSettings(prefix='prayer'){
  const form=$('#'+prefix+'SettingsForm');if(!form)return;
  form.elements.country.onchange=e=>{
    state.countryId=e.target.value;state.prayerCache=null;
    if(state.countryId==='sa'&&state.examTab==='gulf')state.examTab='qudrat';
    save();render();toast('تم تغيير الدولة إلى '+country().name);
  };
  form.onsubmit=e=>{
    e.preventDefault();const f=new FormData(form),pref=prefs();
    state.cityByCountry[state.countryId]=String(f.get('city'));
    pref.prayer={method:String(f.get('method')),asr:String(f.get('asr')),
      reminderMinutes:Number(f.get('reminderMinutes')),notify:!!f.get('notify')};
    state.preferences=Core.normalizePreferences(pref);state.prayerCache=null;save();render();
    toast('تم حفظ إعدادات الصلاة.');fetchPrayer(true);
    if(pref.prayer.notify&&'Notification' in window&&Notification.permission==='default')requestNotifications(true);
  };
  const refresh=$('#'+prefix+'Refresh');
  if(refresh)refresh.onclick=async()=>{
    if(!navigator.onLine)return toast('أنت غير متصل؛ المعروض هو الحساب المحلي التقريبي.');
    toast(await fetchPrayer(true)?'تم تحديث مواقيت الصلاة.':'تعذر جلب المواقيت؛ المعروض هو الحساب المحلي التقريبي.');
  };
}
function hijriDateInfo(date=new Date()){
  let formatter;
  try{formatter=new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura',{day:'numeric',month:'long',year:'numeric'});}
  catch(e){formatter=new Intl.DateTimeFormat('ar-SA-u-ca-islamic',{day:'numeric',month:'long',year:'numeric'});}
  const parts=formatter.formatToParts(date);
  const month=parts.find(p=>p.type==='month')?.value||'';
  return {text:formatter.format(date),month,isRamadan:/رمضان|ramadan/i.test(month)};
}
function qiblaBearing(){
  const place=city();
  return bearingFromCoordinates(gpsLocation?.lat??place.lat,gpsLocation?.lon??place.lon);
}
function renderPrayer(app){
  const p=prayerData(),next=nextPrayerInfo(),pref=prefs().prayer;
  const hijri=hijriDateInfo(),qibla=qiblaBearing();
  app.innerHTML=`<section class="page-head"><div><p class="eyebrow">${country().flag} ${country().name} • ${esc(city().name)}</p>
    <h1>🕌 مواقيت الصلاة</h1><p class="muted">الدولة والمدينة وطريقة الحساب ومذهب العصر والتنبيه، مع عدّ تنازلي للصلاة التالية.</p></div>
    <span class="pill">${esc(p.methodName||Core.prayerMethod(state.countryId,pref.method).name)}</span></section>
  <section class="hero prayer-hero"><div><p class="eyebrow">الصلاة التالية</p><h2><span data-prayer-next-name>${next.name}${next.tomorrow?' غدًا':''}</span> • <span data-prayer-next-time>${next.time}</span></h2>
    <p>متبقي تقريبًا <strong data-prayer-countdown>${countdownLabel(next.remainingMinutes)}</strong></p>
    <p class="prayer-hijri-date">${esc(hijri.text)} ${hijri.isRamadan?'• 🌙 رمضان كريم':''}</p></div>
    <div class="prayer-next-time" aria-hidden="true">🕌</div></section>
  <div class="dashboard-grid">
    <section class="card"><h2>مواقيت اليوم — ${esc(p.city)}</h2>
      <div class="prayer-grid prayer-grid-full">${Object.entries(Core.PRAYER_NAMES).map(([id,name])=>`<div class="prayer ${next.id===id&&!next.tomorrow?'next':''}"><span>${name}</span><strong>${esc(p[id])}</strong>${id==='sunrise'?'<small>نهاية وقت الفجر — ليست صلاة</small>':(next.id===id&&!next.tomorrow?'<small>التالية</small>':'')}</div>`).join('')}</div>
      <p class="muted small">المصدر: ${esc(p.source)} • المنطقة الزمنية: ${esc(p.timezone||country().timezone)} • العصر: ${p.asrSchool==='hanafi'?'الحنفي':'الجمهور'}.</p>
      <p class="alert" style="margin:12px 0 0">${esc(p.accuracy||'قد تختلف الدقائق حسب طريقة الحساب؛ تحقق من تقويم مدينتك/مسجدك.')} عند الاتصال تُجلب المواقيت من Aladhan بالطريقة والمذهب المختارين، ودون اتصال يُستخدم حساب شمسي محلي تقريبي.</p>
    </section>
    <section class="card qibla-card"><div class="qibla-info"><h2>🧭 اتجاه القبلة</h2>
      <p class="muted small">${gpsLocation?'من موقعك الحالي':'من '+esc(city().name)} إلى الكعبة</p>
      ${qibla==null?'<p class="muted">إحداثيات الموقع غير متاحة.</p>':`<strong class="qibla-degree">${Math.round(qibla)}°</strong><p class="muted small">من اتجاه الشمال مع عقارب الساعة</p>`}
      <div class="row qibla-actions"><button type="button" class="btn secondary" id="prayerUseLocation">استخدام موقعي الحالي</button><button type="button" class="btn secondary" id="prayerCompassToggle">${compassActive?"إيقاف البوصلة":"تفعيل البوصلة"}</button></div>
      <p class="muted small" id="qiblaCompassStatus" aria-live="polite">${compassActive?"البوصلة مفعّلة؛ السهم يوضح اتجاه القبلة بالنسبة لاتجاه الهاتف.":"الاتجاه الثابت يعتمد على المدينة المختارة. تحديد الموقع اختياري ولا يُحفظ على الخادم."}</p>
    </div>
    ${qibla==null?'':`<div class="qibla-dial" role="img" aria-label="اتجاه القبلة ${Math.round(qibla)} درجة"><span class="qibla-north">ش</span><span class="qibla-arrow" data-qibla-arrow style="transform:rotate(${qibla!=null&&compassActive&&compassHeading!=null?qibla-compassHeading:qibla}deg)">▲</span><span class="qibla-center">القبلة</span></div>`}
    </section>
    <section class="card"><h2>إعدادات الصلاة والتنبيه</h2>${prayerSettingsHtml('prayer')}</section>
  </div>
  ${hijri.isRamadan?`<section class="card ramadan-note"><h2>🌙 وضع رمضان</h2><p>رمضان حسب التقويم الهجري في جهازك. اعتبر الفجر بداية الإمساك والمغرب وقت الإفطار، وتحقق من تقويم المسجد المحلي عند اختلاف الدقائق.</p></section>`:''}`;
  bindPrayerSettings('prayer');
  const locationButton=$('#prayerUseLocation');
  if(locationButton)locationButton.onclick=useCurrentLocation;
  const compassButton=$('#prayerCompassToggle');
  if(compassButton)compassButton.onclick=()=>{
    if(compassActive){stopCompass();compassButton.textContent='تفعيل البوصلة';$('#qiblaCompassStatus').textContent='تم إيقاف البوصلة؛ الاتجاه الثابت ما زال متاحًا.';}
    else startCompass();
  };
  fetchPrayer();
}

const GUIDE=[
 ['المنظّم اليومي','🏠',[['home','الرئيسية','زغلول وإحصاءات وجدول أسبوع ودروس ومهام وصلاة'],['lessons','الدروس','أيام متعددة وتعارضات ومعلم ومكان'],['tasks','المهام','أهمية واستحقاق وترتيب تلقائي'],['focus','التركيز','جلسات وراحة وسجل'],['plan','خطة المواد','أولوية الأضعف وتوزيع جلسات']]],
 ['الدراسة الذكية','🧠',[['smart','المنظّم الذكي','جلسات وراحات حول الدروس'],['calendar','التقويم','دروس وجلسات وامتحانات ومهام'],['exams','الامتحانات','عدّ تنازلي ومراجعة موزعة'],['grades','الدرجات','نسب ومتوسطات وتطور'],['notes','الملاحظات','بحث وحفظ تلقائي'],['cards','البطاقات','تكرار متباعد وغلطات كبطاقات'],['print','طباعة الجداول','يومي وأسبوعي وشهري']]],
 ['الخليج والتعلم','🌴',[['qudrat','الاختبارات','قدرات وتحصيلي وتدريب دولتك ومحاكاة'],['curriculum','مناهج دولتك','الصفوف والمسارات والمراجع الرسمية'],['library','المكتبة الخليجية','محتوى حسب دولة وصف ومادة'],['prayer','الصلاة','مدينة وطريقة ومذهب وعدّ تنازلي']]],
 ['الحساب والتطبيق','⚙️',[['premium','بريميوم','أسعار دولة وتجربة ومقارنة وأكواد'],['settings','الإعدادات','عام ومتقدم وحساب ومزامنة ونسخ احتياطي وإشعارات وزغلول ومظهر وتثبيت']]]
];
function renderGuide(app){
  const install=installState();
  app.innerHTML=`<section class="page-head"><div><p class="eyebrow">دليل أقسام الخليج</p><h1>🧭 كل قسم في مكانه</h1>
    <p class="muted">نسخة خليجية بمنظّم كامل ومظهر وسعر ومحتوى ومواقيت حسب دولتك، من غير ما تنقص المجاني.</p></div>
    <span class="pill">${country().flag} ${country().name} • ${esc(city().name)}</span></section>
  <section class="hero country-hero"><div class="hero-motif" aria-hidden="true">${country().theme.motif}</div>
    <h2>${country().theme.welcome} في جدولي الخليج</h2><p>${country().theme.tagline} البريميوم يبدأ من ${Core.priceLabel(state.countryId,'monthly')} شهريًا بعملة ${country().currency}.</p>
    <div class="row" style="margin-top:14px"><button class="btn gold" data-go="library">المكتبة الخليجية</button>
    <button class="btn secondary hero-secondary" data-go="prayer">مواقيت الصلاة</button>
    <button class="btn secondary hero-secondary" id="guideInstall" ${install.installed?'disabled':''}>${install.installed?'التطبيق مثبّت ✓':'تثبيت التطبيق'}</button></div>
    <p class="small">${install.installed?'يعمل من الشاشة الرئيسية ودون اتصال بعد أول تحميل.':install.available?'يمكن تثبيته الآن من المتصفح.':'إن لم يظهر زر التثبيت، افتح قائمة المتصفح واختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».'}</p></section>
  ${GUIDE.map(group=>`<section class="more-group"><h2>${group[1]} ${group[0]}</h2><div class="more-grid">
    ${group[2].map(x=>`<button type="button" class="more-card" data-go="${x[0]}"><strong>${x[1]}</strong><small>${x[2]}</small></button>`).join('')}
  </div></section>`).join('')}
  <div class="dashboard-grid">
    <section class="card"><h2>🔔 حدود الإشعارات بصراحة</h2><p class="muted">إشعارات الدروس والمهام والامتحانات والصلاة تعمل من المتصفح أثناء فتح التطبيق أو نشاطه بعد منح الإذن. لا يضمن المتصفح الإرسال بعد إغلاقه أو تقييد البطارية؛ للمواعيد الحرجة استخدم منبه الجهاز أيضًا.</p>
      <button class="btn secondary" data-go="settings">ضبط الإشعارات</button></section>
    <section class="card"><h2>💾 الحساب والنسخ الاحتياطي</h2><p class="muted">البيانات محلية افتراضيًا. صدّر نسخة JSON أو كود مزامنة، أو اربط خادم جدولي للمزامنة السحابية والأكواد. لا يُصدَّر رمز الجلسة في النسخة المحلية.</p>
      <button class="btn secondary" data-go="settings">الحساب والنسخ الاحتياطي</button></section>
  </div>`;
  const b=$('#guideInstall');if(b)b.onclick=()=>requestInstall();
}

function libraryItems(){
  const items=[];
  const add=(item)=>items.push({id:item.id,country:item.country||'all',grade:item.grade||'all',
    subject:item.subject,title:item.title,body:item.body,go:item.go||'qudrat',kind:item.kind||'محتوى',source:item.source||'بداية أصلية'});
  for(const c of Core.COUNTRIES){
    const pool=c.id==='sa'?questions.concat(tahsili):gulf.questions.filter(q=>q.country===c.id);
    add({id:'bank-'+c.id,country:c.id,subject:c.id==='sa'?'قدرات وتحصيلي':'تدريب عام',
      title:'بنك تدريب '+c.name,body:`${pool.length} سؤال بداية أصلي بشرح، مصنف بالمهارة/المادة والموضوع. لا يدّعي مطابقة منهج رسمي.`,
      go:'qudrat',kind:'بنك أسئلة'});
    add({id:'plan-'+c.id,country:c.id,subject:'مهارات مذاكرة',
      title:'خطة أسبوع خليجية — '+c.name,body:'ثلاث جلسات قصيرة، مراجعة غلطات، بطاقات متباعدة، وجدول يراعي الدروس والصلاة في '+c.cities[0].name+'.',
      go:'plan',kind:'خطة'});
    add({id:'prayer-'+c.id,country:c.id,subject:'صلاة وتنظيم',
      title:'تنظيم اليوم حول الصلاة — '+c.name,body:'مدن رئيسية وطريقة حساب ومذهب عصر وتنبيه قبل الأذان وعدّ تنازلي.',
      go:'prayer',kind:'تنظيم'});
  }
  if(curriculum)for(const grade of curriculum.grades){
    const seen=new Set();
    for(const track of grade.tracks)for(const sub of track.subjects){
      if(seen.has(sub.name))continue;seen.add(sub.name);
      add({id:`curr-${grade.id}-${sub.id}`,country:'sa',grade:grade.id,subject:sub.name,
        title:`${sub.icon||'📘'} ${sub.name} — ${grade.name}`,
        body:`${sub.units.length} وحدات بداية أصلية بمهام وبطاقات، ضمن مسارات الثانوية السعودي. راجع خطة مدرستك قبل الاعتماد.`,
        go:'curriculum',kind:'منهج'});
    }
  }
  const subjects=[['رياضيات','نسب وتناسب ومعادلات وهندسة بتدريب قصير وشرح.'],
    ['لغة عربية','تناظر وإكمال جمل وخطأ سياقي واستيعاب مقروء.'],
    ['لغة إنجليزية','مفردات وقواعد وفهم مقروء بمواقف مدرسية خليجية.'],
    ['علوم','فيزياء وكيمياء وأحياء بمفاهيم بداية وأسئلة تطبيقية.']];
  for(const c of Core.COUNTRIES)for(const [subject,body] of subjects)
    add({id:`mini-${c.id}-${subject}`,country:c.id,subject,title:`${subject} — بداية ${c.name}`,body,go:'qudrat',kind:'مادة بداية'});
  return items;
}
function renderLibrary(app){
  const selectedCountry=library.country==='selected'?state.countryId:library.country;
  const all=libraryItems();
  const query=library.query.trim().toLowerCase();
  const scoped=all.filter(x=>(selectedCountry==='all'||x.country===selectedCountry||x.country==='all')&&
    (library.grade==='all'||x.grade===library.grade));
  const subjects=[...new Set(scoped.map(x=>x.subject))].sort((a,b)=>a.localeCompare(b,'ar'));
  if(library.subject!=='all'&&!subjects.includes(library.subject))library.subject='all';
  const items=scoped.filter(x=>(library.subject==='all'||x.subject===library.subject)&&
    (!query||(x.title+' '+x.body+' '+x.subject).toLowerCase().includes(query)));
  app.innerHTML=`<section class="page-head"><div><p class="eyebrow">محتوى منظم لا منسوخ</p><h1>📚 المكتبة الخليجية</h1>
    <p class="muted">حسب الدولة والصف والمادة، بمواد بداية أصلية وروابط داخلية للتدريب والمنهج والبطاقات. لا محتوى مصري أو رسمي منسوخ، ولا ادعاء مطابقة منهج.</p></div>
    <span class="pill">${items.length} عنصر</span></section>
  <section class="card"><form id="libraryFilters" class="form-grid">
    <label class="field">الدولة<select class="input" name="country"><option value="selected" ${library.country==='selected'?'selected':''}>دولتي (${country().name})</option>
      <option value="all" ${library.country==='all'?'selected':''}>كل دول الخليج</option>
      ${Core.COUNTRIES.map(c=>`<option value="${c.id}" ${library.country===c.id?'selected':''}>${c.flag} ${c.name}</option>`).join('')}</select></label>
    <label class="field">الصف<select class="input" name="grade"><option value="all">كل الصفوف</option>
      ${(curriculum?.grades||[]).map(g=>`<option value="${g.id}" ${library.grade===g.id?'selected':''}>${g.name}</option>`).join('')}</select></label>
    <label class="field">المادة<select class="input" name="subject"><option value="all">كل المواد</option>
      ${subjects.map(s=>`<option ${library.subject===s?'selected':''}>${esc(s)}</option>`).join('')}</select></label>
    <label class="field">بحث<input class="input" name="query" type="search" autocomplete="off" value="${esc(library.query)}" placeholder="ابحث عن مادة أو مهارة"></label>
    <div class="row"><button class="btn">تصفية</button><button type="button" class="btn secondary" id="libraryReset">إعادة ضبط</button></div>
  </form></section>
  <div class="grid library-grid">${items.length?items.map(x=>`<article class="card library-card">
      <div class="row spread"><span class="pill">${esc(x.kind)}</span><span>${x.country==='all'?'🌴 الخليج':Core.countryById(x.country).flag+' '+Core.countryById(x.country).name}</span></div>
      <h2>${esc(x.title)}</h2><p class="muted">${esc(x.body)}</p>
      <p class="small muted">${esc(x.subject)}${x.grade!=='all'?' • '+esc(curriculum?.grades.find(g=>g.id===x.grade)?.name||x.grade):''} • ${esc(x.source)}</p>
      <div class="row"><button class="btn" data-library-go="${esc(x.id)}">${x.country!=='all'&&x.country!==state.countryId?'التبديل إلى '+Core.countryById(x.country).name+' وفتح القسم':'فتح القسم'}</button>
      <button class="btn secondary" data-library-card="${esc(x.id)}">إضافة كبطاقة</button>
      <button class="btn secondary" data-library-task="${esc(x.id)}">مهمة مراجعة</button></div>
    </article>`).join(''):'<section class="card"><h2>لا نتائج</h2><p class="muted">غيّر الدولة أو الصف أو المادة أو كلمة البحث.</p></section>'}</div>`;
  $('#libraryFilters').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);
    library={country:String(f.get('country')),grade:String(f.get('grade')),subject:String(f.get('subject')),query:String(f.get('query')||'')};render();};
  $('#libraryReset').onclick=()=>{library={country:'selected',grade:'all',subject:'all',query:''};render();};
  app.querySelectorAll('[data-library-go]').forEach(b=>b.onclick=()=>{
    const x=all.find(i=>i.id===b.dataset.libraryGo);if(!x)return;
    if(x.country!=='all'&&x.country!==state.countryId){
      if(!confirm('هذا المحتوى خاص بـ'+Core.countryById(x.country).name+'. التبديل إلى هذه الدولة وفتح القسم؟'))return;
      state.countryId=x.country;state.prayerCache=null;
      state.examTab=x.country==='sa'?'qudrat':'gulf';save();
      toast('تم التبديل إلى '+country().name);
    }
    go(x.go);
  });
  app.querySelectorAll('[data-library-card]').forEach(b=>b.onclick=()=>{
    const x=all.find(i=>i.id===b.dataset.libraryCard);if(!x)return;
    const sourceId='library-card-'+x.id;
    if(state.cards.some(c=>c.sourceId===sourceId))return toast('هذه البطاقة موجودة من قبل.');
    state.cards.push(Core.normalizeCard({id:uid(),sourceId,front:'ما أهم نقطة في: '+x.title+'؟',back:x.body,subject:x.subject,dueDate:today()},0,today()));
    save();toast('أُضيفت إلى البطاقات المتباعدة.');
  });
  app.querySelectorAll('[data-library-task]').forEach(b=>b.onclick=()=>{
    const x=all.find(i=>i.id===b.dataset.libraryTask);if(!x)return;
    const sourceId='library-task-'+x.id+'-'+today();
    if(state.tasks.some(t=>t.sourceId===sourceId))return toast('مهمة مراجعة اليوم موجودة من قبل.');
    state.tasks.push(Core.normalizeTask({id:uid(),sourceId,title:'مراجعة: '+x.title,subject:x.subject,dueDate:today(),dueTime:'17:00',priority:'normal',estimate:25},0,today()));
    save();toast('أُضيفت مهمة مراجعة إلى اليوم.');
  });
}

return {renderPrayer,renderGuide,renderLibrary,prayerSettingsHtml,bindPrayerSettings,nextPrayerInfo,countdownLabel,libraryItems};
};
})();
