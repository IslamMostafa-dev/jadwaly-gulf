'use strict';
/* طبقة تخزين قابلة للتبديل لخادم جدولي الخليج.
   - json: ملف JSON ذري للتطوير/النشر الصغير.
   - sqlite: node:sqlite المدمج في Node الحديث، بلا مكتبات خارجية.
   تُحفظ كل مجموعة في جدول مستقل مع payload JSON ومفاتيح/فهارس أساسية؛
   هذا يسهّل النسخ الاحتياطي والفحص والترحيل لاحقًا لقاعدة علائقية كاملة. */
const fs=require('node:fs');
const path=require('node:path');

const COLLECTIONS=['users','sessions','codes','orders','processedEvents','passwordResets','emailVerifications','auditLog'];
function emptyDb(){return {users:[],sessions:[],codes:[],orders:[],processedEvents:[],passwordResets:[],emailVerifications:[],auditLog:[]};}
function normalizeDb(db){
  const out=Object.assign(emptyDb(),db&&typeof db==='object'?db:{});
  for(const key of COLLECTIONS)if(!Array.isArray(out[key]))out[key]=[];
  return out;
}
function ensureDir(file){fs.mkdirSync(path.dirname(path.resolve(file)),{recursive:true});}
function atomicWriteJson(file,db){
  ensureDir(file);
  const tmp=`${file}.tmp-${process.pid}`;
  fs.writeFileSync(tmp,JSON.stringify(db,null,2),{mode:0o600});
  fs.renameSync(tmp,file);
  try{fs.chmodSync(file,0o600);}catch{}
}
function readJsonDb(file){
  try{return normalizeDb(JSON.parse(fs.readFileSync(file,'utf8')));}
  catch(err){if(err.code==='ENOENT')return emptyDb();throw err;}
}
function timestampName(prefix,ext){
  const stamp=new Date().toISOString().replace(/[:.]/g,'-');
  return `${prefix}-${stamp}.${ext}`;
}
function pruneBackups(dir,prefix,keep){
  if(!keep||keep<1)return;
  let names=[];try{names=fs.readdirSync(dir).filter(n=>n.startsWith(prefix+'-')).sort().reverse();}catch{return;}
  for(const name of names.slice(keep))try{fs.unlinkSync(path.join(dir,name));}catch{}
}

function createJsonStorage({dataFile,backupDir,backupKeep=10}){
  const file=path.resolve(dataFile);
  return {
    driver:'json',file,
    load(){return readJsonDb(file);},
    save(db){atomicWriteJson(file,normalizeDb(db));},
    health(){return {ok:true,driver:'json'};},
    backup(){
      const dir=path.resolve(backupDir||path.join(path.dirname(file),'backups'));
      fs.mkdirSync(dir,{recursive:true});
      const name=timestampName('jadwaly-gulf','json');
      const target=path.join(dir,name);
      atomicWriteJson(target,readJsonDb(file));
      pruneBackups(dir,'jadwaly-gulf',backupKeep);
      return {file:name,driver:'json'};
    },
    close(){}
  };
}

function createSqliteStorage({sqliteFile,dataFile,backupDir,backupKeep=10}){
  let DatabaseSync;
  try{({DatabaseSync}=require('node:sqlite'));}
  catch(err){throw new Error('STORAGE_DRIVER=sqlite يتطلب Node يدعم node:sqlite؛ حدّث Node أو استخدم json. '+err.message);}
  const file=path.resolve(sqliteFile);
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
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_codes_country ON codes(country_id);
    CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
    CREATE INDEX IF NOT EXISTS idx_password_resets_user ON password_resets(user_id);
    CREATE INDEX IF NOT EXISTS idx_email_verifications_user ON email_verifications(user_id);
    CREATE INDEX IF NOT EXISTS idx_audit_log_action ON audit_log(action);
  `);
  try{fs.chmodSync(file,0o600);}catch{}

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
    // ترحيل لمرة واحدة من JSON إن كانت قاعدة SQLite فارغة ووجد ملف JSON.
    const empty=COLLECTIONS.every(k=>db[k].length===0);
    if(empty&&dataFile&&fs.existsSync(dataFile)){
      const imported=readJsonDb(dataFile);
      if(COLLECTIONS.some(k=>imported[k].length)){save(imported);return imported;}
    }
    return db;
  }
  function save(input){
    const db=normalizeDb(input);
    sqlite.exec('BEGIN IMMEDIATE');
    try{
      for(const table of ['users','sessions','codes','orders','processed_events','password_resets','email_verifications','audit_log'])sqlite.exec(`DELETE FROM ${table}`);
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
      sqlite.exec('COMMIT');
    }catch(err){try{sqlite.exec('ROLLBACK');}catch{}throw err;}
  }
  return {
    driver:'sqlite',file,
    load,save,
    health(){
      const row=sqlite.prepare('PRAGMA quick_check').get();
      const value=row&&Object.values(row)[0];
      return {ok:value==='ok',driver:'sqlite'};
    },
    backup(){
      const dir=path.resolve(backupDir||path.join(path.dirname(file),'backups'));
      fs.mkdirSync(dir,{recursive:true});
      const name=timestampName('jadwaly-gulf','sqlite');
      const target=path.join(dir,name);
      sqlite.exec(`VACUUM INTO '${target.replace(/'/g,"''")}'`);
      try{fs.chmodSync(target,0o600);}catch{}
      pruneBackups(dir,'jadwaly-gulf',backupKeep);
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

module.exports={createStorage,emptyDb,normalizeDb,COLLECTIONS};
