'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const g=require('../engine.js');
function front(n=1){
  const v=g.village();v.maxLevel=n;
  const b=new g.Battle(v,n,null,17,{grimoire:true});
  return {v,b,s:b.s,goals:()=>g.objectives(v,n,b.s)};
}
test('Les paliers comptent uniquement les éliminations et ne paient qu’à la fin',()=>{
  const {v,s,b,goals}=front();
  assert.deepEqual(goals().next,{target:10,reward:5,kind:'gem'});
  s.kills=9;s.breaches=4;
  assert.equal(goals().pendingGems,0);
  s.kills=25;
  assert.equal(goals().pendingGems,10);
  assert.equal(goals().next.target,50);
  assert.equal(v.gems,0);
  b.settle('loss');
  assert.equal(goals(),null);assert.equal(v.gems,10);
  const retry=new g.Battle(v,1);
  assert.equal(g.objectives(v,1,retry.s).next.target,50);
  retry.s.kills=50;
  assert.equal(g.objectives(v,1,retry.s).pendingGems,10);
  retry.settle('retreat');assert.equal(v.gems,10);
});
test('Les primes de campagne reprennent le solde et respectent le plafond',()=>{
  const {v,s,b,goals}=front(3);
  v.records[3]={tries:1,best:-1,claimed:{contract:72}};
  assert.deepEqual(goals().next,{target:3,reward:90,kind:'gold'});
  s.kills=3;assert.equal(goals().pendingGold,90);
  s.kills=228;assert.equal(goals().pendingGold,360);
  assert.notEqual(goals().next?.kind,'gold');
  b.settle('loss');assert.equal(s.front.bounty,360);
});
test('Pas de cible impossible, de défi en survie ou de prime en ancien duel',()=>{
  const {s,goals}=front();
  s.breaches=91;assert.equal(goals().next,null);
  s.front.endless=true;assert.equal(goals(),null);
  s.front.endless=false;s.hordeMode=false;assert.equal(goals(),null);
});
test('Comparaison uniquement sur deux combats consécutifs de même effectif',()=>{
  const {v,b,s}=front();
  s.kills=20;b.settle('loss');assert.equal(s.result.previousKills,undefined);
  const retry=new g.Battle(v,1);retry.s.kills=25;retry.settle('loss');
  assert.equal(retry.s.result.previousKills,20);
  v.records[1].lastRun.count++;
  const changed=new g.Battle(v,1);changed.settle('loss');assert.equal(changed.s.result.previousKills,undefined);
  new g.Battle(v,1).settle('retreat');
  const next=new g.Battle(v,1);next.settle('loss');assert.equal(next.s.result.previousKills,undefined);
});
test('Les dégâts affichés correspondent à une percée simultanée avec deux protections',()=>{
  const {s,b}=front(7);
  const y=b.gate-g.gateZone;
  const mob=(k,at=y,hp=1)=>({foe:true,k,hp,y:at});
  s.army=[mob('imp'),mob('boss'),mob('brute',y-1),mob('mob',y,0),{foe:false,hp:3}];
  s.ward={hp:4,time:1};s.front.shield=6;
  const before=JSON.stringify(s);
  assert.deepEqual(g.gateStatus(s,b.gate),{friends:1,count:2,guard:10,exposed:13});
  assert.equal(JSON.stringify(s),before);
  b.absorbBreach(3);b.absorbBreach(20);assert.equal(s.hp,87);
  s.hp=2;assert.equal(g.gateStatus(s,b.gate).exposed,2);
  s.hordeMode=false;assert.equal(g.gateStatus(s,b.gate).exposed,0);
});
test('La prévision de recharge suit la météo et le bonus de charge',()=>{
  const {b,s}=front();
  assert.equal(b.chargeRate(),1/8);
  s.front.weather=2;s.perks.push('bolt');
  assert.equal(b.chargeRate(),.92/4);
});
