'use strict';
(()=>{
  const $=id=>document.getElementById(id),canvas=$('canvas'),duration=12000;
  let run=null,pointer=null,lastPoint=null;
  const display=(id,value)=>{$(id).textContent=value};
  const ms=n=>n.toFixed(1)+' ms';
  function metrics(r,elapsed){
    const len=r.frames.length;
    const avg=len?r.frames.reduce((a,b)=>a+b,0)/len:0;
    display('alive',r.battle.s.army.filter(a=>a.foe).length.toLocaleString('fr-FR'));
    display('fps',avg?(1000/avg).toFixed(1):'—');
    display('sim',r.sim.length?ms(Stress.percentile(r.sim,.95)):'—');
    display('render',r.paint.length?ms(Stress.percentile(r.paint,.95)):'—');
    display('rate',elapsed>0?(100*r.steps*Siege.DT*1000/elapsed).toFixed(0)+' %':'—');
    display('quality','×'+r.view.quality.scale);
  }
  function finish(r,reason){
    if(run!==r||!r.running)return;
    r.running=false;
    metrics(r,Math.max(1,r.last-r.start));display('status',reason);
    $('start').disabled=false;$('stop').disabled=true;
    for(const id of ['count','formation','grid'])$(id).disabled=false;
    pointer=null;lastPoint=null;r.battle.clearSwipe();
  }
  function frame(t){
    const r=run;
    if(!r?.running)return;
    if(!r.start){r.start=r.last=t;requestAnimationFrame(frame);return}
    const dt=t-r.last;r.last=t;
    if(dt>0)r.frames.push(dt);
    r.view.quality.sample(dt);
    r.acc=Math.min(.25,r.acc+Math.min(dt/1000,.12));
    const deadline=performance.now()+9;
    while(r.acc>=Siege.DT){
      const a=performance.now();r.battle.step();r.sim.push(performance.now()-a);
      r.acc-=Siege.DT;r.steps++;
      if(performance.now()>=deadline)break;
    }
    r.view.consume(r.battle.events);r.battle.events.length=0;
    const before=performance.now();r.view.paint(Siege.clamp(r.acc/Siege.DT,0,1));r.paint.push(performance.now()-before);
    const elapsed=t-r.start;
    if(t-r.update>350){metrics(r,elapsed);display('status',Math.min(12,Math.floor(elapsed/1000))+' / 12 s');r.update=t}
    if(elapsed>=duration){finish(r,'Test terminé · '+r.count.toLocaleString('fr-FR')+' au départ');return}
    requestAnimationFrame(frame);
  }
  $('controls').addEventListener('submit',e=>{
    e.preventDefault();if(run?.running)return;
    try{
      const count=Number($('count').value),battle=Stress.create(count,193,$('formation').value==='packed',$('grid').value==='fine');
      const view=World.battlefield(canvas,battle);
      run={battle,view,count,running:true,start:0,last:0,update:0,frames:[],sim:[],paint:[],acc:0,steps:0};
      for(const id of ['count','formation','grid','start'])$(id).disabled=true;
      $('stop').disabled=false;display('status','Préparation…');view.paint(1);metrics(run,0);requestAnimationFrame(frame);
    }catch(error){display('status','Test impossible : '+error.message);if(run?.running)finish(run,'Test interrompu');}
  });
  $('stop').addEventListener('click',()=>{if(run)finish(run,'Test arrêté')});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&run?.running)finish(run,'Test interrompu · onglet masqué')});
  function swipe(e,first){
    if(!run?.running)return;const p=run.view.point(e.clientX,e.clientY),a=first?p:lastPoint;
    if(!a)return;
    if(run.battle.queueSwipe(a,p))run.view.trace(a,p,'#8bd8ff');
    lastPoint=p;
  }
  canvas.addEventListener('pointerdown',e=>{if(pointer!==null||!run?.running)return;pointer=e.pointerId;canvas.setPointerCapture(pointer);swipe(e,true)});
  canvas.addEventListener('pointermove',e=>{if(e.pointerId===pointer)swipe(e,false)});
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{if(e.pointerId===pointer){pointer=null;lastPoint=null}});
})();
