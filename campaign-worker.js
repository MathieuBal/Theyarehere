'use strict';
importScripts('engine.js?v=0240','campaign-sync.js?v=0240');
let b,rate=1,prev,debt=0,timer,pool=[],answers=[],finished=false;
function pump(){
  if(finished)return;
  const now=performance.now();
  debt=Math.min(.25,debt+Math.min(.12,(now-prev)/1000)*rate);prev=now;
  let steps=0;
  while(pool.length&&debt>=Siege.DT&&steps<10){
    b.step();steps++;debt-=Siege.DT;
    finished=!!b.s.result||b.s.choice!==null;
    if(finished||performance.now()-now>=14)break;
  }
  if(steps){
    const msg=CampaignSync.encode(b.s,pool.pop());
    postMessage({...msg,events:b.events.splice(0),answers:answers.splice(0),village:b.s.result?b.v:null},[msg.buffer]);
  }
  if(!finished)timer=setTimeout(pump,pool.length?Math.max(1,Math.min(15,1000*(Siege.DT-debt)/rate)):5);
}
self.onmessage=({data:m})=>{
  if(m.type==='init'){
    b=new Siege.Battle(m.v,m.s.n,m.s);rate=m.rate;
    pool=Array.from({length:2},()=>new ArrayBuffer(CampaignSync.bytes(b.links.length)));
    prev=performance.now();pump();return;
  }
  if(finished)return;
  if(m.type==='return'){pool.push(m.buffer);return}
  if(m.type==='speed'){rate=m.rate;return}
  const ok=CampaignSync.command(b,m);
  if(m.type==='pack'||m.type==='cast')answers.push(b.book&&m.type==='cast'?{type:m.type,ok,requestId:m.requestId,spell:m.spell,reason:ok?'':!b.book[m.spell]?'unknown':b.s.mana<b.book[m.spell].cost?'mana':'target'}:{type:m.type,ok});
};
