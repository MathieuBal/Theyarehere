'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const current=require('../engine.js');
// Les tests historiques gardent le mode de victoire et le barème de gemmes d'origine.
class HistoricalBattle extends current.Battle{constructor(...args){super(...args);this.s.hordeMode=false;this.s.economyVersion=0;}}
const g={...current,Battle:HistoricalBattle};

function play(b,limit=9000){
  const s=b.s;
  for(let i=0;i<limit&&!s.result;i++){
    b.step();b.events.length=0;
    if(s.choice!==null)b.pick(0);
    if(i%20===0){
      assert.equal(s.army.filter(a=>a.foe&&a.k!=='boss').length+s.kills+s.breaches,s.spawned);
      assert.ok(s.hp>=0&&s.hp<=100);
      assert.ok(s.army.length<640);
    }
  }
  assert.ok(s.result,'La partie doit aboutir');
  return s.result;
}
test('Village initial, renforts gratuits, aucun double débit',()=>{
  const v=g.village(),b=new g.Battle(v,1);
  assert.equal(v.gold+v.gems,0);
  assert.equal(b.s.army.filter(a=>!a.foe).length,0);
  assert.equal(b.pack('blade'),false);
  assert.equal(b.reserve,1);
  for(let i=0;i<320;i++)b.step();
  if(b.s.choice!==null)b.pick(0);
  const initial=b.s.army.filter(a=>!a.foe).length;
  assert.ok(initial<=2);assert.ok(b.pack('blade'));
  assert.equal(b.s.army.filter(a=>!a.foe).length,initial+1);
  assert.equal(b.pack('blade'),false);
  assert.equal(b.strike(),false);
  assert.equal(g.draw(v,'heroes'),undefined);
  assert.equal(g.build(v,'blade'),false);
  v.gold=2000;
  assert.equal(g.build(v,'pike'),false);
});
test('Ciblage, recharge, soins et fin sans double paiement',()=>{
  const v=g.village();v.maxLevel=8;v.collection.powers.repair=1;v.equippedPower='repair';
  const b=new g.Battle(v,1),s=b.s;
  assert.equal(b.strike(200,460),false);
  assert.equal(s.energy,0);assert.equal(b.strike(),false);
  assert.equal(b.power(),false);
  s.hp=50;assert.equal(b.power(),false);s.skill=0;assert.ok(b.power());assert.equal(s.hp,56);assert.equal(b.power(),false);
  b.settle('retreat');b.settle('win');
  assert.equal(v.gold,s.coins);assert.equal(v.maxLevel,8);
});
test('Défaite utile et brèches non comptées comme éliminations',()=>{
  const v=g.village(),b=new g.Battle(v,1);
  assert.equal(play(b).reason,'loss');
  assert.ok(b.s.boss==='escaped'||b.s.breaches>0);
  assert.equal(b.s.kills+b.s.breaches+b.remaining,b.limit);
  assert.ok(g.improve(v,'built'));assert.equal(v.maxLevel,1);
});
test('Victoire, défis uniques, achat et collection',()=>{
  const v=g.village();v.auto=true;v.levels.blade=6;
  const first=new g.Battle(v,1);
  assert.equal(play(first).reason,'win');
  assert.equal(v.maxLevel,2);assert.equal(v.gems,35);
  assert.equal(play(new g.Battle(v,1)).gems,0);
  assert.equal(v.gems,35);
  v.gold+=365;assert.ok(g.build(v,'pike'));v.gems=420;v.maxLevel=8;
  assert.equal(g.draw(v,'heroes',()=>0),'watch');
  assert.equal(g.draw(v,'powers',()=>.5),'fire');
  assert.equal(v.equippedHero,'watch');assert.equal(v.equippedPower,'fire');
  assert.equal(v.gems,180);assert.equal(g.tier(6).lv,3);
  assert.equal(play(new g.Battle(v,2)).reason,'win');
  assert.equal(v.records[2].claimed.basic,undefined);
});
test('Conseil de guerre en pause, reprise déterministe',()=>{
  const v=g.village();v.levels.blade=4;const a=new g.Battle(v,1);
  for(let i=0;i<2500&&a.s.choice===null;i++){a.step();a.events.length=0}
  assert.equal(a.s.choice,0);
  const t=a.s.t;a.step();assert.equal(a.s.t,t);
  const b=new g.Battle(v,1,JSON.parse(JSON.stringify(a.s)));
  for(const game of [a,b]){
    game.pick(1);game.pick(0);
    assert.deepEqual(game.s.perks,['armor']);
    for(let i=0;i<150;i++){game.step();game.events.length=0}
  }
  assert.deepEqual(a.s,b.s);
});
test('Chaque carte a un tracé déterministe et des passages praticables',()=>{
  const variants=new Set();
  for(let n=1;n<=36;n++){
    const map=g.terrain(n);variants.add(map.count);
    assert.deepEqual(map.rows[map.gate],g.terrain(n).rows[map.gate]);
    for(const row of map.rows)for(const r of row)assert.ok(r.l>=0&&r.h<=400&&r.h-r.l>30);
  }
  assert.equal(variants.size,3);
});
test('Les six premières batailles aboutissent avec une armée améliorée',()=>{
  for(let n=1;n<=6;n++){
    const v=g.village();v.auto=true;v.maxLevel=n;
    v.levels={blade:13,pike:7,bomb:5,bow:4,ward:3};
    const b=new g.Battle(v,n);
    assert.equal(play(b).reason,'win','niveau '+n);
  }
});
test('Spécialisation indépendante par troupe et par caractéristique',()=>{
  const v=g.village();v.maxLevel=2;v.gold=9000;g.build(v,'pike');
  const pike=g.stats('pike',v);
  for(const key of ['rate','hit','hp']){
    const old=g.stats('blade',v);
    assert.ok(g.build(v,'blade',key));
    const current=g.stats('blade',v);
    assert.ok(current[key]>old[key]);
    assert.deepEqual({...current,[key]:old[key]},old);
    assert.deepEqual(g.stats('pike',v),pike);
  }
});
test('Foudre équipée seulement, cible limitée, dégâts et recharge',()=>{
  const v=g.village();v.maxLevel=8;v.equippedPower='storm';v.collection.powers.storm=1;
  const b=new g.Battle(v,1);
  b.invade(50);
  assert.equal(b.strike(),false);b.s.skill=0;assert.ok(b.strike());assert.equal(b.s.skill,18);
  const hits=b.s.army.filter(a=>a.hp<a.max);
  assert.ok(hits.length>0&&hits.length<=5);
  for(const a of hits)assert.equal(Math.round(a.max-a.hp),12);
  assert.equal(b.strike(),false);
});
test('Prestige après blocage, gains uniques et bonus persistants',()=>{
  const v=g.village();v.fallen=3;v.gems=95;v.gold=300;v.levels.blade=3;
  v.records[1]={claimed:{basic:true}};
  assert.ok(g.ascend(v));assert.equal(g.ascend(v),false);
  assert.equal(v.gold,30);assert.equal(v.gems,95);assert.equal(v.levels.blade,1);
  assert.ok(g.invest(v,'armor'));assert.equal(v.stars,0);
  assert.ok(v.records[1].claimed.basic);
});
test('La horde submerge le village initial malgré les renforts automatiques',()=>{
  for(const seed of [1,2,3,601,602,603]){
    const v=g.village();v.auto=true;
    const b=new g.Battle(v,1,null,seed);
    for(let i=0;i<5000&&!b.s.result;i++){
      b.step();b.events.length=0;
      assert.ok(b.s.army.filter(a=>!a.foe).length<=52);
    }
    assert.equal(b.s.result.reason,'loss');
    assert.ok(b.s.boss==='escaped'||b.s.breaches>=25);
    assert.deepEqual(new g.Battle(v,1,b.s).map.rows,b.map.rows);
  }
});
test('Le colosse apparaît seul après la horde et décide du sort de la porte',()=>{
  const v=g.village();v.auto=true;
  const b=new g.Battle(v,1,null,1),s=b.s;
  assert.equal(b.limit,100);
  b.settle('win');assert.equal(s.result,null);
  // Isoler le duel après une vague terminée sans perte.
  s.army=[];s.spawned=b.limit;s.kills=b.limit;b.roster=[];
  while(!s.result&&s.boss==='waiting'&&s.t<90){b.step()}
  assert.equal(b.remaining,0);assert.equal(s.hp,100);
  assert.deepEqual(s.army.filter(a=>a.foe).map(a=>a.k),['boss']);
  const copy=new g.Battle(g.village(),1,JSON.parse(JSON.stringify(s)));
  copy.roster=[];
  assert.equal(play(b).reason,'loss');assert.equal(s.boss,'escaped');
  assert.ok(s.bossLeft>0);assert.equal(s.hp,0);assert.equal(v.maxLevel,1);
  assert.equal(play(copy).reason,'loss');assert.equal(copy.s.bossLeft,s.bossLeft);
});
test('Trésorerie, plafonds, taille choisie et or réellement versé',()=>{
  const v=g.village();assert.equal(g.improve(v,'built'),false);
  v.gold=99999;assert.equal(g.improve(v,'chance'),false);
  assert.ok(g.improve(v,'built'));assert.equal(v.gold,99969);
  assert.equal(g.improve(v,'built'),false);assert.equal(g.dropRate(v),50);
  for(const k of ['chance','value','size']){
    for(let i=0;i<g.vaultLimits[k];i++)assert.ok(g.improve(v,k));
    assert.equal(g.improve(v,k),false);
  }
  assert.equal(g.dropRate(v),100);assert.equal(g.total(1,v),300);
  v.vault.extra=1;const b=new g.Battle(v,1);
  assert.equal(b.limit,125);assert.equal(v.vault.size,8);
  const gold=v.gold;
  for(let i=0;i<12;i++)b.invade(50);
  for(const a of b.s.army)b.hurt(a,1e6);
  assert.equal(b.s.coins,b.s.kills*9+Math.floor(b.s.kills/4));b.settle('retreat');
  assert.equal(v.gold,gold+b.s.coins);
});
test('Les primes de duel suivent le record et ne sont jamais payées deux fois',()=>{
  const v=g.village();
  function loss(left){
    const b=new g.Battle(v,1),s=b.s;
    s.boss='escaped';s.bossMax=1000;s.bossLeft=left;s.hp=0;
    b.settle('loss');const gold=v.gold;b.settle('loss');
    assert.equal(v.gold,gold);return s.duel;
  }
  assert.equal(loss(600).bonus,24);
  assert.equal(loss(810).bonus,0);
  assert.equal(loss(400).bonus,12);
  assert.equal(v.records[1].duel,60);
  assert.ok(g.ascend(v));assert.equal(loss(800).bonus,12);
});
test('Une Lame franchit librement l’ancienne ligne puis poursuit une percée',()=>{
  const b=new g.Battle(g.village(),1,null,3);
  b.s.army=[];b.add('blade',0,b.line+2);b.add('mob',0,b.line-38);
  const [a,e]=b.s.army;
  function advance(){
    b.lead=e;
    for(let i=0;i<12;i++){b.neighbors();b.move(a,g.DT,false)}
  }
  advance();assert.ok(a.y<b.line-4);
  const y=a.y;e.y=b.line+45;
  advance();assert.ok(a.y>y);
});
test('Des achats successifs permettent une victoire entamée puis une défense parfaite',()=>{
  const v=g.village();v.auto=true;
  let first=0;
  for(let i=1;i<=16;i++){
    while(g.build(v,'blade',['hit','rate','hp'][(v.levels.blade-1)%3])){}
    const b=new g.Battle(v,1,null,100+i);
    if(play(b).reason==='win'){
      first=i;assert.ok(b.s.hp>0&&b.s.hp<100);break;
    }
  }
  assert.ok(first>1);assert.equal(v.maxLevel,2);
  assert.equal(v.records[1].claimed.clean,undefined);
  for(let i=1;i<=24&&v.maxLevel===2;i++){
    if(!v.levels.pike)g.build(v,'pike');
    if(v.levels.pike)while(g.build(v,'blade',['hit','rate','hp'][(v.levels.blade-1)%3])){}
    play(new g.Battle(v,2,null,120+i));
  }
  assert.equal(v.maxLevel,3);
  const replay=new g.Battle(v,1,null,170);
  assert.equal(play(replay).reason,'win');assert.equal(replay.s.hp,100);
  assert.equal(v.records[1].claimed.clean,true);
});
test('Choix tardif, doublons identiques et fusion volontaire, y compris après prestige',()=>{
  const v=g.village();v.gems=200;v.maxLevel=1;
  assert.equal(g.draw(v,'heroes'),undefined);assert.equal(g.draw(v,'powers'),undefined);
  assert.equal(v.gems,200);v.maxLevel=2;
  const loot=()=>g.draw(v,'powers',()=>0);
  assert.equal(loot(),'storm');assert.equal(g.draw(v,'heroes'),undefined);
  v.gems=1400;loot();g.draw(v,'powers',()=>.5);
  assert.equal(g.fuse(v,'powers','storm'),false);
  loot();assert.equal(g.card(v,'powers','storm').level,1);
  assert.ok(g.fuse(v,'powers','storm'));assert.equal(g.card(v,'powers','storm').spare,0);
  assert.equal(g.fuse(v,'powers','storm'),false);
  loot();loot();loot();assert.ok(g.fuse(v,'powers','storm'));
  const b=new g.Battle(v,8);b.s.skill=0;
  b.s.army.length=0;
  for(let i=0;i<20;i++){b.add('mob',0,50);b.s.army.at(-1).x=100}
  assert.ok(b.strike(100,50));while(b.s.chain)b.jump();
  assert.equal(b.s.army.filter(a=>a.hp<a.max).length,7);
  assert.ok(b.s.army.every(a=>a.hp>0));
  assert.ok(g.ascend(v));assert.equal(g.card(v,'powers','storm').level,3);
  assert.equal(new g.Battle(v,1).pl,0);
});
test('Arc électrique en mouvement, relais uniques et coupure en terrain vide',()=>{
  for(const rank of [1,3,13]){
    const v=g.village();v.maxLevel=14;v.equippedPower='storm';
    v.collection.powers.storm=rank*(rank+1)/2;
    const old=new g.Battle(v,14,null,6);delete old.s.mapExtra;delete old.s.campaignVersion;old.s.limit=23119;
    const b=new g.Battle(v,14,old.s),s=b.s;b.roster=[];
    // Banc de test d'une foule dense, pas une expédition au démarrage.
    for(let i=0;i<188;i++)b.invade(6+b.rand()*150);
    const points=[];
    for(let i=0;i<1200&&!s.result;i++){
      b.step();
      points.push(...b.events.filter(e=>e.type==='arc'));
      b.events.length=0;
      if(!points.length&&!s.skill&&s.army.some(a=>a.y>=395))b.strike();
      if(points.length&&!s.chain)break;
    }
    assert.equal(b.limit,23119);
    if(rank<4)assert.equal(points.length,rank===1?5:7);
    else{
      assert.ok(points[0].y-points.at(-1).ty>300);
      assert.ok(s.kills>0&&s.kills<20);
    }
    for(let i=1;i<points.length;i++){
      const e=points[i];
      assert.equal(e.y,points[i-1].ty);
      assert.ok(Math.hypot(e.x-e.tx,e.y-e.ty)<=20+rank*1.6);
    }
    s.army=[];s.skill=0;
    b.add('mob',0,400);b.add('mob',0,300);
    assert.ok(b.strike(s.army[0].x,400));b.jump();
    assert.equal(s.chain,null);assert.equal(s.army[1].hp,s.army[1].max);
  }
});

test('Les compétences de zone gardent un plafond de cibles même dans une horde compacte',()=>{
  for(const rank of [1,3,13]){
    for(const power of ['wave','fire']){
      const v=g.village();v.maxLevel=8;v.equippedPower=power;
      v.collection.powers[power]=rank*(rank+1)/2;
      const b=new g.Battle(v,8,null,14),s=b.s;
      s.army=[];s.skill=0;
      for(let i=0;i<60;i++){b.add('mob',0,400);const a=s.army.at(-1);a.x=200;a.y=400}
      b.focus=()=>({x:200,y:400});
      assert.ok(b.power());
      if(power==='fire'){s.next=100;b.roster=[];b.produce(g.DT)}
      assert.equal(s.army.filter(a=>a.hp<a.max).length,g.arcLimit(rank));
      if(rank===1)assert.ok(s.army.every(a=>a.hp>0));
    }
    for(const id of ['watch','ash','iron']){
      const v=g.village();v.maxLevel=8;v.equippedHero=id;
      v.collection.heroes[id]=rank*(rank+1)/2;
      const b=new g.Battle(v,8,null,14),s=b.s;
      s.army=[];b.add('hero',0,400);
      const h=s.army[0];h.x=200;h.y=400;h.special=0;
      for(let i=0;i<60;i++){b.add(id==='iron'?'blade':'mob',0,400);const a=s.army.at(-1);a.x=200;a.y=400}
      if(id==='iron')for(const a of s.army)a.hp=a.max/2;
      const target=id==='iron'?{k:'mob',x:200,y:400}:s.army[1];
      b.attack(h,target);
      assert.equal(s.army.filter(a=>id==='iron'?a.guard>0:a.foe&&a.hp<a.max).length,g.arcLimit(rank));
    }
  }
});
test('Un impact choisit les cibles les plus proches, avec un départage déterministe',()=>{
  const b=new g.Battle(g.village(),8,null,9);b.s.army=[];
  for(const dx of [15,3,8,1,6,2]){b.add('mob',0,400);const a=b.s.army.at(-1);a.x=200+dx;a.y=400}
  b.burst(200,400,30,1,'',0,3);
  assert.deepEqual(b.s.army.filter(a=>a.hp<a.max).map(a=>a.x-200),[3,1,2]);
});

test('Le campement et les rangs rendent les premiers achats perceptibles',()=>{
  const v=g.village();v.gold=1000;
  assert.deepEqual(g.stats('blade',v),{rate:.25,hp:34,hit:10});
  for(const k of ['hit','rate','hp'])assert.ok(g.build(v,'blade',k));
  assert.deepEqual(g.stats('blade',v),{rate:.305,hp:42,hit:13});
  assert.equal(g.quote(v,'blade','hit'),36);
});
test('Le butin garanti récompense chaque tranche de quatre éliminations dès le niveau 1',()=>{
  for(const n of [1,2,3,4,8]){
    const b=new g.Battle(g.village(),n,null,1);
    for(let i=0;i<8;i++){b.invade(50);b.s.lootSeed=100000;b.hurt(b.s.army[i],1e9)}
    assert.equal(b.s.kills,8);
    assert.equal(b.s.coins,2*Math.min(4,n));
  }
});

test('Le rythme et les vitesses des grandes hordes progressent sans changer leur effectif',()=>{
  assert.equal(g.hordePressure(100),1);
  assert.equal(g.hordePressure(1000),1);
  assert.ok(g.hordePressure(10000)>1&&g.hordePressure(10000)<1.5);
  assert.equal(g.hordePressure(60000),1.5);
  assert.deepEqual(g.speeds(999),[1,2]);
  assert.deepEqual(g.speeds(1000),[1,2,4]);
  assert.deepEqual(g.speeds(10000),[1,2,4,8]);
  const v=g.village();v.vault.extra=8;
  assert.equal(g.total(16,v),60000);
});
test('Une horde de 60 000 conserve tous ses ennemis et paie une seule fois',()=>{
  const v=g.village();v.maxLevel=16;v.vault.extra=8;v.auto=true;
  const b=new g.Battle(v,16,null,101),s=b.s;
  b.roster=[];
  // Banc de charge contrôlé : tuer immédiatement chaque créature, sans prétendre
  // simuler une armée capable de gagner ce niveau.
  for(let i=0;i<100000&&!s.result;i++){
    for(const a of s.army)if(a.foe)b.hurt(a,1e12);
    b.step();b.events.length=0;
    assert.ok(s.spawned<=b.limit);
  }
  assert.equal(s.kills,60000);
  assert.equal(s.spawned,60000);
  assert.equal(s.breaches,0);
  assert.equal(s.result.reason,'win');
  assert.equal(s.result.gems,435);
  const gold=v.gold;b.settle('win');assert.equal(v.gold,gold);
});

test('Le départ est vide, le débit croît et les entrées alternent sur toutes les cartes',()=>{
  for(const seed of [1,2,3]){
    const b=new g.Battle(g.village(),1,null,seed),s=b.s;
    assert.equal(s.spawned,0);assert.equal(s.army.length,0);
    const seen=[],at=[];
    const invade=b.invade.bind(b);
    b.invade=(y)=>{invade(y);const a=s.army.at(-1);seen.push(a.branch);at.push(s.t);assert.equal(a.y,-9)};
    b.roster=[];
    for(let i=0;i<600;i++){
      b.step();b.events.length=0;
      if(s.choice!==null)b.pick(0);
      if(i===79)assert.ok(s.spawned<=3);
    }
    assert.ok(seen.length>6);
    seen.forEach((branch,i)=>assert.equal(branch,i%b.map.count));
    assert.ok(at[1]-at[0]>1);
    assert.ok(at.at(-1)-at.at(-2)<at[1]-at[0]);
  }
  for(const [n,limit] of [[1,100],[8,1875],[16,60000]]){
    assert.equal(g.spawnRate(n,limit,0),.7);
    let last=0;
    for(let i=0;i<=100;i++){
      const rate=g.spawnRate(n,limit,Math.floor(limit*i/100));
      assert.ok(rate>=last);last=rate;
    }
  }
});
test('Une foudre tirée vers un champ vide ne consomme pas la recharge',()=>{
  const v=g.village();v.maxLevel=8;v.equippedPower='storm';v.collection.powers.storm=1;
  const b=new g.Battle(v,8,null,7);b.s.skill=0;
  assert.equal(b.strike(),false);assert.equal(b.s.skill,0);
});

test('Le prestige verse un capital borné, sans conserver ni dupliquer l’ancien or',()=>{
  const v=g.village();v.maxLevel=8;v.gold=10000;v.gems=88;v.stars=2;
  v.levels.blade=9;v.vault.built=true;v.legacy={income:2,armor:1};
  assert.equal(g.reward(v),7);assert.equal(g.restartGold(v),150);
  assert.ok(g.ascend(v));assert.equal(v.gold,150);assert.equal(v.stars,9);
  assert.equal(v.gems,88);assert.equal(v.maxLevel,1);assert.equal(v.levels.blade,1);
  assert.equal(v.vault.built,false);assert.equal(v.legacy.income,2);
  assert.equal(g.ascend(v),false);assert.equal(v.gold,150);assert.equal(v.stars,9);
});
test('Les quatre spécialisations sont permanentes et compatibles avec les anciennes sauvegardes',()=>{
  const v=g.village();v.legacy={income:0,armor:0};v.stars=8;
  const before=g.stats('blade',v);
  for(const k of ['income','armor','force','tempo'])assert.ok(g.invest(v,k));
  assert.equal(v.stars,4);
  const after=g.stats('blade',v);
  assert.equal(after.rate,before.rate*1.15);
  assert.equal(after.hit,Math.round(before.hit*1.15));
  assert.equal(after.hp,Math.round(before.hp*1.15));
  assert.ok(g.invest(v,'force'));assert.equal(v.stars,2);
  assert.equal(g.invest(v,'force'),false);assert.equal(g.invest(v,'unknown'),false);
  v.gold=100;assert.ok(g.build(v,'blade','hit'));
  assert.equal(g.stats('blade',v).hit,Math.round(10*1.25*1.30));
  v.fallen=3;assert.ok(g.ascend(v));assert.equal(v.legacy.force,2);
  assert.equal(g.stats('blade',v).hit,13);
});
test('Le butin permanent donne exactement le bonus garanti prévu',()=>{
  const v=g.village();v.legacy.income=2;
  const b=new g.Battle(v,1,null,7);
  for(let i=0;i<20;i++){b.invade(50);b.s.lootSeed=100000;b.hurt(b.s.army[i],1e9)}
  assert.equal(b.s.coins,5+10);
  b.settle('retreat');assert.equal(v.gold,15);
});

test('Les nouvelles cartes s’allongent et les anciennes sauvegardes gardent leur géométrie',()=>{
  const v=g.village();v.maxLevel=8;
  assert.deepEqual([1,2,3,4,5].map(n=>g.total(n,v)),[100,200,400,800,1600]);
  const b=new g.Battle(v,8,null,10);
  assert.equal(b.height,930);assert.equal(b.gate,894);
  assert.equal(b.map.rows.length,931);assert.ok(b.head.length>24*34);
  assert.deepEqual(new g.Battle(v,8,JSON.parse(JSON.stringify(b.s))).map.rows,b.map.rows);
  const old=JSON.parse(JSON.stringify(b.s));delete old.mapExtra;delete old.campaignVersion;old.limit=1875;
  const legacy=new g.Battle(v,8,old);assert.equal(legacy.height,510);assert.equal(legacy.limit,1875);
  assert.ok(legacy.healthScale<b.healthScale);
  assert.equal(g.terrain(30,10).height,1110);
});

test('La vitesse des mobs compense progressivement la taille du terrain, sans accélérer les alliés ni le Colosse',()=>{
  const v=g.village(),base=new g.Battle(v,1,null,10);
  const larger=new g.Battle(v,6,null,10);
  for(const k of ['mob','brute','imp','blade','boss']){
    base.s.seed=123;larger.s.seed=123;
    base.add(k,0,50);larger.add(k,0,50);
    const ratio=larger.s.army.at(-1).speed/base.s.army.at(-1).speed;
    assert.ok(Math.abs(ratio-(['mob','brute','imp'].includes(k)?g.mobSpeedScale(300):1))<1e-10);
  }
  assert.equal(g.mobSpeedScale(0),1);
  assert.equal(g.mobSpeedScale(g.mapExtra(11)),g.mobSpeedScale(g.mapExtra(100)));
  const saved=JSON.parse(JSON.stringify(larger.s));
  const resumed=new g.Battle(v,6,saved);
  assert.equal(resumed.s.mobSpeedScale,larger.s.mobSpeedScale);
  delete saved.mobSpeedScale;
  const old=new g.Battle(v,6,saved);
  assert.equal(old.s.mobSpeedScale,1);
});

test('La capacité des grandes hordes suit le terrain sans modifier le départ',()=>{
  assert.equal(g.crowdCap(6,g.mapExtra(6)),420);
  assert.equal(g.crowdCap(7,g.mapExtra(7)),660);
  assert.equal(g.crowdCap(11,g.mapExtra(11)),700);
  assert.equal(g.crowdBoost(7,0),1);
  assert.equal(g.crowdBoost(9,160),1.45);
  const v=g.village();v.maxLevel=7;
  const b=new g.Battle(v,7,null,101);
  assert.equal(b.s.crowdCap,660);
  assert.equal(b.s.spawned,0);
  const copy=JSON.parse(JSON.stringify(b.s));
  assert.equal(new g.Battle(v,7,copy).s.crowdCap,660);
  delete copy.crowdCap;
  assert.equal(new g.Battle(v,7,copy).s.crowdCap,420);
});
test('Une horde de niveau 7 remplit sa capacité accrue sans dépasser les tableaux',()=>{
  const v=g.village();v.maxLevel=7;v.auto=true;v.levels={blade:13,pike:7,bomb:5,bow:4,ward:3};
  const b=new g.Battle(v,7,null,101),s=b.s;
  let peak=0;
  for(let i=0;i<1600&&!s.result;i++){
    b.step();b.events.length=0;
    const living=s.army.filter(a=>a.foe&&a.k!=='boss').length;
    peak=Math.max(peak,living);
    assert.ok(living<=660);
    assert.ok(s.army.length<800);
    assert.equal(living+s.kills+s.breaches,s.spawned);
  }
  assert.ok(peak>=600);
});

test('La horde seule décide de la victoire et les brèches n’annulent pas une porte debout',()=>{
  const v=current.village(),b=new current.Battle(v,1),s=b.s;
  b.settle('win');assert.equal(s.result,null);
  s.spawned=b.limit;s.kills=90;s.breaches=10;s.hp=70;b.roster=[];
  b.step();assert.equal(s.result.reason,'win');assert.equal(v.maxLevel,2);
  assert.equal(s.army.filter(a=>a.k==='boss').length,0);
  assert.equal(s.result.gems,60);
  const gold=v.gold,gems=v.gems;b.settle('win');assert.equal(v.gold,gold);assert.equal(v.gems,gems);
  const lost=new current.Battle(current.village(),1);lost.s.hp=0;lost.s.kills=lost.limit;lost.s.spawned=lost.limit;lost.step();
  assert.equal(lost.s.result.reason,'loss');
});
test('Les Colosses arrivent au milieu de la horde et comptent comme ennemis ordinaires',()=>{
  const v=current.village();v.maxLevel=7;
  const b=new current.Battle(v,7,null,3),s=b.s;
  assert.equal(current.eliteCount(6,3200),0);
  assert.equal(current.eliteCount(7,6400),1);
  assert.equal(current.eliteCount(14,40000),4);
  s.spawned=Math.floor(b.limit*.35);s.kills=s.spawned;
  b.invade();const elite=s.army.at(-1);assert.equal(elite.k,'boss');
  b.hurt(elite,1e12);assert.equal(s.kills,s.spawned);assert.equal(s.boss,'waiting');assert.equal(s.result,null);
  b.add('boss',0,b.gate);const a=s.army.at(-1);a.ax=0;a.ay=0;a.density=0;a.block=0;a.to=-1;
  b.move(a,0,false);assert.equal(s.hp,80);assert.equal(s.breaches,1);
});
test('Butin rare sauvegardé, défis uniques, seuils et retraite',()=>{
  const v=current.village(),b=new current.Battle(v,1,null,99),s=b.s;
  assert.equal(current.gemChance(100),0);
  assert.equal(current.gemChance(60000,10)*60000,20);
  for(let i=0;i<50;i++){b.invade(50);b.hurt(s.army.at(-1),1e9)}
  s.gemLoot=2;
  const saved=JSON.parse(JSON.stringify(s)),copy=new current.Battle(v,1,saved);
  assert.equal(copy.s.gemLoot,2);assert.equal(copy.s.gemSeed,s.gemSeed);
  copy.settle('loss');assert.equal(v.gems,22);assert.ok(v.records[1].claimed.kill50);
  const replay=new current.Battle(v,1);replay.s.kills=50;replay.s.spawned=50;replay.settle('loss');assert.equal(v.gems,22);
  const retreat=new current.Battle(v,1);retreat.s.kills=80;retreat.s.spawned=80;retreat.s.gemLoot=1;retreat.settle('retreat');
  assert.equal(v.gems,23);assert.equal(v.records[1].claimed.kill75,undefined);
  assert.ok(current.ascend({...v,fallen:3}));
  const old=JSON.parse(JSON.stringify(s));delete old.hordeMode;
  assert.equal(new current.Battle(current.village(),1,old).s.hordeMode,false);
});
test('La campagne nouvelle version conserve une progression initiale atteignable',()=>{
  for(const seed of [101,201,301,401,501,601]){
    const v=current.village();v.auto=true;let victory=0;
    for(let i=1;i<=5;i++){
      while(current.build(v,'blade',['hit','rate','hp'][(v.levels.blade-1)%3])){}
      const b=new current.Battle(v,1,null,seed+i-1);
      const r=play(b);if(r.reason==='win'){victory=i;break}
    }
    assert.ok(victory>=2&&victory<=4,'graine '+seed+' : '+victory);
  }
});

test('Les prix suivent les rangs, jamais le portefeuille ou la campagne',()=>{
  const v=current.village();v.gold=1e7;
  for(let i=0;i<7;i++)assert.ok(current.build(v,'blade','hit'));
  const price=current.quote(v,'blade','hit');
  assert.equal(price,Math.floor(30*1.22**7));
  v.gold=0;v.maxLevel=8;assert.equal(current.quote(v,'blade','hit'),price);
  assert.equal(current.quote(v,'pike'),365);assert.equal(current.quote(v,'bomb'),891);
  assert.equal(current.quote(v,'ward'),3510);
});
test('Trésorerie proportionnelle, revenus amortis, sauvegarde des fractions',()=>{
  const v=current.village();v.vault.value=1;v.vault.chance=10;
  const b=new current.Battle(v,1,null,9),s=b.s;
  for(let i=0;i<3;i++){b.invade(50);b.hurt(s.army.at(-1),1e9)}
  assert.equal(s.coins,3);assert.equal(s.vaultRemainder,3);
  const resumed=new current.Battle(v,1,JSON.parse(JSON.stringify(s)));
  resumed.invade(50);resumed.hurt(resumed.s.army.at(-1),1e9);
  assert.equal(resumed.s.coins,6);assert.equal(resumed.s.vaultRemainder,0);
  assert.equal(current.incomeScale(5),1);assert.equal(current.incomeScale(7),.5);
  assert.equal(current.incomeScale(10),.2);
  v.vault.value=8;assert.equal(current.lootValue(v),3);
  v.maxLevel=7;v.vault.extra=0;assert.equal(current.incomeReference(v),12800);
  const old=JSON.parse(JSON.stringify(s));delete old.economyVersion;
  assert.equal(new current.Battle(v,1,old).s.economyVersion,0);
});

test('Douze biomes distincts, nouvelles familles de cartes et reprise déterministe',()=>{
  const names=new Set(),biomes=new Set(),counts=[];
  for(let n=1;n<=12;n++){
    const v=current.village(),b=new current.Battle(v,n,null,123);
    names.add(current.place(n));biomes.add(b.map.biome);counts.push(b.map.count);
    assert.deepEqual(new current.Battle(v,n,JSON.parse(JSON.stringify(b.s))).map.rows,b.map.rows);
    for(const row of b.map.rows)for(const r of row)assert.ok(r.l>=0&&r.h<=400&&r.h>r.l);
  }
  assert.equal(names.size,12);assert.equal(biomes.size,12);
  assert.deepEqual(counts.slice(6),[2,1,3,2,1,3]);
  const v=current.village(),b=new current.Battle(v,9,null,123),old=JSON.parse(JSON.stringify(b.s));
  delete old.mapVersion;
  assert.deepEqual(new current.Battle(v,9,old).map.rows,current.terrain(9,123,current.mapExtra(9),0).rows);
});

test('Trésorerie des gemmes : départ zéro, rangs et taux verrouillé pour une bataille',()=>{
  const v=current.village();v.gold=1e7;
  assert.equal(current.gemChance(100,v.vault.gem),0);
  assert.equal(current.improve(v,'gem'),false);
  assert.ok(current.improve(v,'built'));assert.ok(current.improve(v,'gem'));
  assert.ok(Math.abs(current.gemChance(100,v.vault.gem)-.0002)<1e-12);
  for(let i=1;i<10;i++)assert.ok(current.improve(v,'gem'));
  assert.equal(current.improve(v,'gem'),false);
  assert.equal(current.gemChance(100,v.vault.gem),.002);
  const b=new current.Battle(v,1);assert.equal(b.s.gemRate,.002);
  assert.equal(new current.Battle(v,1,JSON.parse(JSON.stringify(b.s))).s.gemRate,.002);
  const old=JSON.parse(JSON.stringify(b.s));delete old.gemRate;
  assert.equal(new current.Battle(v,1,old).s.gemRate,.0015);
});
test('Coffre commun : catégorie aléatoire, prix unique, fusion et sélection',()=>{
  const v=current.village();v.gems=360;
  assert.equal(current.openChest(v,()=>0),undefined);
  v.maxLevel=2;assert.deepEqual(current.openChest(v,()=>0),{kind:'heroes',key:'watch'});
  assert.deepEqual(current.openChest(v,()=>.99),{kind:'powers',key:'repair'});
  assert.equal(v.equippedHero,'watch');assert.equal(v.equippedPower,'repair');
  assert.equal(v.gems,120);assert.ok(current.openChest(v,()=>0));
  assert.equal(v.collection.heroes.watch,2);assert.equal(v.gems,0);
  assert.equal(current.openChest(v,()=>0),undefined);
});
test('Équipement par héros, effets réels et conservation au prestige',()=>{
  const v=current.village();v.maxLevel=2;v.gems=360;v.gold=10000;
  current.openChest(v,()=>0);
  const before=new current.Battle(v,2);before.add('hero',0,50);
  for(const [i,slot] of ['weapon','armor','relic'].entries())assert.deepEqual(current.openGearChest(v,()=>[0,.5,.99][i]),{hero:'watch',slot,rank:1});
  assert.equal(v.gold,10000);assert.equal(v.gems,0);assert.equal(current.openGearChest(v,()=>0),undefined);
  const after=new current.Battle(v,2);after.add('hero',0,50);
  assert.ok(after.s.army[0].hit>before.s.army[0].hit);
  assert.ok(after.s.army[0].hp>before.s.army[0].hp);
  assert.equal(after.heroGear.relic,1);
  assert.ok(current.ascend(v));assert.equal(current.gearRank(v,'watch','armor'),1);
  assert.equal(new current.Battle(v,1).hl,0);
});

test('Coffre équipement : aucun tirage vide, aucun paiement au maximum et choix du héros',()=>{
  const v=current.village();v.gems=3000;
  assert.equal(current.openGearChest(v,()=>0),undefined);
  v.maxLevel=2;assert.equal(current.openGearChest(v,()=>0),undefined);
  current.openChest(v,()=>0);const gold=v.gold,gems=v.gems;
  for(let i=0;i<15;i++)assert.ok(current.openGearChest(v,()=>0));
  assert.deepEqual(v.gear.watch,{weapon:5,armor:5,relic:5});
  assert.equal(v.gems,gems-15*80);assert.equal(v.gold,gold);
  assert.equal(current.openGearChest(v,()=>0),undefined);assert.equal(v.gems,gems-15*80);
  v.collection.heroes.iron=1;v.equippedHero='iron';
  assert.deepEqual(current.openGearChest(v,()=>.99),{hero:'iron',slot:'relic',rank:1});
  assert.equal(v.gear.watch.relic,5);assert.equal(v.gear.iron.relic,1);
});

test('Les renforts restent disponibles dans les grandes hordes, sans dépasser le plafond',()=>{
  const v=current.village(),b=new current.Battle(v,9),s=b.s;
  for(let i=0;i<s.crowdCap;i++)b.add('mob',0,50);
  s.energy=1;assert.ok(b.pack('blade'));assert.equal(s.army.length,s.crowdCap+1);
  while(s.army.length<s.crowdCap+53)b.add('mob',0,50);
  s.energy=1;assert.equal(b.pack('blade'),false);assert.equal(s.energy,1);
  const old=new current.Battle(v,9,null,3);old.s.densityVersion=0;
  for(let i=0;i<760;i++)old.add('mob',0,50);
  old.s.energy=1;assert.equal(old.pack('blade'),false);assert.equal(old.s.energy,1);
});
test('Nouvelles statistiques militaires et courbe de difficulté rétrocompatibles',()=>{
  const v=current.village();v.maxLevel=8;v.levels.pike=1;
  const b=new current.Battle(v,6,null,99);
  assert.equal(b.spec.pike.hp,34);assert.equal(b.spec.pike.hit,17);
  const old=JSON.parse(JSON.stringify(b.s));delete old.balanceVersion;
  const restored=new current.Battle(v,6,old);
  assert.equal(restored.spec.pike.hp,26);assert.equal(restored.spec.pike.hit,15);
  assert.ok(restored.healthScale>b.healthScale);assert.ok(restored.damageScale>b.damageScale);
  assert.equal(new current.Battle(v,6,JSON.parse(JSON.stringify(b.s))).healthScale,b.healthScale);
});
