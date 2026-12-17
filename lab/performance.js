'use strict';
(()=>{
  const $=id=>document.getElementById(id),canvas=$('canvas'),duration=12000;
  let run=null,pointer=null,lastPoint=null;
  const controls=['count','formation','grid','renderer','workload','thread','terrain'];
  const display=(id,value)=>{$(id).textContent=value};
  const ms=n=>n.toFixed(1)+' ms';
  function metrics(r,elapsed){
    const len=r.frames.length,avg=len?r.frames.reduce((a,b)=>a+b,0)/len:0;
    display('alive',(r.battle.renderSnapshot?.foes??r.battle.s.army.filter(a=>a.foe).length).toLocaleString('fr-FR'));
    display('fps',avg?(1000/avg).toFixed(1):'—');
    display('sim',r.thread==='worker'?(r.workerStats?.steps?ms(r.workerStats.p95):'—'):r.sim.length?ms(Stress.percentile(r.sim,.95)):'—');
    display('render',r.paint.length?ms(Stress.percentile(r.paint,.95)):'—');
    display('rate',r.workload==='render'?'—':elapsed>0?(100*Math.max(0,r.steps-(r.baseSteps||0))*Siege.DT*1000/elapsed).toFixed(0)+' %':'—');
    display('quality','×'+r.view.quality.scale);
    display('backend',r.view.backend);display('sprites',r.view.spriteCount.toLocaleString('fr-FR'));
    display('activeThread',r.workload==='render'?'Rendu seul':r.thread==='worker'?'Worker':r.fallback?'Principal (repli)':'Principal');
    display('missed',r.thread==='worker'?String(r.workerStats?.missed||0):'—');
  }
  let mode='all';
  function applyCamera(r){
    const b=r.battle,y=mode==='all'?null:mode==='entry'?0:mode==='rock'?b.map.rock.y:mode==='gate'?b.height:b.height*Number($('position').value)/1000;
    if(y!=null)$('position').value=Math.round(y*1000/b.height);
    r.view.setFocus(y);pointer=null;lastPoint=null;
  }
  function changeView(next){
    mode=next;$('pan').hidden=mode==='all';
    for(const button of document.querySelectorAll('[data-view]'))button.setAttribute('aria-pressed',String(button.dataset.view===mode));
    if(run){applyCamera(run);run.view.paint(1);metrics(run,run.last-run.start)}
  }
  $('camera').onclick=e=>{if(e.target.dataset.view)changeView(e.target.dataset.view)};
  $('position').oninput=()=>changeView('manual');
  function stopWorker(r){if(r.worker){r.worker.terminate();r.worker=null}}
  function finish(r,reason){
    if(run!==r||!r.running)return;
    r.running=false;stopWorker(r);
    metrics(r,Math.max(1,r.last-r.start));display('status',reason);
    $('start').disabled=false;$('stop').disabled=true;
    for(const id of controls)$(id).disabled=false;
    pointer=null;lastPoint=null;r.battle.clearSwipe();
  }
  function localFallback(r,reason){
    if(!r.running||run!==r)return;
    // Un échec après le départ ne mélange jamais deux simulations différentes.
    if(r.battle.renderSnapshot){finish(r,'Worker interrompu · relance en mode principal');return}
    stopWorker(r);r.view.dispose();r.thread='main';r.fallback=true;
    r.battle=Stress.create(r.count,r.config.seed,r.config.packed,r.config.grid,r.config.longMap);
    r.view=World.battlefield(canvas,r.battle,{renderer:r.renderer});
    applyCamera(r);r.view.paint(1);display('status','Repli principal · '+reason);metrics(r,0);
  }
  function connect(r){
    try{
      const worker=new Worker('simulation-worker.js?v=0132');r.worker=worker;
      worker.onmessage=e=>{
        if(run!==r||!r.running||r.worker!==worker)return;
        const m=e.data;
        if(m.type==='error'){localFallback(r,m.message);return}
        if(m.type!=='snapshot')return;
        try{
          const next=CrowdSnapshot.read(m);
          if(next.capacity!==r.battle.links.length)throw Error('Capacité Worker incohérente');
          const old=r.battle.renderSnapshot;
          r.battle.renderSnapshot=next;r.battle.s.t=m.t;r.steps=m.steps;
          r.workerStats={steps:m.steps,p95:m.p95,missed:m.missed};r.lastSnapshot=performance.now();
          r.view.consume(m.events||[]);
          // Une seule image est retenue par le thread UI. L'ancienne mémoire est
          // rendue au worker après remplacement ; pas de copie et pas de file infinie.
          if(old)worker.postMessage({type:'recycle',buffer:old.buffer},[old.buffer]);
        }catch(error){localFallback(r,error.message)}
      };
      worker.onerror=e=>{e.preventDefault();localFallback(r,'Worker indisponible')};
      worker.onmessageerror=()=>localFallback(r,'Instantané illisible');
      worker.postMessage({type:'start',config:r.config});
    }catch(error){localFallback(r,error.message)}
  }
  function schedule(r){requestAnimationFrame(t=>frame(r,t))}
  function frame(r,t){
    if(run!==r||!r.running)return;
    if(r.thread==='worker'&&!r.battle.renderSnapshot){
      if(performance.now()-r.createdAt>10000)localFallback(r,'Démarrage trop long');
      if(r.running)schedule(r);return;
    }
    if(!r.start){r.start=r.last=t;r.baseSteps=r.steps;schedule(r);return}
    const dt=t-r.last;r.last=t;
    if(dt>0)r.frames.push(dt);
    r.view.quality.sample(dt);
    let alpha=1;
    if(r.thread==='worker'){
      // Aucun pas de physique sur le thread principal.
      alpha=Siege.clamp((performance.now()-r.lastSnapshot)/(Siege.DT*1000),0,1);
    }else{
      if(r.workload==='render'){r.battle.s.t+=dt/1000;r.acc=0}
      else r.acc=Math.min(.25,r.acc+Math.min(dt/1000,.12));
      const deadline=performance.now()+9;
      while(r.acc>=Siege.DT){
        const a=performance.now();r.battle.step();r.sim.push(performance.now()-a);
        r.acc-=Siege.DT;r.steps++;
        if(performance.now()>=deadline)break;
      }
      r.view.consume(r.battle.events);r.battle.events.length=0;
      alpha=r.workload==='render'?1:Siege.clamp(r.acc/Siege.DT,0,1);
    }
    const before=performance.now();r.view.paint(alpha);r.paint.push(performance.now()-before);
    const elapsed=t-r.start;
    if(t-r.update>350){metrics(r,elapsed);display('status',Math.min(12,Math.floor(elapsed/1000))+' / 12 s');r.update=t}
    if(elapsed>=duration){finish(r,'Test terminé · '+r.count.toLocaleString('fr-FR')+' au départ');return}
    schedule(r);
  }
  $('controls').addEventListener('submit',e=>{
    e.preventDefault();if(run?.running)return;
    try{
      run?.view.dispose();
      const count=Number($('count').value),workload=$('workload').value;
      if(count>10000&&workload==='full')$('grid').value='crowd';
      const config={count,seed:193,longMap:$('terrain').value==='long',packed:$('formation').value==='packed',grid:$('grid').value};
      const thread=workload==='full'&&$('thread').value==='worker'?'worker':'main',renderer=$('renderer').value;
      const battle=thread==='worker'?Stress.base(count,config.seed,config.grid,config.longMap):Stress.create(count,config.seed,config.packed,config.grid,config.longMap);
      const view=World.battlefield(canvas,battle,{renderer});
      const r=run={battle,view,count,config,renderer,thread,workload,running:true,start:0,last:0,update:0,frames:[],sim:[],paint:[],acc:0,steps:0,createdAt:performance.now()};
      for(const id of [...controls,'start'])$(id).disabled=true;
      $('stop').disabled=false;display('status','Préparation…');applyCamera(r);view.paint(1);metrics(r,0);
      if(thread==='worker')connect(r);
      schedule(r);
    }catch(error){if(run?.running)finish(run,'Test interrompu : '+error.message);else display('status','Test impossible : '+error.message)}
  });
  $('stop').addEventListener('click',()=>{if(run)finish(run,'Test arrêté')});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&run?.running)finish(run,'Test interrompu · onglet masqué')});
  function swipe(e,first){
    const r=run;if(!r?.running||r.workload==='render')return;
    const p=r.view.point(e.clientX,e.clientY),a=first?p:lastPoint;
    if(!a)return;
    let accepted=false;
    if(r.thread==='worker'){
      const valid=q=>Number.isFinite(q.x)&&Number.isFinite(q.y)&&q.x>=0&&q.x<=Siege.W&&q.y>=0&&q.y<=r.battle.height;
      if(r.worker&&valid(a)&&valid(p)){r.worker.postMessage({type:'swipe',a,z:p});accepted=true}
    }else accepted=r.battle.queueSwipe(a,p);
    if(accepted)r.view.trace(a,p,'#8bd8ff');
    lastPoint=p;
  }
  canvas.addEventListener('pointerdown',e=>{if(pointer!==null||!run?.running||run.workload==='render')return;pointer=e.pointerId;canvas.setPointerCapture(pointer);swipe(e,true)});
  canvas.addEventListener('pointermove',e=>{if(e.pointerId===pointer)swipe(e,false)});
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{if(e.pointerId===pointer){pointer=null;lastPoint=null}});
})();
