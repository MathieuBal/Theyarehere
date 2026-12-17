'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const Stress=require('../stress.js'),Snapshot=require('../snapshot.js'),Host=require('../simulation-host.js');
test('Instantané ordonné, complet et réutilisable en lot GPU',()=>{
  const b=Stress.create(900,193,false,'fine'),packer=Snapshot.packer(b);
  const a=Snapshot.read(packer.write(packer.allocate()));
  assert.equal(a.count,932);assert.equal(a.foes,900);assert.equal(a.buffer.byteLength,Snapshot.bytes(packer.capacity));
  const ids=new Set(),orig=new Map(b.s.army.map(unit=>[unit.id,unit]));let previous=-Infinity;
  for(let i=0;i<a.count;i++){
    const u=Snapshot.unpack(a,i),v=orig.get(u.id);
    assert.ok(Math.floor(u.y)>=previous);previous=Math.floor(u.y);ids.add(u.id);
    assert.equal(u.k,v.k);assert.equal(u.foe,v.foe);assert.ok(Math.abs(u.x-v.x)<.001);assert.ok(Math.abs(u.hp-v.hp)<.01);
  }
  assert.equal(ids.size,932);assert.throws(()=>Snapshot.read({buffer:new ArrayBuffer(1),capacity:932,count:932,foes:900}));
});
test('Deux buffers transférés, recyclage, conservation, geste et arrêt',()=>{
  let t=0;const messages=[];
  const h=Host.create({count:900,seed:193,packed:false,grid:'fine'},{
    now:()=>t,send:(m,transfer)=>{assert.deepEqual(transfer,[m.buffer]);messages.push(structuredClone(m,{transfer}));assert.equal(m.buffer.byteLength,0)}
  });
  h.start();assert.equal(messages.length,1);
  const first=Snapshot.read(messages[0]);let target;
  for(let i=0;i<first.count;i++){const u=Snapshot.unpack(first,i);if(u.foe&&u.y>20){target=u;break}}
  assert.ok(h.swipe({x:target.x,y:target.y},{x:target.x,y:target.y}));
  t+=25;h.tick();assert.equal(messages.length,2);assert.ok(h.metrics.swipeHits>0);
  for(let i=0;i<5;i++){t+=25;h.tick()}
  assert.equal(messages.length,2);assert.equal(h.metrics.steps,6);assert.equal(h.metrics.missed,5);
  const returned=structuredClone(first.buffer,{transfer:[first.buffer]});assert.equal(first.buffer.byteLength,0);
  h.recycle(returned);t+=25;h.tick();assert.equal(messages.length,3);
  assert.equal(h.metrics.kills+h.metrics.breaches+h.metrics.alive,h.metrics.spawned);
  h.close();t+=100;h.tick();assert.equal(h.metrics.steps,7);
});
test('50 000 ennemis réels dans un instantané transférable',()=>{
  let t=0,latest;
  const h=Host.create({count:50000,seed:193,packed:true,grid:'crowd'},{
    now:()=>t,send:(m,transfer)=>{latest=structuredClone(m,{transfer})}
  });
  h.start();assert.equal(latest.count,50032);assert.equal(latest.foes,50000);
  assert.equal(latest.buffer.byteLength,Snapshot.bytes(latest.capacity));
  t+=25;h.tick();assert.equal(h.metrics.steps,1);
  assert.equal(h.metrics.kills+h.metrics.breaches+h.metrics.alive,h.metrics.spawned);h.close();
});
