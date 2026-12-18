// node tests/strategy.cjs [niveau] [nombre de cartes] [première graine]
const g=require('../engine.js'),assert=require('node:assert/strict');
const n=Number(process.argv[2]||4),count=Number(process.argv[3]||8),first=Number(process.argv[4]||1);
// Rangs équilibrés (dégâts, PV, cadence). Au niveau 14, comparer à temps fixe
// car une expédition à 900 peut durer plusieurs centaines de secondes.
const frames=n===14?2400:24000;
const presets={1:[1],2:[3],3:[6],4:[10,2],5:[12,4,1],6:[14,6,3,1],7:[16,8,5,3,2],14:[20,15,12,10,8]};
assert.ok(presets[n]&&Number.isInteger(count)&&count>0);
console.log('niveau mode victoires défaites éliminations butin soutien sorts dégâts_magiques secondes pic_unités');
for(const mode of n>=14?[900,1200,1800,3000]:n===1?['idle','swipe']:['idle','swipe','watch','fire','storm']){
 let kills=0,win=0,loss=0,aid=0,gold=0,casts=0,damage=0,peak=0,seconds=0;
 for(let seed=first;seed<first+count;seed++){
  const v=g.village();v.maxLevel=n;v.auto=true;
  presets[n].forEach((level,i)=>{v.levels[g.keys[i]]=1+3*(level-1);v.training[g.keys[i]]={hit:level-1,hp:level-1,rate:level-1}});
  if(mode==='watch'){v.equippedHero='watch';v.collection.heroes.watch=1}
  if(g.glyphs[mode])v.collection.powers[mode]=1;
  const b=new g.Battle(v,n,null,seed,{grimoire:true,wide:mode}),s=b.s;
  for(let i=0;i<frames&&!s.result;i++){
   if(i%20===0&&typeof mode==='string'&&mode!=='idle'&&b.lead){
    const {x,y}=b.lead;
    if(b.book&&s.mana>=b.book[mode].cost){
     const cy=g.clamp(y-12,22,b.gate-22),cx=g.clamp(x,22,378);
     b.inscribe(g.glyphs[mode].points.map(([u,w])=>({x:cx+40*u-20,y:cy+40*w-20})));
    }
    b.queueSwipe({x:Math.max(0,x-32),y},{x:Math.min(400,x+32),y});
   }
   b.step();b.events.length=0;peak=Math.max(peak,s.army.length);
  }
  if(n!==14)assert.ok(s.result);assert.equal(s.spawned,s.kills+s.breaches+s.army.filter(a=>a.foe).length);
  win+=Number(s.result?.reason==='win');loss+=Number(s.result?.reason==='loss');
  kills+=s.kills;aid+=s.front.recovery||0;gold+=s.coins-(s.front.recovery||0);casts+=s.powerStats.casts;damage+=s.powerStats.damage;seconds+=s.t;
 }
 console.log(n,mode,win+'/'+count,loss+'/'+count,...[kills,gold,aid,casts,damage,seconds].map(x=>(x/count).toFixed(1)),peak);
}
