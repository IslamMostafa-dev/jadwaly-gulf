'use strict';
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {URL}=require('node:url');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.webmanifest':'application/manifest+json','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');
  const pathname=decodeURIComponent(url.pathname);
  const relative=pathname==='/'?'index.html':pathname.replace(/^\\/+/, '');
  const file=path.resolve(root,relative);
  if(!file.startsWith(root+path.sep)&&file!==path.join(root,'index.html')){res.writeHead(403);return res.end();}
  fs.stat(file,(err,st)=>{
    if(err||!st.isFile()){res.writeHead(404);return res.end('Not found');}
    res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
    fs.createReadStream(file).pipe(res);
  });
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const address=server.address();
  const base='http://127.0.0.1:'+address.port+'/';
  const browser=await chromium.launch({headless:true});
  const errors=[],missing=[];
  try{
    const context=await browser.newContext();
    const page=await context.newPage();
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()===404)missing.push(r.url());});
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.locator('[data-country="sa"]').click();
    const widths=[320,360,390,768,1280];
    const routes=['home','lessons','tasks','focus','plan','more','smart','print','exams','grades','calendar','notes','cards','qudrat','curriculum','library','prayer','guide','premium','settings'];
    for(const width of widths){
      await page.setViewportSize({width,height:850});
      for(const route of routes){
        await page.goto(base+'#'+route,{waitUntil:'domcontentloaded'});
        await page.locator('#app').waitFor();
        await page.waitForTimeout(route==='qudrat'?250:40);
        const nav=await page.locator('.bottom-nav button').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width};}));
        if(nav.length!==6)throw new Error('Expected six navigation items at '+width+'px; found '+nav.length);
        if(width<=768&&nav.some(r=>r.width<40||r.left<0||r.right>width))throw new Error('Bottom navigation clipped at '+width+'px on '+route);
        const html=await page.locator('#app').innerHTML();
        if(!html.trim())throw new Error('Blank route: '+route+' at '+width+'px');
      }
    }
    if(errors.length)throw new Error('Browser console errors:\n'+errors.join('\n'));
    if(missing.length)throw new Error('404 responses:\n'+missing.join('\n'));
    await context.close();
    console.log('Browser routes/responsive checks passed: '+routes.length+' routes × '+widths.length+' widths.');
  }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
