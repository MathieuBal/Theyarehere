/* Facultatif, nécessite un vrai Chromium/WebGL2. SWIFTSHADER=1 pour tester en logiciel. */
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
    args:process.env.SWIFTSHADER==='1'?['--enable-unsafe-swiftshader','--use-angle=swiftshader']:[]});
  try{
    const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
    const errors=[];p.on('pageerror',err=>errors.push(err.message));
    await p.goto(pathToFileURL(path.resolve(__dirname,'..','performance.html')).href);
    await p.selectOption('#count','5000');await p.selectOption('#workload','render');
    await p.click('#start');await p.waitForFunction(()=>document.querySelector('#backend').textContent==='WebGL 2');
    assert.equal(await p.locator('#sprites').textContent().then(s=>Number(s.replace(/\s/g,''))),5032);
    assert.equal(await p.locator('#field canvas').count(),3);
    await p.evaluate(()=>document.querySelector('#field canvas:nth-child(2)').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await p.waitForFunction(()=>document.querySelector('#backend').textContent==='Canvas 2D');
    assert.equal(await p.locator('#field canvas').count(),1);
    await p.click('#stop');
    await p.selectOption('#renderer','canvas');await p.selectOption('#count','900');await p.click('#start');
    await p.waitForFunction(()=>document.querySelector('#sprites').textContent.replace(/\s/g,'')==='932');
    assert.equal(await p.locator('#field canvas').count(),1);
    await p.click('#stop');assert.deepEqual(errors,[]);
    console.log('WebGL, 5 032 instances, repli et relance Canvas validés.');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
