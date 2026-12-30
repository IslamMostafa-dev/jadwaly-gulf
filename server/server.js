'use strict';
/* خادم جدولي الخليج — Node بلا مكتبات خارجية.
   التخزين JSON أو SQLite (node:sqlite) عبر server/storage.js.
   الدفع الحقيقي لا يُفعَّل إلا بـWebhook موقّع من بوابة المالك. */
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const Core=require('../js/core.js');
const {createStorage,normalizeDb,assertNodeVersion}=require('./storage.js');

const ROOT=path.resolve(__dirname,'..');
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon'};

function sha256(s){return crypto.createHash('sha256').update(String(s)).digest('hex');}
function timingEq(a,b){const x=Buffer.from(String(a||'')),y=Buffer.from(String(b||''));return x.length===y.length&&x.length>0&&crypto.timingSafeEqual(x,y);}
function hashPassword(password){
  const salt=crypto.randomBytes(16).toString('hex');
  const hash=crypto.scryptSync(password,salt,64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}
const DUMMY_PASSWORD_HASH='scrypt$'+'0'.repeat(32)+'$'+'0'.repeat(128);
function verifyPassword(password,stored){
  try{
    const parts=String(stored||'').split('$');
    const salt=parts[0]==='scrypt'&&parts[1]?parts[1]:'0'.repeat(32);
    const hash=parts[0]==='scrypt'&&parts[2]?parts[2]:'0'.repeat(128);
    // dummy scrypt بنفس التكلفة عند غياب الحساب أو تلف البصمة، حتى لا يكشف التوقيت وجود البريد.
    return timingEq(crypto.scryptSync(String(password||''),salt,64).toString('hex'),hash);
  }catch{
    try{crypto.scryptSync(String(password||''),'0'.repeat(32),64);}catch{}
    return false;
  }
}
function isPlainObject(v){return Boolean(v)&&typeof v==='object'&&!Array.isArray(v);}
function strField(v){return typeof v==='string'?v:'';}
function eventIdText(v){
  if(typeof v==='string'&&v.trim()&&v.trim().length<=200)return v.trim();
  if(typeof v==='number'&&Number.isFinite(v))return String(v);
  return null;
}
const SYNC_STRIP_KEYS=new Set(['premiumUntil','trialUntil','trialUsed','account','orders','codes',
  'apiToken','token','accessToken','refreshToken','password','passwordHash','apiBase','syncUpdatedAt',
  'adminKey','adminTotp','secret','__proto__','constructor','prototype']);
function cleanSyncData(value,depth=0){
  if(depth>20)return null;
  if(Array.isArray(value))return value.map(v=>cleanSyncData(v,depth+1));
  if(isPlainObject(value)){
    const out={};
    for(const [key,v] of Object.entries(value))
      if(!SYNC_STRIP_KEYS.has(key))out[key]=cleanSyncData(v,depth+1);
    return out;
  }
  return value;
}
function pagination(url,defaultLimit=100,maxLimit=200){
  const rawLimit=Number(url.searchParams.get('limit'));
  const rawOffset=Number(url.searchParams.get('offset'));
  return {
    limit:Number.isFinite(rawLimit)&&rawLimit>0?Math.min(maxLimit,Math.floor(rawLimit)):defaultLimit,
    offset:Number.isFinite(rawOffset)&&rawOffset>0?Math.floor(rawOffset):0
  };
}
function makeCode(countryId,planId){
  const raw=crypto.randomBytes(8).toString('hex').toUpperCase();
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
function isPlaceholderSecret(value){
  const v=String(value||'').trim();
  return /change[-_ ]?me|your[-_ ]|example|placeholder|replace[-_ ]?me|insert[-_ ]|xxx+|^(test|dev|secret|password|admin)[-_ ]?/i.test(v)
    ||v==='JBSWY3DPEHPK3PXP';
}
function validateProduction({nodeEnv,adminKey,webhookSecret,corsOrigins,requireWebhook,adminTotpSecret,
  codePepper,exposeResetToken,exposeEmailToken}){
  if(nodeEnv!=='production')return;
  const problems=[];
  if(!adminKey||adminKey.length<24)problems.push('ADMIN_KEY يجب أن يكون 24 حرفًا على الأقل في الإنتاج');
  if(!codePepper||codePepper.length<24)problems.push('CODE_PEPPER يجب أن يكون 24 حرفًا على الأقل في الإنتاج');
  if(corsOrigins.includes('*'))problems.push('CORS_ORIGINS لا يجوز أن يكون * في الإنتاج');
  for(const origin of corsOrigins){
    let parsed=null;try{parsed=new URL(origin);}catch{}
    const local=parsed&&['localhost','127.0.0.1','[::1]'].includes(parsed.hostname);
    if(!parsed||parsed.origin!==origin||(parsed.protocol!=='https:'&&!(local&&parsed.protocol==='http:'))
      ||/example/i.test(parsed.hostname))
      problems.push('CORS_ORIGINS يجب أن يحتوي Origins HTTPS صالحة بلا مسار أو قيم مثال: '+origin);
  }
  if(requireWebhook&&(!webhookSecret||webhookSecret.length<24))problems.push('PAYMENT_WEBHOOK_SECRET يجب أن يكون 24 حرفًا على الأقل عند تفعيل الدفع');
  if(!adminTotpSecret)problems.push('ADMIN_TOTP_SECRET مطلوب في الإنتاج');
  else{try{base32Decode(adminTotpSecret);}catch(err){problems.push(err.message);}}
  for(const [name,value] of [['ADMIN_KEY',adminKey],['PAYMENT_WEBHOOK_SECRET',webhookSecret],
    ['CODE_PEPPER',codePepper],['ADMIN_TOTP_SECRET',adminTotpSecret]])
    if(value&&isPlaceholderSecret(value))problems.push(name+' لا يجوز أن يكون قيمة مثال/placeholder');
  const secrets=[adminKey,webhookSecret,codePepper].filter(Boolean);
  if(new Set(secrets).size!==secrets.length)problems.push('ADMIN_KEY وPAYMENT_WEBHOOK_SECRET وCODE_PEPPER يجب أن تكون أسرارًا مختلفة');
  if(exposeResetToken)problems.push('EXPOSE_RESET_TOKEN_FOR_DEV ممنوع في الإنتاج');
  if(exposeEmailToken)problems.push('EXPOSE_EMAIL_TOKEN_FOR_DEV ممنوع في الإنتاج');
  if(problems.length)throw new Error('إعداد إنتاج غير آمن: '+problems.join('؛ '));
}
function createServer(options={}){
  assertNodeVersion(options.nodeVersion||process.versions.node);
  const nodeEnv=options.nodeEnv||process.env.NODE_ENV||'development';
  const adminKey=options.adminKey??process.env.ADMIN_KEY??'';
  const webhookSecret=options.webhookSecret??process.env.PAYMENT_WEBHOOK_SECRET??'';
  const corsOrigins=parseOrigins(options);
  const adminTotpSecret=options.adminTotpSecret??process.env.ADMIN_TOTP_SECRET??'';
  const paymentsEnabled=options.paymentsEnabled??(process.env.PAYMENTS_ENABLED==='true');
  const codePepper=options.codePepper??process.env.CODE_PEPPER??(adminKey||'jadwaly-dev-code-pepper');
  const usedTotp=new Map(); let healthCache={at:0,value:null};
  const healthCacheMs=Math.max(0,Number(options.healthCacheMs??5000)||0);
  // جلسة مالك قصيرة في ذاكرة العملية فقط: TOTP يُستهلك مرة عند إنشائها،
  // ثم تعمل طلبات اللوحة المتوازية بالجلسة دون إعادة استخدام رمز TOTP نفسه.
  const adminSessions=new Map();
  const adminSessionTtlMs=Math.min(30*60000,Math.max(1000,Number(options.adminSessionTtlMs??10*60000)||10*60000));
  if(adminTotpSecret)base32Decode(adminTotpSecret); // فشل مبكر عند سر غير صالح
  const exposeResetToken=options.exposeResetToken??(process.env.EXPOSE_RESET_TOKEN_FOR_DEV==='true');
  const exposeEmailToken=options.exposeEmailToken??(process.env.EXPOSE_EMAIL_TOKEN_FOR_DEV==='true');
  const trustProxy=options.trustProxy??(process.env.TRUST_PROXY==='true');
  const enableHsts=options.enableHsts??(process.env.ENABLE_HSTS==='true');
  const logRequests=options.logRequests??(process.env.LOG_REQUESTS!=='false');
  const logger=options.logger||((entry)=>console.log(JSON.stringify(entry)));
  validateProduction({nodeEnv,adminKey,webhookSecret,corsOrigins,
    requireWebhook:options.requireWebhook??paymentsEnabled,adminTotpSecret,
    codePepper,exposeResetToken,exposeEmailToken});

  const storage=options.storage||createStorage(options);
  let db=normalizeDb(storage.load());
  let activeTx=null;
  const persist=()=>{
    try{storage.save(db);if(activeTx)activeTx.persistSucceeded=true;}
    catch(err){if(activeTx)activeTx.persistFailed=true;throw err;}
  };
  const codeHash=code=>crypto.createHmac('sha256',codePepper).update(Core.normalizeCode(code)).digest('hex');
  const legacyCodeHash=code=>sha256(Core.normalizeCode(code));
  const attempts=new Map();
  const startedAt=Date.now();
  const rateLimits=Object.assign({auth:20,redeem:20,reset:10,verify:10,admin:120,webhook:120,api:300,health:120},options.rateLimits||{});
  let backupTimer=null;
  const backupIntervalHours=Number(options.backupIntervalHours??process.env.BACKUP_INTERVAL_HOURS??0);
  if(backupIntervalHours>0){
    backupTimer=setInterval(()=>{try{storage.backup();}catch(err){logger({level:'error',event:'backup_failed',errorName:err.name||'Error'});}},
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
      'Access-Control-Allow-Headers':'Content-Type, Authorization, X-Admin-Key, X-Admin-Totp, X-Admin-Session, X-Signature',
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
  async function readJson(req,limit){
    const raw=await readBody(req,limit);if(!raw.length)return {};
    let parsed;try{parsed=JSON.parse(raw.toString('utf8'));}
    catch{throw Object.assign(new Error('JSON غير صالح'),{status:400});}
    if(!isPlainObject(parsed))throw Object.assign(new Error('جسم JSON يجب أن يكون كائنًا'),{status:400});
    return parsed;
  }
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
  function pruneAdminSessions(now=Date.now()){
    for(const [hash,session] of adminSessions)if(session.expiresAt<=now)adminSessions.delete(hash);
  }
  function requireAdmin(req,res){
    if(!adminKey){send(req,res,503,{ok:false,error:'ADMIN_KEY غير مضبوط على الخادم.'});return false;}
    if(!rateLimit(req,'admin')){send(req,res,429,{ok:false,error:'محاولات كثيرة، انتظر دقيقة.'});return false;}
    const sessionToken=strField(req.headers['x-admin-session']);
    if(sessionToken){
      pruneAdminSessions();
      if(adminSessions.has(sha256(sessionToken)))return true;
      send(req,res,401,{ok:false,error:'جلسة المالك انتهت؛ سجل الدخول من جديد بمفتاح المالك وTOTP.',adminSessionExpired:true});
      return false;
    }
    if(!timingEq(req.headers['x-admin-key'],adminKey)){
      audit('admin_auth_failed',{actor:'admin'});persist();
      send(req,res,401,{ok:false,error:'مفتاح مالك غير صالح.'});return false;}
    if(adminTotpSecret){
      const given=String(req.headers['x-admin-totp']||'').trim(),now=Date.now();
      for(const [code,at] of usedTotp)if(now-at>90000)usedTotp.delete(code);
      if(!verifyTotp(adminTotpSecret,given)||usedTotp.has(given)){
        audit('admin_totp_failed',{actor:'admin'});persist();
        send(req,res,401,{ok:false,error:'رمز التحقق الثنائي TOTP غير صالح أو منتهٍ أو مستخدم.'});return false;}
      usedTotp.set(given,now);
    }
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
    const country=Core.COUNTRIES.find(c=>c.id===countryId),plan=Core.PLANS[planId];
    if(!country)throw Object.assign(new Error('دولة غير صالحة'),{status:400});
    if(!plan)throw Object.assign(new Error('خطة غير صالحة'),{status:400});
    let code,hash;
    do{code=makeCode(country.id,planId);hash=codeHash(code);}while(db.codes.some(c=>c.codeHash===hash));
    const rec={id:crypto.randomUUID(),codeHash:hash,countryId:country.id,planId,
      price:country.prices[planId],currency:country.currencyCode,usesLeft:uses,usesTotal:uses,
      expiresAt,source,createdAt:Date.now(),lastUsedAt:null};
    db.codes.push(rec);return {code,record:rec};
  }
  function recordPremiumLedger(user,deltaDays,source,metadata={}){
    const entry={id:crypto.randomUUID(),userId:user?user.id:null,deltaDays,source,
      countryId:metadata.countryId||(user?user.countryId:null),planId:metadata.planId||null,
      refType:metadata.refType||null,refId:metadata.refId||null,
      premiumUntilAfter:user?(user.premiumUntil||0):null,at:Date.now()};
    db.premiumLedger.push(entry);return entry;
  }
  function grantPremium(user,days,source,metadata={}){
    user.premiumUntil=Math.max(Date.now(),user.premiumUntil||0)+days*86400000;
    recordPremiumLedger(user,days,source,metadata);
    return user.premiumUntil;
  }
  function revokePremium(user,days,source,metadata={}){
    user.premiumUntil=Math.max(Date.now(),(user.premiumUntil||0)-days*86400000);
    recordPremiumLedger(user,-days,source,metadata);
    return user.premiumUntil;
  }
  function redeemRecord(code,countryId,user){
    const rec=db.codes.find(c=>c.codeHash===codeHash(code)||c.codeHash===legacyCodeHash(code));
    if(!rec)return {ok:false,status:404,error:'الكود غير موجود.'};
    if(rec.countryId!==countryId)return {ok:false,status:400,error:'هذا الكود مخصص لدولة أخرى.'};
    if(rec.usesLeft<=0)return {ok:false,status:400,error:'انتهت مرات استخدام هذا الكود.'};
    if(rec.expiresAt&&rec.expiresAt<Date.now())return {ok:false,status:400,error:'انتهت صلاحية هذا الكود.'};
    if(user&&(db.redemptions||[]).some(r=>r.codeId===rec.id&&r.userId===user.id))return {ok:false,status:400,error:'استخدمت هذا الكود من قبل على حسابك.'};
    rec.usesLeft-=1;rec.lastUsedAt=Date.now();
    if(rec.codeHash===legacyCodeHash(code))rec.codeHash=codeHash(code); // ترقية بصمة قديمة إلى HMAC
    const days=Core.PLANS[rec.planId].days;
    let premiumUntil=null;
    if(user){
      premiumUntil=grantPremium(user,days,'code-redemption',
        {countryId:rec.countryId,planId:rec.planId,refType:'code',refId:rec.id});
      db.redemptions.push({id:crypto.randomUUID(),codeId:rec.id,userId:user.id,at:Date.now()});
    }
    audit('code_redeemed',{actor:'user',targetType:'code',targetId:rec.id,metadata:{countryId:rec.countryId,planId:rec.planId}});
    persist();
    return {ok:true,planId:rec.planId,days,premiumUntil,usesLeft:rec.usesLeft};
  }
  function issueEmailVerificationToken(user){
    const token=crypto.randomBytes(32).toString('hex');
    db.emailVerifications=db.emailVerifications.filter(r=>r.userId!==user.id&&r.expiresAt>Date.now());
    db.emailVerifications.push({tokenHash:sha256(token),userId:user.id,expiresAt:Date.now()+24*3600000,createdAt:Date.now()});
    return token; // المستدعي يحفظ مرة واحدة بعد اكتمال العملية كلها
  }
  function issueResetToken(user){
    const token=crypto.randomBytes(32).toString('hex');
    db.passwordResets=db.passwordResets.filter(r=>r.userId!==user.id&&r.expiresAt>Date.now());
    db.passwordResets.push({tokenHash:sha256(token),userId:user.id,expiresAt:Date.now()+30*60000,createdAt:Date.now()});
    return token; // المستدعي يحفظ مرة واحدة بعد اكتمال العملية كلها
  }

  // طلبات API متسلسلة: قاعدة JSON/SQLite هنا تُحفظ كاملة، والتسلسل يجعل
  // snapshot/rollback عند فشل persist آمنًا من سباق طلب متوازٍ يلغي نجاح غيره.
  let apiQueue=Promise.resolve();
  async function handleRequest(req,res){
    const started=Date.now();
    let pathnameForQueue='';try{pathnameForQueue=new URL(req.url,'http://localhost').pathname;}catch{}
    const isApi=pathnameForQueue.startsWith('/api/')&&pathnameForQueue!=='/api/health'&&req.method!=='OPTIONS';
    const dbSnapshot=isApi?structuredClone(db):null;
    const tx={persistFailed:false,persistSucceeded:false};
    if(isApi)activeTx=tx;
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
        if(!rateLimit(req,'health'))return send(req,res,429,{ok:false,error:'طلبات كثيرة، انتظر دقيقة.'});
        let storageHealth;
        if(healthCache.value&&Date.now()-healthCache.at<healthCacheMs)storageHealth=healthCache.value;
        else{try{storageHealth=storage.health();}catch{storageHealth={ok:false,driver:storage.driver};}healthCache={at:Date.now(),value:storageHealth};}
        return send(req,res,storageHealth.ok?200:503,{ok:storageHealth.ok,service:'jadwaly-gulf',
          version:'1.0.0',storage:storageHealth.driver,uptimeSeconds:Math.floor((Date.now()-startedAt)/1000),
          time:new Date().toISOString()});
      }
      if(p.startsWith('/api/')&&!rateLimit(req,'api'))
        return send(req,res,429,{ok:false,error:'طلبات كثيرة، انتظر دقيقة.'});

      if(p==='/api/auth/register'&&req.method==='POST'){
        if(!rateLimit(req,'auth'))return send(req,res,429,{ok:false,error:'محاولات كثيرة، انتظر دقيقة.'});
        const b=await readJson(req);
        const email=strField(b.email).trim().toLowerCase(),password=strField(b.password);
        if(email.length>254||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return send(req,res,400,{ok:false,error:'بريد إلكتروني غير صالح.'});
        if(password.length<8||password.length>256)return send(req,res,400,{ok:false,error:'كلمة المرور بين 8 و256 حرفًا.'});
        if(db.users.some(u=>u.email===email))return send(req,res,409,{ok:false,error:'يوجد حساب بهذا البريد.'});
        const country=Core.COUNTRIES.find(c=>c.id===b.countryId);
        if(!country)return send(req,res,400,{ok:false,error:'اختر دولة حساب صالحة من دول الخليج الست.'});
        const user={id:crypto.randomUUID(),email,name:strField(b.name).slice(0,80),countryId:country.id,
          passwordHash:hashPassword(password),premiumUntil:0,syncData:null,syncUpdatedAt:0,createdAt:Date.now(),emailVerifiedAt:null};
        db.users.push(user);
        const verifyToken=issueEmailVerificationToken(user);
        persist();
        return send(req,res,201,{ok:true,user:publicUser(user),
          message:'أُنشئ الحساب. تحقق من بريدك بالرمز الذي يصلك عند ربط مزود بريد، أو اطلب رمزًا من الإعدادات.',
          ...(exposeEmailToken?{devEmailVerificationToken:verifyToken,warning:'رمز تطوير محلي فقط؛ لا تفعّل هذا في الإنتاج.'}:{})});
      }
      if(p==='/api/auth/login'&&req.method==='POST'){
        if(!rateLimit(req,'auth'))return send(req,res,429,{ok:false,error:'محاولات كثيرة، انتظر دقيقة.'});
        const b=await readJson(req);
        const email=strField(b.email).trim().toLowerCase();
        const user=db.users.find(u=>u.email===email);
        const passwordOk=verifyPassword(strField(b.password).slice(0,256),
          user?user.passwordHash:DUMMY_PASSWORD_HASH);
        if(!user||!passwordOk)
          return send(req,res,401,{ok:false,error:'بيانات الدخول غير صحيحة.'});
        const token=crypto.randomBytes(32).toString('hex');
        db.sessions=db.sessions.filter(s=>s.expiresAt>Date.now());
        db.sessions.push({tokenHash:sha256(token),userId:user.id,expiresAt:Date.now()+30*86400000,createdAt:Date.now()});
        const mine=db.sessions.filter(x=>x.userId===user.id);
        if(mine.length>10){
          const drop=new Set(mine.slice(0,mine.length-10).map(x=>x.tokenHash));
          db.sessions=db.sessions.filter(x=>!drop.has(x.tokenHash));
        }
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
        const email=strField(b.email).trim().toLowerCase();
        const user=db.users.find(u=>u.email===email);
        let devResetToken;
        if(user){const token=issueResetToken(user);persist();if(exposeResetToken)devResetToken=token;}
        // رد عام دائمًا حتى لا يكشف وجود الحساب. الإنتاج يحتاج مزود بريد لإرسال الرابط/الرمز.
        return send(req,res,200,{ok:true,message:'إذا كان البريد مسجلًا، فسيصلك رمز استعادة صالح 30 دقيقة.',
          ...(devResetToken?{devResetToken,warning:'رمز تطوير محلي فقط؛ لا تفعّل هذا في الإنتاج.'}:{})});
      }
      if(p==='/api/auth/password-reset/confirm'&&req.method==='POST'){
        if(!rateLimit(req,'reset'))return send(req,res,429,{ok:false,error:'محاولات كثيرة، انتظر دقيقة.'});
        const b=await readJson(req);
        const email=strField(b.email).trim().toLowerCase(),password=strField(b.password);
        if(password.length<8||password.length>256)return send(req,res,400,{ok:false,error:'كلمة المرور بين 8 و256 حرفًا.'});
        const user=db.users.find(u=>u.email===email);
        const hash=sha256(strField(b.token));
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
            amount:o.amount,currency:o.currency,mode:o.mode,at:o.at,refundedAt:o.refundedAt||null})),
          premiumLedger:db.premiumLedger.filter(e=>e.userId===user.id)
            .map(e=>({deltaDays:e.deltaDays,source:e.source,countryId:e.countryId,planId:e.planId,
              premiumUntilAfter:e.premiumUntilAfter,at:e.at})),
          redemptions:db.redemptions.filter(r=>r.userId===user.id).map(r=>({at:r.at}))});
      }
      if(p==='/api/me/sessions/revoke'&&req.method==='POST'){
        const user=authUser(req);if(!user)return send(req,res,401,{ok:false,error:'سجل الدخول أولًا.'});
        const b=await readJson(req);
        if(!verifyPassword(strField(b.password),user.passwordHash))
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
        if(!verifyPassword(strField(b.password),user.passwordHash))
          return send(req,res,401,{ok:false,error:'كلمة المرور غير صحيحة.'});
        const userId=user.id;
        db.users=db.users.filter(u=>u.id!==userId);
        db.sessions=db.sessions.filter(s=>s.userId!==userId);
        db.passwordResets=db.passwordResets.filter(r=>r.userId!==userId);
        db.emailVerifications=db.emailVerifications.filter(r=>r.userId!==userId);
        // إخفاء هوية الطلبات المالية بدل حذف سجلها المحاسبي.
        for(const o of db.orders)if(o.userId===userId){o.userId=null;o.email=null;o.anonymizedAt=Date.now();}
        for(const e of db.premiumLedger)if(e.userId===userId){e.userId=null;e.anonymizedAt=Date.now();}
        for(const r of db.redemptions)if(r.userId===userId){r.userId=null;r.anonymizedAt=Date.now();}
        audit('user_deleted',{actor:'user',targetType:'user',targetId:userId});
        persist();
        return send(req,res,200,{ok:true,message:'حُذف الحساب وبيانات المزامنة والجلسات، وأُخفيت هوية الطلبات المالية.'});
      }
      if(p==='/api/auth/email-verification/request'&&req.method==='POST'){
        if(!rateLimit(req,'verify'))return send(req,res,429,{ok:false,error:'محاولات كثيرة، انتظر دقيقة.'});
        const user=authUser(req);if(!user)return send(req,res,401,{ok:false,error:'سجل الدخول أولًا.'});
        if(user.emailVerifiedAt)return send(req,res,200,{ok:true,emailVerified:true,message:'بريدك موثق بالفعل.'});
        const token=issueEmailVerificationToken(user);persist();
        return send(req,res,200,{ok:true,emailVerified:false,expiresInHours:24,
          message:'أُنشئ رمز تحقق صالح 24 ساعة. في الإنتاج يصل بالبريد بعد ربط مزود بريد ونطاق موثق؛ لا يُعرض الرمز هنا.',
          ...(exposeEmailToken?{devEmailVerificationToken:token,warning:'رمز تطوير محلي فقط؛ لا تفعّل هذا في الإنتاج.'}:{})});
      }
      if(p==='/api/auth/email-verification/confirm'&&req.method==='POST'){
        if(!rateLimit(req,'verify'))return send(req,res,429,{ok:false,error:'محاولات كثيرة، انتظر دقيقة.'});
        const user=authUser(req);if(!user)return send(req,res,401,{ok:false,error:'سجل الدخول أولًا.'});
        const b=await readJson(req);
        const hash=sha256(strField(b.token));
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
        if(!user.emailVerifiedAt)return send(req,res,403,{ok:false,error:'وثّق بريدك قبل المزامنة.'});
        const b=await readJson(req,1024*1024);
        if(!isPlainObject(b.data))return send(req,res,400,{ok:false,error:'بيانات مزامنة غير صالحة؛ يجب أن تكون كائنًا لا مصفوفة.'});
        if(typeof b.baseUpdatedAt!=='number'||!Number.isInteger(b.baseUpdatedAt)||b.baseUpdatedAt<0)
          return send(req,res,400,{ok:false,error:'baseUpdatedAt إلزامي ويجب أن يكون رقمًا صحيحًا.',updatedAt:user.syncUpdatedAt||0});
        if(b.baseUpdatedAt!==(user.syncUpdatedAt||0))
          return send(req,res,409,{ok:false,error:'توجد نسخة أحدث على الخادم.',updatedAt:user.syncUpdatedAt||0});
        user.syncData=cleanSyncData(b.data);
        user.syncUpdatedAt=Math.max(Date.now(),(user.syncUpdatedAt||0)+1);persist();
        return send(req,res,200,{ok:true,updatedAt:user.syncUpdatedAt});
      }
      if(p==='/api/codes/redeem'&&req.method==='POST'){
        if(!rateLimit(req,'redeem'))return send(req,res,429,{ok:false,error:'محاولات كثيرة، انتظر دقيقة.'});
        const b=await readJson(req);
        const user=authUser(req);if(!user)return send(req,res,401,{ok:false,error:'سجل الدخول أولًا لاسترداد الكود.'});
        if(!user.emailVerifiedAt)return send(req,res,403,{ok:false,error:'وثّق بريدك قبل استرداد الكود.'});
        if(b.countryId&&b.countryId!==user.countryId)return send(req,res,400,{ok:false,error:'دولة الكود لا تطابق دولة حسابك.'});
        const result=redeemRecord(strField(b.code),user.countryId,user);
        return send(req,res,result.ok?200:result.status,result);
      }
      if(p==='/api/admin/session'&&req.method==='POST'){
        if(!requireAdmin(req,res))return;
        await readJson(req);
        pruneAdminSessions();
        const token=crypto.randomBytes(32).toString('hex');
        const expiresAt=Date.now()+adminSessionTtlMs;
        adminSessions.set(sha256(token),{expiresAt,createdAt:Date.now()});
        if(adminSessions.size>20){
          const oldest=[...adminSessions.entries()].sort((a,b)=>a[1].createdAt-b[1].createdAt)
            .slice(0,adminSessions.size-20);
          for(const [hash] of oldest)adminSessions.delete(hash);
        }
        audit('admin_session_created',{actor:'admin'});persist();
        return send(req,res,201,{ok:true,adminSessionToken:token,expiresAt,
          expiresInSeconds:Math.floor(adminSessionTtlMs/1000),
          note:'جلسة مالك قصيرة في ذاكرة الخادم والصفحة فقط؛ لا تحفظها في المتصفح.'});
      }
      if(p==='/api/admin/session'&&req.method==='DELETE'){
        const sessionToken=strField(req.headers['x-admin-session']);
        if(sessionToken)adminSessions.delete(sha256(sessionToken));
        return send(req,res,200,{ok:true});
      }
      if(p==='/api/admin/codes'&&req.method==='POST'){
        if(!requireAdmin(req,res))return;
        const b=await readJson(req);
        const uses=b.uses===undefined?1:Number(b.uses);
        if(!Number.isInteger(uses)||uses<1||uses>1000)
          return send(req,res,400,{ok:false,error:'عدد مرات الاستخدام يجب أن يكون عددًا صحيحًا بين 1 و1000.'});
        const expiresAt=b.expiresAt===undefined||b.expiresAt===null?null:Number(b.expiresAt);
        if(expiresAt!==null&&(!Number.isFinite(expiresAt)||expiresAt<=Date.now()))
          return send(req,res,400,{ok:false,error:'تاريخ انتهاء الكود يجب أن يكون في المستقبل.'});
        const {code,record}=createCodeRecord({countryId:b.countryId,planId:b.planId,uses,source:'admin',expiresAt});
        audit('admin_code_created',{actor:'admin',targetType:'code',targetId:record.id,
          metadata:{countryId:record.countryId,planId:record.planId,uses:record.usesTotal,source:record.source}});
        persist();
        return send(req,res,201,{ok:true,code,record:publicCode(record),note:'يظهر الكود كاملًا مرة واحدة؛ الخادم يحتفظ ببصمته فقط.'});
      }
      if(p==='/api/admin/codes'&&req.method==='GET'){
        if(!requireAdmin(req,res))return;
        const {limit,offset}=pagination(url);
        return send(req,res,200,{ok:true,total:db.codes.length,limit,offset,
          codes:db.codes.slice().reverse().slice(offset,offset+limit).map(publicCode)});
      }
      if(p==='/api/admin/users'&&req.method==='GET'){
        if(!requireAdmin(req,res))return;
        const {limit,offset}=pagination(url);
        const ordersPage=pagination(new URL('http://localhost/?limit='
          +encodeURIComponent(url.searchParams.get('ordersLimit')||limit)
          +'&offset='+encodeURIComponent(url.searchParams.get('ordersOffset')||0)));
        return send(req,res,200,{ok:true,totalUsers:db.users.length,totalOrders:db.orders.length,
          totalPremiumActive:db.users.filter(u=>(u.premiumUntil||0)>Date.now()).length,
          limit,offset,users:db.users.slice(offset,offset+limit).map(publicUser),
          ordersLimit:ordersPage.limit,ordersOffset:ordersPage.offset,
          orders:db.orders.slice().reverse().slice(ordersPage.offset,ordersPage.offset+ordersPage.limit)});
      }
      if(p==='/api/admin/orders'&&req.method==='GET'){
        if(!requireAdmin(req,res))return;
        const {limit,offset}=pagination(url);
        return send(req,res,200,{ok:true,total:db.orders.length,limit,offset,
          orders:db.orders.slice().reverse().slice(offset,offset+limit)});
      }
      if(p==='/api/admin/ledger'&&req.method==='GET'){
        if(!requireAdmin(req,res))return;
        const {limit,offset}=pagination(url);
        return send(req,res,200,{ok:true,total:db.premiumLedger.length,limit,offset,
          premiumLedger:db.premiumLedger.slice().reverse().slice(offset,offset+limit)});
      }
      if(p==='/api/admin/audit'&&req.method==='GET'){
        if(!requireAdmin(req,res))return;
        const {limit,offset}=pagination(url,100,500);
        return send(req,res,200,{ok:true,total:db.auditLog.length,limit,offset,
          auditLog:db.auditLog.slice().reverse().slice(offset,offset+limit)});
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
        const b=await readJson(req);const days=b.days===undefined?30:Number(b.days);
        if(!Number.isInteger(days)||days<1||days>3650)
          return send(req,res,400,{ok:false,error:'أيام البريميوم يجب أن تكون عددًا صحيحًا بين 1 و3650.'});
        grantPremium(user,days,'admin-grant',{countryId:user.countryId,refType:'admin'});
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
        if(!paymentsEnabled)return send(req,res,503,{ok:false,error:'الدفع غير مفعّل على الخادم.'});
        if(!webhookSecret)return send(req,res,503,{ok:false,error:'PAYMENT_WEBHOOK_SECRET غير مضبوط.'});
        const raw=await readBody(req,256*1024);
        const expected='sha256='+crypto.createHmac('sha256',webhookSecret).update(raw).digest('hex');
        if(!timingEq(req.headers['x-signature'],expected))
          return send(req,res,401,{ok:false,error:'توقيع Webhook غير صالح.'});
        let event;try{event=JSON.parse(raw.toString('utf8'));}catch{return send(req,res,400,{ok:false,error:'JSON غير صالح.'});}
        if(!isPlainObject(event))return send(req,res,400,{ok:false,error:'حدث Webhook يجب أن يكون كائنًا.'});
        const eventId=eventIdText(event.id);
        if(!eventId)return send(req,res,400,{ok:false,error:'الحدث بلا معرف نصي/رقمي صالح.'});
        event.id=eventId;
        if(typeof event.type!=='string'||!event.type)
          return send(req,res,400,{ok:false,error:'الحدث بلا نوع صالح.'});
        if(db.processedEvents.includes(event.id)
          ||db.orders.some(o=>String(o.eventId)===event.id&&event.type==='payment.succeeded'))
          return send(req,res,200,{ok:true,duplicate:true,note:'سبق تنفيذ هذا الحدث؛ لم يتكرر التفعيل.'});

        if(['payment.refunded','payment.cancelled','payment.canceled','charge.dispute.created'].includes(event.type)){
          const d0=isPlainObject(event.data)?event.data:{};
          const originalId=eventIdText(d0.originalEventId??d0.eventId??d0.paymentEventId);
          if(!originalId)return send(req,res,400,{ok:false,error:'حدث الاسترداد بلا معرف الحدث الأصلي.'});
          if(d0.countryId!==undefined&&!Core.COUNTRIES.some(c=>c.id===d0.countryId))
            return send(req,res,400,{ok:false,error:'دولة غير صالحة.'});
          const order=db.orders.find(o=>String(o.eventId)===originalId);
          if(order&&d0.countryId!==undefined&&d0.countryId!==order.countryId)
            return send(req,res,400,{ok:false,error:'دولة الاسترداد لا تطابق الطلب الأصلي.'});
          if(order&&d0.currency!==undefined
            &&String(d0.currency).toUpperCase()!==order.currency)
            return send(req,res,400,{ok:false,error:'عملة الاسترداد لا تطابق الطلب الأصلي.'});
          if(!order){
            // الاسترداد قد يصل قبل نجاح الدفع؛ tombstone يمنع التفعيل لاحقًا.
            if(!db.refundTombstones.some(t=>String(t.eventId)===originalId))
              db.refundTombstones.push({eventId:originalId,refundEventId:event.id,
                type:event.type,at:Date.now()});
            db.processedEvents.push(event.id);
            audit('payment_webhook_refund_pending',{actor:'webhook',
              metadata:{countryId:d0.countryId||null,mode:event.type}});
            persist();
            return send(req,res,200,{ok:true,refunded:false,pendingOriginal:true});
          }
          if(order.refundedAt){
            db.processedEvents.push(event.id);persist();
            return send(req,res,200,{ok:true,refunded:true,duplicateRefund:true});
          }
          const plan0=Core.PLANS[order.planId];
          if(plan0&&order.mode==='activate'){
            const user0=db.users.find(u=>u.id===order.userId);
            if(user0)revokePremium(user0,plan0.days,'payment-refund',
              {countryId:order.countryId,planId:order.planId,refType:'order',refId:order.id});
          }
          if(plan0&&order.codeId){
            const rec=db.codes.find(c=>c.id===order.codeId);
            if(rec){
              rec.usesLeft=0;
              // إن كان الكود استُرد فعلًا، اسحب أيامه من المسترد لا تعطيل الكود فقط.
              for(const redemption of db.redemptions.filter(r=>r.codeId===rec.id&&r.userId)){
                const redeemer=db.users.find(u=>u.id===redemption.userId);
                if(redeemer)revokePremium(redeemer,plan0.days,'payment-refund-code',
                  {countryId:order.countryId,planId:order.planId,refType:'order',refId:order.id});
              }
            }
          }
          order.refundedAt=Date.now();order.refundType=event.type;order.refundEventId=event.id;
          db.processedEvents.push(event.id);
          audit('payment_webhook_refunded',{actor:'webhook',targetType:'order',targetId:order.id,
            metadata:{countryId:order.countryId,planId:order.planId,mode:order.mode}});
          persist();
          return send(req,res,200,{ok:true,refunded:true});
        }

        if(event.type!=='payment.succeeded'){
          db.processedEvents.push(event.id);persist();
          return send(req,res,200,{ok:true,ignored:true});
        }
        const d=isPlainObject(event.data)?event.data:null;
        if(!d)return send(req,res,400,{ok:false,error:'بيانات حدث الدفع مفقودة.'});
        const country=Core.COUNTRIES.find(c=>c.id===d.countryId),plan=Core.PLANS[d.planId];
        if(!country)return send(req,res,400,{ok:false,error:'دولة غير صالحة.'});
        if(!plan)return send(req,res,400,{ok:false,error:'خطة غير صالحة.'});
        if(d.mode!==undefined&&!['activate','code'].includes(d.mode))
          return send(req,res,400,{ok:false,error:'وضع تفعيل غير صالح.'});
        if(typeof d.amount==='boolean'||Number(d.amount)!==country.prices[d.planId]
          ||String(d.currency||'').toUpperCase()!==country.currencyCode)
          return send(req,res,400,{ok:false,error:'المبلغ أو العملة لا يطابقان سعر الدولة والخطة.'});

        const tombstoneIndex=db.refundTombstones.findIndex(t=>String(t.eventId)===event.id);
        if(tombstoneIndex>=0){
          const tombstone=db.refundTombstones[tombstoneIndex];
          db.refundTombstones.splice(tombstoneIndex,1);
          const order={id:crypto.randomUUID(),eventId:event.id,userId:null,
            email:typeof d.email==='string'?d.email.trim().toLowerCase():null,
            countryId:country.id,planId:d.planId,amount:country.prices[d.planId],
            currency:country.currencyCode,mode:'refunded-before-activation',codeId:null,
            at:Date.now(),refundedAt:Date.now(),refundType:tombstone.type,
            refundEventId:tombstone.refundEventId};
          db.orders.push(order);db.processedEvents.push(event.id);
          audit('payment_webhook_refunded',{actor:'webhook',targetType:'order',targetId:order.id,
            metadata:{countryId:country.id,planId:d.planId,mode:order.mode}});
          persist();
          return send(req,res,200,{ok:true,refunded:true,activated:false});
        }

        const email=typeof d.email==='string'?d.email.trim().toLowerCase():'';
        const byId=typeof d.userId==='string'?db.users.find(u=>u.id===d.userId):null;
        const byEmail=email?db.users.find(u=>u.email===email):null;
        // لا تفعيل لحساب مختلف إذا تعارض userId مع email.
        const user=(byId&&byEmail&&byId.id!==byEmail.id)?null:(byId||byEmail||null);
        const canActivate=Boolean(user&&user.emailVerifiedAt&&user.countryId===country.id);
        let result;
        if(d.mode==='code'||!canActivate){
          const made=createCodeRecord({countryId:country.id,planId:d.planId,uses:1,source:'payment-webhook'});
          result={mode:'code',code:made.code,codeId:made.record.id,
            note:!user?'لا حساب مطابق؛ تم توليد كود بدل التفعيل المباشر.'
              :(!user.emailVerifiedAt?'الحساب غير موثق البريد؛ تم توليد كود بدل التفعيل المباشر.'
              :(user.countryId!==country.id?'دولة الحساب لا تطابق دولة الدفع؛ تم توليد كود لدولة الدفع.'
              :'تم توليد كود اشتراك.'))};
        }else{
          const premiumUntil=grantPremium(user,plan.days,'payment-webhook',
            {countryId:country.id,planId:d.planId,refType:'payment-event',refId:event.id});
          result={mode:'activate',userId:user.id,premiumUntil};
        }
        db.orders.push({id:crypto.randomUUID(),eventId:event.id,userId:user?user.id:null,
          email:email||null,countryId:country.id,planId:d.planId,
          amount:country.prices[d.planId],currency:country.currencyCode,
          mode:result.mode,codeId:result.codeId||null,at:Date.now()});
        db.processedEvents.push(event.id);
        audit('payment_webhook_succeeded',{actor:'webhook',targetType:'user',targetId:user?user.id:null,
          metadata:{countryId:country.id,planId:d.planId,mode:result.mode,
            amount:country.prices[d.planId],currency:country.currencyCode}});
        persist();
        return send(req,res,200,{ok:true,...result});
      }
      if(p.startsWith('/api/'))return send(req,res,404,{ok:false,error:'مسار API غير موجود.'});

      // ملفات ثابتة — allowlist صارمة، بلا خادم/اختبارات/أسرار/روابط رمزية خارجها
      if(req.method!=='GET'&&req.method!=='HEAD'){
        res.writeHead(405,{...securityHeaders(req)});return res.end();
      }
      let rel;try{rel=decodeURIComponent(p);}
      catch{res.writeHead(400,{...securityHeaders(req),'Content-Type':'text/plain; charset=utf-8'});return res.end('طلب غير صالح');}
      if(rel.includes('\0')||/[\u0000-\u001f\u007f]/.test(rel)){
        res.writeHead(400,{...securityHeaders(req),'Content-Type':'text/plain; charset=utf-8'});
        return res.end('طلب غير صالح');
      }
      if(rel==='/')rel='/index.html';
      if(rel==='/admin'){
        res.writeHead(308,{...securityHeaders(req),Location:'/admin/'+(url.search||'')});
        return res.end();
      }
      if(rel==='/admin/')rel='/admin/index.html';
      const file=path.resolve(ROOT,'.'+rel);
      const allowedFiles=new Set(['/index.html','/manifest.webmanifest','/sw.js']);
      const allowedDirs=['admin','css','js','data','icons'].map(d=>path.join(ROOT,d)+path.sep);
      if(!file.startsWith(ROOT+path.sep)||(!allowedFiles.has(rel)&&!allowedDirs.some(d=>file.startsWith(d)))){
        res.writeHead(403,{...securityHeaders(req),'Content-Type':'text/plain; charset=utf-8'});return res.end('Forbidden');
      }
      fs.realpath(file,(realErr,realFile)=>{
        if(realErr){
          res.writeHead(404,{...securityHeaders(req),'Content-Type':'text/plain; charset=utf-8'});
          return res.end('غير موجود');
        }
        const realAllowed=allowedFiles.has(rel)
          ?realFile===path.join(ROOT,rel.slice(1))
          :allowedDirs.some(d=>realFile.startsWith(d));
        if(!realAllowed){
          res.writeHead(403,{...securityHeaders(req),'Content-Type':'text/plain; charset=utf-8'});
          return res.end('Forbidden');
        }
        fs.readFile(realFile,(err,data)=>{
          if(err){
            res.writeHead(404,{...securityHeaders(req),'Content-Type':'text/plain; charset=utf-8'});
            return res.end('غير موجود');
          }
          const headers={...securityHeaders(req),
            'Content-Type':MIME[path.extname(realFile)]||'application/octet-stream',
            'Cache-Control':rel.startsWith('/admin/')?'no-store':'no-cache'};
          if(rel.startsWith('/admin/'))headers['X-Robots-Tag']='noindex, nofollow';
          res.writeHead(200,headers);
          res.end(req.method==='HEAD'?undefined:data);
        });
      });
      return;
    }catch(err){
      if(dbSnapshot&&!tx.persistSucceeded){
        db=dbSnapshot;
        if(tx.persistFailed){
          // أفضل جهد آمن: إعادة حفظ الحالة قبل العملية إن كان الحفظ الفاشل
          // قد لمس القرص جزئيًا؛ التخزين نفسه ذري/معاملي في JSON وSQLite.
          try{storage.save(db);}catch(rollbackErr){
            try{logger({level:'error',event:'rollback_persist_failed',errorName:rollbackErr.name||'Error'});}catch{}
          }
        }
      }
      if(!err.status){try{logger({level:'error',event:'internal_error',method:req.method,
        path:String(req.url||'').split('?')[0],errorName:err.name||'Error'});}catch{}}
      if(!res.headersSent)send(req,res,err.status||500,
        {ok:false,error:err.status?err.message:'خطأ خادم داخلي'});
      else res.end();
    }finally{
      if(isApi&&activeTx===tx)activeTx=null;
    }
  }
  const server=http.createServer((req,res)=>{
    let pathname='';try{pathname=new URL(req.url,'http://localhost').pathname;}catch{}
    if(pathname.startsWith('/api/')&&pathname!=='/api/health'&&req.method!=='OPTIONS'){
      const run=apiQueue.then(()=>handleRequest(req,res),()=>handleRequest(req,res));
      apiQueue=run.catch(()=>{});
      return;
    }
    handleRequest(req,res).catch(()=>{try{res.end();}catch{}});
  });
  server.headersTimeout=30000;
  server.requestTimeout=60000;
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
module.exports={createServer,hashPassword,verifyPassword,base32Decode,totpCode,verifyTotp,validateProduction,cleanSyncData};
