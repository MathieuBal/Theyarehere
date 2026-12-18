'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const game=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'..','index.html')).href;
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--disable-gpu']});
  try{
    const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:320,height:568}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(4000);
    const cdp=await p.context().newCDPSession(p);
    const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x===undefined?[]:[{x,y}]});
    await p.goto(game);await p.waitForFunction(()=>writable);
    await p.evaluate(()=>{
      v.gold=999999;v.maxLevel=8;v.collection.powers.fire=1;
      Siege.improveGesture(v,'built');Siege.improve(v,'built');Siege.improve(v,'size');
      show('village');
    });
    for(const [width,height] of [[320,568],[740,360]]){
      await p.setViewportSize({width,height});
      for(const [entry,row] of [['#gestureHall','[data-gesture=focus]'],['#vault','[data-vault=gem]'],['#build-blade','#train-rate']]){
        await p.tap(entry);
        const item=p.locator(row);
        await item.evaluate(b=>b.scrollIntoView({block:'center'}));
        const top=(await item.boundingBox()).y;
        for(let i=0;i<2;i++){
          await item.tap();
          assert.ok(Math.abs((await item.boundingBox()).y-top)<3,row+' a bougé');
        }
        await p.tap('#cancel');
      }
      await p.evaluate(()=>spellPage('fire'));
      for(const big of [false,true]){
        if(big)await p.tap('#expandPad');
        else await p.locator('.inkPad').evaluate(el=>el.scrollIntoView({block:'center'}));
        const r=await p.locator('#practice').boundingBox();
        assert.ok(r.height>=110&&r.y>=0&&r.y+r.height<=height,JSON.stringify(r));
        const before=await p.evaluate(()=>$('box').scrollTop);
        const d=Math.min(65,r.height*.37),x=r.x+r.width/2,y=r.y+r.height/2;
        await touch('touchStart',x-d,y+d);
        for(let i=-9;i<=10;i++)await touch('touchMove',x+d*i/10,y-d+Math.abs(i)*d/5);
        await touch('touchEnd');
        assert.equal(await p.evaluate(()=>$('box').scrollTop),before);
        assert.match(await p.innerText('#feedback'),/maîtrisé/);
      }
      await p.tap('#expandPad');await p.tap('#closeBook');
      console.log(width,height,'OK');
    }
    assert.ok(await p.evaluate(()=>v.gesture.focus===4&&v.vault.gem===4&&v.training.blade.rate===4));
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})();
