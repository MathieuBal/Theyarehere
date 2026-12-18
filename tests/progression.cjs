'use strict';
// node tests/progression.cjs [graine] [dernier niveau] [auto|actif|épargne] [essais par niveau] [sans-primes]
const assert=require('node:assert/strict'),g=require('../engine.js');
const seed=Number(process.argv[2]||1),last=Number(process.argv[3]||7),mode=process.argv[4]||'actif',cap=Number(process.argv[5]||40);
assert.ok([seed,last,cap].every(n=>Number.isSafeInteger(n)&&n>0)&&['auto','actif','épargne'].includes(mode));
const v=g.village(),random=g.rng(seed);
v.auto=true;
function shop(){
 while(v.gems>=g.drawCost&&v.maxLevel>=g.gate){
  const card=g.openChest(v,random);assert.ok(card);
  if(card.kind==='heroes')while(g.fuse(v,card.kind,card.key)){}
 }
 g.learn(v);
 if(mode==='épargne'&&v.maxLevel>=2){
  if(!v.vault.built)g.improve(v,'built');
  for(const key of ['chance','value'])if(v.vault[key]<v.maxLevel-1)g.improve(v,key);
 }
 // Économiser pour la prochaine unité, puis investir dans les rangs les moins chers.
 const keys=g.keys.slice(0,v.maxLevel);
 for(const k of keys)if(!v.levels[k]&&!g.build(v,k))return;
 for(;;){
  const [k,stat]=keys.flatMap(k=>['hit','rate','hp'].map(stat=>[k,stat,g.quote(v,k,stat)])).sort((a,b)=>a[2]-b[2])[0];
  if(!g.build(v,k,stat))return;
 }
}
function play(b){
 const s=b.s;
 for(let i=0;i<120000&&!s.result;i++){
  if(mode!=='auto'&&i%20===0&&b.lead){
   const signal=s.army.find(a=>a.k==='herald'&&a.special>0&&a.special<=1.5);
   const {x,y}=signal||b.lead;
   for(const k of g.learned(v)){
    if(s.mana<b.book[k].cost||k==='repair'&&s.hp>90)continue;
    const cx=g.clamp(x,22,378),cy=g.clamp(y-12,22,b.gate-22);
    if(b.inscribe(g.glyphs[k].points.map(([u,w])=>({x:cx+40*u-20,y:cy+40*w-20}))))break;
   }
   if(signal)b.queueSwipe({x,y},{x,y});
   else b.queueSwipe({x:Math.max(0,x-32),y},{x:Math.min(400,x+32),y});
  }
  b.step();b.events.length=0;
 }
 assert.ok(s.result);
 assert.equal(s.spawned,s.kills+s.breaches+s.army.filter(a=>a.foe).length);
}
for(let n=1;n<=last;n++){
 for(let attempt=1;attempt<=cap;attempt++){
  shop();
  const gold=v.gold,b=new g.Battle(v,n,null,seed*100000+n*1000+attempt,{grimoire:true}),s=b.s;
  if(process.argv[6]==='sans-primes')delete s.front.contract;
  play(b);
  assert.equal(v.gold,gold+s.coins);
  console.log(JSON.stringify({seed,mode,n,attempt,win:s.result.reason==='win',kills:s.kills,total:b.limit,pc:s.hp,seconds:Math.round(s.t),income:s.coins,bounty:s.front.bounty||0,gold:v.gold,gems:v.gems,levels:v.levels,hero:v.equippedHero,book:g.learned(v),casts:s.powerStats.casts}));
  if(v.maxLevel>n)break;
 }
 if(v.maxLevel===n)break;
}
