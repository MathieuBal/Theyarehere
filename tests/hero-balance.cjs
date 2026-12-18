'use strict';
// node tests/hero-balance.cjs [niveau] [nombre de cartes] [première graine]
const g=require('../engine.js'),assert=require('node:assert/strict');
const [n,count,first]=[7,8,1].map((x,i)=>Number(process.argv[i+2]??x));
const guided=process.argv[5]==='signal';
const presets={4:[10,2],5:[12,4,1],6:[14,6,3,1],7:[16,8,5,3,2]};
assert.ok(presets[n]&&Number.isInteger(count)&&count>0&&Number.isSafeInteger(first));
console.log('héros cartes victoires PC_perdus éliminations sorts réponses signaux interruptions secondes_gagnées');
for(const id of ['aucun','watch','iron','ash']){
 const totals=Array(8).fill(0);
 for(let seed=first;seed<first+count;seed++){
  const v=g.village();v.maxLevel=n;v.auto=true;
  presets[n].forEach((level,i)=>{v.levels[g.keys[i]]=1+3*(level-1);v.training[g.keys[i]]={hit:level-1,hp:level-1,rate:level-1}});
  if(id!=='aucun'){v.equippedHero=id;v.collection.heroes[id]=1}
  v.collection.powers.storm=1;
  const b=new g.Battle(v,n,null,seed,{grimoire:true}),s=b.s;
  for(let i=0;i<24000&&!s.result;i++){
   if(i%20===0&&b.lead){
    const signal=guided&&s.army.find(a=>a.k==='herald'&&a.special>0&&a.special<=1.5);
    const {x,y}=signal||b.lead;
    if(s.mana>=b.book.storm.cost){
     const cy=g.clamp(y-12,22,b.gate-22),cx=g.clamp(x,22,378);
     b.inscribe(g.glyphs.storm.points.map(([u,w])=>({x:cx+40*u-20,y:cy+40*w-20})));
    }
    if(signal)b.queueSwipe({x,y},{x,y});
    else b.queueSwipe({x:Math.max(0,x-32),y},{x:Math.min(400,x+32),y});
   }
   b.step();b.events.length=0;
   if(s.choice!==null)b.pick(0);
  }
  assert.ok(s.result);
  assert.equal(s.spawned,s.kills+s.breaches+s.army.filter(a=>a.foe).length);
  [Number(s.result.reason==='win'),100-s.hp,s.kills,s.powerStats.casts,s.front.magic.answers,s.tactics.signals,s.tactics.stops,s.tactics.savedTime||0].forEach((x,i)=>totals[i]+=x);
 }
 console.log(id,count,totals[0],...totals.slice(1).map(x=>(x/count).toFixed(2)));
}
