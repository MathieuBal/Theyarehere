/* Facultatif : Chromium + serveur HTTP local pour le vrai Worker et ses transferts. */
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const server=http.createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://127.0.0.1'),file=path.resolve(root,'.'+url.pathname);
    if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
    const ext=path.extname(file),mime={'.js':'text/javascript','.html':'text/html','.css':'text/css'}[ext]||'application/octet-stream';
    res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-store'});res.end(await fs.readFile(file));
  }catch{res.end()}
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
      args:process.env.SWIFTSHADER==='1'?['--enable-unsafe-swiftshader','--use-angle=swiftshader']:[]});
    const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
    const errors=[];p.on('pageerror',err=>errors.push(err.message));
    await p.goto('http://127.0.0.1:'+server.address().port+'/performance.html');
    await p.selectOption('#count','5000');await p.selectOption('#thread','worker');await p.click('#start');
    await p.waitForFunction(()=>document.querySelector('#activeThread').textContent==='Worker'&&document.querySelector('#sim').textContent.includes('ms'),{},{timeout:20000});
    assert.ok(Number((await p.locator('#sprites').textContent()).replace(/\s/g,''))>4500);
    await p.click('#stop');assert.equal(await p.isEnabled('#start'),true);
    await p.selectOption('#thread','main');await p.selectOption('#count','900');await p.click('#start');
    await p.waitForFunction(()=>document.querySelector('#activeThread').textContent==='Principal'&&document.querySelector('#sim').textContent.includes('ms'));
    await p.click('#stop');
    // Simuler l'échec de démarrage, sans toucher ni aux données ni au jeu public.
    await p.route('**/simulation-worker.js*',route=>route.abort());
    await p.selectOption('#thread','worker');await p.click('#start');
    await p.waitForFunction(()=>document.querySelector('#activeThread').textContent==='Principal (repli)',{},{timeout:20000});
    await p.click('#stop');assert.deepEqual(errors,[]);
    console.log('Worker réel, métriques, arrêt, choix manuel et repli validés.');
  }finally{await browser?.close();server.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
