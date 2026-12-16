'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const game=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../index.html')).href;
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--disable-gpu']});
  try{
    const ctx=await browser.newContext(),p=await ctx.newPage();
    const ready=()=>p.waitForFunction(()=>writable);
    await p.goto(game);await ready();
    await p.evaluate(()=>{
      const old=Siege.village();old.gold=500;
      localStorage.clear();localStorage.setItem(prior,JSON.stringify({v:old,tab:'village'}));
    });
    await p.reload();await ready();
    assert.equal(await p.evaluate(()=>v.gold),500);
    const q=await ctx.newPage();await q.goto(game);await q.waitForSelector('#refresh');
    await p.click('#vault');await p.click('[data-vault=built]');await q.close();
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem(STORE)).v.gold),470);
    await p.evaluate(()=>{save();localStorage.setItem(STORE,'invalid')});
    await p.reload();await p.waitForSelector('#restoreCopy');
    assert.equal(await p.evaluate(()=>localStorage.getItem(STORE)),'invalid');
    await Promise.all([p.waitForEvent('load'),p.click('#restoreCopy')]);await ready();
    assert.deepEqual(await p.evaluate(()=>[v.gold,v.vault.built,localStorage.getItem(STORE+'-damaged')]),[470,true,'invalid']);
    await p.click('#launch');
    assert.deepEqual(await p.evaluate(()=>[100,50,1,0].map(x=>{
      battle.s.hp=x;hud();return $('health').style.transform;
    })),['scaleX(1)','scaleX(0.5)','scaleX(0.01)','scaleX(0)']);
    console.log('Migration 0.7, exclusion multi-onglet, restauration et jauge OK');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
