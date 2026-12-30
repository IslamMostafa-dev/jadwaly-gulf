'use strict';
/* خادم جدولي الخليج — Node بلا مكتبات خارجية.
   التخزين JSON أو SQLite (node:sqlite) عبر server/storage.js.
   الدفع الحقيقي لا يُفعَّل إلا بـWebhook موقّع من بوابة المالك. */
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const Core=require('../js/core.js');
const {createStorage}=require('./storage.js');

const ROOT=path.resolve(__dirname,'..');
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon'};

function sha256(s){return crypto.createHash('sha256').update(String(s)).digest('hex');}
function timingEq(a,b){const x=Buffer.from(String(a||'')),y=Buffer.from(String(b||''));return x.length===y.length&&x.length>0&&crypto.timingSafeEqual(x,y);}
function hashPassword(password){
  const salt=crypto.randomBytes(16).toString('hex');
  const hash=crypto.scryptSync(password,salt,64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}
function verifyPassword(password,stored){
  try{const [,salt,hash]=String(stored).split('$');
    return timingEq(crypto.scryptSync(password,salt,64).toString('hex'),hash);}catch{return false;}
}
function makeCode(countryId,planId){
  const raw=crypto.randomBytes(6).toString('hex').toUpperCase();
  return Core.makeCode(countryId,planId,raw);
}
function publicUser(u){return {id:u.id,email:u.email,name:u.name,countryId:u.countryId,premiumUntil:u.premiumUntil||0,createdAt:u.createdAt,
  emailVerified:Boolean(u.emailVerifiedAt),emailVerifiedAt:u.emailVerifiedAt||null};}
// TOTP (RFC 6238) بلا مكتبات: سر Base32 في بيئة الخادم فقط، رمز 6 أرقام كل 30 ثانية.
function base32Decode(input){
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean=String(input||'').toUpperCase().replace(/[\s=-]/g,'');
  if(!clean||[...clean].some(c=>!alphabet.includes(c)))throw new Error('ADMIN_TOTP_SECRET يجب أن يكون Base32 صالحًا.');
  let bits=0,value=0;const out=[];
  for(const c of clean){value=(value<<5)|alphabet.indexOf(c);bits+=5;
    if(bits>=8){out.push((value>>>(bits-8))&255);bits-=8;}}
  const buf=Buffer.from(out);
  if(buf.length<10)throw new Error('ADMIN_TOTP_SECRET قصير جدًا؛ استخدم 16 حرف Base32 على الأقل.');
  return buf;
}
function totpCode(secret,nowMs=Date.now(),stepSeconds=30){
  const counter=Math.floor(nowMs/1000/stepSeconds);
  const msg=Buffer.alloc(8);msg.writeBigUInt64BE(BigInt(counter));
  const digest=crypto.createHmac('sha1',base32Decode(secret)).update(msg).digest();
  const offset=digest[digest.length-1]&15;
  const binary=((digest[offset]&127)<<24)|((digest[offset+1]&255)<<16)|((digest[offset+2]&255)<<8)|(digest[offset+3]&255);
  return String(binary%1000000).padStart(6,'0');
}
function verifyTotp(secret,code,nowMs=Date.now()){
  const given=String(code||'').trim();
  if(!/^\d{6}$/.test(given))return false;
  return [-30000,0,30000].some(delta=>timingEq(given,totpCode(secret,nowMs+delta)));
}
function publicCode(c){return {id:c.id,codeHint:'••••-'+c.codeHash.slice(0,4).toUpperCase(),countryId:c.countryId,planId:c.planId,price:c.price,currency:c.currency,usesLeft:c.usesLeft,usesTotal:c.usesTotal,expiresAt:c.expiresAt||null,source:c.source,createdAt:c.createdAt,lastUsedAt:c.lastUsedAt||null};}
function parseOrigins(options){
  const raw=options.corsOrigins??options.corsOrigin??process.env.CORS_ORIGINS??process.env.CORS_ORIGIN??'*';
  if(Array.isArray(raw))return raw.map(String).map(s=>s.trim()).filter(Boolean);
  return String(raw).split(',').map(s=>s.trim()).filter(Boolean);
}
function validateProduction({nodeEnv,adminKey,webhookSecret,corsOrigins,requireWebhook,adminTotpSecret}){
  if(nodeEnv!=='production')return;
  const problems=[];
  if(!adminKey||adminKey.length<24)problems.push('ADMIN_KEY يجب أن يكون 24 حرفًا على الأقل في الإنتاج');
  if(corsOrigins.includes('*'))problems.push('CORS_ORIGINS لا يجوز أن يكون * في الإنتاج');
  if(requireWebhook&&(!webhookSecret||webhookSecret.length<24))problems.push('PAYMENT_WEBHOOK_SECRET يجب أن يكون 24 حرفًا على الأقل عند تفعيل الدفع');
  if(adminTotpSecret){try{base32Decode(adminTotpSecret);}catch(err){problems.push(err.message);}}
  if(problems.length)throw new Error('إعداد إنتاج غير آمن: '+problems.join('؛ '));
}

function createServer(options={}){
  const nodeEnv=options.nodeEnv||process.env.NODE_ENV||'development';
  const adminKey=options.adminKey??process.env.ADMIN_KEY??'';
  const webhookSecret=options.webhookSecret??process.env.PAYMENT_WEBHOOK_SECRET??'';
  const corsOrigins=parseOrigins(options);
  const adminTotpSecret=options.adminTotpSecret??process.env.ADMIN_TOTP_SECRET??'';
  if(adminTotpSecret)base32Decode(adminTotpSecret); // فشل مبكر عند سر غير صالح
  const exposeResetToken=options.exposeResetToken??(process.env.EXPOSE_RESET_TOKEN_FOR_DEV==='true');
  const exposeEmailToken=options.exposeEmailToken??(process.env.EXPOSE_EMAIL_TOKEN_FOR_DEV==='true');
  const trustProxy=options.trustProxy??(process.env.TRUST_PROXY==='true');
  const enableHsts=options.enableHsts??(process.env.ENABLE_HSTS==='true');
  const logRequests=options.logRequests??(process.env.LOG_REQUESTS!=='false');
  const logger=options.logger||((entry)=>console.log(JSON.stringify(entry)));
  validateProduction({nodeEnv,adminKey,webhookSecret,corsOrigins,
    requireWebhook:options.requireWebhook??(process.env.PAYMENTS_ENABLED==='true'),adminTotpSecret});
  if(nodeEnv==='production'&&exposeResetToken)throw new Error('EXPOSE_RESET_TOKEN_FOR_DEV ممنوع في الإنتاج.');
  if(nodeEnv==='production'&&exposeEmailToken)throw new Error('EXPOSE_EMAIL_TOKEN_FOR_DEV ممنوع في الإنتاج.');

  const storage=options.storage||createStorage(options);
  let db=storage.load();
  const persist=()=>storage.save(db);
  const attempts=new Map();
  const startedAt=Date.now();
  const rateLimits=Object.assign({auth:20,redeem:20,reset:10,verify:10,admin:60,webhook:120,api:300},options.rateLimits||{});
  let backupTimer=null;
  const backupIntervalHours=Number(options.backupIntervalHours??process.env.BACKUP_INTERVAL_HOURS??0);
  if(backupIntervalHours>0){
    backupTimer=setInterval(()=>{try{storage.backup();}catch(err){logger({level:'error',event:'backup_failed',message:err.message});}},
      backupIntervalHours*3600000);
    if(backupTimer.unref)backupTimer.unref();
  }

  function corsOriginFor(req){
    const origin=req.headers.origin;
    if(!origin)return null;
    if(corsOrigins.includes('*'))return '*';
    return corsOrigins.includes(origin)?origin:null;
  }
  function securityHeaders(req){
    const headers={
      'X-Content-Type-Options':'nosniff',
      'X-Frame-Options':'DENY',
      'Referrer-Policy':'no-referrer',
      'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()',
      'Cross-Origin-Opener-Policy':'same-origin',
      'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://api.aladhan.com; font-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
    };
    const forwardedProto=trustProxy?String(req.headers['x-forwarded-proto']||'').split(',')[0].trim():'';
    if(enableHsts||forwardedProto==='https')headers['Strict-Transport-Security']='max-age=31536000; includeSubDomains';
    return headers;
  }
  function send(req,res,status,obj){
    const body=status===204?'':JSON.stringify(obj);
    const headers={...securityHeaders(req),'Content-Type':'application/json; charset=utf-8',
      'Access-Control-Allow-Headers':'Content-Type, Authorization, X-Admin-Key, X-Admin-Totp, X-Signature',
      'Access-Control-Allow-Methods':'GET,POST,PUT,DELETE,OPTIONS','Cache-Control':'no-store','Vary':'Origin'};
    const origin=corsOriginFor(req);if(origin)headers['Access-Control-Allow-Origin']=origin;
    res.writeHead(status,headers);res.end(body);
  }
  function readBody(req,limit=1024*1024){
    return new Promise((resolve,reject)=>{
      const chunks=[];let size=0;
      req.on('data',c=>{size+=c.length;if(size>limit){reject(Object.assign(new Error('body too large'),{status:413}));req.destroy();}else chunks.push(c);});
      req.on('end',()=>resolve(Buffer.concat(chunks)));
      req.on('error',reject);
    });
  }
  async function readJson(req,limit){const raw=await readBody(req,limit);if(!raw.length)return {};try{return JSON.parse(raw.toString('utf8'));}catch{throw Object.assign(new Error('JSON غير صالح'),{status:400});}}
  function authUser(req){
    const m=/^Bearer\s+(.+)$/i.exec(req.headers.authorization||'');if(!m)return null;
    const hash=sha256(m[1]);
    const s=db.sessions.find(x=>x.tokenHash===hash&&x.expiresAt>Date.now());
    return s?db.users.find(u=>u.id===s.userId)||null:null;
  }
  // سجل تدقيق بلا أسرار: قائمة سماح صارمة للبيانات الوصفية، لا بريد/كود/رمز/كلمة مرور.
  function audit(action,{actor='system',targetType=null,targetId=null,metadata={}}={}){
    const safe={};
    for(const key of ['countryId','planId','days','uses','source','mode','amount','currency','driver','count']){
      const v=metadata[key];
      if(typeof v==='string'||typeof v==='number'||typeof v==='boolean')safe[key]=typeof v==='string'?v.slice(0,80):v;
    }
    db.auditLog.push({id:crypto.randomUUID(),action,actor,targetType,
      targetId:targetId?sha256(String(targetId)).slice(0,16):null,metadata:safe,at:Date.now()});
    if(db.auditLog.length>1000)db.auditLog=db.auditLog.slice(-1000);
  }
  function requireAdmin(req,res){
    if(!adminKey){send(req,res,503,{ok:false,error:'ADMIN_KEY غير مضبوط على الخادم.'});return false;}
    if(!rateLimit(req,'admin')){send(req,res,429,{ok:false,error:'محاولات كثيرة، انتظر دقيقة.'});return false;}
    if(!timingEq(req.headers['x-admin-key'],adminKey)){
      audit('admin_auth_failed',{actor:'admin'});persist();
      send(req,res,401,{ok:false,error:'مفتاح مالك غير صالح.'});return false;}
    if(adminTotpSecret&&!verifyTotp(adminTotpSecret,req.headers['x-admin-totp'])){
      audit('admin_totp_failed',{actor:'admin'});persist();
      send(req,res,401,{ok:false,error:'رمز التحقق الثنائي TOTP غير صالح أو منتهٍ.'});return false;}
    return true;
  }
  function clientIp(req){
    if(trustProxy&&req.headers['x-forwarded-for'])return String(req.headers['x-forwarded-for']).split(',')[0].trim();
    return req.socket.remoteAddress||'';
  }
  function rateLimit(req,key){
    const limit=rateLimits[key]??rateLimits.api;
    const id=clientIp(req)+':'+key,now=Date.now();
    const arr=(attempts.get(id)||[]).filter(t=>now-t<60000);arr.push(now);attempts.set(id,arr);
    if(attempts.size>10000){for(const [k,v] of attempts)if(!v.some(t=>now-t<60000))attempts.delete(k);}
    return arr.length<=limit;
  }
  function createCodeRecord({countryId,planId,uses=1,source='admin',expiresAt=null}){
    const country=Core.countryById(countryId),plan=Core.PLANS[planId];
    if(!plan)throw Object.assign(new Error('خطة غير صالحة'),{status:400});
    const code=makeCode(country.id,planId);
    const rec={id:crypto.randomUUID(),codeHash:sha256(Core.normalizeCode(code)),countryId:country.id,planId,
      price:country.prices[planId],currency:country.currencyCode,usesLeft:uses,usesTotal:uses,
      expiresAt,source,createdAt:Date.now(),lastUsedAt:null};
    db.codes.push(rec);return {code,record:rec};
  }
  function redeemRecord(code,countryId,user){
    const hash=sha256(Core.normalizeCode(code));
    const rec=db.codes.find(c=>c.codeHash===hash);
    if(!rec)return {ok:false,status:404,error:'الكود غير موجود.'};
    if(rec.countryId!==countryId)return {ok:false,status:400,error:'هذا الكود مخصص لدولة أخرى.'};
    if(rec.usesLeft<=0)return {ok:false,status:400,error:'انتهت مرات استخدام هذا الكود.'};
    if(rec.expiresAt&&rec.expiresAt<Date.now())return {ok:false,status:400,error:'انتهت صلاحية هذا الكود.'};
    rec.usesLeft-=1;rec.lastUsedAt=Date.now();
    const days=Core.PLANS[rec.planId].days;
    let premiumUntil=null;
    if(user){user.premiumUntil=Math.max(Date.now(),user.premiumUntil||0)+days*86400000;premiumUntil=user.premiumUntil;}
    persist();
    return {ok:true,planId:rec.planId,days,premiumUntil,usesLeft:rec.usesLeft};
  }
  function issueEmailVerificationToken(user){
    const token=crypto.randomBytes(32).toString('hex');
    db.emailVerifications=db.emailVerifications.filter(r=>r.userId!==user.id&&r.expiresAt>Date.now());
    db.emailVerifications.push({tokenHash:sha256(token),userId:user.id,expiresAt:Date.now()+24*3600000,createdAt:Date.now()});
    persist();
    return token;
  }
  function issueResetToken(user){
    const token=crypto.randomBytes(32).toString('hex');
    db.passwordResets=db.passwordResets.filter(r=>r.userId!==user.id&&r.expiresAt>Date.now());
    db.passwordResets.push({tokenHash:sha256(token),userId:user.id,expiresAt:Date.now()+30*60000,createdAt:Date.now()});
    persist();
    return token;
  }

  const server=http.createServer(async(req,res)=>{
    const started=Date.now();
    res.on('finish',()=>{
      if(!logRequests)return;
      try{logger({level:'info',event:'http_request',method:req.method,path:String(req.url||'').split('?')[0],
        status:res.statusCode,durationMs:Date.now()-started});}catch{}
    });
    try{
      const url=new URL(req.url,'http://localhost');
      const p=url.pathname;
      if(p.startsWith('/api/')&&req.headers.origin&&!corsOriginFor(req))
        return send(req,res,403,{ok:false,error:'Origin غير مسموح.'});
      if(req.method==='OPTIONS'&&p.startsWith('/api/'))return send(req,res,204,{});
      if(p==='/api/health'){
        let storageHealth;try{storageHealth=storage.health();}catch{storageHealth={ok:false,driver:storage.driver};}
        return send(req,res,storageHealth.ok?200:503,{ok:storageHealth.ok,service:'jadwaly-gulf',
          version:'0.6.0',storage:storageHealth.driver,uptimeSeconds:Math.floor((Date.now()-startedAt)/1000),
          time:new Date().toISOString()});
      }
      if(p.startsWith('/api/')&&!rateLimit(req,'api'))
        return send(req,res,429,{ok:false,error:'طلبات كثيرة، انتظر دقيقة.'});

      if(p==='/api/auth/register'&&req.method==='POST'){
        if(!rateLimit(req,'auth'))return send(req,res,429,{ok:false,error:'محاولات كثيرة، انتظر دقيقة.'});
        const b=await readJson(req);
        const email=String(b.email||'').trim().toLowerCase(),password=String(b.password||'');
        if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return send(req,res,400,{ok:false,error:'بريد إلكتروني غير صالح.'});
        if(password.length<8)return send(req,res,400,{ok:false,error:'كلمة المرور 8 أحرف على الأقل.'});
        if(db.users.some(u=>u.email===email))return send(req,res,409,{ok:false,error:'يوجد حساب بهذا البريد.'});
        const user={id:crypto.randomUUID(),email,name:String(b.name||'').slice(0,80),countryId:Core.countryById(b.countryId).id,
          passwordHash:hashPassword(password),premiumUntil:0,syncData:null,syncUpdatedAt:0,createdAt:Date.now(),emailVerifiedAt:null};
        db.users.push(user);persist();
        const verifyToken=issueEmailVerificationToken(user);
        return send(req,res,201,{ok:true,user:publicUser(user),
          message:'أُنشئ الحساب. تحقق من بريدك بالرمز الذي يصلك عند ربط مزود بريد، أو اطلب رمزًا من الإعدادات.',
          ...(exposeEmailToken?{devEmailVerificationToken:verifyToken,warning:'رمز تطوير محلي فقط؛ لا تفعّل هذا في الإنتاج.'}:{})});
      }
      if(p==='/api/auth/login'&&req.method==='POST'){
        if(!rateLimit(req,'auth'))return send(req,res,429,{ok:false,error:'محاولات كثيرة، انتظر دقيقة.'});
        const b=await readJson(req);
        const email=String(b.email||'').trim().toLowerCase();
        const user=db.users.find(u=>u.email===email);
        if(!user||!verifyPassword(String(b.password||''),user.passwordHash))
          return send(req,res,401,{ok:false,error:'بيانات الدخول غير صحيحة.'});
        const token=crypto.randomBytes(32).toString('hex');
        db.sessions=db.sessions.filter(s=>s.expiresAt>Date.now());
        db.sessions.push({tokenHash:sha256(token),userId:user.id,expiresAt:Date.now()+30*86400000,createdAt:Date.now()});
        persist();
        return send(req,res,200,{ok:true,token,user:publicUser(user)});
      }
      if(p==='/api/auth/logout'&&req.method==='POST'){
        const m=/^Bearer\s+(.+)$/i.exec(req.headers.authorization||'');
        if(m){db.sessions=db.sessions.filter(s=>s.tokenHash!==sha256(m[1]));persist();}
        return send(req,res,200,{ok:true});
      }
      if(p==='/api/auth/password-reset/request'&&req.method==='POST'){
        if(!rateLimit(req,'reset'))return send(req,res,429,{ok:false,error:'محاولات كثيرة، انتظر دقيقة.'});
        const b=await readJson(req);
        const email=String(b.email||'').trim().toLowerCase();
        const user=db.users.find(u=>u.email===email);
        let devResetToken;
        if(user){const token=issueResetToken(user);if(exposeResetToken)devResetToken=token;}
        // رد عام دائمًا حتى لا يكشف وجود الحساب. الإنتاج يحتاج مزود بريد لإرسال الرابط/الرمز.
        return send(req,res,200,{ok:true,message:'إذا كان البريد مسجلًا، فسيصلك رمز استعادة صالح 30 دقيقة.',
          ...(devResetToken?{devResetToken,warning:'رمز تطوير محلي فقط؛ لا تفعّل هذا في الإنتاج.'}:{})});
      }
      if(p==='/api/auth/password-reset/confirm'&&req.method==='POST'){
        if(!rateLimit(req,'reset'))return send(req,res,429,{ok:false,error:'محاولات كثيرة، انتظر دقيقة.'});
        const b=await readJson(req);
        const email=String(b.email||'').trim().toLowerCase(),password=String(b.password||'');
        if(password.length<8)return send(req,res,400,{ok:false,error:'كلمة المرور 8 أحرف على الأقل.'});
        const user=db.users.find(u=>u.email===email);
        const hash=sha256(String(b.token||''));
        const rec=user&&db.passwordResets.find(r=>r.userId===user.id&&r.tokenHash===hash&&r.expiresAt>Date.now());
        if(!rec)return send(req,res,400,{ok:false,error:'رمز الاستعادة غير صالح أو منتهٍ.'});
        user.passwordHash=hashPassword(password);
        db.passwordResets=db.passwordResets.filter(r=>r.userId!==user.id);
        db.sessions=db.sessions.filter(s=>s.userId!==user.id);
        persist();
        return send(req,res,200,{ok:true,message:'تم تغيير كلمة المرور وإلغاء الجلسات السابقة.'});
      }
      if(p==='/api/me'&&req.method==='GET'){
        const user=authUser(req);if(!user)return send(req,res,401,{ok:false,error:'سجل الدخول أولًا.'});
        return send(req,res,200,{ok:true,user:publicUser(user),syncUpdatedAt:user.syncUpdatedAt||0});
      }
      if(p==='/api/me/export'&&req.method==='GET'){
        const user=authUser(req);if(!user)return send(req,res,401,{ok:false,error:'سجل الدخول أولًا.'});
        return send(req,res,200,{ok:true,exportedAt:new Date().toISOString(),user:publicUser(user),
          syncData:user.syncData,syncUpdatedAt:user.syncUpdatedAt||0,
          orders:db.orders.filter(o=>o.userId===user.id).map(o=>({id:o.id,countryId:o.countryId,planId:o.planId,
            amount:o.amount,currency:o.currency,mode:o.mode,at:o.at}))});
      }
      if(p==='/api/me/sessions/revoke'&&req.method==='POST'){
        const user=authUser(req);if(!user)return send(req,res,401,{ok:false,error:'سجل الدخول أولًا.'});
        const b=await readJson(req);
        if(!verifyPassword(String(b.password||''),user.passwordHash))
          return send(req,res,401,{ok:false,error:'كلمة المرور غير صحيحة.'});
        const before=db.sessions.length;
        db.sessions=db.sessions.filter(s=>s.userId!==user.id);
        audit('user_sessions_revoked',{actor:'user',targetType:'user',targetId:user.id,metadata:{count:before-db.sessions.length}});
        persist();
        return send(req,res,200,{ok:true,revoked:before-db.sessions.length,message:'أُلغيت كل الجلسات؛ سجل الدخول من جديد.'});
      }
      if((p==='/api/me/delete'&&req.method==='POST')||(p==='/api/me'&&req.method==='DELETE')){
        const user=authUser(req);if(!user)return send(req,res,401,{ok:false,error:'سجل الدخول أولًا.'});
        const b=await readJson(req);
        if(String(b.confirm||'')!=='حذف حسابي')
          return send(req,res,400,{ok:false,error:'اكتب «حذف حسابي» للتأكيد.'});
        if(!verifyPassword(String(b.password||''),user.passwordHash))
          return send(req,res,401,{ok:false,error:'كلمة المرور غير صحيحة.'});
        const userId=user.id;
        db.users=db.users.filter(u=>u.id!==userId);
        db.sessions=db.sessions.filter(s=>s.userId!==userId);
        db.passwordResets=db.passwordResets.filter(r=>r.userId!==userId);
        db.emailVerifications=db.emailVerifications.filter(r=>r.userId!==userId);
        // إخفاء هوية الطلبات المالية بدل حذف سجلها المحاسبي.
        for(const o of db.orders)if(o.userId===userId){o.userId=null;o.email=null;o.anonymizedAt=Date.now();}
        audit('user_deleted',{actor:'user',targetType:'user',targetId:userId});
        persist();
        return send(req,res,200,{ok:true,message:'حُذف الحساب وبيانات المزامنة والجلسات، وأُخفيت هوية الطلبات المالية.'});
      }
      if(p==='/api/auth/email-verification/request'&&req.method==='POST'){
        if(!rateLimit(req,'verify'))return send(req,res,429,{ok:false,error:'محاولات كثيرة، انتظر دقيقة.'});
        const user=authUser(req);if(!user)return send(req,res,401,{ok:false,error:'سجل الدخول أولًا.'});
        if(user.emailVerifiedAt)return send(req,res,200,{ok:true,emailVerified:true,message:'بريدك موثق بالفعل.'});
        const token=issueEmailVerificationToken(user);
        return send(req,res,200,{ok:true,emailVerified:false,expiresInHours:24,
          message:'أُنشئ رمز تحقق صالح 24 ساعة. في الإنتاج يصل بالبريد بعد ربط مزود بريد ونطاق موثق؛ لا يُعرض الرمز هنا.',
          ...(exposeEmailToken?{devEmailVerificationToken:token,warning:'رمز تطوير محلي فقط؛ لا تفعّل هذا في الإنتاج.'}:{})});
      }
      if(p==='/api/auth/email-verification/confirm'&&req.method==='POST'){
        if(!rateLimit(req,'verify'))return send(req,res,429,{ok:false,error:'محاولات كثيرة، انتظر دقيقة.'});
        const user=authUser(req);if(!user)return send(req,res,401,{ok:false,error:'سجل الدخول أولًا.'});
        const b=await readJson(req);
        const hash=sha256(String(b.token||''));
        const rec=db.emailVerifications.find(r=>r.userId===user.id&&r.tokenHash===hash&&r.expiresAt>Date.now());
        if(!rec)return send(req,res,400,{ok:false,error:'رمز التحقق غير صالح أو منتهٍ.'});
        user.emailVerifiedAt=Date.now();
        db.emailVerifications=db.emailVerifications.filter(r=>r.userId!==user.id);
        audit('email_verified',{actor:'user',targetType:'user',targetId:user.id});
        persist();
        return send(req,res,200,{ok:true,user:publicUser(user),message:'تم توثيق البريد.'});
      }
      if(p==='/api/sync'&&req.method==='GET'){
        const user=authUser(req);if(!user)return send(req,res,401,{ok:false,error:'سجل الدخول أولًا.'});
        return send(req,res,200,{ok:true,data:user.syncData,updatedAt:user.syncUpdatedAt||0});
      }
      if(p==='/api/sync'&&req.method==='PUT'){
        const user=authUser(req);if(!user)return send(req,res,401,{ok:false,error:'سجل الدخول أولًا.'});
        const b=await readJson(req,1024*1024);
        if(!b.data||typeof b.data!=='object')return send(req,res,400,{ok:false,error:'بيانات مزامنة غير صالحة.'});
        if(user.syncUpdatedAt&&b.baseUpdatedAt!==undefined&&b.baseUpdatedAt<user.syncUpdatedAt&&!b.force)
          return send(req,res,409,{ok:false,error:'توجد نسخة أحدث على الخادم.',updatedAt:user.syncUpdatedAt});
        user.syncData=b.data;user.syncUpdatedAt=Date.now();persist();
        return send(req,res,200,{ok:true,updatedAt:user.syncUpdatedAt});
      }
      if(p==='/api/codes/redeem'&&req.method==='POST'){
        if(!rateLimit(req,'redeem'))return send(req,res,429,{ok:false,error:'محاولات كثيرة، انتظر دقيقة.'});
        const b=await readJson(req);
        const result=redeemRecord(b.code,Core.countryById(b.countryId).id,authUser(req));
        return send(req,res,result.ok?200:result.status,result);
      }
      if(p==='/api/admin/codes'&&req.method==='POST'){
        if(!requireAdmin(req,res))return;
        const b=await readJson(req);
        const uses=Math.min(1000,Math.max(1,Number(b.uses)||1));
        const {code,record}=createCodeRecord({countryId:b.countryId,planId:b.planId,uses,source:'admin',
          expiresAt:b.expiresAt?Number(b.expiresAt):null});
        audit('admin_code_created',{actor:'admin',targetType:'code',targetId:record.id,
          metadata:{countryId:record.countryId,planId:record.planId,uses:record.usesTotal,source:record.source}});
        persist();
        return send(req,res,201,{ok:true,code,record:publicCode(record),note:'يظهر الكود كاملًا مرة واحدة؛ الخادم يحتفظ ببصمته فقط.'});
      }
      if(p==='/api/admin/codes'&&req.method==='GET'){
        if(!requireAdmin(req,res))return;
        return send(req,res,200,{ok:true,codes:db.codes.slice().reverse().map(publicCode)});
      }
      if(p==='/api/admin/users'&&req.method==='GET'){
        if(!requireAdmin(req,res))return;
        return send(req,res,200,{ok:true,users:db.users.map(publicUser),orders:db.orders.slice().reverse()});
      }
      if(p==='/api/admin/orders'&&req.method==='GET'){
        if(!requireAdmin(req,res))return;
        return send(req,res,200,{ok:true,orders:db.orders.slice().reverse()});
      }
      if(p==='/api/admin/audit'&&req.method==='GET'){
        if(!requireAdmin(req,res))return;
        const limit=Math.min(500,Math.max(1,Number(url.searchParams.get('limit'))||100));
        return send(req,res,200,{ok:true,auditLog:db.auditLog.slice(-limit).reverse()});
      }
      if(p==='/api/admin/backup'&&req.method==='POST'){
        if(!requireAdmin(req,res))return;
        const result=storage.backup();
        audit('admin_backup_created',{actor:'admin',metadata:{driver:result.driver}});persist();
        return send(req,res,201,{ok:true,backup:result,note:'حُفظت النسخة على خادم التطبيق؛ انسخها دوريًا لمكان خارجي مشفر.'});
      }
      const premiumMatch=/^\/api\/admin\/users\/([^/]+)\/premium$/.exec(p);
      if(premiumMatch&&req.method==='POST'){
        if(!requireAdmin(req,res))return;
        const user=db.users.find(u=>u.id===premiumMatch[1]);
        if(!user)return send(req,res,404,{ok:false,error:'المستخدم غير موجود.'});
        const b=await readJson(req);const days=Math.min(3650,Math.max(1,Number(b.days)||30));
        user.premiumUntil=Math.max(Date.now(),user.premiumUntil||0)+days*86400000;
        audit('admin_premium_granted',{actor:'admin',targetType:'user',targetId:user.id,metadata:{days}});
        persist();
        return send(req,res,200,{ok:true,user:publicUser(user)});
      }
      const resetMatch=/^\/api\/admin\/users\/([^/]+)\/password-reset-token$/.exec(p);
      if(resetMatch&&req.method==='POST'){
        if(!requireAdmin(req,res))return;
        const user=db.users.find(u=>u.id===resetMatch[1]);
        if(!user)return send(req,res,404,{ok:false,error:'المستخدم غير موجود.'});
        const token=issueResetToken(user);
        audit('admin_reset_token_issued',{actor:'admin',targetType:'user',targetId:user.id});persist();
        return send(req,res,201,{ok:true,token,expiresInMinutes:30,
          note:'يظهر الرمز مرة واحدة للمالك لتسليمه يدويًا عبر قناة موثوقة؛ الخادم يحتفظ ببصمته فقط.'});
      }
      const verifyMatch=/^\/api\/admin\/users\/([^/]+)\/email-verification-token$/.exec(p);
      if(verifyMatch&&req.method==='POST'){
        if(!requireAdmin(req,res))return;
        const user=db.users.find(u=>u.id===verifyMatch[1]);
        if(!user)return send(req,res,404,{ok:false,error:'المستخدم غير موجود.'});
        if(user.emailVerifiedAt)return send(req,res,200,{ok:true,emailVerified:true,message:'بريد المستخدم موثق بالفعل.'});
        const token=issueEmailVerificationToken(user);
        audit('admin_email_verification_issued',{actor:'admin',targetType:'user',targetId:user.id});persist();
        return send(req,res,201,{ok:true,token,expiresInHours:24,
          note:'يظهر الرمز مرة واحدة للمالك لتسليمه يدويًا عبر قناة موثوقة؛ الخادم يحتفظ ببصمته فقط.'});
      }
      if(p==='/api/webhooks/payment'&&req.method==='POST'){
        if(!rateLimit(req,'webhook'))return send(req,res,429,{ok:false,error:'طلبات كثيرة.'});
        if(!webhookSecret)return send(req,res,503,{ok:false,error:'PAYMENT_WEBHOOK_SECRET غير مضبوط.'});
        const raw=await readBody(req,256*1024);
        const expected='sha256='+crypto.createHmac('sha256',webhookSecret).update(raw).digest('hex');
        if(!timingEq(req.headers['x-signature'],expected))
          return send(req,res,401,{ok:false,error:'توقيع Webhook غير صالح.'});
        let event;try{event=JSON.parse(raw.toString('utf8'));}catch{return send(req,res,400,{ok:false,error:'JSON غير صالح.'});}
        if(!event.id)return send(req,res,400,{ok:false,error:'الحدث بلا معرف.'});
        if(db.processedEvents.includes(event.id))
          return send(req,res,200,{ok:true,duplicate:true,note:'سبق تنفيذ هذا الحدث؛ لم يتكرر التفعيل.'});
        if(event.type!=='payment.succeeded'){
          db.processedEvents.push(event.id);persist();
          return send(req,res,200,{ok:true,ignored:true});
        }
        const d=event.data||{};
        const country=Core.countryById(d.countryId),plan=Core.PLANS[d.planId];
        if(!plan)return send(req,res,400,{ok:false,error:'خطة غير صالحة.'});
        if(Number(d.amount)!==country.prices[d.planId]||String(d.currency||'').toUpperCase()!==country.currencyCode)
          return send(req,res,400,{ok:false,error:'المبلغ أو العملة لا يطابقان سعر الدولة والخطة.'});
        const user=db.users.find(u=>(d.userId&&u.id===d.userId)||(d.email&&u.email===String(d.email).toLowerCase()));
        let result;
        if(d.mode==='code'||!user){
          const made=createCodeRecord({countryId:country.id,planId:d.planId,uses:1,source:'payment-webhook'});
          result={mode:'code',code:made.code,note:user?'تم توليد كود اشتراك.':'لا حساب مطابق؛ تم توليد كود بدل التفعيل المباشر.'};
        }else{
          user.premiumUntil=Math.max(Date.now(),user.premiumUntil||0)+plan.days*86400000;
          result={mode:'activate',userId:user.id,premiumUntil:user.premiumUntil};
        }
        db.orders.push({id:crypto.randomUUID(),eventId:event.id,userId:user?user.id:null,email:d.email||null,
          countryId:country.id,planId:d.planId,amount:country.prices[d.planId],currency:country.currencyCode,
          mode:result.mode,at:Date.now()});
        db.processedEvents.push(event.id);
        audit('payment_webhook_succeeded',{actor:'webhook',targetType:'user',targetId:user?user.id:null,
          metadata:{countryId:country.id,planId:d.planId,mode:result.mode,amount:country.prices[d.planId],currency:country.currencyCode}});
        persist();
        return send(req,res,200,{ok:true,...result});
      }
      if(p.startsWith('/api/'))return send(req,res,404,{ok:false,error:'مسار API غير موجود.'});

      // ملفات ثابتة — منع الخروج من المشروع ومنع تقديم الخادم/الاختبارات/الأسرار
      if(req.method!=='GET'&&req.method!=='HEAD'){
        res.writeHead(405,{...securityHeaders(req)});return res.end();
      }
      let rel=decodeURIComponent(p);
      if(rel==='/')rel='/index.html';
      if(rel==='/admin'||rel==='/admin/')rel='/admin/index.html';
      const file=path.resolve(ROOT,'.'+rel);
      const blockedDirs=['server','tests','.git'].map(d=>path.join(ROOT,d)+path.sep);
      if(!file.startsWith(ROOT+path.sep)||blockedDirs.some(d=>file.startsWith(d))||path.basename(file).startsWith('.env')){
        res.writeHead(403,{...securityHeaders(req),'Content-Type':'text/plain; charset=utf-8'});return res.end('Forbidden');
      }
      fs.readFile(file,(err,data)=>{
        if(err){res.writeHead(404,{...securityHeaders(req),'Content-Type':'text/plain; charset=utf-8'});return res.end('غير موجود');}
        const headers={...securityHeaders(req),'Content-Type':MIME[path.extname(file)]||'application/octet-stream',
          'Cache-Control':rel.startsWith('/admin/')?'no-store':'no-cache'};
        if(rel.startsWith('/admin/'))headers['X-Robots-Tag']='noindex, nofollow';
        res.writeHead(200,headers);
        res.end(req.method==='HEAD'?undefined:data);
      });
    }catch(err){
      if(!res.headersSent)send(req,res,err.status||500,{ok:false,error:err.message||'خطأ خادم'});
      else res.end();
    }
  });
  server.jadwalyDb=()=>db;
  server.jadwalyStorage=storage;
  server.on('close',()=>{if(backupTimer)clearInterval(backupTimer);storage.close();});
  return server;
}

if(require.main===module){
  const port=Number(process.env.PORT)||8787;
  const host=process.env.HOST||'127.0.0.1';
  createServer().listen(port,host,()=>console.log(JSON.stringify({level:'info',event:'server_started',host,port})));
}
module.exports={createServer,hashPassword,verifyPassword,base32Decode,totpCode,verifyTotp};
