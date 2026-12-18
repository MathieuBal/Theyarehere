'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{Worker}=require('node:worker_threads');
const g=require('../engine.js'),sync=require('../campaign-sync.js');
function fixture(){
 const v=g.village();v.maxLevel=13;v.auto=false;v.equippedPower='fire';v.collection.powers.fire=1;
 const b=new g.Battle(v,13,null,193);
 for(let i=0;i<900;i++)b.invade(30+i%750);
 b.s.energy=2;b.s.skill=0;
 return b;
}
function checkpoint(s){return JSON.parse(JSON.stringify(s,(k,v)=>['ax','ay','dist','to','block','flow','flowX','gx','gy','density','contact'].includes(k)?undefined:v))}
test('Campagne : sauvegarder 900 ennemis avec geste, sort et renfort, puis reprendre sans divergence',()=>{
 const b=fixture(),u=b.s.army[100],p={x:u.x,y:u.y};
 assert.ok(sync.command(b,{type:'pack',k:'blade'}));
 assert.ok(sync.command(b,{type:'tap',a:p,z:p}));
 assert.ok(sync.command(b,{type:'cast',path:[p,{x:p.x,y:p.y+20}]}));
 b.step();assert.ok(b.s.swipeHits>0);
 const msg=structuredClone(sync.encode(b.s,new ArrayBuffer(sync.bytes(b.links.length))));
 const decoded=sync.decode(msg,[]);assert.deepEqual(checkpoint(decoded),checkpoint(b.s));
 const next=new g.Battle(structuredClone(b.v),13,checkpoint(decoded));
 for(let i=0;i<40;i++){next.step();b.step()}
 assert.deepEqual(checkpoint(next.s),checkpoint(b.s));
});
function thread(){
 return new Worker(`
 const {parentPort,workerData}=require('node:worker_threads'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
 global.self=global;global.postMessage=(m,list)=>parentPort.postMessage(m,list);
 global.importScripts=(...names)=>names.forEach(name=>vm.runInThisContext(fs.readFileSync(path.join(workerData,name.split('?')[0]),'utf8'),{filename:name}));
 importScripts('campaign-worker.js');parentPort.on('message',data=>self.onmessage({data}));`,{eval:true,workerData:require('node:path').resolve(__dirname,'..')});
}
test('Worker campagne : commandes et transferts aller-retour, mêmes états que le moteur local',{timeout:8000},async()=>{
 const b=fixture(),w=thread(),army=[];
 try{await new Promise((resolve,reject)=>{
  let frames=0,packed=false;
  w.on('error',reject);w.on('message',m=>{
   try{
    const s=sync.decode(m,army);while(b.s.t<s.t-1e-8)b.step();
    assert.deepEqual(checkpoint(s),checkpoint(b.s));packed ||= m.answers.some(a=>a.type==='pack'&&a.ok);
    w.postMessage({type:'return',buffer:m.buffer},[m.buffer]);assert.equal(m.buffer.byteLength,0);
    if(++frames===5){assert.ok(packed);resolve()}
   }catch(e){reject(e)}
  });
  w.postMessage({type:'init',s:b.s,v:b.v,rate:1});
  const pack={type:'pack',k:'blade'};w.postMessage(pack);sync.command(b,pack);
 })}finally{await w.terminate()}
});
test('Fin de partie dans le Worker : une seule récompense et résultat persistant',{timeout:8000},async()=>{
 const b=fixture(),w=thread();b.s.army=[];b.s.spawned=b.s.limit;b.s.kills=b.s.limit;
 try{
  const m=await new Promise((resolve,reject)=>{w.once('error',reject);w.once('message',resolve);w.postMessage({type:'init',s:b.s,v:b.v,rate:1})});
  b.step();assert.equal(m.state.result.reason,'win');assert.deepEqual(m.village,b.v);
  const resumed=new g.Battle(m.village,13,sync.decode(m,[]));resumed.step();resumed.settle('win');assert.deepEqual(resumed.v,b.v);
 }finally{await w.terminate()}
});
test('Bestiaire : brèche protégée et dégâts réels plafonnés aux PC disponibles',()=>{
 const b=fixture(),s=b.s;s.army=[];s.hp=5;s.ward={hp:4,time:2};
 for(const k of ['mob','brute']){
  b.add(k,0,b.gate);const a=s.army.at(-1);b.neighbors();b.move(a,g.DT,false);
 }
 assert.equal(s.report.mob.breaches,1);assert.equal(s.report.mob.loss,0);
 assert.equal(s.report.brute.loss,5);assert.equal(s.hp,0);
 b.add('imp',0,50);b.hurt(s.army.at(-1),1e8);assert.equal(s.report.imp.kills,1);
 b.settle('loss');assert.deepEqual(b.v.records[13].lastRun.report,s.report);
});
test('Grimoire dans le worker, double envoi et reprise au dernier état confirmé',{timeout:8000},async()=>{
 const v=g.village();v.maxLevel=8;v.collection.powers.repair=1;
 const b=new g.Battle(v,8,null,113,{grimoire:true}),w=thread();
 const order={type:'cast',version:1,requestId:1,spell:'repair',path:[{x:120,y:20},{x:160,y:100},{x:200,y:20}]};
 try{
  const {s,answers}=await new Promise((resolve,reject)=>{
   const answers=[];
   w.on('error',reject);w.on('message',m=>{
    const s=sync.decode(m,[]);
    answers.push(...m.answers);
    if(answers.length>=2)resolve({s,answers});
    else w.postMessage({type:'return',buffer:m.buffer},[m.buffer]);
   });
   w.postMessage({type:'init',s:b.s,v,rate:1});w.postMessage(order);w.postMessage(order);
  });
  assert.equal(answers[0].requestId,1);assert.deepEqual(answers.map(a=>a.ok),[true,false]);
  assert.equal(s.lastCast,1);assert.equal(s.powerStats.casts,1);assert.ok(s.mana>=14&&s.mana<20);
  assert.equal(b.s.mana,60);
  const local=new g.Battle(v,8,s);assert.equal(sync.command(local,order),false);
  assert.equal(local.s.powerStats.casts,1);
 }finally{await w.terminate()}
});
test('Les champs temporaires ne passent pas à une autre unité lors du recyclage',()=>{
 const b=fixture(),a=b.s.army[0],army=[],buf=new ArrayBuffer(sync.bytes(b.links.length));
 Object.assign(a,{pushX:1.75,swipedUntil:.3,haste:1.2});
 sync.decode(sync.encode(b.s,buf),army);
 assert.deepEqual(army[0],a);
 b.s.army.shift();
 sync.decode(sync.encode(b.s,buf),army);
 assert.deepEqual(army[0],b.s.army[0]);
});
