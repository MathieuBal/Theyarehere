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
      assert.equal(s.army.filter(a=>a.foe).length+s.kills+s.breaches,s.spawned);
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
  assert.equal(b.s.army.filter(a=>!a.foe).length,7);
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
  assert.equal(s.energy,1);assert.ok(b.strike());assert.ok(s.kills);
  assert.equal(b.power(),false);
  s.hp=50;assert.ok(b.power());assert.equal(s.hp,68);assert.equal(b.power(),false);
  b.settle('retreat');b.settle('win');
  assert.equal(v.gold,s.coins);assert.equal(v.maxLevel,1);
});
test('Défaite utile et brèches non comptées comme éliminations',()=>{
  const v=g.village(),b=new g.Battle(v,1);
  assert.equal(play(b).reason,'loss');
  assert.ok(b.remaining>0&&b.s.breaches>0);
  assert.equal(b.s.kills+b.s.breaches+b.remaining,b.limit);
  assert.ok(g.build(v,'blade'));assert.equal(v.maxLevel,1);
});
test('Victoire, défis uniques, achat et collection',()=>{
  const v=g.village();v.auto=true;
  const first=new g.Battle(v,1);
  assert.equal(play(first).reason,'win');
  assert.equal(v.maxLevel,2);assert.equal(v.gems,100);
  assert.equal(play(new g.Battle(v,1)).gems,0);
  assert.equal(v.gems,100);
  assert.ok(g.build(v,'pike'));
  assert.equal(g.draw(v,'heroes',()=>0),'watch');
  assert.equal(g.draw(v,'powers',()=>.5),'fire');
  assert.equal(v.equippedHero,'watch');assert.equal(v.equippedPower,'fire');
  assert.equal(v.gems,20);assert.equal(g.tier(6).lv,3);
  assert.equal(play(new g.Battle(v,2)).reason,'win');
  assert.equal(v.records[2].claimed.basic,undefined);
});
test('Conseil de guerre en pause, reprise déterministe',()=>{
  const v=g.village(),a=new g.Battle(v,1);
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
    v.levels={blade:7,pike:4,bomb:3,bow:2,ward:1};
    v.equippedHero=['iron','ash','watch'][n%3];v.collection.heroes[v.equippedHero]=3;
    v.equippedPower=['wave','fire','repair'][n%3];v.collection.powers[v.equippedPower]=1;
    const b=new g.Battle(v,n);
    assert.equal(play(b).reason,'win','niveau '+n);
  }
});
