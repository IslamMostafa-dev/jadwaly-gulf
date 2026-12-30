const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {createServer,totpCode,verifyTotp}=require('../server/server.js');

(async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'jadwaly-gulf-'));
  const logs=[];
  const server=createServer({dataFile:path.join(dir,'data.json'),backupDir:path.join(dir,'backups'),adminKey:'test-admin',webhookSecret:'test-webhook',corsOrigins:['https://app.example'],exposeResetToken:true,exposeEmailToken:true,logger:e=>logs.push(e)});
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
    assert.equal(r.status,201);assert.equal(r.json.user.email,'student@example.com');
    assert.equal((await call('POST','/api/auth/register',{email:'student@example.com',password:'password123'})).status,409);
    assert.equal((await call('POST','/api/auth/login',{email:'student@example.com',password:'wrong-pass'})).status,401);
    r=await call('POST','/api/auth/login',{email:'student@example.com',password:'password123'});
    assert.equal(r.status,200);const token=r.json.token;assert.ok(token.length>=32);
    const auth={Authorization:'Bearer '+token};
    // مزامنة + تعارض
    r=await call('PUT','/api/sync',{data:{tasks:[{id:'1',title:'مهمة'}]},baseUpdatedAt:0},auth);
    assert.equal(r.status,200);const v1=r.json.updatedAt;
    r=await call('GET','/api/sync',undefined,auth);
    assert.equal(r.json.data.tasks[0].title,'مهمة');assert.equal(r.json.updatedAt,v1);
    assert.equal((await call('PUT','/api/sync',{data:{tasks:[]},baseUpdatedAt:0},auth)).status,409);
    assert.equal((await call('GET','/api/sync')).status,401);
    // أكواد المالك
    assert.equal((await call('POST','/api/admin/codes',{countryId:'kw',planId:'yearly'})).status,401);
    r=await call('POST','/api/admin/codes',{countryId:'kw',planId:'yearly',uses:1},{'X-Admin-Key':'test-admin'});
    assert.equal(r.status,201);const code=r.json.code;
    assert.equal(r.json.record.price,35);assert.equal(r.json.record.currency,'KWD');
    assert.ok(!JSON.stringify(r.json.record).includes(code),'لا يُعاد الكود كاملًا في سجل الإدارة');
    assert.equal((await call('POST','/api/codes/redeem',{code,countryId:'sa'},auth)).status,400);
    r=await call('POST','/api/codes/redeem',{code,countryId:'kw'},auth);
    assert.equal(r.json.ok,true);assert.ok(r.json.premiumUntil>Date.now()+364*86400000);
    assert.equal((await call('POST','/api/codes/redeem',{code,countryId:'kw'},auth)).status,400);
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
    // لوحة مالك بلا بصمات كلمات مرور
    r=await call('GET','/api/admin/users',undefined,{'X-Admin-Key':'test-admin'});
    assert.equal(r.json.users.length,1);assert.ok(!JSON.stringify(r.json).includes('passwordHash'));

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
    // لوحة مالك ثابتة بلا تخزين مفتاح في الكود
    const adminRes=await fetch(base+'/admin/');
    assert.equal(adminRes.status,200);assert.match(await adminRes.text(),/لوحة مالك جدولي Plus/);
    assert.equal(adminRes.headers.get('cache-control'),'no-store');
    const adminJs=await (await fetch(base+'/admin/admin.js')).text();
    assert.ok(!/localStorage|sessionStorage/.test(adminJs.replace(/لا localStorage ولا sessionStorage/g,'')));
    // ملفات ثابتة وحماية بيانات الخادم
    assert.equal((await fetch(base+'/index.html')).status,200);
    assert.equal((await fetch(base+'/server/data.json')).status,403);
    assert.equal((await fetch(base+'/server/.env.example')).status,403);
    assert.equal((await fetch(base+'/tests/server.test.js')).status,403);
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
    tr=await fetch(totpBase+'/api/admin/users',{headers:{'X-Admin-Key':'test-admin','X-Admin-Totp':totpCode(totpSecret)}});
    assert.equal(tr.status,200,'يقبل TOTP الصحيح');
    await new Promise(r=>totpServer.close(r));
    assert.throws(()=>createServer({dataFile:path.join(dir,'bad-totp.json'),adminKey:'test-admin',adminTotpSecret:'not!base32'}),/Base32/);
    assert.throws(()=>createServer({nodeEnv:'production',dataFile:path.join(dir,'prod2.json'),adminKey:'a'.repeat(32),corsOrigins:['https://app.example'],exposeEmailToken:true}),/EXPOSE_EMAIL_TOKEN_FOR_DEV/);
    // إنتاج غير آمن يُرفض عند الإنشاء
    assert.throws(()=>createServer({nodeEnv:'production',dataFile:path.join(dir,'prod.json'),adminKey:'short',corsOrigins:['*']}),/إعداد إنتاج غير آمن/);
  }finally{
    await new Promise(r=>server.close(r));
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
  await new Promise(r=>sqliteServer.close(r));
  sqliteServer=createServer({driver:'sqlite',sqliteFile,dataFile:path.join(dir,'missing.json'),adminKey:'test-admin',webhookSecret:'test-webhook',logRequests:false});
  await new Promise(r=>sqliteServer.listen(0,'127.0.0.1',r));
  sqliteBase=`http://127.0.0.1:${sqliteServer.address().port}`;
  sr=await fetch(sqliteBase+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'sqlite@example.com',password:'password123'})});
  assert.equal(sr.status,200,'تستمر بيانات SQLite بعد إعادة التشغيل');
  await new Promise(r=>sqliteServer.close(r));
  fs.rmSync(dir,{recursive:true,force:true});
  console.log('✓ كل اختبارات خادم جدولي الخليج نجحت');
})().catch(e=>{console.error(e);process.exit(1);});
