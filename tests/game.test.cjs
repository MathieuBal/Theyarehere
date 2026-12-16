'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const g=require('../engine.js');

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
  assert.ok(b.pack('blade'));
  assert.equal(b.s.army.filter(a=>!a.foe).length,4);
  assert.equal(b.pack('blade'),false);
  assert.equal(b.strike(),false);
  assert.equal(g.draw(v,'heroes'),undefined);
  assert.equal(g.build(v,'blade'),false);
  v.gold=2000;
  assert.equal(g.build(v,'pike'),false);
});
test('Ciblage, recharge, soins et fin sans double paiement',()=>{
  const v=g.village();v.collection.powers.repair=1;v.equippedPower='repair';
  const b=new g.Battle(v,1),s=b.s;
  assert.equal(b.strike(200,460),false);
  assert.equal(s.energy,1);assert.equal(b.strike(),false);
  assert.equal(b.power(),false);
  s.hp=50;assert.ok(b.power());assert.equal(s.hp,68);assert.equal(b.power(),false);
  b.settle('retreat');b.settle('win');
  assert.equal(v.gold,s.coins);assert.equal(v.maxLevel,1);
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
  v.gold+=365;assert.ok(g.build(v,'pike'));v.gems=220;
  assert.equal(g.draw(v,'heroes',()=>0),'watch');
  assert.equal(g.draw(v,'powers',()=>.5),'fire');
  assert.equal(v.equippedHero,'watch');assert.equal(v.equippedPower,'fire');
  assert.equal(v.gems,20);assert.equal(g.tier(6).lv,3);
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
    assert.deepEqual(map.rows[g.GATE],g.terrain(n).rows[g.GATE]);
    for(const row of map.rows)for(const r of row)assert.ok(r.l>=0&&r.h<=400&&r.h-r.l>30);
  }
  assert.equal(variants.size,3);
});
test('Les six premières batailles aboutissent avec une armée améliorée',()=>{
  for(let n=1;n<=6;n++){
    const v=g.village();v.auto=true;
    v.levels={blade:11,pike:7,bomb:5,bow:4,ward:3};
    v.equippedHero=['iron','ash','watch'][n%3];v.collection.heroes[v.equippedHero]=3;
    v.equippedPower=['wave','fire','repair'][n%3];v.collection.powers[v.equippedPower]=1;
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
  const v=g.village();v.equippedPower='storm';v.collection.powers.storm=1;
  const b=new g.Battle(v,1);
  assert.ok(b.strike());assert.equal(b.s.skill,18);
  const hits=b.s.army.filter(a=>a.hp<a.max);
  assert.ok(hits.length>0&&hits.length<=6);
  for(const a of hits)assert.equal(a.max-a.hp,6);
  assert.equal(b.strike(),false);
});
test('Prestige après blocage, gains uniques et bonus persistants',()=>{
  const v=g.village();v.fallen=3;v.gems=95;v.gold=300;v.levels.blade=3;
  v.records[1]={claimed:{basic:true}};
  assert.ok(g.ascend(v));assert.equal(g.ascend(v),false);
  assert.equal(v.gold,0);assert.equal(v.gems,95);assert.equal(v.levels.blade,1);
  assert.ok(g.invest(v,'armor'));assert.equal(v.stars,0);
  assert.ok(v.records[1].claimed.basic);
});
test('Le front reste en aval du pont, même en mode auto sur un nouveau tracé',()=>{
  for(const seed of [1,2,3,601,602,603]){
    const v=g.village();v.auto=true;
    const b=new g.Battle(v,1,null,seed);
    for(let i=0;i<5000&&!b.s.result;i++){
      b.step();b.events.length=0;
      for(const a of b.s.army)if(!a.foe)assert.ok(a.y>=b.line);
    }
    assert.equal(b.s.result.reason,'loss');
    assert.deepEqual(new g.Battle(v,1,b.s).map.rows,b.map.rows);
  }
});
test('Le colosse apparaît seul après la horde et décide du sort de la porte',()=>{
  const v=g.village();v.auto=true;
  const b=new g.Battle(v,1,null,1),s=b.s;
  assert.equal(b.limit,100);
  b.settle('win');assert.equal(s.result,null);
  while(s.boss==='waiting'&&s.t<90){assert.ok(b.remaining>0);b.step()}
  assert.equal(b.remaining,0);assert.equal(s.hp,100);
  assert.deepEqual(s.army.filter(a=>a.foe).map(a=>a.k),['boss']);
  const copy=new g.Battle(g.village(),1,JSON.parse(JSON.stringify(s)));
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
  for(const a of b.s.army)b.hurt(a,1e6);
  assert.equal(b.s.coins,b.s.kills*9);b.settle('retreat');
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
