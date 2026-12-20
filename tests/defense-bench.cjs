// node tests/defense-bench.cjs · mêmes cartes par numéro de tentative.
const g=require('../engine.js');
for(const first of ['rush','armor'])for(const second of ['fury','bolt']){
  for(const policy of ['rate','hit','hp','balanced']){
    const wins=[];
    for(let seed=1;seed<=20;seed++){
      const v=g.village();
      v.auto=true;
      v.defense={unit:'blade',picks:[first,second]};
      for(let j=0;j<6;j++){
        const b=new g.Battle(v,1,null,seed+100*j,{grimoire:true});
        for(let i=0;i<6000&&!b.s.result;i++){b.step();b.events.length=0}
        if(!b.s.result)throw Error('Combat inachevé '+seed+' / '+j);
        if(b.s.result.reason==='win'){wins.push(j+1);break}
        while(true){
          const stat=policy==='balanced'?['rate','hp','hit'].sort((a,b)=>g.quote(v,'blade',a)-g.quote(v,'blade',b))[0]:policy;
          if(!g.build(v,'blade',stat))break;
        }
      }
    }
    console.log(first,second,policy,wins.length+'/20',wins.length?wins.reduce((a,b)=>a+b)/wins.length:'—');
  }
}
