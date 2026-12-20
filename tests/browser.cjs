// Exécution facultative avec Playwright installé. Les tests de simulation restent sans dépendance.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const game=pathToFileURL(path.resolve(__dirname,'..','index.html')).href;
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--disable-gpu']});
  const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
  const p=await ctx.newPage();
  const errors=[];
  p.setDefaultTimeout(4500);
  p.on('pageerror',err=>errors.push(err.message));
  const shot=async label=>{if(process.env.CAPTURES)await p.screenshot({path:path.join(process.env.CAPTURES,label+'.png'),scale:'css'})};
  try{
    await p.goto(game);
    await p.waitForFunction(()=>writable);
    // Un cycle complet sans attendre trois minutes ni avancer l’horloge du joueur.
    await p.evaluate(()=>{
      const draw=World.panorama(document.createElement('canvas'),v);
      for(let i=0;i<World.festivities.length;i++){
        const name=World.festivities[World.festival(i)],t=i*20;
        for(const phase of [0,2.95,3.01,7,7.5,13,15.99,16]){
          if(draw(t+phase).includes(name)!==(phase<16))throw Error(name+' à '+phase);
        }
        if(draw(t+7,{kind:'build',site:'vault',age:2}).includes(name)||draw(t+7,null,true).includes(name))
          throw Error('Priorité de légende : '+name);
      }
    });
    // Navigation clavier : le focus revient au déclencheur après fermeture.
    await p.locator('#sound').focus();
    await p.keyboard.press('Enter');
    await p.waitForSelector('#close');
    assert.ok(await p.evaluate(()=>document.activeElement===$('box').querySelector('button:not(:disabled)')));
    await p.keyboard.press('Escape');
    assert.ok(await p.evaluate(()=>$('modal').hidden&&document.activeElement===$('sound')));
    assert.equal(await p.locator('.district').count(),5);
    assert.equal(await p.locator('.district.owned').count(),1);
    await p.tap('[data-tab=missions]');assert.equal(await p.locator('.challengeGroup').count(),1);
    await p.tap('[data-tab=village]');
    // Les heures et les activités changent l'image sans toucher à la sauvegarde.
    assert.ok(await p.evaluate(()=>{
      const sample=Siege.village(),canvas=document.createElement('canvas');
      const paint=World.panorama(canvas,sample),before=JSON.stringify(sample);
      if(canvas.width!==1440||canvas.height!==792)return false;
      paint(30);const night=canvas.toDataURL();paint(90);const day=canvas.toDataURL();
      if(night===day||JSON.stringify(sample)!==before)return false;
      const seasons=[90,210,330,450].map(t=>paint(t,null,true));
      if(seasons.join()!=='Printemps,Été,Automne,Hiver')return false;
      if(!paint(4).includes(' · ')||paint(4,{kind:'win',age:1}).includes(' · '))return false;
      paint(90);
      sample.levels.pike=1;sample.levels.bomb=1;sample.levels.bow=1;sample.levels.ward=1;
      sample.maxLevel=8;sample.vault.built=sample.gesture.built=true;
      sample.equippedHero='watch';sample.collection.heroes.watch=1;
      const developed=JSON.stringify(sample);
      World.panorama(canvas,sample)(90);
      return canvas.toDataURL()!==day&&JSON.stringify(sample)===developed;
    }));
    // Atlas : chaque type doit être distinct et les poses d'attaque mises en cache.
    assert.ok(await p.evaluate(()=>{
      const types=['blade','pike','bomb','bow','ward','hero','mob','imp','brute','boss'];
      const images=types.map(k=>World.sprite(k,false,0,false).toDataURL());
      return new Set(images).size===types.length&&types.every(k=>World.sprite(k,false,0,true)===World.sprite(k,false,0,true))&&['blade','pike','bomb','bow','ward','hero'].every(k=>World.sprite(k,false,0,true).toDataURL()!==World.sprite(k,false,0,false).toDataURL());
    }));
    for(const [width,height] of [[320,568],[375,667],[390,844],[844,390],[1280,800]]){
      await p.setViewportSize({width,height});
      await p.waitForTimeout(140);
      await shot('village-'+width);
      await p.tap('#explore');
      assert.ok(await p.isVisible('#walkScene'));
      assert.ok(await p.evaluate(()=>$('box').scrollWidth<=$('box').clientWidth));
      assert.equal(await p.locator('[data-plot]').count(),3);
      assert.equal(await p.locator('[data-plot=pike]').count(),0);
      if(width===390){
        const position=await p.evaluate(()=>$('walkView').scrollLeft);
        await p.tap('[data-plot=blade]');
        assert.equal(await p.innerText('#modalTitle'),'Lames');
        await p.keyboard.press('Escape');
        assert.ok(await p.evaluate(x=>Math.abs($('walkView').scrollLeft-x)<=1&&document.activeElement.dataset.plot==='blade',position));
        await p.evaluate(()=>{villageTime=17;panAt=0});
        await p.waitForFunction(()=>$('walkActivity').disabled);
        await p.evaluate(()=>{villageTime=5;panAt=0});
        await p.waitForFunction(()=>!$('walkActivity').disabled);
        assert.ok(await p.evaluate(x=>Math.abs($('walkView').scrollLeft-x)<=1,position));
        // Attendre la fin du défilement natif avant de commander le suivant.
        async function tapStop(selector){
          await p.evaluate(()=>{
            window.walkSettled=false;
            $('walkView').addEventListener('scrollend',()=>window.walkSettled=true,{once:true});
          });
          await p.tap(selector);
          await p.waitForFunction(()=>window.walkSettled);
        }
        await tapStop('#walkActivity');
        await p.waitForFunction(()=>{
          const el=$('walkView');
          return Math.abs(el.scrollLeft+el.clientWidth/2-World.festivalPosition(villageTime)*el.scrollWidth)<2;
        });
        await tapStop('[data-walk="2"]');
        await p.waitForFunction(()=>{
          const el=$('walkView');
          return Math.abs(el.scrollLeft+el.clientWidth/2-.77*el.scrollWidth)<2;
        });
        await p.tap('[data-plot=vault]');
        const center=await p.evaluate(()=>walkReturn.x);
        assert.ok(await p.isDisabled('[data-vault=built]'));
        await p.tap('#cancel');
        await p.waitForFunction(x=>{
          const el=$('walkView');
          return el.scrollLeft>400&&Math.abs(el.scrollLeft+el.clientWidth/2-x*el.scrollWidth)<=1;
        },center);
        await p.tap('[data-plot=gesture]');
        assert.ok(await p.isDisabled('[data-gesture=built]'));
        await p.tap('#cancel');
        const first=await p.evaluate(()=>$('walkScene').toDataURL());
        await p.waitForTimeout(250);
        assert.notEqual(await p.evaluate(()=>$('walkScene').toDataURL()),first);
        await p.keyboard.press('Escape');
      }else await p.tap('#leaveWalk');
      assert.ok(await p.evaluate(()=>!promenade&&$('modal').hidden&&v.maxLevel===1));

      for(const tab of ['missions','collection','village']){
        await p.tap('[data-tab='+tab+']');
        assert.equal(await p.evaluate(()=>document.body.scrollWidth),width);
        assert.equal(await p.evaluate(()=>$('content').scrollWidth<=$('content').clientWidth),true);
      }
      await p.tap('#launch');
      await p.waitForTimeout(90);
      await shot('combat-'+width);
      const rect=await p.locator('#battle').boundingBox();
      assert.ok(rect.height>=240&&rect.width>=285);
      const hp=await p.locator('.hp').boundingBox();
      assert.ok(rect.y+rect.height<=hp.y+.5);
      assert.ok(await p.evaluate(()=>['pause','speed','auto'].every(id=>{
        const r=$(id).getBoundingClientRect();return r.width>=44&&r.height>=44;
      })));
      const focus=await p.evaluate(()=>battle.focus()||{x:200,y:40});
      await p.touchscreen.tap(rect.x+focus.x*rect.width/400,rect.y+focus.y*rect.height/510);
      assert.ok(await p.evaluate(()=>battle.s.kills===0&&battle.s.energy<1&&!v.equippedPower));
      assert.ok(await p.isDisabled('[data-unit=blade]'));
      await p.tap('#pause');
      assert.ok(await p.evaluate(()=>{
        const r=$('resume').getBoundingClientRect();
        return r.top>=0&&r.bottom<=innerHeight&&$('box').scrollWidth<=$('box').clientWidth;
      }));
      assert.match(await p.innerText('.battlePlan'),/5 gemmes/);
      await p.tap('#quit');
      console.log(width+'×'+height,'OK');
    }
    await p.setViewportSize({width:320,height:568});
    await p.evaluate(()=>{v=Siege.village();show('village');save()});
    await p.tap('#sound');
    await p.tap('#orderSettings');
    await p.tap('#planAuto');
    await p.tap('[data-value=armor]');
    await p.tap('[data-order="1"][data-value=ask]');
    await p.reload();
    await p.waitForFunction(()=>writable);
    assert.deepEqual(await p.evaluate(()=>[v.auto,v.defense.picks]),[true,['armor','ask']]);
    await p.tap('#launch');
    await p.tap('#pause');
    await p.tap('#planDetails summary');
    await p.tap('[data-value=bolt]');
    await p.tap('#resumePlan');
    assert.deepEqual(await p.evaluate(()=>[paused,battle.s.auto,v.defense.picks]),[false,true,['armor','bolt']]);
    await p.tap('#pause');
    await p.tap('#quit');
    await p.evaluate(()=>{
      v=Siege.village();start(1);
      const s=battle.s;
      s.kills=s.spawned=10;battle.add('brute',0,battle.gate-20);
      hud();pause();
    });
    assert.match(await p.innerText('#goalNote'),/Palier · .5 gemmes/);
    assert.match(await p.innerText('.battlePlan'),/6 PC à risque/);
    assert.match(await p.innerText('.battlePlan'),/annule ces primes/);
    assert.equal(await p.evaluate(()=>v.gems),0);
    await p.evaluate(()=>{battle.s.hp=0;battle.settle('loss');result()});
    const balance=await p.evaluate(()=>v.gold);
    await p.tap('#reviewTraining');
    assert.equal(await p.evaluate(()=>v.gold),balance);
    assert.equal(await p.evaluate(()=>document.activeElement.id),'train-rate');
    await p.tap('#train-rate');
    assert.ok(await p.evaluate(amount=>v.training.blade.rate===1&&v.gold===amount-30,balance));
    await p.tap('#cancel');
    await p.evaluate(()=>{
      v=Siege.village();v.maxLevel=3;v.gold=800;v.levels.pike=1;
      start(3);battle.s.spawned=battle.s.kills=100;battle.s.hp=0;
      battle.settle('loss');save();result();
    });
    await p.reload();await p.waitForFunction(()=>writable);
    assert.match(await p.innerText('#box .paidBounty'),/90 or/);
    assert.match(await p.innerText('#box .bounty'),/Encore 50/);
    assert.equal(await p.evaluate(()=>v.gold),920);
    assert.ok(await p.evaluate(()=>$('box').scrollWidth<=$('box').clientWidth));
    const framePosition=await p.evaluate(()=>getComputedStyle($('village')).objectPosition);
    await p.tap('#reviewBuild');
    assert.ok(await p.evaluate(()=>villageEvent.kind==='loss'&&villageEvent.age===0));
    assert.equal(await p.evaluate(()=>v.gold),920);
    await p.tap('#buy');
    assert.ok(await p.evaluate(()=>v.gold===29&&v.levels.bomb===1&&villageEvent.kind==='build'&&villageEvent.site==='bomb'));
    await p.tap('#explore');
    await p.waitForFunction(()=>villageEvent.age>0);
    assert.equal(await p.evaluate(()=>getComputedStyle($('village')).objectPosition),framePosition);
    assert.ok(await p.evaluate(()=>$('walkView').scrollLeft>0));
    await p.tap('#leaveWalk');
    await p.reload();await p.waitForFunction(()=>writable);
    assert.match(await p.innerText('#content .bounty'),/Encore 50/);
    assert.ok(await p.evaluate(()=>!villageEvent&&v.gold===29&&v.levels.bomb===1));
    await p.evaluate(()=>{
      start(3);battle.s.spawned=battle.s.kills=battle.limit;
      battle.settle('win');save();result();
    });
    const winnings=await p.evaluate(()=>v.gold);
    await p.tap('#backVillage');
    assert.equal(await p.evaluate(()=>villageEvent.kind),'win');
    await p.evaluate(()=>{villageEvent.age=11});
    await p.waitForFunction(()=>!villageEvent);
    assert.equal(await p.evaluate(()=>v.gold),winnings);
    await p.emulateMedia({reducedMotion:'reduce'});
    assert.ok(await p.evaluate(()=>{animateVillage('loss');return !villageEvent}));
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.setViewportSize({width:390,height:844});
    await p.evaluate(()=>{
      localStorage.clear();
      const old=Siege.village();old.gold=720;old.gems=400;old.levels.blade=4;old.maxLevel=2;
      old.mode='battle';old.runGold=32;
      localStorage.setItem('theyarehere-village-v1',JSON.stringify(old));
    });
    await p.close();
    const q=await ctx.newPage();
    await q.goto(game);await q.waitForSelector("#launch");
    q.on('pageerror',err=>errors.push(err.message));
    assert.deepEqual(await q.evaluate(()=>[v.gold,v.gems,v.maxLevel]),[752,400,2]);
    await q.reload();await q.waitForFunction(()=>writable);
    assert.equal(await q.evaluate(()=>v.gold),752);
    await q.tap('#explore');await q.tap('[data-plot=pike]');
    assert.equal(await q.evaluate(()=>v.gold),752);
    await q.tap('#buy');
    assert.ok(await q.evaluate(()=>v.gold===387&&v.levels.pike===1&&promenade&&villageEvent.site==='pike'));
    await q.tap('#leaveWalk');
    await q.tap('[data-tab=collection]');assert.ok(await q.isEnabled('#draw'));
    await q.evaluate(()=>{
      const draw=Siege.openChest;
      Siege.openChest=v=>{Siege.openChest=draw;return draw(v,()=>.6)};
    });
    await q.tap('#draw');await q.waitForSelector('#practice');
    assert.match(await q.locator('#box').innerText(),/mana est débloquée/);
    const pad=await q.locator('#practice').boundingBox();
    await q.mouse.move(pad.x+pad.width/2-40,pad.y+100);await q.mouse.down();
    await q.mouse.move(pad.x+pad.width/2,pad.y+20,{steps:10});
    await q.mouse.move(pad.x+pad.width/2+40,pad.y+100,{steps:10});await q.mouse.up();
    assert.match(await q.locator('#feedback').innerText(),/maîtrisé/);
    await shotQ('grimoire');await q.tap('#closeBook');
    await q.evaluate(()=>{
      v.maxLevel=8;v.gems=1000;
      Siege.openChest(v,()=>0);for(let i=0;i<3;i++)Siege.draw(v,'powers',()=>0);
      show('collection');
    });
    await q.tap('[data-spell=storm]');await q.tap('#closeBook');await q.reload();await q.waitForFunction(()=>writable);
    assert.ok(await q.evaluate(()=>Siege.card(v,'powers','storm').level>=2));
    await q.tap('#heroGear');await q.tap('#gearOpen');await q.tap('#closeGearLoot');await q.tap('#cancel');
    await q.tap('[data-tab=missions]');await q.tap('#older');await q.tap('#mission-1');
    assert.ok(await q.evaluate(()=>battle.roster.length===2&&!!v.equippedHero&&!v.equippedPower&&!!battle.book.storm));
    await q.tap('#speed');await q.tap('#pause');await q.reload();await q.waitForFunction(()=>writable);
    assert.ok(await q.evaluate(()=>paused&&speed===2&&battle.s.n===1));
    await q.tap('#resume');
    await q.evaluate(()=>{
      while(!battle.s.result&&battle.s.choice===null&&battle.s.t<120)battle.step();
    });
    await q.waitForSelector('[data-pick="1"]');
    await q.reload();await q.waitForFunction(()=>writable);await q.tap('[data-pick="1"]');
    assert.ok(await q.evaluate(()=>battle.s.perks[0]==='armor'&&!paused));
    await q.tap('#auto');
    await q.evaluate(()=>{
      while(!battle.s.result&&battle.s.t<240)battle.step();
    });
    await q.waitForSelector('#backVillage');
    await shotQ("duel");
    const gold=await q.evaluate(()=>v.gold);
    await q.reload();await q.waitForFunction(()=>writable);
    assert.equal(await q.evaluate(()=>v.gold),gold);
    await q.tap('#backVillage');
    await q.tap('#explore');
    await q.tap('[data-plot=vault]');
    await q.tap('[data-vault=built]');
    await q.tap('[data-vault=size]');await shotQ('vault');
    await q.tap('#less');assert.equal(await q.evaluate(()=>Siege.total(1,v)),100);
    await q.tap('#more');await q.tap('#cancel');
    assert.ok(await q.evaluate(()=>promenade&&v.vault.built&&villageEvent.site==='vault'&&!walkReturn));
    await q.tap('#leaveWalk');await q.reload();await q.waitForFunction(()=>writable);
    assert.equal(await q.evaluate(()=>Siege.total(1,v)),125);
    await q.tap('#build-blade');await shotQ('training');
    async function shotQ(name){if(process.env.CAPTURES)await q.screenshot({path:path.join(process.env.CAPTURES,name+'.png'),scale:'css'})}
    const before=await q.evaluate(()=>Siege.stats('blade',v));
    await q.tap('#train-hp');await q.reload();await q.waitForFunction(()=>writable);
    const after=await q.evaluate(()=>Siege.stats('blade',v));
    assert.deepEqual({...after,hp:before.hp},before);assert.ok(after.hp>before.hp);
    await q.tap('#legacy');await shotQ('prestige');await q.tap('#ascend');await q.tap('#confirm');
    assert.ok(await q.evaluate(()=>v.maxLevel===1&&v.stars>0&&v.equippedHero));
    await q.tap('#star-income');await q.tap('#close');await q.tap('#sound');
    await q.tap('#reset');await q.tap('#cancel');assert.ok(await q.evaluate(()=>v.prestige===1));
    await q.tap('#reset');await q.tap('#confirm');await q.reload();await q.waitForFunction(()=>writable);
    assert.ok(await q.evaluate(()=>v.gold===0&&v.prestige===0&&!v.equippedPower&&v.levels.blade===1));
    // Geste : achat sauvegardé, contact tactile et mouvement réel sur Canvas.
    await q.evaluate(()=>{v.gold=100;show('village')});
    await q.tap('#gestureHall');await q.tap('[data-gesture=built]');await q.tap('[data-gesture=impact]');await q.tap('#cancel');
    await q.reload();await q.waitForFunction(()=>writable);
    assert.deepEqual(await q.evaluate(()=>[v.gesture.built,v.gesture.impact,v.gold]),[true,1,30]);
    await q.tap('#launch');
    assert.ok(await q.isHidden('#enchant'));
    const target=await q.evaluate(()=>{
      battle.s.next=999;battle.s.timers.blade=999;battle.s.army=[];
      battle.add('mob',0,120);battle.s.spawned=1;
      const a=battle.s.army[0];a.speed=0;a.hp=a.max=100;
      const rect=$('battle').getBoundingClientRect(),scale=Math.min(rect.width/Siege.W,rect.height/battle.height);
      return {x:rect.left+(rect.width-Siege.W*scale)/2+a.x*scale,y:rect.top+(rect.height-battle.height*scale)/2+a.y*scale};
    });
    const touch=await ctx.newCDPSession(q);
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:target.x-20,y:target.y}]});
    for(let i=1;i<=8;i++)await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:target.x-20+5*i,y:target.y}]});
    await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await q.waitForFunction(()=>battle.s.swipeHits>0);
    assert.ok(await q.evaluate(()=>battle.s.swipeDamage>0&&battle.s.army[0].hp<100));
    await q.tap('#pause');await q.reload();await q.waitForFunction(()=>writable);
    assert.ok(await q.evaluate(()=>paused&&battle.s.swipeHits>0&&v.gesture.impact===1));
    // Geste de sort réel : sur une nouvelle carte, viser le passage au doigt.
    await q.evaluate(()=>{
      v.maxLevel=2;v.equippedPower='fire';v.collection.powers.fire=1;start(2);
      battle.s.skill=0;battle.s.next=999;battle.s.timers.blade=999;hud();
    });
    // Vérifier le HUD avec la barre de mana, pas seulement la campagne initiale.
    for(const [width,height] of [[320,568],[375,667],[390,844],[844,390]]){
      await q.setViewportSize({width,height});
      await q.waitForTimeout(140);
      assert.ok(await q.evaluate(()=>{
        const orders=$('orders'),button=$('enchant'),label=$('manaText');
        const b=button.getBoundingClientRect(),l=label.getBoundingClientRect();
        return orders.scrollWidth<=orders.clientWidth+1&&b.width>0&&l.left>=b.left-1&&l.right<=b.right+1&&label.scrollWidth<=label.clientWidth+1;
      }), 'HUD sort hors limites à '+width+'×'+height);
    }
    await q.setViewportSize({width:390,height:844});
    await q.waitForTimeout(140);
    const target2=await q.evaluate(()=>{
      const y=120,x=battle.map.branches[0][y].x;
      const rect=$('battle').getBoundingClientRect(),scale=Math.min(rect.width/Siege.W,rect.height/battle.height);
      return {x:rect.left+(rect.width-Siege.W*scale)/2+x*scale,y:rect.top+(rect.height-battle.height*scale)/2+y*scale,scale};
    });
    assert.match(await q.locator('#enchant').ariaSnapshot(),/60 sur 60 mana/);
    await shotQ('mana');await q.tap('#enchant');await q.waitForSelector('#practice');
    assert.ok(await q.evaluate(()=>paused&&battle.s.mana===60));
    await q.tap('#closeBook');
    for(const [x,y] of [[-25,25],[0,-25],[25,25]]){
      await touch.send('Input.dispatchTouchEvent',{type:x===-25?'touchStart':'touchMove',touchPoints:[{x:target2.x+x*target2.scale,y:target2.y+y*target2.scale}]});
    }
    await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await q.waitForFunction(()=>battle.s.fires[0]?.path?.length===1);
    assert.ok(await q.evaluate(()=>battle.s.mana<25&&battle.s.powerStats.casts===1));
    await q.tap('#pause');await q.reload();await q.waitForFunction(()=>writable);
    assert.ok(await q.evaluate(()=>paused&&battle.s.fires[0]?.path?.length===1&&battle.s.mana<25));
    await q.tap('#quit');
    await q.evaluate(()=>{v.gold=500;show('village')});
    await q.tap('#gestureHall');
    for(const k of ['pool','regen','focus'])await q.tap('[data-gesture='+k+']');
    await q.tap('#cancel');await q.reload();await q.waitForFunction(()=>writable);
    assert.deepEqual(await q.evaluate(()=>Siege.manaStats(v)),{max:68,regen:2.15,discount:1});
    assert.deepEqual(errors,[]);
    await q.tap('#sound');
    await q.tap('#wide');assert.equal(await q.evaluate(()=>v.wide),true);
    await q.tap('#wide');await q.tap('#close');await q.reload();await q.waitForFunction(()=>writable);
    assert.equal(await q.evaluate(()=>v.wide),1800);
    await q.tap('#sound');await q.tap('#wide');await q.tap('#close');
    assert.equal(await q.evaluate(()=>v.wide),3000);
    await q.evaluate(()=>{
      v.maxLevel=14;start(14);
      for(let i=0;i<3000;i++)battle.invade(12+((i*137)%900));
      view.paint(1);pause();
    });
    await q.reload();await q.waitForFunction(()=>writable);
    assert.ok(await q.evaluate(()=>paused&&battle.s.crowdCap===3000&&battle.s.army.length===3000));
    assert.deepEqual(errors,[]);
    // Une écriture principale refusée ne doit pas détruire la copie de secours.
    const fault=await q.evaluate(()=>{
      const primary=localStorage.getItem(STORE),copy=localStorage.getItem(backup);
      const original=Storage.prototype.setItem;
      let attempted=false;
      try{
        Storage.prototype.setItem=function(key,value){
          if(key===STORE){attempted=true;throw new DOMException('Test quota','QuotaExceededError')}
          return original.call(this,key,value);
        };
        save(true);
        return {attempted,primary:localStorage.getItem(STORE)===primary,copy:copy!==null&&localStorage.getItem(backup)===copy};
      }finally{Storage.prototype.setItem=original}
    });
    assert.deepEqual(fault,{attempted:true,primary:true,copy:true});
    await q.reload();await q.waitForFunction(()=>writable);
    assert.ok(await q.evaluate(()=>paused&&battle.s.army.length===battle.s.crowdCap));
    // Si seule la copie secondaire échoue, le principal reste lisible et l'ancienne copie intacte.
    const secondary=await q.evaluate(()=>{
      const copy=localStorage.getItem(backup),original=Storage.prototype.setItem;
      let attempted=false;
      try{
        Storage.prototype.setItem=function(key,value){
          if(key===backup){attempted=true;throw new DOMException('Test quota backup','QuotaExceededError')}
          return original.call(this,key,value);
        };
        save(true);
        const primary=localStorage.getItem(STORE);
        return {attempted,valid:valid(JSON.parse(primary)),synced:expected===primary,copy:copy!==null&&localStorage.getItem(backup)===copy};
      }finally{Storage.prototype.setItem=original}
    });
    assert.deepEqual(secondary,{attempted:true,valid:true,synced:true,copy:true});
    await q.reload();await q.waitForFunction(()=>writable);
    assert.ok(await q.evaluate(()=>paused&&battle.s.army.length===battle.s.crowdCap));
    // Deux onglets réels, la bataille doit revenir en pause avec le dernier état écrit.
    if(await q.evaluate(()=>!!navigator.locks)){
      const second=await ctx.newPage();
      second.setDefaultTimeout(6500);
      await second.goto(game);
      await second.waitForSelector('#refresh');
      assert.ok(await second.evaluate(()=>blocked&&!writable));
      const gold=await q.evaluate(()=>{v.gold+=37;save();return v.gold});
      await second.waitForTimeout(1700);
      assert.ok(await second.evaluate(()=>blocked&&!writable));
      await q.close();
      await second.waitForFunction(()=>writable&&!blocked);
      assert.ok(await second.evaluate(n=>v.gold===n&&paused&&battle.s.army.length===battle.s.crowdCap,gold));
      console.log('Reprise automatique après fermeture du premier onglet OK');
    }
    console.log('Migration, achats, équipement, pause, reprise, choix et règlement OK');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
