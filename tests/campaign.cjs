// Exécution hors suite rapide. Même suite de cartes pour les trois profils.
const g=require('../engine.js');
const assert=require('node:assert/strict');
const count=Number(process.argv[2]||100);
for(const mode of ['campement','trésorerie','dégâts']){
  const tries=[];
  for(let j=1;j<=count;j++){
    const v=g.village();v.auto=true;
    for(let i=1;i<=24;i++){
      if(mode==='trésorerie'){
        const t=v.vault;
        if(!t.built)g.improve(v,'built');
        else if(!t.size)g.improve(v,'size');
        else if(!t.value)g.improve(v,'value');
      }
      if(mode!=='trésorerie'||v.vault.value){
        for(let k=0;k<12;k++){
          const stat=mode==='dégâts'?'hit':['hit','rate','hp'][(v.levels.blade-1)%3];
          if(!g.build(v,'blade',stat))break;
        }
      }
      const b=new g.Battle(v,1,null,100*j+i);
      for(let f=0;f<4000&&!b.s.result;f++){b.step();b.events.length=0}
      assert.ok(b.s.result,'Combat bloqué sur la carte '+b.s.mapSeed);
      if(b.s.result.reason==='win'){tries.push(i);break}
    }
  }
  tries.sort((a,b)=>a-b);
  console.log(mode,{victoires:tries.length,total:count,
    moyenne:tries.reduce((a,b)=>a+b,0)/tries.length,maximum:tries.at(-1)});
}
