// Banc de charge hors suite rapide : 50 s de simulation, horde seule et porte
// neutralisée pour observer le plafond physique plutôt que la durée de survie.
const assert=require('node:assert/strict');
const {performance:p}=require('node:perf_hooks'),g=require('../engine.js');
for(const n of [4,7,9,13]){
  for(const mode of ['old','new']){
    const v=g.village();v.maxLevel=n;const initial=new g.Battle(v,n,null,193);
    const old=JSON.parse(JSON.stringify(initial.s));old.densityVersion=0;old.crowdCap=g.crowdCap(n,g.mapExtra(n));
    const b=mode==='old'?new g.Battle(v,n,old):initial;b.roster=[];b.s.hp=1e9;
    let peak=0;const samples=[];let start=p.now();
    for(let i=0;i<2000;i++){
      const t=p.now();b.step();samples.push(p.now()-t);
      if(b.s.choice!==null)b.pick(0);
      b.events.length=0;peak=Math.max(peak,b.s.army.length);
      assert.ok(b.s.army.length<b.links.length);
      assert.equal(b.s.kills+b.s.breaches+b.s.army.filter(a=>a.foe).length,b.s.spawned);
      if(b.s.result)break;
    }
    samples.sort((a,b)=>a-b);
    console.log(JSON.stringify({n,mode,cap:b.s.crowdCap,peak,spawned:b.s.spawned,p95:+samples[Math.floor(samples.length*.95)].toFixed(2),runtimeMs:Math.round(p.now()-start)}));
    assert.ok(peak<=b.s.crowdCap);
    if(n>=7)assert.equal(peak,b.s.crowdCap);
  }
}
