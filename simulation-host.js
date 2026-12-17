/* Boucle de simulation indépendante du rendu. Horloge et envoi injectables pour les tests. */
'use strict';
const SimulationHost=(()=>{
  const g=typeof module!=='undefined'?require('./engine.js'):Siege;
  const stress=typeof module!=='undefined'?require('./stress.js'):Stress;
  const snapshots=typeof module!=='undefined'?require('./snapshot.js'):CrowdSnapshot;
  function create(config,io){
    const b=stress.create(config.count,config.seed,config.packed,config.grid,config.longMap);
    const packer=snapshots.packer(b),pool=[packer.allocate(),packer.allocate()];
    const samples=[],pending=[];let last=0,debt=0,steps=0,missed=0,started=false,closed=false;
    const important=e=>['arc','bolt','swipeHit','waveHit','fireHit','breach','boss'].includes(e.type);
    function drain(){
      for(const event of b.events){
        if(pending.length<240)pending.push(event);
        else if(important(event)){const i=pending.findIndex(e=>!important(e));if(i>=0)pending[i]=event}
      }
      b.events.length=0;
    }
    function send(){
      if(!pool.length){missed++;return false}
      const msg=packer.write(pool.pop());
      io.send({type:'snapshot',...msg,t:b.s.t,steps,missed,p95:stress.percentile(samples,.95),
        events:pending.splice(0),kills:b.s.kills,breaches:b.s.breaches,swipeHits:b.s.swipeHits},[msg.buffer]);
      return true;
    }
    const api={
      start(){if(started||closed)return;started=true;last=io.now();send()},
      tick(){
        if(!started||closed)return 25;
        const now=io.now(),elapsed=Math.max(0,Math.min(.12,(now-last)/1000));last=now;
        debt=Math.min(.25,debt+elapsed);let done=0;
        while(debt+1e-9>=g.DT&&done<4&&!b.s.result){
          const begin=io.now();b.step();samples.push(Math.max(0,io.now()-begin));if(samples.length>120)samples.shift();
          debt=Math.max(0,debt-g.DT);steps++;done++;drain();
          // Le worker peut utiliser davantage de CPU que le thread d'interface,
          // mais laisse des créneaux au traitement des messages tactiles/recyclage.
          if(io.now()-now>=18)break;
        }
        if(done)send();
        return Math.max(1,Math.min(12,Math.ceil((g.DT-debt)*1000)));
      },
      recycle(buffer){if(!closed&&buffer instanceof ArrayBuffer&&buffer.byteLength===snapshots.bytes(packer.capacity)&&pool.length<2&&!pool.includes(buffer))pool.push(buffer)},
      swipe(a,z){return !closed&&b.queueSwipe(a,z)},
      close(){closed=true;pool.length=0;pending.length=0;b.clearSwipe()},
      get metrics(){return {steps,missed,available:pool.length,spawned:b.s.spawned,kills:b.s.kills,breaches:b.s.breaches,alive:b.s.army.filter(a=>a.foe).length,swipeHits:b.s.swipeHits}}
    };
    return api;
  }
  return {create};
})();
if(typeof module!=='undefined')module.exports=SimulationHost;
