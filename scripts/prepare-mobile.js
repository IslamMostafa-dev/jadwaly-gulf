'use strict';
const fs=require('node:fs');
const path=require('node:path');

const root=path.resolve(__dirname,'..');
const out=path.join(root,'www');
const required=['index.html','manifest.webmanifest','sw.js','css','js','data','icons'];
for(const item of required){
  if(!fs.existsSync(path.join(root,item)))throw new Error('Missing required web asset: '+item);
}
fs.rmSync(out,{recursive:true,force:true});
fs.mkdirSync(out,{recursive:true});
for(const item of required){
  fs.cpSync(path.join(root,item),path.join(out,item),{recursive:true});
}
if(fs.existsSync(path.join(out,'admin'))||fs.existsSync(path.join(out,'server')))
  throw new Error('Private admin/server files must not be packaged in the mobile app.');
const files=[];
const walk=dir=>{for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
  const full=path.join(dir,entry.name);
  if(entry.isDirectory())walk(full);else files.push(path.relative(out,full));
}};
walk(out);
if(!files.includes('index.html')||!files.includes('icons/icon.svg'))throw new Error('Mobile web bundle is incomplete.');
console.log('Prepared '+files.length+' mobile web assets in www/.');
