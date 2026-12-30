const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {createServer,totpCode,verifyTotp}=require('../server/server.js');
const {createStorage,resolveStoragePath,assertNodeVersion}=require('../server/storage.js');

(async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'jadwaly-gulf-'));
  const logs=[];
  const server=createServer({dataFile:path.join(dir,'data.json'),backupDir:path.join(dir,'backups'),adminKey:'test-admin',webhookSecret:'test-webhook',paymentsEnabled:true,corsOrigins:['https://app.example'],exposeResetToken:true,exposeEmailToken:true,logger:e=>logs.push(e)});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base=`http://127.0.0.1:${server.address().port}`;
  const call=async(method,p,body,headers={})=>{
    const res=await fetch(base+p,{method,headers:{'Content-Type':'application/json',...headers},
      body:body===undefined?undefined:(typeof body==='string'?body:JSON.stringify(body))});
    return {status:res.status,headers:res.headers,json:await res.json().catch(()=>({}))};
  };
  try{
    assert.equal((await call('GET','/api/health')).json.ok,true);
    // حسابات
    let r=await call('POST','/api/auth/register',{email:'Student@Example.com',password:'password123',name:'طالب',countryId:'sa'});
    assert.equal(r.status,201);assert.equal(r.json.user.email,'student@example.com');const firstVerifyToken=r.json.devEmailVerificationToken;
    assert.equal((await call('POST','/api/auth/register',{email:'student@example.com',password:'password123'})).status,409);
    assert.equal((await call('POST','/api/auth/register',{email:'bad-country@example.com',password:'password123',countryId:'xx'})).status,400,'دولة حساب غير صالحة لا تتحول صامتًا للسعودية');
    assert.equal((await call('POST','/api/auth/login',{email:'ghost@example.com',password:'password123'})).status,401,'dummy scrypt ورد عام لحساب غير موجود');
    assert.equal((await call('POST','/api/auth/login',{email:'student@example.com',password:'wrong-pass'})).status,401);
    r=await call('POST','/api/auth/login',{email:'student@example.com',password:'password123'});
    assert.equal(r.status,200);const token=r.json.token;assert.ok(token.length>=32);
    const auth={Authorization:'Bearer '+token};
    assert.equal((await call('PUT','/api/sync',{data:{tasks:[]},baseUpdatedAt:0},auth)).status,403,'لا مزامنة قبل توثيق البريد');
    assert.equal((await call('POST','/api/auth/email-verification/confirm',{token:firstVerifyToken},auth)).status,200);
    // مزامنة + تعارض
    r=await call('PUT','/api/sync',{data:{tasks:[{id:'1',title:'مهمة'}]},baseUpdatedAt:0},auth);
    assert.equal(r.status,200);const v1=r.json.updatedAt;
    r=await call('GET','/api/sync',undefined,auth);
    assert.equal(r.json.data.tasks[0].title,'مهمة');assert.equal(r.json.updatedAt,v1);
    assert.equal((await call('PUT','/api/sync',{data:{tasks:[]},baseUpdatedAt:0},auth)).status,409);
    assert.equal((await call('PUT','/api/sync',{data:{tasks:[]}},auth)).status,400,'baseUpdatedAt إلزامي');
    assert.equal((await call('PUT','/api/sync',{data:{tasks:[]},baseUpdatedAt:null},auth)).status,400);
    assert.equal((await call('PUT','/api/sync',{data:{tasks:[]},baseUpdatedAt:String(v1)},auth)).status,400);
    assert.equal((await call('PUT','/api/sync',{data:[],baseUpdatedAt:v1},auth)).status,400,'sync array مرفوض');
    r=await call('PUT','/api/sync',{data:{tasks:[{id:'2',title:'مهمة 2'}],premiumUntil:9999999999999,
      account:{email:'x@example.com'},orders:[{id:1}],apiToken:'secret-token',
      nested:{token:'nested-secret',premiumUntil:1,keep:'yes'}},baseUpdatedAt:v1},auth);
    assert.equal(r.status,200);assert.ok(r.json.updatedAt>v1,'syncUpdatedAt أحادي الاتجاه');
    r=await call('GET','/api/sync',undefined,auth);
    assert.equal(r.json.data.tasks[0].title,'مهمة 2');
    assert.ok(!('premiumUntil' in r.json.data)&&!('account' in r.json.data)
      &&!('orders' in r.json.data)&&!('apiToken' in r.json.data)
      &&!('token' in r.json.data.nested)&&!('premiumUntil' in r.json.data.nested)
      &&r.json.data.nested.keep==='yes','تجريد premium/account/orders/token بعمق');
    assert.equal((await call('GET','/api/sync')).status,401);
    // أكواد المالك
    assert.equal((await call('POST','/api/admin/codes',{countryId:'sa',planId:'yearly'})).status,401);
    r=await call('POST','/api/admin/codes',{countryId:'sa',planId:'yearly',uses:1},{'X-Admin-Key':'test-admin'});
    assert.equal(r.status,201);const code=r.json.code;
    assert.equal(r.json.record.price,299);assert.equal(r.json.record.currency,'SAR');assert.match(code,/^JG-SAY-(?:[0-9A-F]{4}-){3}[0-9A-F]{4}$/);
    assert.ok(!JSON.stringify(r.json.record).includes(code),'لا يُعاد الكود كاملًا في سجل الإدارة');
    assert.equal((await call('POST','/api/codes/redeem',{code,countryId:'kw'},auth)).status,400);
    assert.equal((await call('POST','/api/codes/redeem',{code,countryId:'sa'})).status,401,'لا استرداد مجهول');
    r=await call('POST','/api/codes/redeem',{code,countryId:'sa'},auth);
    assert.equal(r.json.ok,true);assert.ok(r.json.premiumUntil>Date.now()+364*86400000);
    assert.equal((await call('POST','/api/codes/redeem',{code,countryId:'sa'},auth)).status,400);
    r=await call('GET','/api/admin/ledger?limit=10',undefined,{'X-Admin-Key':'test-admin'});
    assert.equal(r.status,200);
    assert.ok(r.json.premiumLedger.some(e=>e.source==='code-redemption'&&e.deltaDays===365),'ledger لاسترداد الكود');
    r=await call('GET','/api/me/export',undefined,auth);
    assert.ok(r.json.premiumLedger.some(e=>e.source==='code-redemption'),'ledger في تصدير المستخدم');
    // Webhook: توقيع خاطئ، ثم تفعيل، ثم تكرار، ثم توليد كود، ثم مبلغ خاطئ
    const hook=async(event,secret='test-webhook')=>{
      const raw=JSON.stringify(event);
      const sig='sha256='+crypto.createHmac('sha256',secret).update(raw).digest('hex');
      return call('POST','/api/webhooks/payment',raw,{'X-Signature':sig});
    };
    const ev={id:'evt-1',type:'payment.succeeded',data:{email:'student@example.com',countryId:'sa',planId:'monthly',amount:49,currency:'SAR',mode:'activate'}};
    assert.equal((await hook(ev,'wrong')).status,401);
    r=await hook(ev);assert.equal(r.json.ok,true);assert.equal(r.json.mode,'activate');
    const until1=r.json.premiumUntil;
    r=await hook(ev);assert.equal(r.json.duplicate,true);
    r=await call('GET','/api/me',undefined,auth);assert.equal(r.json.user.premiumUntil,until1,'لا تفعيل مكرر');
    r=await hook({id:'evt-2',type:'payment.succeeded',data:{email:'nobody@example.com',countryId:'ae',planId:'quarterly',amount:119,currency:'AED',mode:'code'}});
    assert.equal(r.json.mode,'code');assert.match(r.json.code,/^JG-AEQ-/);
    assert.equal((await hook({id:'evt-3',type:'payment.succeeded',data:{email:'student@example.com',countryId:'sa',planId:'monthly',amount:1,currency:'SAR'}})).status,400);
    assert.equal((await hook({id:'evt-bad-country',type:'payment.succeeded',data:{email:'student@example.com',countryId:'xx',planId:'monthly',amount:49,currency:'SAR'}})).status,400);
    r=await hook({id:123,type:'payment.succeeded',data:{email:'student@example.com',countryId:'sa',planId:'monthly',amount:49,currency:'SAR',mode:'activate'}});
    assert.equal(r.json.ok,true);r=await hook({id:123,type:'payment.succeeded',data:{email:'student@example.com',countryId:'sa',planId:'monthly',amount:49,currency:'SAR',mode:'activate'}});
    assert.equal(r.json.duplicate,true,'معرف حدث رقمي لا يتكرر');
    r=await hook({id:'evt-refund',type:'payment.refunded',data:{originalEventId:'123'}});
    assert.equal(r.json.refunded,true);
    assert.equal((await hook({id:{bad:1},type:'payment.succeeded',data:{}})).status,400,'event id كائن مرفوض');
    assert.equal((await hook({id:'evt-refund-no-original',type:'payment.refunded',data:{}})).status,400);
    // لوحة مالك بلا بصمات كلمات مرور
    r=await call('GET','/api/admin/users',undefined,{'X-Admin-Key':'test-admin'});
    assert.equal(r.json.users.length,1);assert.ok(!JSON.stringify(r.json).includes('passwordHash'));
    for(const [pathName,key] of [['/api/admin/users','users'],['/api/admin/orders','orders'],
      ['/api/admin/codes','codes'],['/api/admin/audit','auditLog'],['/api/admin/ledger','premiumLedger']]){
      const page1=await call('GET',pathName+'?limit=1&offset=0',undefined,{'X-Admin-Key':'test-admin'});
      assert.equal(page1.status,200,pathName);assert.ok(page1.json[key].length<=1,pathName+' limit');
      assert.equal(page1.json.limit,1);assert.equal(page1.json.offset,0);
    }

    // CORS مقيد + رؤوس أمان + سجلات بلا أسرار
    r=await call('GET','/api/health',undefined,{Origin:'https://evil.example'});
    assert.equal(r.status,403);
    r=await call('GET','/api/health',undefined,{Origin:'https://app.example'});
    assert.equal(r.status,200);assert.equal(r.headers.get('access-control-allow-origin'),'https://app.example');
    assert.equal(r.headers.get('x-content-type-options'),'nosniff');
    assert.match(r.headers.get('content-security-policy'),/frame-ancestors 'none'/);
    assert.equal(r.json.storage,'json');
    assert.ok(!JSON.stringify(logs).includes('test-admin')&&!JSON.stringify(logs).includes('password123'));
    // استعادة كلمة مرور: طلب عام، رمز تطوير، تأكيد، إلغاء جلسات، دخول جديد
    r=await call('POST','/api/auth/password-reset/request',{email:'nobody@example.com'});
    assert.equal(r.status,200);assert.ok(!r.json.devResetToken);
    r=await call('POST','/api/auth/password-reset/request',{email:'student@example.com'});
    assert.equal(r.status,200);assert.ok(r.json.devResetToken);
    const resetToken=r.json.devResetToken;
    assert.equal((await call('POST','/api/auth/password-reset/confirm',{email:'student@example.com',token:'wrong',password:'newpassword123'})).status,400);
    r=await call('POST','/api/auth/password-reset/confirm',{email:'student@example.com',token:resetToken,password:'newpassword123'});
    assert.equal(r.status,200);
    assert.equal((await call('GET','/api/me',undefined,auth)).status,401,'تُلغى الجلسات بعد الاستعادة');
    assert.equal((await call('POST','/api/auth/password-reset/confirm',{email:'student@example.com',token:resetToken,password:'another123'})).status,400,'الرمز لمرة واحدة');
    assert.equal((await call('POST','/api/auth/login',{email:'student@example.com',password:'password123'})).status,401);
    r=await call('POST','/api/auth/login',{email:'student@example.com',password:'newpassword123'});
    assert.equal(r.status,200);
    // رمز استعادة من المالك + نسخة احتياطية JSON
    r=await call('GET','/api/admin/users',undefined,{'X-Admin-Key':'test-admin'});
    const userId=r.json.users[0].id;
    r=await call('POST',`/api/admin/users/${userId}/password-reset-token`,{},{'X-Admin-Key':'test-admin'});
    assert.equal(r.status,201);assert.ok(r.json.token);
    r=await call('POST','/api/admin/backup',{},{'X-Admin-Key':'test-admin'});
    assert.equal(r.status,201);assert.ok(fs.existsSync(path.join(dir,'backups',r.json.backup.file)));

    // الدفعة الخامسة: تحقق بريد، تصدير، إلغاء جلسات، سجل تدقيق بلا أسرار
    r=await call('POST','/api/auth/register',{email:'privacy@example.com',password:'password123',name:'خصوصية',countryId:'om'});
    assert.equal(r.status,201);assert.equal(r.json.user.emailVerified,false);assert.ok(r.json.devEmailVerificationToken);
    const registerVerifyToken=r.json.devEmailVerificationToken;
    r=await call('POST','/api/auth/login',{email:'privacy@example.com',password:'password123'});
    const privacyToken=r.json.token;const privacyAuth={Authorization:'Bearer '+privacyToken};
    assert.equal((await call('POST','/api/auth/email-verification/confirm',{token:'wrong'},privacyAuth)).status,400);
    r=await call('POST','/api/auth/email-verification/confirm',{token:registerVerifyToken},privacyAuth);
    assert.equal(r.status,200);assert.equal(r.json.user.emailVerified,true);
    assert.equal((await call('POST','/api/auth/email-verification/confirm',{token:registerVerifyToken},privacyAuth)).status,400,'رمز التحقق لمرة واحدة');
    r=await call('POST','/api/auth/email-verification/request',{},privacyAuth);
    assert.equal(r.json.emailVerified,true);
    r=await call('PUT','/api/sync',{data:{tasks:[{id:'p1',title:'مهمة خاصة'}]},baseUpdatedAt:0},privacyAuth);
    assert.equal(r.status,200);
    r=await call('GET','/api/me/export',undefined,privacyAuth);
    assert.equal(r.status,200);assert.equal(r.json.user.email,'privacy@example.com');
    assert.equal(r.json.syncData.tasks[0].title,'مهمة خاصة');
    assert.ok(!JSON.stringify(r.json).includes('passwordHash')&&!JSON.stringify(r.json).includes(privacyToken));
    assert.equal((await call('POST','/api/me/sessions/revoke',{password:'wrong'},privacyAuth)).status,401);
    r=await call('POST','/api/me/sessions/revoke',{password:'password123'},privacyAuth);
    assert.equal(r.status,200);assert.ok(r.json.revoked>=1);
    assert.equal((await call('GET','/api/me',undefined,privacyAuth)).status,401,'تُلغى الجلسة الحالية أيضًا');
    r=await call('POST','/api/auth/login',{email:'privacy@example.com',password:'password123'});
    const privacyAuth2={Authorization:'Bearer '+r.json.token};
    // حذف حساب: تأكيد وكلمة مرور، ثم لا دخول ولا جلسة، والطلبات مجهولة الهوية
    assert.equal((await call('POST','/api/me/delete',{password:'password123',confirm:'احذف'},privacyAuth2)).status,400);
    assert.equal((await call('POST','/api/me/delete',{password:'wrong',confirm:'حذف حسابي'},privacyAuth2)).status,401);
    r=await call('POST','/api/me/delete',{password:'password123',confirm:'حذف حسابي'},privacyAuth2);
    assert.equal(r.status,200);
    assert.equal((await call('GET','/api/me',undefined,privacyAuth2)).status,401);
    assert.equal((await call('POST','/api/auth/login',{email:'privacy@example.com',password:'password123'})).status,401);
    r=await call('GET','/api/admin/audit?limit=100',undefined,{'X-Admin-Key':'test-admin'});
    assert.equal(r.status,200);
    const actions=r.json.auditLog.map(a=>a.action);
    for(const expected of ['admin_code_created','payment_webhook_succeeded','admin_backup_created','email_verified','user_sessions_revoked','user_deleted'])
      assert.ok(actions.includes(expected),'audit missing '+expected);
    const auditJson=JSON.stringify(r.json);
    assert.ok(!auditJson.includes('privacy@example.com')&&!auditJson.includes(code)&&!auditJson.includes('password123')&&!auditJson.includes(registerVerifyToken),'سجل التدقيق بلا أسرار أو بريد');
    // رمز تحقق من المالك لحساب غير موثق
    r=await call('POST','/api/auth/register',{email:'verify-admin@example.com',password:'password123',countryId:'bh'});
    const verifyUserId=r.json.user.id;
    r=await call('POST',`/api/admin/users/${verifyUserId}/email-verification-token`,{},{'X-Admin-Key':'test-admin'});
    assert.equal(r.status,201);assert.ok(r.json.token);
    // Webhook: حساب غير موثق/دولة مختلفة لا يُفعَّل مباشرة، وrefund يسحب كودًا مستردًا
    r=await call('POST','/api/auth/register',{email:'unverified-pay@example.com',password:'password123',countryId:'ae'});
    assert.equal(r.status,201);const unverifiedVerifyToken=r.json.devEmailVerificationToken;
    r=await call('POST','/api/auth/login',{email:'unverified-pay@example.com',password:'password123'});
    const unverifiedAuth={Authorization:'Bearer '+r.json.token};
    r=await hook({id:'evt-unverified',type:'payment.succeeded',data:{email:'unverified-pay@example.com',countryId:'ae',planId:'monthly',amount:49,currency:'AED',mode:'activate'}});
    assert.equal(r.json.mode,'code','لا تفعيل مباشر قبل توثيق البريد');const unverifiedCode=r.json.code;
    assert.equal((await call('POST','/api/codes/redeem',{code:unverifiedCode,countryId:'ae'},unverifiedAuth)).status,403,'لا استرداد قبل توثيق البريد');
    assert.equal((await call('POST','/api/auth/email-verification/confirm',{token:unverifiedVerifyToken},unverifiedAuth)).status,200);
    r=await call('POST','/api/codes/redeem',{code:unverifiedCode,countryId:'ae'},unverifiedAuth);
    assert.equal(r.json.ok,true);assert.ok(r.json.premiumUntil>Date.now()+29*86400000);
    r=await hook({id:'evt-unverified-refund',type:'payment.refunded',data:{originalEventId:'evt-unverified',countryId:'ae',currency:'AED'}});
    assert.equal(r.json.refunded,true);
    r=await call('GET','/api/me',undefined,unverifiedAuth);
    assert.ok(r.json.user.premiumUntil<=Date.now()+5000,'refund يسحب بريميوم الكود المسترد');
    r=await call('GET','/api/admin/ledger?limit=50',undefined,{'X-Admin-Key':'test-admin'});
    assert.ok(r.json.premiumLedger.some(e=>e.source==='payment-refund-code'&&e.deltaDays===-30),'ledger سالب للاسترداد');

    r=await call('POST','/api/auth/login',{email:'student@example.com',password:'newpassword123'});
    const studentAuth2={Authorization:'Bearer '+r.json.token};
    const premiumBeforeMismatch=(await call('GET','/api/me',undefined,studentAuth2)).json.user.premiumUntil;
    r=await hook({id:'evt-country-mismatch',type:'payment.succeeded',data:{email:'student@example.com',countryId:'ae',planId:'monthly',amount:49,currency:'AED',mode:'activate'}});
    assert.equal(r.json.mode,'code','دولة دفع مختلفة عن دولة الحساب تولّد كودًا لا تفعيلًا');
    assert.equal((await call('GET','/api/me',undefined,studentAuth2)).json.user.premiumUntil,premiumBeforeMismatch);

    // refund قبل وصول نجاح الدفع: tombstone يمنع التفعيل اللاحق
    r=await hook({id:'evt-early-refund',type:'payment.refunded',data:{originalEventId:'evt-early-pay'}});
    assert.equal(r.json.pendingOriginal,true);
    r=await hook({id:'evt-early-pay',type:'payment.succeeded',data:{email:'student@example.com',countryId:'sa',planId:'monthly',amount:49,currency:'SAR',mode:'activate'}});
    assert.equal(r.json.refunded,true);assert.equal(r.json.activated,false);
    assert.equal((await call('GET','/api/me',undefined,studentAuth2)).json.user.premiumUntil,premiumBeforeMismatch);

    // لوحة مالك ثابتة بلا تخزين مفتاح في الكود
    const adminRes=await fetch(base+'/admin/');
    assert.equal(adminRes.status,200);assert.match(await adminRes.text(),/لوحة مالك جدولي Plus/);
    assert.equal(adminRes.headers.get('cache-control'),'no-store');
    const adminHtml=await (await fetch(base+'/admin/')).text();
    assert.match(adminHtml,/verifyTokenBtn/,'زر رمز تحقق بريد في لوحة المالك');
    assert.match(adminHtml,/data-page-next="users"/,'ترقيم مستخدمين في اللوحة');
    const adminJs=await (await fetch(base+'/admin/admin.js')).text();
    assert.ok(!/localStorage|sessionStorage/.test(adminJs.replace(/لا localStorage ولا sessionStorage/g,'')));
    assert.match(adminJs,/\/api\/admin\/session/,'جلسة مالك قصيرة');
    assert.match(adminJs,/يجب أن يكون HTTPS.*localhost/s,'apiBase HTTPS إلا localhost');
    assert.match(adminJs,/refreshAfterOperation/,'فصل نجاح العملية عن تحديث القوائم');
    assert.match(adminJs,/if\(busy\)return/,'منع النقر المزدوج');
    assert.match(adminJs,/email-verification-token/,'زر تحقق البريد مربوط بالخادم');
    // ملفات ثابتة وحماية بيانات الخادم
    assert.equal((await fetch(base+'/index.html')).status,200);
    assert.equal((await fetch(base+'/server/data.json')).status,403);
    assert.equal((await fetch(base+'/server/.env.example')).status,403);
    assert.equal((await fetch(base+'/tests/server.test.js')).status,403);
    assert.equal((await fetch(base+'/LAUNCH.md')).status,403);
    assert.equal((await fetch(base+'/package.json')).status,403);
    const adminRedirect=await fetch(base+'/admin?x=1',{redirect:'manual'});
    assert.equal(adminRedirect.status,308);assert.equal(adminRedirect.headers.get('location'),'/admin/?x=1');
    assert.equal((await fetch(base+'/%E0%A4%A')).status,400);
    assert.equal((await fetch(base+'/%00')).status,400,'null byte طلب غير صالح لا 500');
    assert.equal((await fetch(base+'/admin/%2e%2e%2fserver%2fserver.js')).status,403,'traversal مشفر محظور');
    assert.equal((await fetch(base+'/css/not-found.css')).status,404);
    // TOTP: وحدة RFC6238 وفرضه على API المالك عند ضبط السر
    const totpSecret='JBSWY3DPEHPK3PXP';
    const fixedCode=totpCode(totpSecret,1700000000000);
    assert.match(fixedCode,/^\d{6}$/);
    assert.equal(verifyTotp(totpSecret,fixedCode,1700000000000),true);
    assert.equal(verifyTotp(totpSecret,'000000',1700000000000),false);
    const totpServer=createServer({dataFile:path.join(dir,'totp.json'),adminKey:'test-admin',adminTotpSecret:totpSecret,logRequests:false});
    await new Promise(r=>totpServer.listen(0,'127.0.0.1',r));
    const totpBase=`http://127.0.0.1:${totpServer.address().port}`;
    let tr=await fetch(totpBase+'/api/admin/users',{headers:{'X-Admin-Key':'test-admin'}});
    assert.equal(tr.status,401,'يرفض المالك بلا TOTP عند تفعيله');
    const currentTotp=totpCode(totpSecret);
    tr=await fetch(totpBase+'/api/admin/session',{method:'POST',
      headers:{'Content-Type':'application/json','X-Admin-Key':'test-admin','X-Admin-Totp':currentTotp},body:'{}'});
    assert.equal(tr.status,201,'TOTP ينشئ جلسة مالك قصيرة');
    const adminSession=(await tr.json()).adminSessionToken;assert.ok(adminSession);
    const parallel=await Promise.all(['/api/admin/users','/api/admin/orders','/api/admin/codes','/api/admin/audit']
      .map(pathName=>fetch(totpBase+pathName,{headers:{'X-Admin-Session':adminSession}})));
    assert.deepEqual(parallel.map(x=>x.status),[200,200,200,200],'refresh متوازٍ بالجلسة لا يكسر TOTP replay');
    tr=await fetch(totpBase+'/api/admin/users',{headers:{'X-Admin-Key':'test-admin','X-Admin-Totp':currentTotp}});
    assert.equal(tr.status,401,'إعادة استخدام TOTP نفسه مرفوضة');
    tr=await fetch(totpBase+'/api/admin/session',{method:'DELETE',headers:{'X-Admin-Session':adminSession}});
    assert.equal(tr.status,200);
    tr=await fetch(totpBase+'/api/admin/users',{headers:{'X-Admin-Session':adminSession}});
    assert.equal(tr.status,401,'الجلسة الملغاة لا تعمل');
    await new Promise(r=>totpServer.close(r));
    assert.throws(()=>createServer({dataFile:path.join(dir,'bad-totp.json'),adminKey:'test-admin',adminTotpSecret:'not!base32'}),/Base32/);
    const prodBase={nodeEnv:'production',adminKey:'A'.repeat(32),codePepper:'B'.repeat(32),
      adminTotpSecret:'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',corsOrigins:['https://app.jadwaly.test'],
      paymentsEnabled:false,webhookSecret:'',logRequests:false};
    assert.throws(()=>createServer({...prodBase,dataFile:path.join(dir,'prod2.json'),exposeEmailToken:true}),/EXPOSE_EMAIL_TOKEN_FOR_DEV/);
    assert.throws(()=>createServer({...prodBase,dataFile:path.join(dir,'prod3.json'),
      adminKey:'change-me-to-a-long-random-owner-key-32chars'}),/placeholder/);
    assert.throws(()=>createServer({...prodBase,dataFile:path.join(dir,'prod4.json'),
      corsOrigins:['http://app.jadwaly.test']}),/HTTPS/);
    assert.throws(()=>createServer({...prodBase,dataFile:path.join(dir,'prod5.json'),
      adminTotpSecret:'JBSWY3DPEHPK3PXP'}),/placeholder/);
    assert.throws(()=>createServer({...prodBase,dataFile:path.join(dir,'prod6.json'),
      paymentsEnabled:true,webhookSecret:'change-me-to-gateway-webhook-secret-32chars'}),/placeholder/);
    const prodServer=createServer({...prodBase,dataFile:path.join(dir,'prod-ok.json')});
    await new Promise(r=>prodServer.listen(0,'127.0.0.1',r));
    assert.equal((await fetch(`http://127.0.0.1:${prodServer.address().port}/api/health`)).status,200,
      'إعداد إنتاج صالح بلا دفع يعمل');
    await new Promise(r=>prodServer.close(r));
    assert.throws(()=>assertNodeVersion('22.4.0'),/Node >=22.5/);
    assert.equal(assertNodeVersion('22.5.0'),true);
    // إنتاج غير آمن يُرفض عند الإنشاء
    assert.throws(()=>createServer({nodeEnv:'production',dataFile:path.join(dir,'prod.json'),adminKey:'short',corsOrigins:['*']}),/إعداد إنتاج غير آمن/);
  }finally{
    await new Promise(r=>server.close(r));
  }
  // دفع معطّل: webhook يرفض قبل أي تفعيل حتى بتوقيع صحيح
  const disabledServer=createServer({dataFile:path.join(dir,'disabled.json'),adminKey:'test-admin',
    webhookSecret:'test-webhook',paymentsEnabled:false,logRequests:false});
  await new Promise(r=>disabledServer.listen(0,'127.0.0.1',r));
  {
    const raw=JSON.stringify({id:'evt-disabled',type:'payment.succeeded',data:{}});
    const sig='sha256='+crypto.createHmac('sha256','test-webhook').update(raw).digest('hex');
    const res=await fetch(`http://127.0.0.1:${disabledServer.address().port}/api/webhooks/payment`,
      {method:'POST',headers:{'Content-Type':'application/json','X-Signature':sig},body:raw});
    assert.equal(res.status,503,'paymentsEnabled=false يوقف webhook');
  }
  await new Promise(r=>disabledServer.close(r));

  // health: cache قصير + rate limit مستقل
  {
    let healthCalls=0;
    const inner=createStorage({dataFile:path.join(dir,'health.json')});
    const countingStorage={...inner,driver:'json',
      health(){healthCalls++;return {ok:true,driver:'json'};}};
    const healthServer=createServer({storage:countingStorage,adminKey:'test-admin',
      healthCacheMs:60000,rateLimits:{health:2,api:100},logRequests:false});
    await new Promise(r=>healthServer.listen(0,'127.0.0.1',r));
    const hb=`http://127.0.0.1:${healthServer.address().port}`;
    assert.equal((await fetch(hb+'/api/health')).status,200);
    assert.equal((await fetch(hb+'/api/health')).status,200);
    assert.equal(healthCalls,1,'health cache يمنع فحص التخزين كل طلب');
    assert.equal((await fetch(hb+'/api/health')).status,429,'health rate limit');
    await new Promise(r=>healthServer.close(r));
  }

  // فشل persist: rollback في الذاكرة/القرص بقدر آمن + 500 عام بلا تسريب سبب داخلي
  {
    const inner=createStorage({dataFile:path.join(dir,'rollback.json')});
    let failNextSave=true;
    const flakyStorage={...inner,
      save(db){
        if(failNextSave){failNextSave=false;throw new Error('secret-disk-detail');}
        return inner.save(db);
      }};
    const rollbackServer=createServer({storage:flakyStorage,adminKey:'test-admin',
      exposeEmailToken:true,logRequests:false,logger:()=>{}});
    await new Promise(r=>rollbackServer.listen(0,'127.0.0.1',r));
    const rb=`http://127.0.0.1:${rollbackServer.address().port}`;
    let res=await fetch(rb+'/api/auth/register',{method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({email:'rollback@example.com',password:'password123',countryId:'sa'})});
    assert.equal(res.status,500);
    const errJson=await res.json();
    assert.equal(errJson.error,'خطأ خادم داخلي');
    assert.ok(!JSON.stringify(errJson).includes('secret-disk-detail'),'500 عام بلا تفاصيل داخلية');
    res=await fetch(rb+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({email:'rollback@example.com',password:'password123'})});
    assert.equal(res.status,401,'rollback أزال الحساب الذي فشل حفظه');
    res=await fetch(rb+'/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({email:'rollback@example.com',password:'password123',countryId:'sa'})});
    assert.equal(res.status,201,'إعادة المحاولة بعد rollback تنجح');
    await new Promise(r=>rollbackServer.close(r));
  }

  // backup suffix: التنظيف يحذف لاحقة المحرك نفسه فقط، والمسارات النسبية من جذر المشروع
  {
    const backupDir=path.join(dir,'suffix-backups');fs.mkdirSync(backupDir,{recursive:true});
    for(const name of ['jadwaly-gulf-2000-01-01.json','jadwaly-gulf-2000-01-02.sqlite',
      'jadwaly-gulf-2000-01-03.txt','other-2000-01-01.json'])
      fs.writeFileSync(path.join(backupDir,name),'x');
    const jsonStorage=createStorage({dataFile:path.join(dir,'suffix.json'),backupDir,backupKeep:1});
    jsonStorage.save({users:[],sessions:[],codes:[],orders:[],processedEvents:[],
      passwordResets:[],emailVerifications:[],auditLog:[],redemptions:[],premiumLedger:[],refundTombstones:[]});
    const made=jsonStorage.backup();
    assert.ok(made.file.endsWith('.json'));
    assert.ok(!fs.existsSync(path.join(backupDir,'jadwaly-gulf-2000-01-01.json')),'حذف JSON قديم فوق keep');
    assert.ok(fs.existsSync(path.join(backupDir,'jadwaly-gulf-2000-01-02.sqlite')),'لا حذف نسخ SQLite عند تنظيف JSON');
    assert.ok(fs.existsSync(path.join(backupDir,'jadwaly-gulf-2000-01-03.txt')));
    assert.ok(fs.existsSync(path.join(backupDir,'other-2000-01-01.json')));
    assert.equal(resolveStoragePath('server/data.json'),
      path.join(path.resolve(__dirname,'..'),'server','data.json'));
    assert.throws(()=>createStorage({dataFile:path.join(__dirname,'..','js','data.json')}),
      /ملفات الواجهة الثابتة/);
  }

  // SQLite: إنشاء، إغلاق، إعادة فتح واستمرار البيانات + نسخة احتياطية
  const sqliteFile=path.join(dir,'data.sqlite');
  let sqliteServer=createServer({driver:'sqlite',sqliteFile,dataFile:path.join(dir,'missing.json'),backupDir:path.join(dir,'backups'),adminKey:'test-admin',webhookSecret:'test-webhook',logRequests:false});
  await new Promise(r=>sqliteServer.listen(0,'127.0.0.1',r));
  let sqliteBase=`http://127.0.0.1:${sqliteServer.address().port}`;
  let sr=await fetch(sqliteBase+'/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'sqlite@example.com',password:'password123',countryId:'qa'})});
  assert.equal(sr.status,201);
  sr=await fetch(sqliteBase+'/api/health');assert.equal((await sr.json()).storage,'sqlite');
  sr=await fetch(sqliteBase+'/api/admin/backup',{method:'POST',headers:{'Content-Type':'application/json','X-Admin-Key':'test-admin'},body:'{}'});
  assert.equal(sr.status,201);const backup=(await sr.json()).backup;
  assert.ok(fs.existsSync(path.join(dir,'backups',backup.file)));
  assert.ok(backup.file.endsWith('.sqlite'),'لاحقة نسخة SQLite صحيحة');
  sr=await fetch(sqliteBase+'/api/admin/users',{headers:{'X-Admin-Key':'test-admin'}});
  const sqliteUserId=(await sr.json()).users[0].id;
  sr=await fetch(sqliteBase+`/api/admin/users/${sqliteUserId}/premium`,
    {method:'POST',headers:{'Content-Type':'application/json','X-Admin-Key':'test-admin'},
     body:JSON.stringify({days:30})});
  assert.equal(sr.status,200);
  await new Promise(r=>sqliteServer.close(r));
  sqliteServer=createServer({driver:'sqlite',sqliteFile,dataFile:path.join(dir,'missing.json'),adminKey:'test-admin',webhookSecret:'test-webhook',logRequests:false});
  await new Promise(r=>sqliteServer.listen(0,'127.0.0.1',r));
  sqliteBase=`http://127.0.0.1:${sqliteServer.address().port}`;
  sr=await fetch(sqliteBase+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'sqlite@example.com',password:'password123'})});
  assert.equal(sr.status,200,'تستمر بيانات SQLite بعد إعادة التشغيل');
  sr=await fetch(sqliteBase+'/api/admin/ledger',{headers:{'X-Admin-Key':'test-admin'}});
  assert.equal(sr.status,200);
  assert.ok((await sr.json()).premiumLedger.some(e=>e.source==='admin-grant'&&e.deltaDays===30),
    'premium ledger يستمر في SQLite');
  await new Promise(r=>sqliteServer.close(r));
  // ترحيل SQLite قديم: redemptions.user_id NOT NULL -> يقبل إخفاء الهوية NULL
  {
    const {DatabaseSync}=require('node:sqlite');
    const oldFile=path.join(dir,'old.sqlite');
    const oldDb=new DatabaseSync(oldFile);
    oldDb.exec(`CREATE TABLE redemptions(id TEXT PRIMARY KEY,code_id TEXT NOT NULL,
      user_id TEXT NOT NULL,payload TEXT NOT NULL,created_at INTEGER,UNIQUE(code_id,user_id))`);
    oldDb.close();
    const migrated=createStorage({driver:'sqlite',sqliteFile:oldFile,
      dataFile:path.join(dir,'missing-old.json')});
    const db=migrated.load();
    db.redemptions.push({id:'r-old',codeId:'c-old',userId:null,at:Date.now()});
    migrated.save(db);
    assert.equal(migrated.load().redemptions[0].userId,null);
    migrated.close();
  }
  fs.rmSync(dir,{recursive:true,force:true});
  console.log('✓ كل اختبارات خادم جدولي الخليج نجحت');
})().catch(e=>{console.error(e);process.exit(1);});
