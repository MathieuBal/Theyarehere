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
test('Modèle de foule : conservation du comptage, du calcul des cibles et des PV à 25 000',()=>{
  const b=Stress.create(25000,193,true,'crowd');
  assert.equal(b.s.army.filter(a=>a.foe).length,25000);
  assert.ok(b.crowdGrid);
  for(let i=0;i<6;i++)b.step();
  assert.equal(b.s.kills+b.s.breaches+b.s.army.filter(a=>a.foe).length,b.s.spawned);
  assert.ok(b.s.army.every(a=>Number.isFinite(a.x)&&Number.isFinite(a.y)&&Number.isFinite(a.hp)));
  const normal=new g.Battle(g.village(),1,null,193);
  assert.equal(normal.crowdGrid,false);
});
test('Le modèle expérimental préserve les collisions et la cible adverse en zone peu peuplée',()=>{
  const v=g.village(),a=new g.Battle(v,1,null,193),b=new g.Battle(v,1,null,193,{crowdGrid:true});
  for(const z of [a,b]){
    z.add('mob',0,100);z.add('mob',0,100);z.add('blade',0,100);
    z.s.army.forEach((unit,i)=>Object.assign(unit,{x:200+i*5,y:100+i*2,px:200+i*5,py:100+i*2}));
    z.neighbors();
  }
  for(let i=0;i<3;i++){
    const x=a.s.army[i],y=b.s.army[i];
    assert.equal(x.to,y.to);
    for(const k of ['ax','ay','block','density','flow','flowX','gx','gy','dist']){
      if(x[k]!==y[k])assert.ok(Math.abs(x[k]-y[k])<1e-8,k);
    }
  }
});
test('Intégration des couches GPU : toutes les unités, repli 2D et destruction des couches',()=>{
  let drawings=0,submitted=0,fail=false,disposed=0;
  const parent={children:[],insertBefore(c,next){const i=this.children.indexOf(next);if(i<0)this.children.push(c);else this.children.splice(i,0,c);c.parentNode=this}};
  const make=()=>{
    const c={width:400,height:600,clientWidth:400,clientHeight:600,style:{},setAttribute(){},addEventListener(){},removeEventListener(){},
      remove(){if(this.parentNode){const i=this.parentNode.children.indexOf(this);if(i>=0)this.parentNode.children.splice(i,1);this.parentNode=null}},
      get nextSibling(){return this.parentNode?.children[this.parentNode.children.indexOf(this)+1]||null}};
    const noop=()=>{},gradient=()=>({addColorStop:noop});
    const ctx=new Proxy({canvas:c,createRadialGradient:gradient,createLinearGradient:gradient,
      drawImage:(src)=>{if(src.width===40&&src.height===40)drawings++}},{get:(o,k)=>k in o?o[k]:noop});
    c.getContext=()=>ctx;return c;
  };
  global.document={createElement:()=>make()};
  global.HordeGPU={create:()=>({active:true,get count(){return submitted},begin(){submitted=0},add(){submitted++},draw(){return !fail},dispose(){disposed++}})};
  try{
    const c=make();parent.insertBefore(c,null);const b=Stress.create(900),view=World.battlefield(c,b);
    assert.equal(parent.children.length,3);assert.equal(view.backend,'WebGL 2');
    drawings=0;view.paint(1);assert.equal(submitted,b.s.army.length);assert.equal(drawings,0);
    fail=true;view.paint(1);
    assert.equal(view.backend,'Canvas 2D');assert.equal(parent.children.length,1);assert.equal(drawings,b.s.army.length);
    view.dispose();view.dispose();assert.equal(disposed,1);
  }finally{delete global.HordeGPU;delete global.document}
});
