(function(){
'use strict';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const countryNames={sa:'السعودية',ae:'الإمارات',kw:'الكويت',qa:'قطر',om:'عمان',bh:'البحرين'};
const planNames={monthly:'شهري',quarterly:'ثلاثة أشهر',yearly:'سنوي'};
const PAGE_SIZE=20;
// الأسرار وجلسة المالك في ذاكرة الصفحة فقط: لا localStorage ولا sessionStorage ولا cookies.
let adminSessionToken='';
let adminSessionExpiresAt=0;
let users=[];
let busy=false;
const pages={
  users:{offset:0,total:0},
  orders:{offset:0,total:0},
  audit:{offset:0,total:0},
  codes:{offset:0,total:0}
};

function apiBase(){
  const value=$('#apiBase').value.trim().replace(/\/+$/,'');
  const raw=value||location.origin;
  let url;
  try{url=new URL(raw);}catch{throw new Error('عنوان خادم API غير صالح.');}
  const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if(url.protocol!=='https:'&&!(url.protocol==='http:'&&local))
    throw new Error('عنوان خادم API يجب أن يكون HTTPS، ولا يُقبل HTTP إلا لـlocalhost.');
  if(url.username||url.password||url.search||url.hash)
    throw new Error('عنوان خادم API لا يجوز أن يحتوي بيانات دخول أو معاملات أو جزءًا بعد #.');
  return url.toString().replace(/\/+$/,'');
}
function setStatus(message,type=''){
  const el=$('#status');el.textContent=message;el.className='status '+type;
  el.setAttribute('role',type==='error'?'alert':'status');
}
function fmtDate(ts){return ts?new Intl.DateTimeFormat('ar',{dateStyle:'medium',timeStyle:'short'}).format(new Date(ts)):'—';}
function setBusy(value){
  busy=value;
  document.querySelectorAll('#connectForm button,#codeForm button,#premiumForm button,#backupBtn,[data-refresh],[data-page-prev],[data-page-next]')
    .forEach(b=>{b.disabled=value;});
  if(!value)updatePagination();
}
async function fetchJson(path,headers,options={}){
  if(!navigator.onLine)throw new Error('أنت غير متصل بالإنترنت. تحقق من الاتصال ثم حاول مجددًا.');
  let res;
  try{
    res=await fetch(apiBase()+path,{...options,
      headers:{'Content-Type':'application/json',...headers,...(options.headers||{})}});
  }catch(e){
    if(e&&/HTTPS|عنوان خادم/.test(e.message))throw e;
    throw new Error('تعذر الوصول إلى الخادم. تحقق من عنوان الخادم والاتصال ثم حاول مجددًا.');
  }
  const json=await res.json().catch(()=>({}));
  if(!res.ok){
    const err=new Error(json.error||('خطأ خادم '+res.status));
    err.status=res.status;err.adminSessionExpired=Boolean(json.adminSessionExpired);
    throw err;
  }
  return json;
}
async function api(path,options={}){
  if(!adminSessionToken)throw new Error('اتصل أولًا لإنشاء جلسة مالك قصيرة.');
  if(adminSessionExpiresAt&&Date.now()>=adminSessionExpiresAt){
    adminSessionToken='';adminSessionExpiresAt=0;
    throw new Error('انتهت جلسة المالك القصيرة؛ أدخل المفتاح وTOTP من جديد.');
  }
  try{
    return await fetchJson(path,{'X-Admin-Session':adminSessionToken},options);
  }catch(e){
    if(e.adminSessionExpired){adminSessionToken='';adminSessionExpiresAt=0;}
    throw e;
  }
}
function renderUsers(list){
  users=list||[];
  $('#usersBody').innerHTML=users.length?users.map(u=>`<tr><td class="code">${esc(u.email)}</td><td>${esc(u.name||'—')}</td><td>${esc(countryNames[u.countryId]||u.countryId)}</td><td>${u.emailVerified?'✅ موثق':'غير موثق'}</td><td>${u.premiumUntil>Date.now()?'★ '+esc(fmtDate(u.premiumUntil)):'مجاني'}</td><td>${esc(fmtDate(u.createdAt))}</td></tr>`).join('')
    :'<tr><td colspan="6" class="muted">لا مستخدمين في هذه الصفحة.</td></tr>';
  const selected=$('#premiumUser').value;
  $('#premiumUser').innerHTML=users.length?users.map(u=>`<option value="${esc(u.id)}">${esc(u.email)} — ${esc(countryNames[u.countryId]||u.countryId)}${u.emailVerified?'':' (غير موثق)'}</option>`).join('')
    :'<option value="">لا مستخدمين في هذه الصفحة</option>';
  if(users.some(u=>u.id===selected))$('#premiumUser').value=selected;
}
function renderOrders(list){
  const orders=list||[];
  $('#ordersBody').innerHTML=orders.length?orders.map(o=>`<tr><td>${esc(fmtDate(o.at))}</td><td class="code">${esc(o.email||'—')}</td><td>${esc(countryNames[o.countryId]||o.countryId)} / ${esc(planNames[o.planId]||o.planId)}</td><td>${esc(o.amount)} ${esc(o.currency)}</td><td>${o.refundedAt?'مسترد/ملغي':(o.mode==='code'?'توليد كود':'تفعيل مباشر')}</td></tr>`).join('')
    :'<tr><td colspan="5" class="muted">لا طلبات في هذه الصفحة.</td></tr>';
}
function renderCodes(list){
  const codes=list||[];
  $('#codesBody').innerHTML=codes.length?codes.map(c=>`<tr><td class="code">${esc(c.codeHint)}</td><td>${esc(countryNames[c.countryId]||c.countryId)} / ${esc(planNames[c.planId]||c.planId)}</td><td>${esc(c.price)} ${esc(c.currency)}</td><td>${esc(c.usesLeft)} / ${esc(c.usesTotal)}</td><td>${esc(c.source)}</td><td>${esc(fmtDate(c.lastUsedAt))}</td></tr>`).join('')
    :'<tr><td colspan="6" class="muted">لا أكواد في هذه الصفحة.</td></tr>';
}
function renderAudit(list){
  const rows=list||[];
  $('#auditBody').innerHTML=rows.length?rows.map(a=>`<tr><td>${esc(fmtDate(a.at))}</td><td class="code">${esc(a.action)}</td><td>${esc(a.actor)}</td><td class="code">${esc(a.targetType||'—')}${a.targetId?' · '+esc(a.targetId):''}</td><td class="code">${esc(JSON.stringify(a.metadata||{}))}</td></tr>`).join('')
    :'<tr><td colspan="5" class="muted">لا أحداث تدقيق في هذه الصفحة.</td></tr>';
}
function updatePagination(){
  for(const [key,page] of Object.entries(pages)){
    const info=document.getElementById(key+'PageInfo');
    if(info){
      const from=page.total?page.offset+1:0;
      const to=Math.min(page.total,page.offset+PAGE_SIZE);
      info.textContent=page.total?`${from}–${to} من ${page.total}`:'0 من 0';
    }
    document.querySelectorAll(`[data-page-prev="${key}"]`)
      .forEach(b=>{b.disabled=busy||page.offset<=0;});
    document.querySelectorAll(`[data-page-next="${key}"]`)
      .forEach(b=>{b.disabled=busy||page.offset+PAGE_SIZE>=page.total;});
  }
}
async function refresh(){
  // طلبات متوازية آمنة لأنها تستخدم جلسة المالك القصيرة لا رمز TOTP نفسه.
  let usersRes,ordersRes,codesRes,auditRes;
  for(let attempt=0;attempt<2;attempt++){
    [usersRes,ordersRes,codesRes,auditRes]=await Promise.all([
      api(`/api/admin/users?limit=${PAGE_SIZE}&offset=${pages.users.offset}`),
      api(`/api/admin/orders?limit=${PAGE_SIZE}&offset=${pages.orders.offset}`),
      api(`/api/admin/codes?limit=${PAGE_SIZE}&offset=${pages.codes.offset}`),
      api(`/api/admin/audit?limit=${PAGE_SIZE}&offset=${pages.audit.offset}`)
    ]);
    pages.users.total=usersRes.totalUsers||0;
    pages.orders.total=ordersRes.total||0;
    pages.codes.total=codesRes.total||0;
    pages.audit.total=auditRes.total||0;
    let clamped=false;
    for(const page of Object.values(pages)){
      if(page.offset>0&&page.offset>=page.total){
        page.offset=Math.max(0,Math.floor((page.total-1)/PAGE_SIZE)*PAGE_SIZE);
        clamped=true;
      }
    }
    if(!clamped)break;
  }
  renderUsers(usersRes.users);
  renderOrders(ordersRes.orders);
  renderCodes(codesRes.codes);
  renderAudit(auditRes.auditLog);
  $('#statUsers').textContent=pages.users.total;
  $('#statOrders').textContent=pages.orders.total;
  $('#statCodes').textContent=pages.codes.total;
  $('#statPremium').textContent=usersRes.totalPremiumActive??'—';
  updatePagination();
}
async function refreshAfterOperation(successMessage){
  // نجاح العملية مستقل عن نجاح تحديث القوائم: لا نحوّل عملية ناجحة إلى خطأ.
  try{
    await refresh();
    setStatus(successMessage,'ok');
  }catch(e){
    setStatus(successMessage+' لكن تعذر تحديث القوائم: '+e.message,'error');
  }
}
async function runOperation(operation){
  if(busy)return;
  setBusy(true);
  try{await operation();}
  catch(err){setStatus(err.message,'error');}
  finally{setBusy(false);}
}
async function copyText(text){
  try{await navigator.clipboard.writeText(text);setStatus('تم النسخ.','ok');}
  catch{setStatus('تعذر النسخ التلقائي؛ انسخ النص الظاهر يدويًا.','error');}
}
function clearSecretsFromPage(){
  adminSessionToken='';adminSessionExpiresAt=0;
  $('#adminKey').value='';$('#adminTotp').value='';
  renderUsers([]);renderOrders([]);renderCodes([]);renderAudit([]);
  for(const page of Object.values(pages)){page.offset=0;page.total=0;}
  ['statUsers','statOrders','statCodes','statPremium'].forEach(id=>$('#'+id).textContent='—');
  $('#generatedCodeValue').textContent='';$('#resetTokenValue').textContent='';$('#verifyTokenValue').textContent='';
  $('#generatedCode').hidden=true;$('#resetTokenResult').hidden=true;$('#verifyTokenResult').hidden=true;
  updatePagination();
}

function init(){
  $('#apiBase').value=location.protocol.startsWith('http')?location.origin:'http://127.0.0.1:8787';
  updatePagination();
  $('#connectForm').addEventListener('submit',e=>{
    e.preventDefault();
    runOperation(async()=>{
      const adminKey=$('#adminKey').value;
      const adminTotp=$('#adminTotp').value.trim();
      if(!adminKey&&adminSessionToken){
        await refreshAfterOperation('جلسة المالك الحالية ما زالت صالحة، والبيانات محدثة.');
        return;
      }
      if(!adminKey)throw new Error('أدخل مفتاح المالك أولًا.');
      setStatus('جارٍ إنشاء جلسة مالك قصيرة وتحميل البيانات…');
      const session=await fetchJson('/api/admin/session',{
        'X-Admin-Key':adminKey,
        ...(adminTotp?{'X-Admin-Totp':adminTotp}:{})
      },{method:'POST',body:'{}'});
      adminSessionToken=session.adminSessionToken;
      adminSessionExpiresAt=session.expiresAt||(Date.now()+10*60000);
      // لا نحتفظ بالمفتاح أو TOTP بعد إنشاء الجلسة.
      $('#adminKey').value='';$('#adminTotp').value='';
      await refreshAfterOperation('متصل بجلسة مالك قصيرة. البيانات محدثة، ولا أسرار محفوظة في المتصفح.');
    });
  });
  $('#clearKey').addEventListener('click',()=>{
    if(busy)return;
    const token=adminSessionToken;
    clearSecretsFromPage();
    setStatus('تم مسح الجلسة والبيانات المعروضة من الصفحة.');
    $('#adminKey').focus();
    if(token){
      // إلغاء أفضل جهد على الخادم دون إبقاء الرمز في الصفحة.
      try{
        fetch(apiBase()+'/api/admin/session',{method:'DELETE',
          headers:{'X-Admin-Session':token}}).catch(()=>{});
      }catch{}
    }
  });
  document.querySelectorAll('[data-refresh]').forEach(b=>b.addEventListener('click',()=>{
    runOperation(async()=>{
      setStatus('جارٍ تحديث البيانات…');
      await refresh();
      setStatus('البيانات محدثة.','ok');
    });
  }));
  document.querySelectorAll('[data-page-prev],[data-page-next]').forEach(b=>{
    b.addEventListener('click',()=>{
      const key=b.dataset.pagePrev||b.dataset.pageNext;
      const delta=b.dataset.pagePrev?-PAGE_SIZE:PAGE_SIZE;
      runOperation(async()=>{
        pages[key].offset=Math.max(0,pages[key].offset+delta);
        await refresh();
        setStatus('تم تحميل الصفحة المطلوبة.','ok');
      });
    });
  });
  $('#codeForm').addEventListener('submit',e=>{
    e.preventDefault();
    runOperation(async()=>{
      const expiryDays=Number($('#codeExpiryDays').value);
      const r=await api('/api/admin/codes',{method:'POST',body:JSON.stringify({
        countryId:$('#codeCountry').value,planId:$('#codePlan').value,
        uses:Number($('#codeUses').value),
        ...(expiryDays>0?{expiresAt:Date.now()+expiryDays*86400000}:{})
      })});
      $('#generatedCodeValue').textContent=r.code;$('#generatedCode').hidden=false;$('#copyCode').focus();
      await refreshAfterOperation('تم توليد الكود. انسخه الآن؛ لن يظهر كاملًا مرة أخرى.');
    });
  });
  $('#copyCode').addEventListener('click',()=>copyText($('#generatedCodeValue').textContent));
  $('#premiumForm').addEventListener('submit',e=>{
    e.preventDefault();
    runOperation(async()=>{
      const id=$('#premiumUser').value;if(!id)throw new Error('اختر مستخدمًا أولًا.');
      await api('/api/admin/users/'+encodeURIComponent(id)+'/premium',{method:'POST',
        body:JSON.stringify({days:Number($('#premiumDays').value)})});
      await refreshAfterOperation('تم منح البريميوم.');
    });
  });
  $('#resetTokenBtn').addEventListener('click',()=>{
    runOperation(async()=>{
      const id=$('#premiumUser').value;if(!id)throw new Error('اختر مستخدمًا أولًا.');
      const r=await api('/api/admin/users/'+encodeURIComponent(id)+'/password-reset-token',
        {method:'POST',body:'{}'});
      $('#resetTokenValue').textContent=r.token;$('#resetTokenResult').hidden=false;$('#copyResetToken').focus();
      await refreshAfterOperation('تم إصدار رمز الاستعادة. سلّمه لصاحب الحساب فقط.');
    });
  });
  $('#verifyTokenBtn').addEventListener('click',()=>{
    runOperation(async()=>{
      const id=$('#premiumUser').value;if(!id)throw new Error('اختر مستخدمًا أولًا.');
      const r=await api('/api/admin/users/'+encodeURIComponent(id)+'/email-verification-token',
        {method:'POST',body:'{}'});
      if(r.emailVerified){
        await refreshAfterOperation('بريد هذا المستخدم موثق بالفعل.');
        return;
      }
      $('#verifyTokenValue').textContent=r.token;$('#verifyTokenResult').hidden=false;$('#copyVerifyToken').focus();
      await refreshAfterOperation('تم إصدار رمز تحقق البريد. سلّمه لصاحب الحساب فقط.');
    });
  });
  $('#copyResetToken').addEventListener('click',()=>copyText($('#resetTokenValue').textContent));
  $('#copyVerifyToken').addEventListener('click',()=>copyText($('#verifyTokenValue').textContent));
  $('#backupBtn').addEventListener('click',()=>{
    runOperation(async()=>{
      const r=await api('/api/admin/backup',{method:'POST',body:'{}'});
      await refreshAfterOperation('تم إنشاء النسخة الاحتياطية على الخادم: '+r.backup.file);
    });
  });
}
window.addEventListener('offline',()=>setStatus('انقطع الاتصال. البيانات المعروضة قد لا تكون محدثة.','error'));
window.addEventListener('online',()=>setStatus('عاد الاتصال. اضغط «تحديث» لتحميل أحدث البيانات.','ok'));
document.addEventListener('DOMContentLoaded',init);
})();
