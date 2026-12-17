'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const g=require('../engine.js'),Stress=require('../stress.js');
global.Siege=g;
const World=require('../world.js');
test('Capacité laboratoire indépendante du plafond de la campagne',()=>{
  const v=g.village();v.maxLevel=13;
  const normal=new g.Battle(v,13,null,193);
  assert.equal(normal.links.length,1024);assert.equal(normal.s.crowdCap,900);
  const bench=Stress.create(2000);
  assert.equal(bench.s.army.filter(a=>a.foe).length,2000);
  assert.ok(bench.links.length>bench.s.army.length);
  assert.equal(bench.s.spawned,2000);
  assert.equal(normal.s.army.length,0);
  for(let i=0;i<12;i++){
    bench.step();
    assert.equal(bench.s.kills+bench.s.breaches+bench.s.army.filter(a=>a.foe).length,bench.s.spawned);
  }
});
test('Grille fine : mêmes interactions physiques à précision flottante près',()=>{
  const coarse=Stress.create(900,193,false,false),fine=Stress.create(900,193,false,true);
  coarse.neighbors();fine.neighbors();
  for(let i=0;i<coarse.s.army.length;i++){
    const a=coarse.s.army[i],b=fine.s.army[i];
    for(const k of ['ax','ay','block','density','flow','flowX','gx','gy','dist']){
      if(a[k]===b[k])continue;
      assert.ok(Math.abs(a[k]-b[k])<1e-8,k+' '+a[k]+' '+b[k]);
    }
    assert.equal(a.to,b.to);
  }
});
test('Qualité adaptative : baisse graduelle, remonte après stabilité, ignore pauses',()=>{
  const q=World.qualityController();assert.equal(q.scale,2);
  for(let i=0;i<20;i++)q.sample(30);
  assert.equal(q.scale,2);
  for(let i=0;i<4;i++)q.sample(30);
  assert.equal(q.scale,1.5);
  for(let i=0;i<48;i++)q.sample(34);
  assert.equal(q.scale,.75);
  for(let i=0;i<100;i++)q.sample(1000);
  assert.equal(q.scale,.75);
  for(let i=0;i<720;i++)q.sample(16.6);
  assert.equal(q.scale,2);
});
test('Le rendu dégradé soumet encore chaque sprite, sans supprimer des ennemis',()=>{
  let drawings=0;
  const canvas=()=>{
    const c={width:400,height:600,clientWidth:400,clientHeight:600};
    const noop=()=>{},gradient=()=>({addColorStop:noop});
    const ctx=new Proxy({canvas:c,createRadialGradient:gradient,createLinearGradient:gradient,
      drawImage:(src)=>{if(src.width===40&&src.height===40)drawings++}},{
      get:(o,k)=>k in o?o[k]:noop
    });
    c.getContext=()=>ctx;
    return c;
  };
  global.document={createElement:()=>canvas()};
  try{
    const b=Stress.create(2000),view=World.battlefield(canvas(),b);
    for(let i=0;i<72;i++)view.quality.sample(40);
    assert.equal(view.quality.scale,.75);
    drawings=0;view.paint(1);
    assert.equal(drawings,b.s.army.length);
  }finally{delete global.document}
});
