'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const gpu=require('../gpu.js'),Stress=require('../stress.js');
function mockGL(){
  const stats={draws:[],upload:0,disposed:0,lost:false};
  const noop=()=>{},gl=new Proxy({
    createShader:()=>({}),createProgram:()=>({}),createVertexArray:()=>({}),createBuffer:()=>({}),createTexture:()=>({}),
    getShaderParameter:()=>true,getProgramParameter:()=>true,getUniformLocation:()=>({}),
    getExtension:()=>({loseContext:()=>{stats.disposed++}}),
    isContextLost:()=>stats.lost,
    bufferSubData:(target,offset,data,start,length)=>{stats.start=start;stats.upload=length;stats.last=data[length-4];stats.source=data},
    drawArraysInstanced:(kind,first,vertices,count)=>stats.draws.push({vertices,count})
  },{get:(o,k)=>k in o?o[k]:typeof k==='string'&&k.toUpperCase()===k?1:noop});
  const events=new Map(),canvas={width:1,height:1,getContext:()=>gl,
    addEventListener:(k,fn)=>events.set(k,fn),removeEventListener:k=>events.delete(k)};
  return {canvas,stats,events};
}
test('Atlas et données : type, flash, mouvement et position correspondent aux sprites existants',()=>{
  const data=new Float32Array(gpu.stride);
  gpu.pack(data,0,{px:1,py:2,x:3,y:4,r:5,vx:6,vy:7,id:8,k:'boss',flash:2,swing:.25,foe:true});
  assert.deepEqual([...data],[1,2,3,4,5,6,7,8,9,1,.25,1]);
});
test('50 000 ennemis et 32 alliés envoyés dans un seul lot GPU, perte du contexte et libération',()=>{
  const {canvas,stats,events}=mockGL(),b=Stress.create(50000,193,true,'crowd');let atlasTiles=0;
  global.document={createElement:()=>({getContext:()=>({drawImage:()=>atlasTiles++})})};
  try{
    const renderer=gpu.create(canvas,()=>({}),b.links.length);
    assert.ok(renderer);assert.equal(atlasTiles,120);
    renderer.begin();for(const a of b.s.army)renderer.add(a);
    assert.equal(renderer.draw(780,900,{scale:1,x:0,y:0},.5,b.s.t),true);
    assert.equal(renderer.count,50032);
    assert.deepEqual(stats.draws,[{vertices:4,count:50032}]);
    assert.equal(stats.upload,50032*gpu.stride);
    let cancel=false;events.get('webglcontextlost')({preventDefault:()=>cancel=true});
    assert.ok(cancel);assert.equal(renderer.active,false);assert.equal(renderer.draw(780,900,{scale:1,x:0,y:0},1,0),false);
    renderer.dispose();renderer.dispose();assert.equal(stats.disposed,1);
  }finally{delete global.document}
});
test('Contexte non disponible : repli sans exception',()=>{
  assert.equal(gpu.create({getContext:()=>null},()=>{},1024),null);
});

test('Le lot Worker est soumis directement sans recompacter les objets',()=>{
  const {canvas,stats}=mockGL(),source=new Float32Array(50032*gpu.stride);
  global.document={createElement:()=>({getContext:()=>({drawImage(){}})})};
  try{
    const renderer=gpu.create(canvas,()=>({}),50500);
    renderer.usePacked(source,50032);
    assert.equal(renderer.draw(780,900,{scale:1,x:0,y:0},1,0),true);
    assert.equal(stats.source,source);assert.equal(stats.upload,50032*gpu.stride);
    assert.deepEqual(stats.draws,[{vertices:4,count:50032}]);
    renderer.dispose();
  }finally{delete global.document}
});
test('La caméra soumet uniquement la tranche visible du buffer transféré',()=>{
  const {canvas,stats}=mockGL(),source=new Float32Array(50032*gpu.stride);
  global.document={createElement:()=>({getContext:()=>({drawImage(){}})})};
  try{
    const renderer=gpu.create(canvas,()=>({}),50500);
    renderer.usePacked(source,420,12000);
    renderer.draw(780,900,{scale:1,x:0,y:0},1,0);
    assert.equal(stats.start,12000*gpu.stride);assert.equal(stats.upload,420*gpu.stride);
    assert.throws(()=>renderer.usePacked(source,100,50000));
    renderer.begin();renderer.add({k:'mob'});renderer.draw(780,900,{scale:1,x:0,y:0},1,0);
    assert.equal(stats.start,0);renderer.dispose();
  }finally{delete global.document}
});
