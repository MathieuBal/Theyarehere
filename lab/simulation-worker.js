/* Laboratoire uniquement. Aucune sauvegarde, aucun DOM. */
'use strict';
importScripts('engine.js?v=0132','gpu.js?v=0132','stress.js?v=0132','snapshot.js?v=0132','simulation-host.js?v=0132');
let host=null,timer=null;
function shutdown(){clearTimeout(timer);timer=null;host?.close();host=null}
function pump(){
  if(!host)return;
  try{const delay=host.tick();timer=setTimeout(pump,delay)}
  catch(e){postMessage({type:'error',message:String(e?.message||e)});shutdown()}
}
self.onmessage=e=>{
  try{
    const msg=e.data;
    if(msg.type==='start'){
      shutdown();host=SimulationHost.create(msg.config,{now:()=>performance.now(),send:(m,transfer)=>postMessage(m,transfer)});
      host.start();timer=setTimeout(pump,1);
    }else if(msg.type==='recycle')host?.recycle(msg.buffer);
    else if(msg.type==='swipe')host?.swipe(msg.a,msg.z);
    else if(msg.type==='stop')shutdown();
  }catch(error){postMessage({type:'error',message:String(error?.message||error)});shutdown()}
};
