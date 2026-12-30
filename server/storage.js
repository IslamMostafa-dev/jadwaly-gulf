'use strict';
/* طبقة تخزين قابلة للتبديل لخادم جدولي الخليج.
   - json: ملف JSON ذري للتطوير/النشر الصغير.
   - sqlite: node:sqlite المدمج في Node الحديث، بلا مكتبات خارجية.
   تُحفظ كل مجموعة في جدول مستقل مع payload JSON ومفاتيح/فهارس أساسية؛
   هذا يسهّل النسخ الاحتياطي والفحص والترحيل لاحقًا لقاعدة علائقية كاملة. */
const fs=require('node:fs');
const path=require('node:path');

const COLLECTIONS=['users','sessions','codes','orders','processedEvents','passwordResets','emailVerifications','auditLog','redemptions','premiumLedger','refundTombstones'];
const PROJECT_ROOT=path.resolve(__dirname,'..');
function emptyDb(){return {users:[],sessions:[],codes:[],orders:[],processedEvents:[],passwordResets:[],emailVerifications:[],auditLog:[],redemptions:[],premiumLedger:[],refundTombstones:[]};}
function normalizeDb(db){
  const out=Object.assign(emptyDb(),db&&typeof db==='object'&&!Array.isArray(db)?db:{});
  for(const key of COLLECTIONS)if(!Array.isArray(out[key]))out[key]=[];
  // معرفات أحداث الدفع نصية دائمًا حتى لا يختلف 123 عن "123" في منع التكرار.
  out.processedEvents=[...new Set(out.processedEvents
    .filter(id=>typeof id==='string'||typeof id==='number').map(id=>String(id).trim()).filter(Boolean))];
  return out;
}
// المسارات النسبية تُحسب من جذر المشروع لا من مجلد تشغيل العملية، حتى لا تتغير
// قاعدة البيانات إذا شُغّل الخادم من مجلد آخر.
function resolveStoragePath(file){
  return path.isAbsolute(String(file))?path.resolve(String(file)):path.resolve(PROJECT_ROOT,String(file));
}
function assertNotStaticPath(file,label){
  const resolved=resolveStoragePath(file);
  const staticFiles=['index.html','manifest.webmanifest','sw.js'].map(n=>path.join(PROJECT_ROOT,n));
  const staticDirs=['admin','css','js','data','icons'].map(d=>path.join(PROJECT_ROOT,d)+path.sep);
  if(staticFiles.includes(resolved)||staticDirs.some(d=>resolved.startsWith(d)))
    throw new Error(label+' لا يجوز أن يكون داخل ملفات الواجهة الثابتة القابلة للتقديم.');
  return resolved;
}
function assertNodeVersion(version=process.versions.node){
  const [major=0,minor=0]=String(version).split('.').map(Number);
  if(major<22||(major===22&&minor<5))
    throw new Error('يتطلب جدولي الخليج Node >=22.5 (الحالي '+version+').');
  return true;
}
function ensureDir(file){fs.mkdirSync(path.dirname(path.resolve(file)),{recursive:true});}
function atomicWriteJson(file,db){
  ensureDir(file);
  const tmp=`${file}.tmp-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2,10)}`;
  let fd;
  try{
    fd=fs.openSync(tmp,'w',0o600);
    fs.writeFileSync(fd,JSON.stringify(db,null,2));
    fs.fsyncSync(fd);fs.closeSync(fd);fd=undefined;
    fs.renameSync(tmp,file);
  }catch(err){
    if(fd!==undefined)try{fs.closeSync(fd);}catch{}
    try{fs.unlinkSync(tmp);}catch{}
    throw err;
  }
  try{fs.chmodSync(file,0o600);}catch{}
}
function readJsonDb(file){
  try{return normalizeDb(JSON.parse(fs.readFileSync(file,'utf8')));}
  catch(err){if(err.code==='ENOENT')return emptyDb();throw err;}
}
function timestampName(prefix,ext){
  const stamp=new Date().toISOString().replace(/[:.]/g,'-');
  return `${prefix}-${stamp}-${Math.random().toString(36).slice(2,8)}.${ext}`;
}
function pruneBackups(dir,prefix,keep,ext){
  keep=Math.floor(Number(keep));
  if(!keep||keep<1)return;
  // لا نحذف إلا نسخ هذا المحرك نفسه: نفس البادئة ونفس اللاحقة تمامًا.
  const suffix='.'+String(ext||'').replace(/^\./,'');
  let names=[];try{names=fs.readdirSync(dir)
    .filter(n=>n.startsWith(prefix+'-')&&n.endsWith(suffix)).sort().reverse();}catch{return;}
  for(const name of names.slice(keep))try{fs.unlinkSync(path.join(dir,name));}catch{}
}

function createJsonStorage({dataFile,backupDir,backupKeep=10}){
  const file=assertNotStaticPath(dataFile,'DATA_FILE');
  ensureDir(file);
  return {
    driver:'json',file,
    load(){return readJsonDb(file);},
    save(db){atomicWriteJson(file,normalizeDb(db));},
    health(){try{fs.accessSync(path.dirname(file),fs.constants.W_OK);return {ok:true,driver:'json'};}catch{return {ok:false,driver:'json'};}},
    backup(){
      const dir=assertNotStaticPath(backupDir||path.join(path.dirname(file),'backups'),'BACKUP_DIR');
      fs.mkdirSync(dir,{recursive:true});
      const name=timestampName('jadwaly-gulf','json');
      const target=path.join(dir,name);
      atomicWriteJson(target,readJsonDb(file));
      pruneBackups(dir,'jadwaly-gulf',backupKeep,'json');
      return {file:name,driver:'json'};
    },
    close(){}
  };
}

function createSqliteStorage({sqliteFile,dataFile,backupDir,backupKeep=10}){
  assertNodeVersion();
  let DatabaseSync;
  try{({DatabaseSync}=require('node:sqlite'));}
  catch(err){throw new Error('STORAGE_DRIVER=sqlite يتطلب Node يدعم node:sqlite؛ حدّث Node أو استخدم json. '+err.message);}
  const file=assertNotStaticPath(sqliteFile,'SQLITE_FILE');
  ensureDir(file);
  const sqlite=new DatabaseSync(file);
  sqlite.exec(`
    PRAGMA journal_mode=WAL;
    PRAGMA synchronous=NORMAL;
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,payload TEXT NOT NULL,created_at INTEGER);
    CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,payload TEXT NOT NULL,expires_at INTEGER);
    CREATE TABLE IF NOT EXISTS codes(id TEXT PRIMARY KEY,code_hash TEXT UNIQUE NOT NULL,country_id TEXT,payload TEXT NOT NULL,created_at INTEGER);
    CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,event_id TEXT,user_id TEXT,payload TEXT NOT NULL,created_at INTEGER);
    CREATE TABLE IF NOT EXISTS processed_events(event_id TEXT PRIMARY KEY,created_at INTEGER);
    CREATE TABLE IF NOT EXISTS password_resets(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,payload TEXT NOT NULL,expires_at INTEGER);
    CREATE TABLE IF NOT EXISTS email_verifications(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,payload TEXT NOT NULL,expires_at INTEGER);
    CREATE TABLE IF NOT EXISTS audit_log(id TEXT PRIMARY KEY,action TEXT NOT NULL,payload TEXT NOT NULL,created_at INTEGER);
    CREATE TABLE IF NOT EXISTS redemptions(id TEXT PRIMARY KEY,code_id TEXT NOT NULL,user_id TEXT,payload TEXT NOT NULL,created_at INTEGER,UNIQUE(code_id,user_id));
    CREATE TABLE IF NOT EXISTS premium_ledger(id TEXT PRIMARY KEY,user_id TEXT,payload TEXT NOT NULL,created_at INTEGER);
    CREATE TABLE IF NOT EXISTS refund_tombstones(event_id TEXT PRIMARY KEY,payload TEXT NOT NULL,created_at INTEGER);
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_codes_country ON codes(country_id);
    CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
    CREATE INDEX IF NOT EXISTS idx_password_resets_user ON password_resets(user_id);
    CREATE INDEX IF NOT EXISTS idx_email_verifications_user ON email_verifications(user_id);
    CREATE INDEX IF NOT EXISTS idx_audit_log_action ON audit_log(action);
    CREATE INDEX IF NOT EXISTS idx_premium_ledger_user ON premium_ledger(user_id);
  `);
  try{fs.chmodSync(file,0o600);}catch{}
  // ترحيل قواعد قديمة: redemptions.user_id كان NOT NULL، لكن حذف الحساب
  // يُخفي هوية الاسترداد بـNULL بدل محو سجل الاستخدام.
  try{
    const cols=sqlite.prepare('PRAGMA table_info(redemptions)').all();
    const userCol=cols.find(c=>c.name==='user_id');
    if(userCol&&userCol.notnull){
      sqlite.exec(`
        BEGIN IMMEDIATE;
        CREATE TABLE redemptions_new(id TEXT PRIMARY KEY,code_id TEXT NOT NULL,user_id TEXT,
          payload TEXT NOT NULL,created_at INTEGER,UNIQUE(code_id,user_id));
        INSERT INTO redemptions_new(id,code_id,user_id,payload,created_at)
          SELECT id,code_id,user_id,payload,created_at FROM redemptions;
        DROP TABLE redemptions;
        ALTER TABLE redemptions_new RENAME TO redemptions;
        COMMIT;
      `);
    }
  }catch(err){try{sqlite.exec('ROLLBACK');}catch{}throw err;}

  function load(){
    const db=emptyDb();
    db.users=sqlite.prepare('SELECT payload FROM users ORDER BY created_at,rowid').all().map(r=>JSON.parse(r.payload));
    db.sessions=sqlite.prepare('SELECT payload FROM sessions ORDER BY rowid').all().map(r=>JSON.parse(r.payload));
    db.codes=sqlite.prepare('SELECT payload FROM codes ORDER BY created_at,rowid').all().map(r=>JSON.parse(r.payload));
    db.orders=sqlite.prepare('SELECT payload FROM orders ORDER BY created_at,rowid').all().map(r=>JSON.parse(r.payload));
    db.processedEvents=sqlite.prepare('SELECT event_id FROM processed_events ORDER BY rowid').all().map(r=>r.event_id);
    db.passwordResets=sqlite.prepare('SELECT payload FROM password_resets ORDER BY rowid').all().map(r=>JSON.parse(r.payload));
    db.emailVerifications=sqlite.prepare('SELECT payload FROM email_verifications ORDER BY rowid').all().map(r=>JSON.parse(r.payload));
    db.auditLog=sqlite.prepare('SELECT payload FROM audit_log ORDER BY created_at,rowid').all().map(r=>JSON.parse(r.payload));
    db.redemptions=sqlite.prepare('SELECT payload FROM redemptions ORDER BY created_at,rowid').all().map(r=>JSON.parse(r.payload));
    db.premiumLedger=sqlite.prepare('SELECT payload FROM premium_ledger ORDER BY created_at,rowid').all().map(r=>JSON.parse(r.payload));
    db.refundTombstones=sqlite.prepare('SELECT payload FROM refund_tombstones ORDER BY created_at,rowid').all().map(r=>JSON.parse(r.payload));
    // ترحيل لمرة واحدة من JSON إن كانت قاعدة SQLite فارغة ووجد ملف JSON.
    const empty=COLLECTIONS.every(k=>db[k].length===0);
    if(empty&&dataFile&&fs.existsSync(resolveStoragePath(dataFile))){
      const imported=readJsonDb(resolveStoragePath(dataFile));
      if(COLLECTIONS.some(k=>imported[k].length)){save(imported);return imported;}
    }
    return db;
  }
  function save(input){
    const db=normalizeDb(input);
    sqlite.exec('BEGIN IMMEDIATE');
    try{
      for(const table of ['users','sessions','codes','orders','processed_events','password_resets','email_verifications','audit_log','redemptions','premium_ledger','refund_tombstones'])sqlite.exec(`DELETE FROM ${table}`);
      const insUser=sqlite.prepare('INSERT INTO users(id,email,payload,created_at) VALUES(?,?,?,?)');
      for(const u of db.users)insUser.run(u.id,u.email,JSON.stringify(u),u.createdAt||null);
      const insSession=sqlite.prepare('INSERT INTO sessions(token_hash,user_id,payload,expires_at) VALUES(?,?,?,?)');
      for(const s of db.sessions)insSession.run(s.tokenHash,s.userId,JSON.stringify(s),s.expiresAt||null);
      const insCode=sqlite.prepare('INSERT INTO codes(id,code_hash,country_id,payload,created_at) VALUES(?,?,?,?,?)');
      for(const c of db.codes)insCode.run(c.id,c.codeHash,c.countryId||null,JSON.stringify(c),c.createdAt||null);
      const insOrder=sqlite.prepare('INSERT INTO orders(id,event_id,user_id,payload,created_at) VALUES(?,?,?,?,?)');
      for(const o of db.orders)insOrder.run(o.id,o.eventId||null,o.userId||null,JSON.stringify(o),o.at||o.createdAt||null);
      const insEvent=sqlite.prepare('INSERT INTO processed_events(event_id,created_at) VALUES(?,?)');
      for(const id of db.processedEvents)insEvent.run(String(id),Date.now());
      const insReset=sqlite.prepare('INSERT INTO password_resets(token_hash,user_id,payload,expires_at) VALUES(?,?,?,?)');
      for(const r of db.passwordResets)insReset.run(r.tokenHash,r.userId,JSON.stringify(r),r.expiresAt||null);
      const insVerify=sqlite.prepare('INSERT INTO email_verifications(token_hash,user_id,payload,expires_at) VALUES(?,?,?,?)');
      for(const r of db.emailVerifications)insVerify.run(r.tokenHash,r.userId,JSON.stringify(r),r.expiresAt||null);
      const insAudit=sqlite.prepare('INSERT INTO audit_log(id,action,payload,created_at) VALUES(?,?,?,?)');
      for(const r of db.auditLog)insAudit.run(r.id,r.action,JSON.stringify(r),r.at||r.createdAt||null);
      const insRedemption=sqlite.prepare('INSERT INTO redemptions(id,code_id,user_id,payload,created_at) VALUES(?,?,?,?,?)');
      for(const r of db.redemptions)insRedemption.run(r.id,r.codeId,r.userId||null,JSON.stringify(r),r.at||r.createdAt||null);
      const insLedger=sqlite.prepare('INSERT INTO premium_ledger(id,user_id,payload,created_at) VALUES(?,?,?,?)');
      for(const r of db.premiumLedger)insLedger.run(r.id,r.userId||null,JSON.stringify(r),r.at||r.createdAt||null);
      const insTombstone=sqlite.prepare('INSERT INTO refund_tombstones(event_id,payload,created_at) VALUES(?,?,?)');
      for(const r of db.refundTombstones)insTombstone.run(String(r.eventId),JSON.stringify(r),r.at||r.createdAt||null);
      sqlite.exec('COMMIT');
    }catch(err){try{sqlite.exec('ROLLBACK');}catch{}throw err;}
  }
  return {
    driver:'sqlite',file,
    load,save,
    health(){
      const row=sqlite.prepare('SELECT 1 AS ok').get();
      return {ok:row&&row.ok===1,driver:'sqlite'};
    },
    backup(){
      const dir=assertNotStaticPath(backupDir||path.join(path.dirname(file),'backups'),'BACKUP_DIR');
      fs.mkdirSync(dir,{recursive:true});
      const name=timestampName('jadwaly-gulf','sqlite');
      const target=path.join(dir,name);
      sqlite.exec(`VACUUM INTO '${target.replace(/'/g,"''")}'`);
      try{fs.chmodSync(target,0o600);}catch{}
      pruneBackups(dir,'jadwaly-gulf',backupKeep,'sqlite');
      return {file:name,driver:'sqlite'};
    },
    close(){try{sqlite.close();}catch{}}
  };
}

function createStorage(options={}){
  const driver=String(options.driver||process.env.STORAGE_DRIVER||'json').toLowerCase();
  const dataFile=options.dataFile||process.env.DATA_FILE||path.join(__dirname,'data.json');
  const sqliteFile=options.sqliteFile||process.env.SQLITE_FILE||path.join(__dirname,'data.sqlite');
  const backupDir=options.backupDir||process.env.BACKUP_DIR||undefined;
  const backupKeep=Number(options.backupKeep??process.env.BACKUP_KEEP??10);
  if(driver==='sqlite')return createSqliteStorage({sqliteFile,dataFile,backupDir,backupKeep});
  if(driver==='json')return createJsonStorage({dataFile,backupDir,backupKeep});
  throw new Error(`STORAGE_DRIVER غير مدعوم: ${driver} (استخدم json أو sqlite)`);
}

module.exports={createStorage,emptyDb,normalizeDb,COLLECTIONS,resolveStoragePath,assertNodeVersion,pruneBackups,PROJECT_ROOT};
