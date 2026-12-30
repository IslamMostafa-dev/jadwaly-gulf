(function(){
'use strict';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const countryNames={sa:'السعودية',ae:'الإمارات',kw:'الكويت',qa:'قطر',om:'عمان',bh:'البحرين'};
const planNames={monthly:'شهري',quarterly:'ثلاثة أشهر',yearly:'سنوي'};
// المفتاح في ذاكرة الصفحة فقط: لا localStorage ولا sessionStorage ولا cookies.
let adminKey='';
let adminTotp='';
let users=[];

function apiBase(){
  const value=$('#apiBase').value.trim().replace(/\/$/,'');
  return value||location.origin;
}
function setStatus(message,type=''){
  const el=$('#status');el.textContent=message;el.className='status '+type;
  el.setAttribute('role',type==='error'?'alert':'status');
}
function fmtDate(ts){return ts?new Intl.DateTimeFormat('ar',{dateStyle:'medium',timeStyle:'short'}).format(new Date(ts)):'—';}
async function api(path,options={}){
  if(!adminKey)throw new Error('أدخل مفتاح المالك واتصل أولًا.');
  if(!navigator.onLine)throw new Error('أنت غير متصل بالإنترنت. تحقق من الاتصال ثم حاول مجددًا.');
  let res;
  try{res=await fetch(apiBase()+path,{...options,headers:{'Content-Type':'application/json','X-Admin-Key':adminKey,...(adminTotp?{'X-Admin-Totp':adminTotp}:{}),...(options.headers||{})}});}
  catch(e){throw new Error('تعذر الوصول إلى الخادم. تحقق من عنوان الخادم والاتصال ثم حاول مجددًا.');}
  const json=await res.json().catch(()=>({}));
  if(!res.ok)throw new Error(json.error||('خطأ خادم '+res.status));
  return json;
}
function renderUsers(list){
  users=list||[];
  $('#usersBody').innerHTML=users.length?users.map(u=>`<tr><td class="code">${esc(u.email)}</td><td>${esc(u.name||'—')}</td><td>${esc(countryNames[u.countryId]||u.countryId)}</td><td>${u.emailVerified?'✅ موثق':'غير موثق'}</td><td>${u.premiumUntil>Date.now()?'★ '+esc(fmtDate(u.premiumUntil)):'مجاني'}</td><td>${esc(fmtDate(u.createdAt))}</td></tr>`).join('')
    :'<tr><td colspan="6" class="muted">لا مستخدمين بعد.</td></tr>';
  $('#premiumUser').innerHTML=users.length?users.map(u=>`<option value="${esc(u.id)}">${esc(u.email)} — ${esc(countryNames[u.countryId]||u.countryId)}</option>`).join('')
    :'<option value="">لا مستخدمين بعد</option>';
}
function renderOrders(list){
  const orders=list||[];
  $('#ordersBody').innerHTML=orders.length?orders.map(o=>`<tr><td>${esc(fmtDate(o.at))}</td><td class="code">${esc(o.email||'—')}</td><td>${esc(countryNames[o.countryId]||o.countryId)} / ${esc(planNames[o.planId]||o.planId)}</td><td>${esc(o.amount)} ${esc(o.currency)}</td><td>${o.mode==='code'?'توليد كود':'تفعيل مباشر'}</td></tr>`).join('')
    :'<tr><td colspan="5" class="muted">لا طلبات بعد.</td></tr>';
  return orders;
}
function renderCodes(list){
  const codes=list||[];
  $('#codesBody').innerHTML=codes.length?codes.map(c=>`<tr><td class="code">${esc(c.codeHint)}</td><td>${esc(countryNames[c.countryId]||c.countryId)} / ${esc(planNames[c.planId]||c.planId)}</td><td>${esc(c.price)} ${esc(c.currency)}</td><td>${esc(c.usesLeft)} / ${esc(c.usesTotal)}</td><td>${esc(c.source)}</td><td>${esc(fmtDate(c.lastUsedAt))}</td></tr>`).join('')
    :'<tr><td colspan="6" class="muted">لا أكواد بعد.</td></tr>';
  return codes;
}
function renderAudit(list){
  const rows=list||[];
  $('#auditBody').innerHTML=rows.length?rows.map(a=>`<tr><td>${esc(fmtDate(a.at))}</td><td class="code">${esc(a.action)}</td><td>${esc(a.actor)}</td><td class="code">${esc(a.targetType||'—')}${a.targetId?' · '+esc(a.targetId):''}</td><td class="code">${esc(JSON.stringify(a.metadata||{}))}</td></tr>`).join('')
    :'<tr><td colspan="5" class="muted">لا أحداث تدقيق بعد.</td></tr>';
}
async function refresh(){
  setStatus('جارٍ تحميل البيانات…');
  const busy=document.querySelectorAll('#connectForm button[type=submit],[data-refresh]');
  busy.forEach(b=>b.disabled=true);
  let usersRes,codesRes,auditRes;
  try{[usersRes,codesRes,auditRes]=await Promise.all([api('/api/admin/users'),api('/api/admin/codes'),api('/api/admin/audit?limit=100')]);}
  catch(e){busy.forEach(b=>b.disabled=false);throw e;}
  renderUsers(usersRes.users);
  const orders=renderOrders(usersRes.orders);
  const codes=renderCodes(codesRes.codes);
  renderAudit(auditRes.auditLog);
  $('#statUsers').textContent=users.length;
  $('#statOrders').textContent=orders.length;
  $('#statCodes').textContent=codes.length;
  $('#statPremium').textContent=users.filter(u=>u.premiumUntil>Date.now()).length;
  setStatus('متصل. البيانات محدثة، والمفتاح غير محفوظ في المتصفح.','ok');
  busy.forEach(b=>b.disabled=false);
}
async function copyText(text){
  try{await navigator.clipboard.writeText(text);setStatus('تم النسخ.','ok');}
  catch{setStatus('تعذر النسخ التلقائي؛ انسخ النص الظاهر يدويًا.','error');}
}

function init(){
  $('#apiBase').value=location.protocol.startsWith('http')?location.origin:'http://127.0.0.1:8787';
  $('#connectForm').addEventListener('submit',async e=>{
    e.preventDefault();adminKey=$('#adminKey').value;adminTotp=$('#adminTotp').value.trim();
    try{await refresh();}catch(err){setStatus(err.message,'error');}
  });
  $('#clearKey').addEventListener('click',()=>{
    adminKey='';adminTotp='';$('#adminKey').value='';$('#adminTotp').value='';
    renderUsers([]);renderOrders([]);renderCodes([]);renderAudit([]);
    ['statUsers','statOrders','statCodes','statPremium'].forEach(id=>$('#'+id).textContent='—');
    $('#generatedCodeValue').textContent='';$('#resetTokenValue').textContent='';
    $('#generatedCode').hidden=true;$('#resetTokenResult').hidden=true;
    setStatus('تم مسح المفتاح والرمز والبيانات المعروضة من الصفحة.');$('#adminKey').focus();
  });
  document.querySelectorAll('[data-refresh]').forEach(b=>b.addEventListener('click',async()=>{
    try{await refresh();}catch(err){setStatus(err.message,'error');}
  }));
  $('#codeForm').addEventListener('submit',async e=>{
    e.preventDefault();
    const expiryDays=Number($('#codeExpiryDays').value);
    try{
      const r=await api('/api/admin/codes',{method:'POST',body:JSON.stringify({
        countryId:$('#codeCountry').value,planId:$('#codePlan').value,
        uses:Number($('#codeUses').value),
        ...(expiryDays>0?{expiresAt:Date.now()+expiryDays*86400000}:{})
      })});
      $('#generatedCodeValue').textContent=r.code;$('#generatedCode').hidden=false;$('#copyCode').focus();
      setStatus('تم توليد الكود. انسخه الآن؛ لن يظهر كاملًا مرة أخرى.','ok');
      await refresh();
    }catch(err){setStatus(err.message,'error');}
  });
  $('#copyCode').addEventListener('click',()=>copyText($('#generatedCodeValue').textContent));
  $('#premiumForm').addEventListener('submit',async e=>{
    e.preventDefault();
    const id=$('#premiumUser').value;if(!id)return setStatus('اختر مستخدمًا أولًا.','error');
    try{
      await api('/api/admin/users/'+encodeURIComponent(id)+'/premium',{method:'POST',
        body:JSON.stringify({days:Number($('#premiumDays').value)})});
      setStatus('تم منح البريميوم.','ok');await refresh();
    }catch(err){setStatus(err.message,'error');}
  });
  $('#resetTokenBtn').addEventListener('click',async()=>{
    const id=$('#premiumUser').value;if(!id)return setStatus('اختر مستخدمًا أولًا.','error');
    try{
      const r=await api('/api/admin/users/'+encodeURIComponent(id)+'/password-reset-token',{method:'POST',body:'{}'});
      $('#resetTokenValue').textContent=r.token;$('#resetTokenResult').hidden=false;$('#copyResetToken').focus();
      setStatus('تم إصدار رمز الاستعادة. سلّمه لصاحب الحساب فقط.','ok');await refresh().catch(()=>{});
    }catch(err){setStatus(err.message,'error');}
  });
  $('#copyResetToken').addEventListener('click',()=>copyText($('#resetTokenValue').textContent));
  $('#backupBtn').addEventListener('click',async()=>{
    try{
      const r=await api('/api/admin/backup',{method:'POST',body:'{}'});
      setStatus('تم إنشاء النسخة الاحتياطية على الخادم: '+r.backup.file,'ok');await refresh().catch(()=>{});
    }catch(err){setStatus(err.message,'error');}
  });
}
window.addEventListener('offline',()=>setStatus('انقطع الاتصال. البيانات المعروضة قد لا تكون محدثة.','error'));
window.addEventListener('online',()=>setStatus('عاد الاتصال. اضغط «تحديث» لتحميل أحدث البيانات.','ok'));
document.addEventListener('DOMContentLoaded',init);
})();
