'use strict';
// Mesure à effectif imposé, sans réseau, sans rendu ni attente du worker.
const g=require('../engine.js'),sync=require('../campaign-sync.js');
for(const count of [900,1200,1800,3000]){
 const v=g.village();v.maxLevel=14;
 const b=new g.Battle(v,14,null,139,{capacity:count+100});
 for(let i=0;i<count;i++)b.invade(12+((i*137)%450));
 b.s.crowdCap=count;
 const buf=new ArrayBuffer(sync.bytes(b.links.length)),army=[];
 const results=[[],[],[]];
 for(let i=0;i<200;i++){
  const t=performance.now();b.step();const a=performance.now();
  const msg=sync.encode(b.s,buf),z=performance.now();sync.decode(msg,army);const end=performance.now();
  if(i>=40){results[0].push(a-t);results[1].push(z-a);results[2].push(end-z)}
  if(b.s.result||b.s.choice!==null)throw Error('Combat interrompu');
 }
 console.log(count,army.length,'simulation / encodage / décodage (ms médiane, p95)',results.map(r=>{r.sort((a,b)=>a-b);return [r[80],r[152]].map(n=>n.toFixed(3))}));
}
// Vérifier aussi les arrivées naturelles en campagne sans injection.
for(const seed of [139,193,101]){
 const v=g.village();v.maxLevel=14;
 const b=new g.Battle(v,14,null,seed,{wide:g.MAX_HORDE});
 let peak=0;
 for(let i=0;i<3200&&!b.s.result;i++){
  b.step();peak=Math.max(peak,b.s.army.filter(a=>a.foe).length);
  if(peak===g.MAX_HORDE)break;
 }
 console.log('Campagne niveau 14, graine',seed,'pic',peak,'temps simulé',b.s.t.toFixed(2));
 if(peak!==g.MAX_HORDE)throw Error('Plafond non atteint');
}
