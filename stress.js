/* Banc de charge déterministe. Aucun accès aux sauvegardes ni à l'économie réelle. */
'use strict';
const Stress=(()=>{
  const g=typeof module!=='undefined'?require('./engine.js'):Siege;
  const levels=[500,900,1500,2000,3000,5000,7500,10000,15000,25000,50000];
  function base(count,seed=193,grid=true,longMap=false){
    if(!levels.includes(count))throw new RangeError('Effectif de test inconnu');
    const v=g.village();v.maxLevel=13;
    const battle=new g.Battle(v,13,null,seed,{capacity:count+256,longMap,fineGrid:grid===true||grid==='fine',crowdGrid:grid==='crowd'});
    const s=battle.s;
    battle.limit=s.limit=Math.max(battle.limit,count+1000);
    s.hp=1e9;s.next=1e9;s.crowdCap=count;s.perks=['rush','fury'];
    battle.roster=[];
    return battle;
  }
  function create(count,seed=193,packed=false,grid=true,longMap=false){
    const battle=base(count,seed,grid,longMap),v=battle.v,s=battle.s,rand=g.rng(seed);
    const min=packed?battle.map.throat-180:8,max=packed?battle.map.throat+80:battle.gate-60;
    // Chaque créature est une vraie entité, sur le terrain, avec ses collisions et ses PV.
    for(let i=0;i<count;i++){
      const branch=i%battle.map.count,y=min+(max-min)*rand();
      battle.invade(y);
      const a=s.army.at(-1),row=battle.map.branches[branch][Math.round(y)];
      a.branch=branch;a.x=a.px=row.x+(rand()*2-1)*(row.r-a.r-1);
    }
    v.levels.blade=1;battle.spec.blade=g.stats('blade',v);
    for(let i=0;i<32;i++)battle.add('blade',i%battle.map.count,battle.gate-18-i%7*4);
    return battle;
  }
  function percentile(samples,q){if(!samples.length)return 0;const a=[...samples].sort((a,b)=>a-b);return a[Math.min(a.length-1,Math.floor(q*a.length))]}
  const summary=samples=>({median:percentile(samples,.5),p95:percentile(samples,.95)});
  return {levels,base,create,summary,percentile};
})();
if(typeof module!=='undefined')module.exports=Stress;
