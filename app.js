'use strict';
const $=id=>document.getElementById(id);
const {Battle,DT,troops,keys,heroes,powers,choices,place,stats,quote,tier,clamp}=Siege;
const STORE='theyarehere-valbrume-v2';
const legacy='theyarehere-village-v1';
const fmt=n=>n.toLocaleString('fr-FR');
const rate=n=>n.toFixed(2).replace('.',',');
const heading=(name,detail)=>'<div class="heading"><h3>'+name+'</h3><span>'+detail+'</span></div>';
const art=k=>'<div class="art">'+icon(k)+'</div>';
const currency=(n,id='gold')=>'<span class="line">'+icon(id)+fmt(n)+'</span>';
const set=(el,value)=>{if(el.textContent!==value)el.textContent=value};
const bar=(id,p)=>$(id).style.transform='scaleX('+clamp(p,0,1)+')';
let v=Siege.village(),battle=null,view=null,paused=false,speed=1,tab='village',message='',audio,toastTimer;
let prev=0,acc=0,hudAt=0,saveAt=0,panAt=0;
const pan=World.panorama($('village'));
const main=document.querySelector('main');
const tabs={village:['Le village','Village','village'],missions:['Expéditions','Expéditions','map'],heroes:['Les héros','Héros','heroes'],powers:['Grimoire','Pouvoirs','powers']};

function save(){
  try{
    localStorage.setItem(STORE,JSON.stringify({v,tab,s:battle?.s,speed},(k,val)=>
      ['ax','ay','dist','to','block','flow','flowX','gx','gy','density','contact'].includes(k)?undefined:val));
  }catch{toast('Sauvegarde locale indisponible.')}
}
function restore(){
  try{
    const data=JSON.parse(localStorage.getItem(STORE));
    if(data?.v?.levels?.blade&&data.v.collection){
      v={...v,...data.v};speed=data.speed===2?2:1;
      if(data.s?.army&&!data.s.limit&&!data.s.result){
        v.gold+=data.s.coins||0;
        show('village');toast('Ancienne expédition terminée · Or récupéré');return;
      }
      if(data.s?.limit&&data.s.n<=v.maxLevel){
        start(data.s.n,data.s);
        if(!data.s.result&&data.s.choice===null)pause();
        return;
      }
      show(Object.hasOwn(tabs,data.tab)?data.tab:'village');return;
    }
    const old=JSON.parse(localStorage.getItem(legacy));
    if(old?.levels?.blade&&old.collection){
      for(const k of Object.keys(v))if(old[k]!==undefined)v[k]=old[k];
      if(old.mode==='battle'&&!old.over)v.gold+=old.runGold||0;
      message='Village récupéré. Les gains de l’ancienne partie sont conservés.';
    }
  }catch{message='Sauvegarde illisible. Le village démarre à zéro.'}
  show('village');
  if(message)toast(message);
}
function toast(text){
  $('toast').hidden=false;$('toast').textContent=text;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2450);
}
function tone(hz=480,length=.09,type='sine',volume=.035){
  if(!audio||audio.state!=='running'||!v.sound)return;
  const node=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
  node.type=type;node.frequency.setValueAtTime(hz,now);node.frequency.exponentialRampToValueAtTime(hz*.65,now+length);
  gain.gain.setValueAtTime(volume,now);gain.gain.exponentialRampToValueAtTime(.0001,now+length);
  node.connect(gain);gain.connect(audio.destination);node.start();node.stop(now+length);
}
document.addEventListener('click',event=>{
  if(!event.target.closest('button'))return;
  try{
    if(!audio&&window.AudioContext)audio=new AudioContext();
    if(audio?.state==='suspended')audio.resume();
    tone();
  }catch{}
},true);
function wallet(){
  $('wallet').innerHTML=currency(v.gold)+currency(v.gems,'gem');
  $('sound').innerHTML='⚙';
  $('sound').setAttribute('aria-label','Options et prestige');
}
$('sound').onclick=options;
function options(){
  modal('Options','Valbrume · 0.7',
    '<button id="sfx">Son · '+(v.sound?'Activé':'Désactivé')+'</button>'+
    '<button id="defaultAuto">Défense auto · '+(v.auto?'Activée':'Désactivée')+'</button>'+
    '<button id="prestige">Prestige · '+v.stars+' étoiles</button>'+
    '<button id="reset" class="danger">Réinitialiser la partie</button><button id="close">Fermer</button>');
  $('close').onclick=closeBox;
  $('sfx').onclick=()=>{v.sound=!v.sound;save();options()};
  $('defaultAuto').onclick=()=>{v.auto=!v.auto;save();options()};
  $('prestige').onclick=prestige;
  $('reset').onclick=()=>confirmReset(false);
}
function prestige(){
  const gain=Siege.reward(v);
  let html='<p>Une étoile par niveau terminé. Au premier niveau, trois défaites donnent une étoile.'+(v.maxLevel===1?' Défaites · '+Math.min(3,v.fallen)+'/3.':'')+'</p>';
  for(const [k,name] of [['income','Butin · +1 or toutes les 10 éliminations'],['armor','Résistance · +8 % de PV aux troupes']]){
    const lv=v.legacy[k];
    html+='<button class="training" id="star-'+k+'" '+(v.stars<=lv?'disabled':'')+'><span>'+name+'<small>Bonus permanent · Rang '+lv+'</small></span><b>'+(lv+1)+' ★</b></button>';
  }
  modal('Prestige '+v.prestige,v.stars+' étoiles disponibles',html+
    '<button class="action" id="ascend" '+(!gain?'disabled':'')+'>Recommencer · +'+gain+' ★</button>'+
    '<button id="close">Retour</button>');
  for(const k of ['income','armor'])$('star-'+k).onclick=()=>{if(Siege.invest(v,k)){save();prestige()}};
  $('ascend').onclick=()=>confirmReset(true);
  $('close').onclick=closeBox;
}
function confirmReset(keep){
  modal(keep?'Repartir au niveau 1 ?':'Tout effacer ?',keep?'Prestige':'Réinitialisation complète',
    '<p>'+(keep?'Tu perds l’or, les bâtiments et leurs améliorations. Tu gardes tes gemmes, tes collections et tes bonus permanents. Les défis déjà payés le restent.':'Cette action efface la progression de ce navigateur, y compris les gemmes, les héros, les pouvoirs et le prestige. Elle est irréversible.')+
    '</p><button id="cancel">Annuler</button><button class="danger" id="confirm">'+(keep?'Confirmer le prestige':'Effacer toute ma progression')+'</button>');
  $('cancel').onclick=keep?prestige:options;
  $('confirm').onclick=()=>{
    if(keep){if(!Siege.ascend(v))return}
    else{v=Siege.village();speed=1;try{localStorage.removeItem(legacy);localStorage.removeItem(STORE)}catch{}}
    closeBox();show('village');if(keep)prestige();
  };
}
$('home').querySelector('h1').insertAdjacentHTML('afterbegin',icon('crest'));
$('nav').innerHTML=Object.entries(tabs).map(([k,t])=>'<button data-tab="'+k+'">'+icon(t[2])+t[1]+'</button>').join('');
$('nav').onclick=e=>{const el=e.target.closest('button');if(el)show(el.dataset.tab)};
function show(k,keepScroll=false){
  const pos=keepScroll?$('content').scrollTop:0;
  tab=k;view=null;battle=null;paused=false;
  main.classList.remove('playing');$('home').classList.toggle('sub',tab!=='village');
  $('modal').hidden=true;$('home').hidden=false;$('game').hidden=true;$('toast').hidden=true;
  $('title').textContent=tabs[tab][0];
  $('region').textContent='Valbrume';
  $('depart').hidden=k!=='village';wallet();
  for(const btn of $('nav').children){
    btn.classList.toggle('active',btn.dataset.tab===tab);
    btn.setAttribute('aria-current',btn.dataset.tab===tab?'page':'false');
  }
  if(k==='village')village();
  else if(k==='missions')missions();
  else collection(k);
  $('content').scrollTop=pos;panAt=0;save();
}
function village(){
  let html='<div class="line between">'+heading('Bâtiments',(Object.keys(v.levels).length+Number(v.vault.built))+' / 6')+
    '<button id="legacy">★ Prestige · '+v.stars+'</button></div>';
  for(const [i,k] of keys.entries()){
    if(i===1){
      const built=v.vault.built;
      html+='<button id="vault" class="card building">'+art('gold')+
        '<span class="info"><b>Trésorerie</b><small>'+(built?Siege.dropRate(v)+' % · '+(v.vault.value+1)+' or par gain':'Or et taille de la horde')+'</small></span>'+
        '<span class="line cost afford">'+(built?'Gérer':currency(30))+' ›</span></button>';
    }
    const unit=troops[k],lv=v.levels[k],cost=quote(v,k),locked=!lv&&i>=v.maxLevel;
    const desc=lv?unit.name+' · '+rate(stats(k,v).rate)+'/s':locked?'Terminer le niveau '+i:unit.name+' · À construire';
    html+='<button id="build-'+k+'" class="card building '+(locked?'locked':'')+'" '+(locked?'disabled':'')+'>'+art('house'+i)+
      '<span class="info"><span class="line"><b>'+unit.building+'</b><span class="lvl">'+(lv?'Niv. '+lv:'')+'</span></span><small>'+desc+'</small></span>'+
      (locked?icon('lock'):'<span class="line cost '+(v.gold>=cost?'afford':'')+'">'+currency(cost)+' ›</span>')+'</button>';
  }
  $('content').innerHTML=html;
  $('legacy').onclick=prestige;
  $('vault').onclick=vaultMenu;
  for(const k of keys)$('build-'+k).onclick=()=>purchase(k);
  $('depart').innerHTML='<button class="action" id="launch">'+icon('swords')+'Défendre le village <span>Niv. '+v.maxLevel+'</span></button>';
  $('launch').onclick=()=>start(v.maxLevel);
}
function modal(title,tag,body){
  $('toast').hidden=true;$('modal').hidden=false;
  $('box').innerHTML='<div class="eyebrow">'+tag+'</div><h2 id="modalTitle">'+title+'</h2>'+body;
  $('box').scrollTop=0;main.querySelector(battle?'#game':'#home').inert=true;
  $('box').querySelector('button')?.focus({preventScroll:true});
}
function closeBox(){
  $('game').inert=false;$('home').inert=false;$('modal').hidden=true;
}
function vaultMenu(){
  const t=v.vault;
  let html='<div class="line trainingHead">'+art('gold')+'<span>'+fmt(v.gold)+' or disponible<small>Horde · '+fmt(Siege.total(v.maxLevel,v))+' + boss</small></span></div>';
  if(!t.built){
    html+='<p>Chaque créature vaincue a 50 % de chances de donner 1 or. Construis la trésorerie pour améliorer ce butin et attirer davantage de créatures.</p>'+
      '<button class="action" data-vault="built" '+(v.gold<30?'disabled':'')+'>Construire '+currency(30)+'</button>';
  }else{
    for(const [key,name,unit,base,step] of [['chance','Chance de butin',' %',50,5],['value','Or par gain',' or',1,1],['size','Horde maximale',' %',100,25]]){
      const price=Siege.vaultCost(v,key),rank=t[key],max=rank===Siege.vaultLimits[key],amount=base+rank*step;
      html+='<button class="training" data-vault="'+key+'" '+(max||price>v.gold?'disabled':'')+'><span>'+name+' · Rang '+rank+
        '<small>'+amount+unit+(max?'':' → '+(amount+step)+unit)+'</small></span>'+(max?'Max.':currency(price))+'</button>';
    }
    html+='<p>Niveau '+v.maxLevel+' · '+fmt(Siege.total(v.maxLevel,v))+' créatures puis le colosse. Plus de cibles, plus de butin potentiel.</p>';
    if(t.size)html+='<div class="line between"><button id="less" aria-label="Réduire la horde" '+(!t.extra?'disabled':'')+'>−</button><b>Taille · '+(100+t.extra*25)+' %</b><button id="more" aria-label="Agrandir la horde" '+(t.extra>=t.size?'disabled':'')+'>+</button></div>';
  }
  modal('Trésorerie','Ressources',html+'<button id="cancel">Retour au village</button>');
  $('cancel').onclick=closeBox;
  for(const btn of $('box').querySelectorAll('[data-vault]'))btn.onclick=()=>{
    if(Siege.improve(v,btn.dataset.vault)){closeBox();show('village',true);vaultMenu();tone(790,.2)}
  };
  if(t.size){
    $('less').onclick=()=>{t.extra=Math.max(0,t.extra-1);save();vaultMenu()};
    $('more').onclick=()=>{t.extra=Math.min(t.size,t.extra+1);save();vaultMenu()};
  }
}
function purchase(k){
  const t=troops[k],lv=v.levels[k],before=stats(k,v),r=Siege.ranks(v,k);
  let html='<div class="line trainingHead">'+art(k)+'<span>'+t.role+'<small>'+fmt(v.gold)+' or disponible</small></span></div>';
  if(!lv){
    html+='<p>'+before.hit+' dégâts · '+before.hp+' PV · '+rate(before.rate)+'/s</p><button class="action" id="buy" '+(v.gold<t.cost?'disabled':'')+'>Construire '+currency(t.cost)+'</button>';
  }else{
    html+='<p>Chaque achat améliore une seule caractéristique des '+t.name+'.</p>';
    for(const [id,name] of [['hit','Dégâts'],['hp','Points de vie'],['rate','Invocations / s']]){
      const cost=quote(v,k,id),fmtStat=id==='rate'?rate:String;
      html+='<button id="train-'+id+'" class="training" '+(cost>v.gold?'disabled':'')+'><span>'+name+' · Rang '+r[id]+
        '<small>'+fmtStat(before[id])+' → '+fmtStat(stats(k,v,id)[id])+'</small></span>'+currency(cost)+'</button>';
    }
  }
  modal(t.name,t.building+(lv?' · Niv. '+lv:''),html+'<button id="cancel">Retour au village</button>');
  $('cancel').onclick=closeBox;
  function buy(id){
    if(!Siege.build(v,k,id))return;
    closeBox();show('village',true);tone(950,.28);
    if(id)purchase(k);else toast(t.building+' disponible');
  }
  if(!lv)$('buy').onclick=()=>buy();
  else for(const id of ['hit','hp','rate'])$('train-'+id).onclick=()=>buy(id);
}
function missions(){
  let html=heading('Campagne',v.maxLevel+(v.maxLevel===1?' niveau ouvert':' niveaux ouverts'));
  for(let n=v.maxLevel;n>0;n--){
    const r=v.records[n],claimed=r?.claimed||{};
    html+='<div class="mission"><div class="line between"><div><div class="eyebrow">Niveau '+n+'</div><strong>'+place(n)+'</strong><br><small>'+fmt(Siege.total(n,v))+' + boss'+(r?.won?' · Record '+r.best+' PC':'')+'</small></div><button id="mission-'+n+'">'+(r?.won?'Rejouer':'Jouer')+'</button></div>';
    for(const [key,name,reward] of [['clean','Victoire sans brèche',15],['basic','Victoire sans héros ni pouvoir',20]]){
      html+='<div class="line between row">'+name+(claimed[key]?'<span class="line claimed">'+icon('check')+'Acquis</span>':'<span class="line reward">'+icon('gem')+reward+'</span>')+'</div>';
    }
    html+='</div>';
  }
  $('content').innerHTML=html;
  for(let n=1;n<=v.maxLevel;n++)$('mission-'+n).onclick=()=>start(n);
}
function collection(kind){
  const isHero=kind==='heroes',pool=isHero?heroes:powers,slot=isHero?'equippedHero':'equippedPower';
  let html=heading(isHero?'Compagnons':'Sorts',Object.keys(v.collection[kind]).length+' / 3');
  for(const [k,item] of Object.entries(pool)){
    const c=v.collection[kind][k]||0,t=tier(c),active=v[slot]===k;
    html+='<div class="card collect '+(active?'equipped':!c?'locked':'')+'">'+art(k)+'<div class="info"><b>'+item.name+'</b><small>'+item.desc+'</small>'+(c?'<span class="lvl">Niv. '+t.lv+' · '+t.part+'/'+t.need+' copies</span>':'')+'</div>'+(c?'<button id="equip-'+k+'" class="'+(active?'selected':'')+'">'+(active?'Retirer':'Équiper')+'</button>':icon('lock'))+'</div>';
  }
  html+='<button id="draw" class="action draw" '+(v.gems<100?'disabled':'')+'>Invoquer '+(isHero?'un héros':'un pouvoir')+' '+currency(100,'gem')+'</button><p class="copy">Gagnez des gemmes en relevant les défis des expéditions. Chaque tirage offre une chance sur '+(isHero?'trois':'quatre')+' par carte. Les copies augmentent son niveau.</p>';
  $('content').innerHTML=html;
  for(let k in pool)if($('equip-'+k))$('equip-'+k).onclick=()=>{v[slot]=v[slot]===k?null:k;show(kind,true)};
  $('draw').onclick=()=>{
    const k=Siege.draw(v,kind);if(!k)return;
    const count=v.collection[kind][k];show(kind,true);
    toast(pool[k].name+' · '+(count===1?'Découverte':'Copie '+count)+(v[slot]===k?' · Équipé':''));tone(870,.4);
  };
}
function start(n,saved){
  if(n<1||n>v.maxLevel)return;
  closeBox();main.classList.add('playing');$('toast').hidden=true;
  $('game').hidden=false;$('home').hidden=true;
  battle=new Battle(v,n,saved,1+Math.floor(Math.random()*2147483646));view=World.battlefield($('battle'),battle);
  $('level').textContent='Niveau '+n;$('place').textContent=place(n);
  $('speed').textContent='×'+speed;$('pause').innerHTML=icon('pause');
  $('coins').innerHTML=icon('gold')+'<span id="amount"></span>';
  $('count').innerHTML=icon('mob')+'<span id="alive"></span>';
  $('troops').className=battle.roster.length>1?'many':'';
  $('troops').innerHTML=battle.roster.map(k=>{
    const u=troops[k];
    return '<button class="squad" data-unit="'+k+'" aria-label="Appeler '+u.pack+' '+u.name+' pour une charge">'+icon(k)+'<b>'+u.name+'<small>Niv. '+v.levels[k]+' · '+u.role+'</small></b><span class="pack">+'+u.pack+'</span><span class="progress"><i id="progress-'+k+'"></i></span></button>';
  }).join('');
  $('reserve').innerHTML='Charges <div class="charges">'+[0,1,2].map(i=>'<span><i id="bar-'+i+'"></i></span>').join('')+'</div>';
  $('enchant').hidden=!v.equippedPower;
  if(v.equippedPower)$('enchant').innerHTML=icon(v.equippedPower)+'<span id="spellName"></span>';
  paused=false;acc=0;prev=performance.now();saveAt=prev+8000;
  hud();view.paint(1);save();
  if(battle.s.result)result();else if(battle.s.choice!==null)offer();
}
function hud(){
  const s=battle.s;
  const boss=s.boss==='active'?s.army.find(a=>a.k==='boss'):null;
  $('stats').classList.toggle('duel',!!boss);
  set($('alive'),boss?'Colosse · '+Math.ceil(boss.hp)+' PV':'Horde · '+fmt(battle.remaining));
  set($('score'),s.kills+' élim. · '+s.breaches+' brèche'+(s.breaches>1?'s':''));
  set($('amount'),fmt(s.coins));bar('horde',boss?boss.hp/boss.max:battle.remaining/battle.limit);
  set($('pc'),'Porte  ·  '+s.hp+' / 100 PC');bar('health',s.hp);
  $('health').parentNode.classList.toggle('danger',s.hp<=35);
  set($('rate'),rate(battle.roster.reduce((sum,k)=>sum+battle.rate(k),0))+' unités/s');
  const auto=$('auto');auto.classList.toggle('selected',s.auto);auto.setAttribute('aria-pressed',String(s.auto));
  set(auto,s.auto?'Auto activé':'Auto');
  for(let k of battle.roster)bar('progress-'+k,1-s.timers[k]*battle.rate(k));
  for(let i=0;i<3;i++)$('bar-'+i).style.height=clamp(s.energy-i,0,1)*100+'%';
  for(const el of $('troops').children)el.disabled=s.energy<1;
  if(v.equippedPower){
    $('enchant').disabled=s.skill>0||(v.equippedPower==='repair'&&s.hp>=100);
    set($('spellName'),powers[v.equippedPower].name+(s.skill>0?' · '+Math.ceil(s.skill)+' s':''));
  }
  set($('hint'),s.auto?'Renforts et tactiques automatiques.':s.energy<1?'Prochaine charge dans '+Math.ceil((1-s.energy)*(battle.perk('bolt')?4:8))+' s · L’armée avance seule.':v.equippedPower==='storm'?'Touche la horde pour viser la foudre.':'Touche une unité pour appeler son groupe.');
}
$('troops').onclick=e=>{
  const k=e.target.closest('button')?.dataset.unit;
  if(k&&!paused&&battle.pack(k)){tone(260,.16);hud()}
};
$('speed').onclick=()=>{speed=speed===1?2:1;$('speed').textContent='×'+speed;save()};
$('auto').onclick=()=>{
  if(paused)return;
  battle.s.auto=v.auto=!v.auto;hud();save();
  toast(v.auto?'La défense est automatisée.':'Tu commandes les renforts et les tactiques.');
};
$('enchant').onclick=()=>{if(!paused&&battle.power()){tone(310,.5);hud()}};
function zap(x,y){
  if(paused||!battle)return;
  if(v.equippedPower!=='storm')return;
  if(battle.strike(x,y)){tone(128,.32,'triangle',.09);hud()}
  else toast(battle.s.skill>0?'Foudre en recharge':'Vise un groupe de la horde.');
}
$('battle').onpointerdown=e=>{
  const rect=e.currentTarget.getBoundingClientRect();
  zap((e.clientX-rect.left)*Siege.W/rect.width,(e.clientY-rect.top)*Siege.H/rect.height);
};
function resume(){closeBox();paused=false;acc=0;prev=performance.now();hud()}
function pause(){
  if(!battle||paused||battle.s.result||battle.s.choice!==null)return;
  paused=true;save();
  modal('En pause',place(battle.n),'<p>Le colosse arrive après la horde. S’il atteint la porte, tu perds même à 100 PC. Les troupes arrivent gratuitement.</p><p>Touche une troupe pour dépenser une charge de renforts. Le mode auto gère les Lames, les pouvoirs équipés et les choix tactiques.</p><button class="action" id="resume">Reprendre</button><button id="audio">'+(v.sound?'Couper le son':'Activer le son')+'</button><button id="quit">Rentrer avec '+battle.s.coins+' or</button>');
  $('resume').onclick=resume;
  $('audio').onclick=()=>{v.sound=!v.sound;set($('audio'),v.sound?'Couper le son':'Activer le son');save()};
  $('quit').onclick=()=>{battle.settle('retreat');closeBox();show('village')};
}
$('pause').onclick=pause;
function offer(){
  const s=battle.s;paused=true;
  modal('Choisis un avantage','Conseil de guerre · '+(s.choice+1)+' / 2',
    '<p>Actif jusqu’à la fin de cette expédition.</p><div class="picks">'+choices[s.choice].map((c,i)=>'<button data-pick="'+i+'">'+icon(c.icon)+'<b>'+c.name+'</b><small>'+c.desc+'</small><span>Choisir</span></button>').join('')+'</div>');
  for(const el of $('box').querySelectorAll('[data-pick]'))el.onclick=()=>{
    battle.pick(+el.dataset.pick);save();resume();tone(682,.27);
  };
}
function result(){
  paused=true;const {n,s}=battle,win=s.result.reason==='win',k=keys[n];
  const tip=win?(k&&!v.levels[k]?troops[k].building+' disponible au village.':'La prochaine expédition est ouverte.'):v.gold>=quote(v,'blade')?'Tu peux améliorer le campement au village.':'Appelle des renforts quand le front recule.';
  modal(win?'Victoire':s.boss==='escaped'?'Le colosse est passé':'Porte détruite','Niveau '+n+' · '+place(n),
    '<p>'+s.kills+' éliminations · '+s.breaches+' brèches<br>'+s.hp+' / 100 PC · '+(s.boss==='escaped'?'Colosse · '+s.bossLeft+' PV restants':win?'Colosse vaincu':battle.remaining+' ennemis restants')+'</p><div class="prize">'+currency(s.coins)+(s.result.gems?currency(s.result.gems,'gem'):'')+'</div><p>'+tip+'</p><button class="action" id="backVillage">Retour au village</button><button id="next">'+(win?'Continuer · Niveau '+(n+1):'Réessayer')+'</button>');
  $('backVillage').onclick=()=>{closeBox();show('village')};
  $('next').onclick=()=>start(win?n+1:n);
  tone(win?830:133,.6,'triangle',.08);
}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if(!$('modal').hidden){if($('resume')?.isConnected&&battle&&!battle.s.result&&battle.s.choice===null)resume();else if(!battle)closeBox()}
    else if(battle)pause();
  }
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){pause();save()}
  prev=performance.now();acc=0;
});
addEventListener('pagehide',save);
function frame(t){
  requestAnimationFrame(frame);
  if(!battle){
    if(t>=panAt){pan(t/1000);panAt=t+75}
    return;
  }
  if(paused)return;
  const elapsed=clamp((t-prev)/1000,0,.12);prev=t;acc+=elapsed*speed;
  const s=battle.s;
  while(acc>=DT&&!s.result&&s.choice===null){battle.step();acc-=DT}
  if(battle.events.length){
    for(const e of battle.events){
      if(e.type==='boss'){toast('Colosse · Empêche-le d’atteindre la porte !');tone(102,.5,'triangle',.12)}
      else if(e.type==='breach')tone(95,.12,'triangle');
      else if(e.type==='cut'&&e.x%8<1)tone(350,.044,'triangle',.018);
    }
    view.consume(battle.events);battle.events.length=0;
  }
  view.paint(s.result||s.choice!==null?1:acc/DT);
  if(s.result||s.choice!==null){hud();save();if(s.result)result();else offer();return}
  if(t>hudAt){hud();hudAt=t+86}
  if(t>saveAt){save();saveAt=t+8000}
}
restore();requestAnimationFrame(frame);
