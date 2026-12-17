// Comparaison déterministe, gestes idéalisés toutes les 0,2 s.
const g=require('../engine.js');
for(const strategy of ['military-idle','military-active','gesture-active','mixed-active','gesture-alone']) {
 let totals=[];
 for(let seed of [101,201,301,401,501,601]) {
 const v=g.village();v.auto=strategy!=='gesture-alone';let win=0,kills=0;
 for(let attempt=1;attempt<=5;attempt++){
  if(strategy==='gesture-active'){
   if(!v.gesture.built)g.improveGesture(v,'built');
   while(v.gesture.built&&g.improveGesture(v,['impact','tempo','width'][(v.gesture.impact+v.gesture.tempo+v.gesture.width)%3])){}
  }else if(strategy==='mixed-active'){
   if(!v.gesture.built)g.improveGesture(v,'built');else if(v.gesture.impact<=g.ranks(v,'blade').hit)g.improveGesture(v,'impact');
   while(g.build(v,'blade',['hit','rate','hp'][(v.levels.blade-1)%3])){}
  }else if(strategy!=='gesture-alone')while(g.build(v,'blade',['hit','rate','hp'][(v.levels.blade-1)%3])){}
  const b=new g.Battle(v,1,null,seed+attempt-1);
  if(strategy==='gesture-alone'){b.roster=[];b.spec={}}
  for(let i=0;i<12000&&!b.s.result;i++){
   if(strategy!=='military-idle'&&i%8===0){
    const target=b.s.army.filter(a=>a.foe&&a.hp>0&&a.y>=0&&a.y<=b.gate&&(a.swipedUntil||0)<=b.s.t).sort((a,z)=>z.y-a.y)[0];
    if(target)b.queueSwipe({x:Math.max(0,target.x-30),y:target.y},{x:Math.min(400,target.x+30),y:target.y});
   }
   b.step();b.events.length=0;if(b.s.choice!==null)b.pick(0);
  }
  kills=b.s.kills;
  if(b.s.result?.reason==='win'){win=attempt;break}
 }
 totals.push({seed,win,kills});
 }
 console.log(strategy,JSON.stringify(totals));
}
