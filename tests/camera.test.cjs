const test=require('node:test'),assert=require('node:assert/strict'),{Worker}=require('node:worker_threads');
global.Siege=require('../engine.js');
const World=require('../world.js'),Stress=require('../stress.js'),Snapshot=require('../snapshot.js');
test('Vallée étendue et sélection par profondeur à toutes les orientations',()=>{
 const b=Stress.create(5000,193,false,'crowd',true);
 assert.equal(b.height,2220);assert.equal(Stress.base(5000).height,1110);
 const p=Snapshot.packer(b),s=Snapshot.read(p.write(p.allocate()));
 for(const [w,h] of [[390,480],[760,400],[320,568]])for(const y of [null,0,500,b.map.rock.y,b.height]){
   const v=World.cameraFrame(w,h,b.height,y),[start,end]=World.visibleRange(s,v);
   assert.ok(end>start);
   const count=b.s.army.filter(a=>(a.y|0)>=v.low&&(a.y|0)<=v.high).length;
   assert.equal(end-start,count);
   if(y==null)assert.equal(count,s.count);else assert.ok(count<s.count);
   if(y!=null)assert.ok(y*v.scale+v.y>=-1e-5&&y*v.scale+v.y<=h+1e-5);
 }
});
test('Worker dédié avec transfert, geste et recyclage sur vallée longue',{timeout:15000},async()=>{
 const worker=new Worker(`
 const {parentPort,workerData}=require('node:worker_threads'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
 global.self=global;global.postMessage=(m,list)=>parentPort.postMessage(m,list);
 global.importScripts=(...names)=>names.forEach(name=>vm.runInThisContext(fs.readFileSync(path.join(workerData,name.split('?')[0]),'utf8'),{filename:name}));
 importScripts('simulation-worker.js');parentPort.on('message',data=>self.onmessage({data}));`,{eval:true,workerData:require('node:path').resolve(__dirname,'..')});
 try{
 await new Promise((resolve,reject)=>{
  let old,frames=0;
  worker.on('error',reject);worker.on('message',m=>{
   try{
    if(m.type==='error')throw Error(m.message);
    const s=Snapshot.read(m);assert.equal(s.foes+m.kills+m.breaches,2000);
    if(!frames){
      const a=Snapshot.unpack(s,1500);assert.ok(a.y>1110);
      worker.postMessage({type:'swipe',a,z:a});
    }
    if(old){worker.postMessage({type:'recycle',buffer:old},[old]);assert.equal(old.byteLength,0)}
    old=s.buffer;if(++frames>=6&&m.swipeHits>0)resolve();
   }catch(e){reject(e)}
  });
  worker.postMessage({type:'start',config:{count:2000,seed:193,packed:false,grid:'crowd',longMap:true}});
 });
 }finally{await worker.terminate()}
});
