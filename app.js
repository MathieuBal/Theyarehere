'use strict';
const $=id=>document.getElementById(id);
const {Battle,DT,troops,keys,heroes,powers,choices,place,stats,quote,tier,clamp}=Siege;
const trial=new URLSearchParams(location.search).get('essai')==='front';
const STORE='theyarehere-valbrume-v3';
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
let pan=World.panorama($('village'),v),panKey='';
let quick=null,skipClick=false;
let missionPage=0,pointer=null,aiming=false;
const portraits=new Map();
const unitArt=k=>{if(!portraits.has(k))portraits.set(k,World.sprite(k,false,0).toDataURL());return '<img class="unitPortrait" alt="" src="'+portraits.get(k)+'">'};
const unitStats=s=>'<div class="unitStats"><span><b>'+fmt(s.hit)+'</b><small>DGT</small></span><span><b>'+fmt(s.hp)+'</b><small>PV</small></span><span><b>'+rate(s.rate)+'</b><small>/s</small></span></div>';
const villageKey=()=>JSON.stringify([v.maxLevel,v.prestige,v.equippedHero,v.vault.built,v.gesture?.built,v.gesture?.impact,v.gesture?.width,v.gesture?.tempo,...keys.map(k=>v.levels[k]?Math.min(3,1+Math.floor((v.levels[k]-1)/6)):0)]);
function refreshPan(){const key=villageKey();if(key!==panKey){panKey=key;pan=World.panorama($('village'),v);panAt=0}}
const main=document.querySelector('main');
const tabs={village:['Le village','Village','village'],missions:['Expéditions','Expéditions','map'],collection:['Sanctuaire','Sanctuaire','heroes']};

const prior='theyarehere-valbrume-v2',backup=STORE+'-backup';
let writable=false,expected=null,revision=0,releaseLock,blocked=false;
function valid(data,adminData=false){
  const u=data?.v,s=data?.s,num=n=>Number.isSafeInteger(n)&&n>=0;
  if(!u||!(data.version===undefined||data.version===3)||!u.levels?.blade||
     !u.collection?.heroes||!u.collection?.powers||!num(u.gold)||!num(u.gems)||
     !num(u.maxLevel)||!u.maxLevel||u.admin!==undefined||(!adminData&&u.maxLevel>10000)||!u.records)return false;
  if(!Object.entries(u.levels).every(([k,n])=>keys.includes(k)&&num(n)))return false;
  if(u.vault&&!['chance','size','value','extra'].every(k=>num(u.vault[k])&&u.vault[k]<=10))return false;
  if(u.equippedHero&&!Object.hasOwn(heroes,u.equippedHero)||u.equippedPower&&!Object.hasOwn(powers,u.equippedPower))return false;
  if(u.vault?.gem!==undefined&&(!num(u.vault.gem)||u.vault.gem>10))return false;
  if(u.gear!==undefined&&(!u.gear||typeof u.gear!=='object'||!Object.entries(u.gear).every(([k,r])=>Object.hasOwn(heroes,k)&&r&&typeof r==='object'&&Object.entries(r).every(([slot,rank])=>Object.hasOwn(Siege.gearSlots,slot)&&num(rank)&&rank<=5))))return false;
  if(u.gesture!==undefined&&(!u.gesture||typeof u.gesture.built!=='boolean'||!Object.keys(Siege.gestureLimits).every(k=>u.gesture[k]===undefined&&['pool','regen','focus'].includes(k)||num(u.gesture[k])&&u.gesture[k]<=Siege.gestureLimits[k]&&(u.gesture.built||u.gesture[k]===0))))return false;
  if(u.temper&&Object.entries(u.temper).some(([id,slot])=>!Object.hasOwn(heroes,id)||!Object.hasOwn(Siege.gearSlots,slot)))return false;
  if(u.academy&&Object.entries(u.academy).some(([k,a])=>!keys.includes(k)||!a||!Object.hasOwn(Siege.schools,a.branch)||![1,2].includes(a.rank)))return false;
  if(u.relic&&!Object.hasOwn(Siege.relics,u.relic)||u.oath&&!['ward','frost'].includes(u.oath))return false;
  if(u.journal&&!['day','week'].every(k=>num(u.journal[k]?.key)&&num(u.journal[k].count)&&typeof u.journal[k].paid==='boolean'))return false;
  if(!Object.entries(u.collection.powers).every(([k,n])=>Object.hasOwn(powers,k)&&num(n)))return false;
  if(!s)return true;
  if(s.lastCast!==undefined&&!num(s.lastCast))return false;
  if(s.mana!==undefined&&(!Number.isFinite(s.mana)||s.mana<0||s.mana>Siege.manaStats(u).max||!Siege.learned(u).length))return false;
  if(s.supportVersion!==undefined&&s.supportVersion!==1)return false;
  if(s.front){
    const f=s.front,p=f.prison,m=f.magic;
    if(f.contract!==undefined&&f.contract!==true||
       f.bounty!==undefined&&(!f.contract||!s.result||!num(f.bounty)||f.bounty>6800||f.bounty>s.coins))return false;
    if(m!==undefined&&(!m||!Number.isFinite(s.mana)||!Number.isFinite(m.ready)||m.ready<0||m.ready>s.t+8.01||
      !['answers','pushed','signals','defused','ashes'].every(k=>num(m[k]))||
      !['damage','healed','refund'].every(k=>Number.isFinite(m[k])&&m[k]>=0)))return false;
    const until=s.ward?.counterUntil;
    if(until!==undefined&&(!m||!Number.isFinite(until)||until<0||until>s.t+1.01))return false;
    if(s.supportVersion&&(!num(f.surges)||!Number.isFinite(f.surgeAt)||f.surgeAt<0||f.surgeAt>s.t+2.51||
      f.recovery!==undefined&&(!num(f.recovery)||f.recovery>450)))return false;
    if(![0,1,2,3].includes(f.weather)||typeof f.endless!=='boolean'||!num(f.cycle)||!num(f.shield)||!num(f.runic)||!Array.isArray(f.echoes)||!f.echoes.every(a=>num(a?.id)&&Number.isFinite(a.end)))return false;
    if(p&&(!Array.isArray(p.ids)||p.ids.length>40||!p.ids.every(num)||![p.x,p.y,p.r,p.end].every(Number.isFinite)))return false;
  }
  if(s.tactics!==undefined){
    const t=s.tactics,m=t?.mark;
    if(t?.rallies!==undefined&&(!Array.isArray(t.rallies)||!Array.isArray(s.army)||t.rallies.length>s.army.length||
      !Number.isFinite(t.savedTime)||t.savedTime<0||t.savedTime>6*t.stops+.001||
      !t.rallies.every(r=>num(r?.id)&&Array.isArray(r.ids)&&r.ids.length<=8&&r.ids.every(num))))return false;
    if(t?.signals!==undefined&&(!num(t.signals)||!num(t.stops)||!num(t.links)||!Number.isFinite(t.readyAt)||t.readyAt<0||t.readyAt>s.t+6.01))return false;
    if(!t||!num(t.combos)||!Number.isFinite(t.damage)||t.damage<0||
       m!==null&&(!num(m?.id)||!Number.isFinite(m.until)||m.until>s.t+2.01))return false;
  }
  if(s.report!==undefined&&!Object.keys(Siege.bestiary).filter(k=>(!Siege.bestiary[k].level||s.front)&&(k!=='herald'||s.tactics?.signals!==undefined)).every(k=>['kills','breaches','loss'].every(f=>num(s.report?.[k]?.[f]))))return false;
  if(s.powerVersion!==undefined&&![0,1].includes(s.powerVersion)||s.densityVersion!==undefined&&![0,1].includes(s.densityVersion))return false;
  const finite=n=>Number.isFinite(n)&&n>=0,point=p=>p&&finite(p.x)&&p.x<=Siege.W&&finite(p.y)&&p.y<=Siege.H+600;
  const path=p=>Array.isArray(p)&&p.length>=1&&p.length<=192&&p.every(point);
  if(s.waves!==undefined&&(!Array.isArray(s.waves)||s.waves.length>4||!s.waves.every(w=>w&&path(w.path)&&finite(w.length)&&w.length<=180&&finite(w.travel)&&w.travel<=w.length&&finite(w.radius)&&w.radius<=60&&Array.isArray(w.ids)&&w.ids.length<=40&&w.ids.every(num)&&finite(w.time))))return false;
  if(s.powerStats!==undefined&&(!s.powerStats||!['casts','hits','kills','healed','prevented'].every(k=>num(s.powerStats[k]))||!finite(s.powerStats.damage)||s.powerStats.kills>s.powerStats.hits))return false;
  if(s.ward!=null&&(!finite(s.ward.time)||s.ward.time>5||!finite(s.ward.hp)||s.ward.hp>24))return false;
  if(s.chain?.guide!==undefined&&(!path(s.chain.guide)||!num(s.chain.guideIndex)||s.chain.guideIndex>s.chain.guide.length||!num(s.chain.limit)||s.chain.limit>96))return false;
  if(s.fires?.some?.(f=>f?.path!==undefined&&(!path(f.path)||!finite(f.radius)||f.radius>60||!finite(f.length)||f.length>180||!Number.isFinite(f.time)||!Number.isFinite(f.tick))))return false;
  if(s.swipeVersion!==undefined&&![0,1].includes(s.swipeVersion))return false;
  if(s.swipeCredit!==undefined&&(!Number.isFinite(s.swipeCredit)||s.swipeCredit<0||s.swipeCredit>2))return false;
  if(s.swipeHits!==undefined&&!num(s.swipeHits)||s.swipeKills!==undefined&&(!num(s.swipeKills)||s.swipeKills>s.kills)||s.swipeDamage!==undefined&&(!Number.isFinite(s.swipeDamage)||s.swipeDamage<0))return false;
  if(data.version===3&&(!num(s.limit)||!s.limit))return false;
  if(s.limit&&(!num(s.spawned)||s.spawned>s.limit||s.kills+s.breaches>s.spawned||
     !['waiting','active','down','escaped'].includes(s.boss)))return false;
  if(s.boss==='active'&&!s.army?.some?.(a=>a.k==='boss'))return false;
  if(s.hordeMode!==undefined&&typeof s.hordeMode!=='boolean')return false;
  if(s.balanceVersion!==undefined&&![0,1].includes(s.balanceVersion))return false;
  if(s.collectionVersion!==undefined&&![0,1].includes(s.collectionVersion))return false;
  if(s.gemRate!==undefined&&(!Number.isFinite(s.gemRate)||s.gemRate<0||s.gemRate>.002))return false;
  if(s.gemLoot!==undefined&&(!num(s.gemLoot)||s.gemLoot>s.kills))return false;
  if(s.gemSeed!==undefined&&(!num(s.gemSeed)||s.gemSeed>4294967295))return false;
  if(s.economyVersion!==undefined&&![0,1].includes(s.economyVersion))return false;
  if(s.goldRemainder!==undefined&&(!Number.isFinite(s.goldRemainder)||s.goldRemainder<0||s.goldRemainder>=1))return false;
  if(s.vaultRemainder!==undefined&&(!num(s.vaultRemainder)||s.vaultRemainder>3))return false;
  if(s.mapSeed!==undefined&&!num(s.mapSeed))return false;
  if(s.mapVersion!==undefined&&![0,1].includes(s.mapVersion))return false;
  if(s.mapExtra!==undefined&&(!num(s.mapExtra)||s.mapExtra>600||s.mapExtra%60))return false;
  if(s.mobSpeedScale!==undefined&&(!Number.isFinite(s.mobSpeedScale)||s.mobSpeedScale<1||s.mobSpeedScale>Siege.mobSpeedScale(600)))return false;
  if(s.crowdCap!==undefined&&(!num(s.crowdCap)||s.crowdCap<420||s.crowdCap>(s.densityVersion?s.front&&s.n>=14?Siege.MAX_HORDE:900:700)))return false;
  return num(s.n)&&s.n>0&&s.n<=u.maxLevel&&Array.isArray(s.army)&&s.army.length<(s.densityVersion?Siege.slots(s.crowdCap):800)&&
    num(s.coins)&&num(s.kills)&&num(s.breaches)&&Number.isFinite(s.t)&&s.timers&&
    Array.isArray(s.perks)&&Array.isArray(s.fires)&&[null,0,1].includes(s.choice)&&
    s.army.every(a=>Number.isFinite(a.x)&&Number.isFinite(a.y)&&Number.isFinite(a.hp)&&
      num(a.branch)&&a.branch<3&&(a.haste===undefined||finite(a.haste)&&a.haste<=2.5)&&
      (a.k==='herald'?s.tactics?.signals!==undefined&&a.foe&&Number.isFinite(a.special)&&s.report?.herald:(s.front&&Object.hasOwn(Siege.bestiary,a.k)&&a.foe||[...keys,'hero','mob','imp','brute','boss'].includes(a.k))));
}
function download(raw){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
  link.download='Valbrume-'+Date.now()+'.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function stopWriting(reason){
  disconnect();blocked=true;writable=false;paused=true;
  modal('Sauvegarde en pause','Valbrume','<p>'+reason+'</p><button id="refresh">Recharger</button>');
  $('refresh').onclick=()=>location.reload();
}
function recover(raw){
  let fallback;
  try{const copy=localStorage.getItem(backup);if(valid(JSON.parse(copy)))fallback=copy}catch{}
  stopWriting('Données illisibles. Ta progression originale reste intacte.');
  if(fallback)$('box').insertAdjacentHTML('beforeend','<button id="restoreCopy">Restaurer la copie précédente</button>');
  if(!fallback){
    $('box').insertAdjacentHTML('beforeend','<button id="emptyVillage">Créer un nouveau village</button>');
    $('emptyVillage').onclick=()=>{
      if(!confirm('Repartir à zéro ? Les données illisibles seront archivées sur cet appareil.'))return;
      try{
        if(localStorage.getItem(STORE)!==expected)return location.reload();
        localStorage.setItem(STORE+'-damaged',raw);
        localStorage.setItem(STORE,JSON.stringify({version:3,v:Siege.village()}));
        location.reload();
      }catch{toast('Espace insuffisant. Exporte tes données avant de réessayer.')}
    };
  }
  if($('restoreCopy'))$('restoreCopy').onclick=()=>{
    try{
      if(localStorage.getItem(STORE)!==expected)return location.reload();
      localStorage.setItem(STORE+'-damaged',raw);
      localStorage.setItem(STORE,fallback);location.reload();
    }catch{toast('Espace insuffisant. Exporte les données avant de réessayer.')}
  };
  $('box').insertAdjacentHTML('beforeend','<button id="exportRaw">Exporter les données originales</button>');
  $('exportRaw').onclick=()=>download(raw);
}
const transient=new Set(['ax','ay','dist','to','block','flow','flowX','gx','gy','density','contact']);
function save(fresh=false){
  if(trial||!writable)return;
  if(adminSession){
    // Les soldes infinis ne passent jamais par JSON ni par la sauvegarde normale.
    const {admin,gold,gems,...profile}=v;
    try{localStorage.setItem(ADMIN_STORE,JSON.stringify({...profile,gold:0,gems:0}))}
    catch{toast('Sauvegarde admin indisponible.')}
    return;
  }
  try{
    if(localStorage.getItem(STORE)!==expected)return stopWriting('Une autre fenêtre a modifié ta partie. Recharge pour retrouver la progression la plus récente.');
    const raw=JSON.stringify({version:3,revision:++revision,v,tab,s:battle?.s,speed},(k,val)=>
      transient.has(k)?undefined:val);
    if(fresh!==true&&expected)localStorage.setItem(backup,expected);
    const initial=expected===null;
    localStorage.setItem(STORE,raw);expected=raw;
    if(initial||fresh===true)localStorage.setItem(backup,raw);
    if(fresh===true){
      for(const key of [prior,legacy,STORE+'-damaged'])localStorage.removeItem(key);
    }
  }catch{toast('Échec de sauvegarde. Vérifie l’espace disponible.')}
}
function restore(){
  let raw;
  try{
    expected=localStorage.getItem(STORE);
    raw=expected??localStorage.getItem(prior);
    if(expected===null&&localStorage.getItem(backup)!==null)return recover('');
    const data=JSON.parse(raw);
    if(raw!==null&&!valid(data))return recover(raw);
    revision=data?.revision||0;
    writable=true;
    if(data?.v?.levels?.blade&&data.v.collection){
      v={...v,...data.v,vault:{...v.vault,...data.v.vault},gesture:{...v.gesture,...data.v.gesture}};speed=[1,2,4,8].includes(data.speed)?data.speed:1;
      if(data.s?.army&&!data.s.limit&&!data.s.result){
        v.gold+=data.s.coins||0;
        show('village');toast('Ancienne expédition terminée · Or récupéré');return;
      }
      if(data.s?.limit&&data.s.n<=v.maxLevel){
        start(data.s.n,data.s);
        if(!data.s.result&&data.s.choice===null)pause();
        return;
      }
      show(['heroes','powers'].includes(data.tab)?'collection':Object.hasOwn(tabs,data.tab)?data.tab:'village');return;
    }
    raw=localStorage.getItem(legacy);const old=JSON.parse(raw);
    if(raw!==null&&(!old?.levels?.blade||!old.collection))return recover(raw);
    if(old?.levels?.blade&&old.collection){
      for(const k of Object.keys(v))if(old[k]!==undefined)v[k]=old[k];
      if(old.mode==='battle'&&!old.over)v.gold+=old.runGold||0;
      message='Village récupéré. Les gains de l’ancienne partie sont conservés.';
    }
  }catch{if(raw!=null)recover(raw);else stopWriting('Le stockage local est indisponible. Autorise le stockage puis recharge le jeu.');return}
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
const ADMIN_STORE=STORE+'-admin-v1';
let adminSession=null;
function adminGate(){
  modal('Mode admin','Profil de test local',
    '<p>Ton village de test est sauvegardé à part. Les combats en cours ne sont pas repris après fermeture.</p>'+
    '<form id="adminGate"><label>Code à 8 chiffres<input id="adminPin" type="password" inputmode="numeric" autocomplete="off" maxlength="8" pattern="[0-9]{8}" required></label>'+
    '<small role="alert" id="adminError"></small><button class="action">Activer</button></form><button id="adminBack">Retour</button>');
  $('adminBack').onclick=options;
  $('adminPin').focus();
  $('adminGate').onsubmit=async e=>{
    e.preventDefault();
    const form=e.currentTarget,button=form.querySelector('button'),input=$('adminPin');
    const data=new TextEncoder().encode('valbrume-admin-v1:'+input.value);
    input.value='';button.disabled=true;
    let digest;
    try{digest=await crypto.subtle.digest('SHA-256',data)}catch{}
    if(!form.isConnected||$('modal').hidden||blocked)return;
    button.disabled=false;
    if(!digest){$('adminError').textContent='Ouvre le jeu en HTTPS pour vérifier le code.';return}
    const hash=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
    if(hash!=='d4bc06f16c47c404b2630938c98ee086f1fdfa9f6d8807c8b0560f6894c8b849'){
      $('adminError').textContent='Code incorrect.';input.focus();return;
    }
    activateAdmin();
  };
}
function activateAdmin(){
  if(adminSession||battle||!writable||trial)return;
  let profile;
  try{profile=JSON.parse(localStorage.getItem(ADMIN_STORE))}catch{}
  if(!valid({version:3,v:profile},true))profile=JSON.parse(JSON.stringify(v));
  adminSession={normal:v,speed,tab,missionPage};
  v=profile;v.admin=true;
  // Les achats, récompenses et retours du worker conservent les deux soldes.
  for(const key of ['gold','gems'])Object.defineProperty(v,key,{enumerable:true,get:()=>Infinity,set:()=>{}});
  missionPage=0;panKey='';animateVillage(null);show('village');
}
function leaveAdmin(){
  save();
  ({normal:v,speed,tab,missionPage}=adminSession);
  adminSession=null;panKey='';animateVillage(null);show(tab);
}
function levelPicker(){
  if(!adminSession)return '';
  return '<form id="adminLevelForm"><label for="adminLevel">Niveau libre</label><input id="adminLevel" type="number" step="1" min="1" required inputmode="numeric" value="'+v.maxLevel+'"><button class="action">Jouer</button></form>';
}
$('content').addEventListener('submit',e=>{
  if(e.target.id!=='adminLevelForm')return;
  e.preventDefault();
  if(!adminSession||battle)return;
  const n=Number($('adminLevel').value);
  if(!Number.isSafeInteger(n)||n<1||n>=Number.MAX_SAFE_INTEGER)return toast('Choisis un niveau entier valide.');
  start(n);
});
function wallet(){
  $('wallet').innerHTML=(adminSession?'<b class="adminBadge">ADMIN</b>':'')+currency(v.gold)+currency(v.gems,'gem');
  $('sound').innerHTML='⚙';
  $('sound').setAttribute('aria-label','Options et prestige');
}
$('sound').onclick=options;
function orderPanel(){
  const plan=Siege.defensePlan(v);
  const roster=battle?.roster||keys.filter(k=>v.levels[k]);
  const active=battle?.s.perks||[];
  const card=(group,id,artwork,name,info,selected)=>
    '<button type="button" data-order="'+group+'" data-value="'+id+'" aria-pressed="'+(id===selected)+'">'+artwork+
    '<span><b>'+name+'</b><small>'+info+'</small></span><i aria-hidden="true"></i></button>';
  const units=roster.map(k=>card('unit',k,unitArt(k),troops[k].name,'+'+troops[k].pack+' · '+troops[k].role,plan.unit)).join('');
  const councils=choices.map((pair,i)=>{
    const taken=pair.find(c=>active.includes(c.id));
    const title='Conseil '+(i+1)+' · '+Math.round(Siege.tacticsAt[i]*100)+' %';
    if(taken)return '<div class="orderTaken"><b>'+title+' · '+taken.name+'</b><small>Déjà actif · '+taken.desc+'</small></div>';
    return '<fieldset><legend>'+title+'</legend>'+pair.map(c=>card(i,c.id,icon(c.icon),c.name,c.desc,plan.picks[i])).join('')+
      card(i,'ask',icon('swords'),'Me laisser choisir','Pause au conseil',plan.picks[i])+'</fieldset>';
  }).join('');
  return '<div id="orderPanel"><button id="planAuto" aria-pressed="'+v.auto+'">'+(v.auto?'Auto activé':'Activer Auto')+'</button>'+
    '<small>Choix enregistrés pour le mode Auto. Tu peux toujours appeler une autre troupe à la main.</small>'+
    '<fieldset><legend>Renfort · une charge</legend>'+units+'</fieldset>'+councils+'</div>';
}
function bindOrders(){
  const panel=$('orderPanel'),toggle=$('planAuto');
  toggle.onclick=()=>{
    v.auto=!v.auto;
    if(battle)battle.s.auto=v.auto;
    toggle.setAttribute('aria-pressed',String(v.auto));
    set(toggle,v.auto?'Auto activé':'Activer Auto');
    save();
  };
  for(const btn of panel.querySelectorAll('[data-order]'))btn.onclick=()=>{
    const plan=Siege.defensePlan(v),{order,value}=btn.dataset;
    if(order==='unit')plan.unit=value;
    else plan.picks[+order]=value;
    v.defense=plan;
    for(const item of btn.parentElement.querySelectorAll('button'))item.setAttribute('aria-pressed',String(item===btn));
    save();
  };
}
function options(){
  modal('Options','Valbrume · 0.36',
    '<button id="sfx">Son · '+(v.sound?'Activé':'Désactivé')+'</button>'+
    '<button id="defaultAuto">Défense auto · '+(v.auto?'Activée':'Désactivée')+'</button>'+
    '<button id="orderSettings">Plan de défense</button>'+
    '<button id="prestige">Prestige · '+v.stars+' étoiles</button>'+
    '<button id="adminMode">'+(adminSession?'Quitter le mode admin':'Mode admin')+'</button>'+
    '<button id="exportSave">Exporter la sauvegarde</button><button id="reset" class="danger">Réinitialiser la partie</button><button id="close">Fermer</button>');
  const density=Siege.hordeLimit(v.wide);
  $('sfx').insertAdjacentHTML('afterend','<button id="wide">Densité niv. 14+ · '+fmt(density)+' ennemis</button><small>Appuie pour changer le plafond de la prochaine expédition.'+(density>900?' Plus d’ennemis à la fois augmente la difficulté. Reviens à 900 pour alléger le front.':'')+'</small>');
  $('wide').onclick=()=>{v.wide=density===900?true:density===1200?1800:density===1800?Siege.MAX_HORDE:false;save();options();$('wide').focus()};
  $('close').onclick=closeBox;
  $('sfx').onclick=()=>{v.sound=!v.sound;save();options()};
  $('orderSettings').onclick=()=>{
    modal('Plan de défense','Valbrume',orderPanel()+'<button id="doneOrders" class="action">Retour aux options</button>');
    bindOrders();
    $('doneOrders').onclick=()=>{options();$('orderSettings').focus()};
  };
  $('defaultAuto').onclick=()=>{v.auto=!v.auto;save();options()};
  $('prestige').onclick=prestige;
  $('adminMode').onclick=adminSession?leaveAdmin:adminGate;
  $('exportSave').hidden=$('reset').hidden=!!adminSession;
  $('exportSave').onclick=()=>{save();if(expected)download(expected)};
  $('reset').onclick=()=>confirmReset(false);
}
function prestige(){
  const gain=Siege.reward(v);
  let html='<p>Une étoile par niveau terminé. Au premier niveau, trois défaites donnent une étoile.'+(v.maxLevel===1?' Défaites · '+Math.min(3,v.fallen)+'/3.':'')+'</p>';
  const branches=[['income','Butin',r=>'+'+r+' or / 4 éliminations'],['armor','Résistance',r=>'+'+15*r+' % PV'],['force','Puissance',r=>'+'+15*r+' % dégâts'],['tempo','Cadence',r=>'+'+15*r+' % invocations']];
  html+='<p>Capital de redémarrage : '+Siege.restartGold(v)+' or (30 par étoile gagnée, max. 150). Les bonus permanents se cumulent avec les améliorations du village.</p>';
  for(const [k,name,describe] of branches){
    const lv=v.legacy?.[k]||0;
    html+='<button class="training" id="star-'+k+'" '+(v.stars<=lv?'disabled':'')+'><span>'+name+' · Rang '+lv+'<small>'+describe(lv)+' → '+describe(lv+1)+'</small></span><b>'+(lv+1)+' ★</b></button>';
  }
  modal('Prestige '+v.prestige,v.stars+' étoiles disponibles',html+
    '<button class="action" id="ascend" '+(!gain?'disabled':'')+'>Recommencer · +'+gain+' ★</button>'+
    '<button id="close">Retour</button>');
  for(const [k] of branches)$('star-'+k).onclick=()=>{if(Siege.invest(v,k)){save();refreshRow($('star-'+k),prestige)}};
  $('ascend').onclick=()=>confirmReset(true);
  $('close').onclick=closeBox;
}
function confirmReset(keep){
  if(adminSession&&!keep)return;
  modal(keep?'Repartir au niveau 1 ?':'Tout effacer ?',keep?'Prestige':'Réinitialisation complète',
    '<p>'+(keep?'Tu remplaces ton or actuel par '+Siege.restartGold(v)+' or de départ. Tu perds les bâtiments et les voies de l’Académie. Les reliques et la trempe sont conservées. Tu gardes tes gemmes, tes cartes et tes bonus permanents. Tes cartes, fusions et équipements sont conservés et se réactivent au niveau 2. Les défis déjà payés le restent.':'Cette action efface la progression de ce navigateur, y compris les gemmes, les héros, les pouvoirs et le prestige. Elle est irréversible.')+
    '</p><button id="cancel">Annuler</button><button class="danger" id="confirm">'+(keep?'Confirmer le prestige':'Effacer toute ma progression')+'</button>');
  $('cancel').onclick=keep?prestige:options;
  $('confirm').onclick=()=>{
    if(keep){if(!Siege.ascend(v))return}
    else{v=Siege.village();speed=1;tab='village';save(true);if(blocked)return}
    animateVillage(null);closeBox();show('village');if(keep)prestige();
  };
}
$('home').querySelector('h1').insertAdjacentHTML('afterbegin',icon('crest'));
$('nav').innerHTML=Object.entries(tabs).map(([k,t])=>'<button data-tab="'+k+'">'+icon(t[2])+t[1]+'</button>').join('');
$('nav').onclick=e=>{const el=e.target.closest('button');if(el){if(el.dataset.tab==='missions'&&tab!=='missions')missionPage=0;show(el.dataset.tab)}};
// Horloge visuelle séparée de la simulation et des sauvegardes.
let villageEvent=null;
function animateVillage(kind,site=null){
  villageEvent=kind&&!stillVillage.matches?{kind,site,age:0,last:null}:null;
  panAt=0;
}
function villageMoment(t){
  if(!villageEvent)return null;
  const e=villageEvent;
  if(stillVillage.matches){animateVillage(null);return null}
  if(tab!=='village'){e.last=null;return null}
  if(!$('modal').hidden&&!promenade){e.last=null;return e}
  if(e.last!==null)e.age+=Math.min(.2,Math.max(0,t-e.last)/1000);
  e.last=t;
  if(e.age>=(e.site?6:11)){animateVillage(null);return null}
  return e;
}
function show(k,keepScroll=false){
  const reason=battle?.s.result?.reason;
  if(k==='village'&&!trial&&!battle?.s.front?.endless&&(reason==='win'||reason==='loss'))animateVillage(reason);
  if(!trial)Siege.learn(v);
  const pos=keepScroll?$('content').scrollTop:0;
  disconnect();cancelGesture();tab=k;view?.dispose();view=null;battle=null;paused=false;
  main.classList.remove('playing');$('home').classList.toggle('sub',tab!=='village');
  closeBox();$('home').hidden=false;$('game').hidden=true;$('toast').hidden=true;
  $('title').textContent=tabs[tab][0];
  $('region').textContent='Valbrume · Niveau '+v.maxLevel;
  $('vista').classList.toggle('compact',tab!=='village');
  refreshPan();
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
const runeHints={wave:'Cercle fermé · prison de 2 s',fire:'Maintien de 0,65 s · météorite',storm:'Zigzag · tempête sur le tracé'};
function counsel(section='academy',unit='blade'){
  const tabs={academy:'Académie',relic:'Reliques',quests:'Contrats'};
  let html='<div class="council">'+Object.entries(tabs).map(([k,label])=>'<button data-section="'+k+'" class="'+(k===section?'chosen':'')+'">'+label+'</button>').join('')+'</div>';
  if(section==='academy'){
    html+=adminSession?'<p>Les deux rangs sont accessibles dès la construction.</p><div class="council units">':'<p>Une voie par unité dès le niveau 3 du bâtiment. Au niveau 6, le rang II augmente le bonus de moitié. Changer de voie remplace les deux rangs.</p><div class="council units">';
    for(const k of keys)if(v.levels[k])html+='<button data-squad="'+k+'" class="'+(k===unit?'chosen':'')+'">'+unitArt(k)+troops[k].name+'</button>';
    html+='</div>';
    const current=v.academy?.[unit],level=v.levels[unit];
    for(const [k,[name,desc]] of Object.entries(Siege.schools)){
      const own=current?.branch===k,cost=own?180:60,done=own&&current.rank===2,need=own?6:3;
      html+='<button class="plan '+(own?'chosen':'')+'" data-school="'+k+'" '+(done||(!adminSession&&level<need)||v.gold<cost?'disabled':'')+'><b>'+name+(own?' · '+(done?'II':'I'):'')+'</b><small>'+desc+'</small><small>'+(done?'Maîtrisé':(!adminSession&&level<need)?'Bâtiment niv. '+need+' requis':(own?'Rang II':current?'Remplacer':'Choisir')+' · '+cost+' or')+'</small></button>';
    }
  }else if(section==='relic'){
    html+='<p>Une relique active. Change librement entre deux expéditions. Les reliques survivent au prestige.</p>';
    for(const [id,[level,name,desc]] of Object.entries(Siege.relics)){
      const locked=!adminSession&&Math.max(v.peak||0,v.maxLevel-1)<level;
      html+='<button class="plan '+(v.relic===id?'chosen':'')+'" data-relic="'+id+'" '+(locked?'disabled':'')+'><b>'+name+'</b><small>'+desc+'</small><small>'+(locked?'Termine le niveau '+level:v.relic===id?'Équipée · Retirer':'Équiper')+'</small></button>';
    }
    html+=heading('Serment de prestige','');
    if(!adminSession&&!v.prestige)html+='<p>Après ton premier prestige, choisis un serment avant chaque départ.</p>';
    else for(const [id,name] of [['ward','Gardien · absorbe 4 PC'],['frost','Givre · chaque frappe pleine du balayage repousse brièvement les ennemis ordinaires']])html+='<button class="plan '+(v.oath===id?'chosen':'')+'" data-oath="'+id+'">'+name+'</button>';
  }else{
    const j=Siege.calendar(v);
    html+='<p>Expéditions terminées, hors survie et retraites. Renouvellement à minuit UTC, le lundi pour la semaine.</p>';
    for(const [id,name,goal,prize] of [['day','Aujourd’hui · éliminations',150,'20 or'],['week','Cette semaine · victoires',5,'6 gemmes']]){
      const p=j[id];
      html+='<button class="plan" data-claim="'+id+'" '+(p.paid||p.count<goal?'disabled':'')+'><b>'+name+'</b><progress max="'+goal+'" value="'+p.count+'"></progress><small>'+p.count+' / '+goal+' · '+(p.paid?'Reçu':p.count===goal?'Récupérer '+prize:prize)+'</small></button>';
    }
  }
  modal('Conseil de Valbrume',fmt(v.gold)+' or · '+fmt(v.gems)+' gemmes',html+'<button id="leaveCouncil">Retour au village</button>');
  $('leaveCouncil').onclick=closeBox;
  for(const btn of $('box').querySelectorAll('button[data-section],button[data-squad],button[data-school],button[data-claim],button[data-relic],button[data-oath]'))btn.onclick=()=>{
    const d=btn.dataset;
    if(d.section)return counsel(d.section,unit);
    if(d.squad)return counsel(section,d.squad);
    if(d.school)Siege.academy(v,unit,d.school);
    if(d.claim)Siege.collect(v,d.claim);
    if(d.relic)v.relic=v.relic===d.relic?null:d.relic;
    if(d.oath)v.oath=d.oath;
    refreshRow(btn,()=>{show('village',true);counsel(section,unit)});
  };
}

function bountyPanel(n){
  const c=Siege.contract(v,n);
  if(!c||trial)return '';
  const paid=Math.floor(c.value/c.step);
  return '<div class="bounty"><div><b>Prime de campagne</b><strong>+'+fmt(c.gold)+' or</strong></div>'+
    '<progress aria-label="Éliminations pour la prochaine prime" value="'+(c.value%c.step)+'" max="'+c.step+'"></progress>'+
    '<div><span>Encore '+fmt(c.left)+(c.left===1?' élimination':' éliminations')+'</span><span>'+paid+' / '+c.count+' primes</span></div></div>';
}
function village(){
  const built=keys.filter(k=>v.levels[k]).length+Number(v.vault.built)+Number(v.gesture?.built);
  const gs=Siege.gestureStats(v);
  const open=keys.filter((k,i)=>!v.levels[k]&&Siege.access(v,i+1));
  const income=Siege.incomeReference(v);
  let html=levelPicker()+'<div class="villageOverview"><div><small>Campagne</small><strong>Niv. '+v.maxLevel+'</strong></div><div><small>Quartiers</small><strong>'+built+' / 7</strong></div><button id="legacy">★ '+v.stars+'<small>Prestige</small></button></div>';
  const journal=Siege.calendar(v),available=journal.day.count===150&&!journal.day.paid||journal.week.count===5&&!journal.week.paid;
  html+='<button id="counsel" class="councilGate">'+icon('swords')+'<span><b>Conseil de Valbrume</b><small>'+(available?'Récompense disponible':'Académie · Reliques · Contrats')+'</small></span><b>›</b></button>';
  html+=bountyPanel(v.maxLevel);
  if(open.length)html+='<p class="notice">'+open.map(k=>troops[k].building).join(', ')+' · Construction disponible</p>';
  html+=heading('Quartier militaire',''+(built-Number(v.vault.built)-Number(v.gesture?.built))+' / 5')+'<div class="districts">';
  for(const [i,k] of keys.entries()){
    const u=troops[k],lv=v.levels[k],cost=quote(v,k),locked=!lv&&!Siege.access(v,i+1),st=stats(k,v);
    html+='<button id="build-'+k+'" class="district '+(locked?'locked':lv?'owned':'available')+'" '+(locked?'disabled':'')+'><span class="districtTop">'+unitArt(k)+'<span><b>'+u.building+'</b><small>'+u.name+'</small></span></span>'+
      (lv?unitStats(st):'<span class="districtDesc">'+(locked?'Terminer le niveau '+i:u.role)+'</span>')+
      '<span class="districtFoot"><span class="lvl">'+(lv?'Niv. '+lv:locked?'Verrouillé':'À construire')+'</span><span class="'+(!locked&&!lv&&v.gold>=cost?'afford':'')+'">'+(lv?'Gérer ›':locked?icon('lock'):currency(cost))+'</span></span></button>';
  }
  html+='</div>'+heading('Quartier économique','Trésorerie')+
    '<button id="vault" class="card building vaultCard">'+art('gold')+'<span class="info"><b>Trésorerie</b><small>'+(v.vault.built?Siege.dropRate(v)+' % de chance · +'+(25*v.vault.value)+' % de valeur':'Améliorer les revenus et la taille de horde')+'</small><small>Référence : '+fmt(income)+' or / horde complète</small></span><span class="cost">'+(v.vault.built?'Gérer ›':currency(30))+'</span></button>';
  html+=heading('Quartier des arcanes','Geste du joueur')+
    '<button id="gestureHall" class="card building gestureCard">'+art('gesture')+'<span class="info"><b>Autel du Geste</b><small>'+rate(gs.damage)+' DGT · '+rate(gs.tempo)+' coups/s (soutenus)</small><small>'+(v.gesture.built?'Portée '+rate(gs.radius)+' · 3 spécialisations'+(Siege.learned(v).length?' · Mana':''):'Balayage gratuit · renforcer ta propre attaque')+'</small></span><span class="cost">'+(v.gesture.built?'Gérer ›':currency(Siege.gestureCost(v,'built')))+'</span></button>';
  $('content').innerHTML=html;
  $('counsel').onclick=()=>counsel(available?'quests':'academy');
  $('legacy').onclick=prestige;$('vault').onclick=vaultMenu;$('gestureHall').onclick=gestureMenu;
  for(const k of keys)$('build-'+k).onclick=()=>purchase(k);
  $('depart').innerHTML='<div class="launchInfo"><div><small>Prochaine expédition</small><b>'+place(v.maxLevel)+'</b></div><span>'+fmt(Siege.total(v.maxLevel,v))+' ennemis</span></div><button class="action" id="launch">'+icon('swords')+'Défendre le village <span>Niv. '+v.maxLevel+'</span></button>';
  $('launch').onclick=()=>start(v.maxLevel);
}
// La promenade réutilise le panorama du village, sans seconde simulation.
const stillVillage=matchMedia('(prefers-reduced-motion: reduce)');
let promenade=null,walkReturn=null,walkCaption='Printemps',villageTime=0,lastPaint=null;
function visitPlots(){
  return World.plots.map(([key,x,y,w])=>{
    const unit=troops[key],owned=unit?v.levels[key]:v[key].built;
    if(!owned&&unit&&!Siege.access(v,keys.indexOf(key)+1))return '';
    const name=unit?.building||(key==='vault'?'Trésorerie':'Autel du Geste');
    const label=(owned?'Gérer':'Construire')+' · '+name;
    return '<button class="plotPin" data-plot="'+key+'" title="'+label+'" aria-label="'+label+'" style="left:'+x/480*100+'%;top:'+(y-(owned?w*.49:3))/264*100+'%"><span aria-hidden="true">'+(owned?'◆':'+')+'</span></button>';
  }).join('');
}
function returnFromShop(){
  if(!walkReturn){closeBox();return}
  const from=walkReturn;walkReturn=null;
  openWalk(from);
}
function shopBack(){
  $('cancel').textContent=walkReturn?'Retour à la promenade':'Retour au village';
  $('cancel').onclick=returnFromShop;
}
function activityPosition(){
  if(stillVillage.matches)return null;
  if(villageEvent?.site)return World.plotPosition(villageEvent.site);
  if(villageEvent)return .5;
  return World.festivalPosition(villageTime);
}
function refreshSceneButton(){
  const button=$('walkActivity');
  const inactive=activityPosition()===null;
  if(button.disabled!==inactive)button.disabled=inactive;
}
function fitWalk(){
  if(!promenade)return;
  const scene=$('walkView');
  scene.nextElementSibling.hidden=scene.scrollWidth<=scene.clientWidth;
}
addEventListener('resize',fitWalk);
function copyVillage(){
  if(!promenade)return;
  promenade.drawImage($('village'),0,0);
}
$('explore').onclick=()=>openWalk();
function openWalk(from=null){
  const stops=[['Quartiers',.22],['Place',.43],['Pont',.77]];
  modal('Valbrume',walkCaption, '<div id="walkView" tabindex="0" aria-label="Panorama défilant de Valbrume"><div id="walkStage"><canvas width="1440" height="792" id="walkScene" role="img" aria-label="Habitants de Valbrume"></canvas>'+visitPlots()+'</div></div>'+
    '<div class="walkStops">'+stops.map(([label],i)=>'<button data-walk="'+i+'">'+label+'</button>').join('')+'<button id="walkActivity" aria-label="Centrer la scène en cours">Scène</button></div>'+
    '<small class="walkHint">Touche ◆ pour gérer ou + pour construire.</small><button id="leaveWalk">Retour au village</button>');
  $('box').classList.add('walking');
  const view=$('walkView');
  promenade=$('walkScene').getContext('2d');
  copyVillage();
  function center(x,instant=false){
    view.scrollTo({left:x*view.scrollWidth-view.clientWidth/2,behavior:instant||stillVillage.matches?'instant':'smooth'});
  }
  for(const btn of view.nextElementSibling.querySelectorAll('[data-walk]'))btn.onclick=()=>center(stops[+btn.dataset.walk][1]);
  $('walkActivity').onclick=()=>{
    const x=activityPosition();
    if(x!==null)center(x);
  };
  refreshSceneButton();
  $('leaveWalk').onclick=closeBox;
  for(const btn of view.querySelectorAll('[data-plot]'))btn.onclick=()=>{
    const k=btn.dataset.plot;
    walkReturn={x:(view.scrollLeft+view.clientWidth/2)/view.scrollWidth,key:k};
    if(k==='gesture')gestureMenu();
    else if(k==='vault')vaultMenu();
    else purchase(k);
  };
  fitWalk();
  if(from)view.scrollLeft=from.x*view.scrollWidth-view.clientWidth/2;
  else if(villageEvent?.site){
    view.scrollLeft=World.plotPosition(villageEvent.site)*view.scrollWidth-view.clientWidth/2;
  }else if(villageEvent)center(.5,true);
  else view.scrollLeft=.32*view.scrollWidth-view.clientWidth/2;
  const target=from&&view.querySelector('[data-plot="'+from.key+'"]');
  (target||$('leaveWalk')).focus({preventScroll:true});
};
function endWalk(){
  if(!promenade)return;
  promenade=null;$('box').classList.remove('walking');
}
let modalReturnFocus=null;
// Repérer la ligne avant de recalculer les coûts, même si le texte change de hauteur.
function refreshRow(button,render){
  const box=$('box'),top=button.getBoundingClientRect().top,scroll=box.scrollTop;
  const row=button.id?'#'+button.id:['vault','gesture','school','claim','relic','oath'].map(k=>
    button.dataset[k]?'[data-'+k+'="'+button.dataset[k]+'"]':'').join('');
  render();
  const next=row&&box.querySelector(row);
  box.scrollTop=scroll;
  if(!next)return;
  box.scrollTop+=next.getBoundingClientRect().top-top;
  if(!next.disabled)next.focus({preventScroll:true});
}
function modal(title,tag,body){
  endWalk();
  if($('modal').hidden)modalReturnFocus=document.activeElement;
  $('toast').hidden=true;$('modal').hidden=false;
  $('box').innerHTML='<div class="eyebrow">'+tag+'</div><h2 id="modalTitle">'+title+'</h2>'+body;
  $('box').scrollTop=0;main.querySelector(battle?'#game':'#home').inert=true;
  $('box').querySelector('button:not(:disabled)')?.focus({preventScroll:true});
}
function closeBox(){
  endWalk();
  $('game').inert=false;$('home').inert=false;$('modal').hidden=true;
  const target=modalReturnFocus;modalReturnFocus=null;
  if(target?.isConnected&&!target.disabled&&target.getClientRects().length)target.focus({preventScroll:true});
}
function vaultMenu(){
  const t=v.vault;
  let html='<div class="line trainingHead">'+art('gold')+'<span>'+fmt(v.gold)+' or disponible<small>Horde · '+fmt(Siege.total(v.maxLevel,v))+' créatures</small></span></div>';
  if(!t.built){
    html+='<p>Chaque créature vaincue a 50 % de chances de donner 1 or brut. Les éliminations donnent aussi un bonus garanti. La trésorerie améliore la probabilité, la valeur (+25 % par rang) et la taille de horde. Les revenus des très grandes hordes progressent moins vite à partir du niveau 6.</p>'+
      '<button class="action" data-vault="built" '+(v.gold<30?'disabled':'')+'>Construire '+currency(30)+'</button>';
  }else{
    for(const [key,name,unit,base,step] of [['chance','Chance de butin',' %',50,5],['value','Valeur du butin',' %',100,25],['size','Horde maximale',' %',100,25],['gem','Butin en gemmes',' %',0,.02]]){
      const price=Siege.vaultCost(v,key),rank=t[key]||0,max=rank===Siege.vaultLimits[key],amount=base+rank*step;
      const display=x=>Number(x.toFixed(3)).toLocaleString('fr-FR')+unit;
      html+='<button class="training" data-vault="'+key+'" '+(max||price>v.gold?'disabled':'')+'><span>'+name+' · Rang '+rank+
        '<small>'+display(amount)+(max?'':' → '+display(amount+step))+'</small></span>'+(max?'Max.':currency(price))+'</button>';
    }
    const limit=Siege.total(v.maxLevel,v),chance=Siege.gemChance(limit,t.gem||0);
    html+='<p>Gemmes : '+(chance*100).toLocaleString('fr-FR',{maximumFractionDigits:4})+' % par ennemi au niveau actuel · '+(limit*chance).toLocaleString('fr-FR',{maximumFractionDigits:2})+' en moyenne pour une horde entièrement éliminée. Le taux de base est réduit sur les très grandes hordes.</p>';
    html+='<p>Revenu estimé si toute la horde est tuée : <b>'+fmt(Siege.incomeReference(v))+' or</b> (hors victoire). Coefficient de revenu : '+Math.round(Siege.incomeScale(v.maxLevel)*100)+' %. Les fractions d’or sont cumulées pendant la bataille.</p><p>Niveau '+v.maxLevel+' · '+fmt(Siege.total(v.maxLevel,v))+' créatures. Vitesse ×4 dès 1 000 créatures, ×8 dès 10 000.</p>';
    if(t.size)html+='<div class="line between"><button id="less" aria-label="Réduire la horde" '+(!t.extra?'disabled':'')+'>−</button><b>Taille · '+(100+t.extra*25)+' %</b><button id="more" aria-label="Agrandir la horde" '+(t.extra>=t.size?'disabled':'')+'>+</button></div>';
  }
  modal('Trésorerie','Ressources',html+'<button id="cancel">Retour au village</button>');
  shopBack();
  for(const btn of $('box').querySelectorAll('[data-vault]'))btn.onclick=()=>{
    if(Siege.improve(v,btn.dataset.vault)){animateVillage(btn.dataset.vault==='built'?'build':'upgrade','vault');refreshRow(btn,()=>{show('village',true);vaultMenu()});tone(790,.2)}
  };
  if(t.size){
    $('less').onclick=e=>{t.extra=Math.max(0,t.extra-1);save();refreshRow(e.currentTarget,vaultMenu)};
    $('more').onclick=e=>{t.extra=Math.min(t.size,t.extra+1);save();refreshRow(e.currentTarget,vaultMenu)};
  }
}
function gestureMenu(){
  const g=v.gesture,st=Siege.gestureStats(v);
  let html='<div class="line trainingHead">'+art('gesture')+'<span>Attaque du joueur<small>'+fmt(v.gold)+' or disponible</small></span></div>'+
    '<div class="unitStats"><span><b>'+rate(st.damage)+'</b><small>DGT</small></span><span><b>'+rate(st.radius)+'</b><small>Portée</small></span><span><b>'+rate(st.tempo)+'</b><small>Coups/s</small></span></div>'+
    '<p>Avec une barre de geste, touche un ennemi pour le désigner pendant 2 s. Le prochain coup allié à portée gagne jusqu’à 20 % de dégâts, dans la limite de la puissance du geste. Balaie pour répartir les dégâts. Ton geste reste gratuit. Dès le niveau 3, balaie un groupe à jauge pleine pour atteindre jusqu’à quatre ennemis voisins. Le choc se recharge en 2,5 s. Dès le niveau 5, à jauge pleine, touche un ennemi près de la porte pour le repousser. Cette parade vide la jauge et ne fonctionne pas sur les Colosses.</p>';
  if(!g.built){
    const cost=Siege.gestureCost(v,'built');
    html+='<p>La construction renforce déjà ton attaque (2,4 → 2,8 dégâts, 7 → 8 de portée, 3 → 3,2 coups/s), puis ouvre trois spécialisations. L’or investi ici ne renforce pas tes troupes ni ta trésorerie.</p><button class="action" data-gesture="built" '+(v.gold<cost?'disabled':'')+'>Construire '+currency(cost)+'</button>';
  }else{
    for(const [k,name,prop] of [['impact','Impact','damage'],['width','Amplitude','radius'],['tempo','Cadence','tempo']]){
      const cost=Siege.gestureCost(v,k),max=g[k]>=Siege.gestureLimits[k],next=Siege.gestureStats(v,k)[prop];
      html+='<button class="training" data-gesture="'+k+'" '+(max||cost>v.gold?'disabled':'')+'><span>'+name+' · Rang '+g[k]+'<small>'+rate(st[prop])+(max?'':' → '+rate(next))+'</small><span class="trainingMeta">'+Math.round(100*cost/Math.max(1,Siege.incomeReference(v)))+' % du revenu de référence</span></span>'+(max?'Max.':currency(cost))+'</button>';
    }
  }
  if(Siege.learned(v).length){
    const m=Siege.manaStats(v);
    html+=heading('Mana',m.max+' · +'+rate(m.regen)+' / s');
    if(!g.built)html+='<p>Construis l’autel pour améliorer la réserve, la régénération et le coût des sorts.</p>';
    else for(const [k,name,prop,unit] of [['pool','Réserve','max',' mana'],['regen','Régénération','regen',' mana/s'],['focus','Économie','discount',' mana économisée par sort']]){
      const cost=Siege.gestureCost(v,k),max=g[k]>=Siege.gestureLimits[k];
      html+='<button class="training" data-gesture="'+k+'" '+(max||cost>v.gold?'disabled':'')+'><span>'+name+' · Rang '+(g[k]||0)+'<small>'+rate(m[prop])+(max?'':' → '+rate(Siege.manaStats(v,k)[prop]))+unit+'</small></span>'+(max?'Max.':currency(cost))+'</button>';
    }
  }
  modal('Autel du Geste','Quartier des arcanes',html+'<button id="cancel">Retour au village</button>');
  shopBack();
  for(const btn of $('box').querySelectorAll('[data-gesture]'))btn.onclick=()=>{
    if(Siege.improveGesture(v,btn.dataset.gesture)){animateVillage(btn.dataset.gesture==='built'?'build':'upgrade','gesture');refreshRow(btn,()=>{show('village',true);gestureMenu()});tone(790,.2)}
  };
}
function summonDelay(before,after){
  return 'Délai · '+rate(1/before)+' s → '+rate(1/after)+' s';
}
function purchase(k){
  const t=troops[k],lv=v.levels[k],before=stats(k,v),r=Siege.ranks(v,k);
  let html='<div class="line trainingHead">'+unitArt(k)+'<span>'+t.role+'<small>'+fmt(v.gold)+' or disponible</small></span></div>'+unitStats(before);
  if(!lv){
    html+='<p>'+before.hit+' dégâts · '+before.hp+' PV · '+rate(before.rate)+'/s</p><button class="action" id="buy" '+(v.gold<quote(v,k)?'disabled':'')+'>Construire '+currency(quote(v,k))+'</button>';
  }else{
    html+=(k==='blade'?'<p>Vitesse de frappe · +8 % par rang de dégâts, puis +24 % dès le rang 5 (maximum +125 %).</p>':'<p>Chaque achat améliore une seule caractéristique des '+t.name+'.</p>');
    for(const [id,name] of [['hit','Dégâts'],['hp','Points de vie'],['rate','Invocations / s']]){
      const cost=quote(v,k,id),fmtStat=id==='rate'?rate:String,after=stats(k,v,id)[id];
      const gain=Math.round((after/before[id]-1)*1000)/10;
      const reference=Math.max(1,Siege.incomeReference(v));
      html+='<button id="train-'+id+'" class="training" '+(cost>v.gold?'disabled':'')+'><span>'+name+' · Rang '+r[id]+'<small>'+fmtStat(before[id])+' → '+fmtStat(after)+' · +'+gain.toLocaleString('fr-FR')+' %</small>'+(id==='rate'?'<span class="trainingMeta">'+summonDelay(before.rate,after)+'</span>':'')+'<span class="trainingMeta">'+Math.round(100*cost/reference)+' % du revenu de référence</span></span>'+currency(cost)+'</button>';
    }
  }
  modal(t.name,t.building+(lv?' · Niv. '+lv:''),html+'<button id="cancel">Retour au village</button>');
  shopBack();
  function buy(id){
    if(!Siege.build(v,k,id))return;
    animateVillage(id?'upgrade':'build',k);
    tone(950,.28);
    if(id)return refreshRow($('train-'+id),()=>{show('village',true);purchase(k)});
    show('village',true);
    if(walkReturn)returnFromShop();else toast(t.building+' disponible');
  }
  if(!lv)$('buy').onclick=()=>buy();
  else for(const id of ['hit','hp','rate'])$('train-'+id).onclick=()=>buy(id);
}
function reportView(report,n,guide=false){
  const kinds=Object.keys(Siege.bestiary).filter(k=>n>=(Siege.bestiary[k].level||1)).filter(k=>k!=='herald'||n>=4).filter(k=>k!=='boss'||Siege.eliteCount(n,Siege.total(n,v))>0);
  const top=kinds.filter(k=>Number.isFinite(report?.[k]?.loss)&&report[k].loss>0).sort((a,b)=>report[b].loss-report[a].loss)[0];
  const summary=guide?'Bestiaire'+(report?' · dernier combat':''):top?Siege.bestiary[top].name+' · −'+fmt(report[top].loss)+' PC':'Bilan par créature';
  if(!guide&&!report)return '';
  let html='<details class="scouts"><summary>'+summary+'</summary>';
  for(const k of kinds){
    const t=Siege.bestiary[k],r=report?.[k];
    if(!guide&&!r?.kills&&!r?.breaches)continue;
    html+='<div class="scout">'+unitArt(k)+'<div><b>'+t.name+'</b> · '+t.cost+' PC par brèche';
    if(guide)html+='<small>'+t.trait+'</small>';
    if(guide&&k==='boss')html+='<small>'+Siege.lords[Siege.lord(n)]+' · '+['Dissipe la garde des quatre alliés les plus proches.','Accélère sa meute.','Récupère 1,5 % de ses PV à chaque onde.'][Siege.lord(n)]+'</small>';
    if(r&&[r.kills,r.breaches,r.loss].every(Number.isSafeInteger))html+='<small>'+fmt(r.kills)+' élim. · '+fmt(r.breaches)+' brèche(s) · −'+fmt(r.loss)+' PC</small>';
    if(guide||k===top)html+='<small>'+t.tip+'</small>';
    html+='</div></div>';
  }
  return html+'</details>';
}
function missions(){
  const pageSize=6,lastPage=Math.max(0,Math.ceil(v.maxLevel/pageSize)-1);
  missionPage=clamp(missionPage,0,lastPage);
  const high=v.maxLevel-missionPage*pageSize,low=Math.max(1,high-pageSize+1);
  let html=heading('Campagne',adminSession?'Accès libre':v.maxLevel+' niveau(x) ouvert(s)')+levelPicker();
  html+='<button id="survive" class="councilGate" '+(!Siege.access(v,10)?'disabled':'')+'>'+icon('swords')+'<span><b>Veille sans fin</b><small>'+(!Siege.access(v,10)?'Survie · niveau 10 requis':'Record · '+fmt(v.survival||0)+' éliminations · Or uniquement')+'</small></span>›</button>';
  for(let n=high;n>=low;n--){
    const r=v.records[n],claimed=r?.claimed||{},done=Siege.challenges.filter(([id])=>claimed[id]).length;
    const remaining=Siege.challenges.reduce((sum,[id,,value])=>sum+(claimed[id]?0:value),0);
    html+='<div class="mission '+(n===v.maxLevel?'currentMission':'')+'"><div class="line between"><div><div class="eyebrow">Niveau '+n+(n===v.maxLevel?' · Front actuel':'')+'</div><strong>'+place(n)+'</strong><br><small>'+fmt(Siege.total(n,v))+' créatures'+(r?.won?' · Record '+r.best+' PC':'')+'</small></div><button id="mission-'+n+'">'+(r?.won?'Rejouer':'Jouer')+'</button></div>';
    const contractPanel=bountyPanel(n);
    if(contractPanel)html+=contractPanel+'<small class="missionRecord">Tes éliminations se cumulent entre les essais de ce niveau. La retraite ne compte pas. Chaque prime est versée une seule fois, même après un prestige.</small>';
    if(n===v.maxLevel&&n>=6)html+='<small class="missionRecord">En cas de défaite, jusqu’à 450 or de soutien selon les éliminations.</small>';
    if(r?.lastRun)html+='<small class="missionRecord">Dernier essai · '+fmt(r.lastRun.gold)+' or · '+r.lastRun.seconds+' s · '+(r.lastRun.reason==='win'?'Victoire':r.lastRun.reason==='loss'?'Défaite':'Retraite')+'</small>';
    const [sky,effect]=Siege.seasons[Siege.climate(n)];
    html+='<small class="missionRecord">'+sky+' · '+effect+(n>=7?' · '+Siege.lords[Siege.lord(n)]:'')+'</small>';
    html+=reportView(r?.lastRun?.report,n,true);
    html+='<details class="challengeGroup" '+(n===v.maxLevel?'open':'')+'><summary><span>Défis · '+done+' / '+Siege.challenges.length+'</span><span class="reward">'+icon('gem')+remaining+' restantes</span></summary>';
    for(const [id,name,reward] of Siege.challenges)html+='<div class="line between row">'+name+(claimed[id]?'<span class="line claimed">'+icon('check')+'Acquis</span>':'<span class="line reward">'+icon('gem')+reward+'</span>')+'</div>';
    html+='</details></div>';
  }
  if(lastPage)html+='<div class="line between pagination"><button id="recent" '+(!missionPage?'disabled':'')+'>Plus récents</button><small>'+low+'–'+high+' / '+v.maxLevel+'</small><button id="older" '+(missionPage===lastPage?'disabled':'')+'>Plus anciens</button></div>';
  $('content').innerHTML=html;
  $('survive').onclick=()=>start(10,null,true);
  for(let n=low;n<=high;n++)$('mission-'+n).onclick=()=>start(n);
  if(lastPage){$('recent').onclick=()=>{missionPage--;missions();$('content').scrollTop=0};$('older').onclick=()=>{missionPage++;missions();$('content').scrollTop=0}}
}
function glyphArt(k){
  const points=Siege.glyphs[k].points.map(([x,y])=>[14+x*72,14+y*72]);
  return '<svg class="glyph" viewBox="0 0 100 100" aria-hidden="true" style="color:'+spellColors[k]+'"><polyline points="'+points.join(' ')+'"/><polyline pathLength="1" class="ink" points="'+points.join(' ')+'"/><circle cx="'+points[0][0]+'" cy="'+points[0][1]+'" r="5" fill="currentColor"/></svg>';
}
function spellPage(k,discovery=false,duplicate=false){
  const a=battle?.book?.[k]||Siege.spellInfo(v,k),g=Siege.glyphs[k],known=Siege.learned(v),m=Siege.manaStats(v);
  const stats={
    storm:'Jusqu’à '+Siege.stormLimit(a.rank)+' relais · '+rate(a.damage)+' dégâts au premier impact. L’arc remonte la horde et perd en puissance à chaque saut.',
    wave:rate(a.damage)+' dégâts · '+a.limit+' cibles maximum. Repousse les ennemis.'+(a.rank>=2?' Les ennemis ordinaires restent prisonniers pendant 2 s.':' Au rang II, le cercle emprisonne aussi les ennemis.'),
    fire:rate(a.damage)+' dégâts toutes les 0,5 s pendant '+(battle?.s.front?.weather===1?3:4)+' s · '+a.limit+' cibles par pulsation.'+(a.rank>=2?' La météorite inflige aussi '+rate(a.damage*2)+' dégâts à l’impact.':' Au rang II, une météorite frappe à l’impact.'),
    repair:'Restaure jusqu’à '+a.heal+' PC et absorbe '+a.shield+' dégâts pendant '+rate(a.duration)+' s. Trace le V où tu veux, une fois le bouclier dissipé.'
  };
  const counter={
    storm:'Centre le Z sur le cercle violet pour interrompre le porte-étendard en priorité.',
    wave:'Englobe un Incendiaire qui clignote en rouge pour désamorcer sa charge.',
    fire:'Les Rôdeurs achevés dans les flammes ne peuvent pas être réanimés.',
    repair:'Bloque une brèche dans la première seconde pour récupérer 12 mana, une fois par sort.'
  };
  const advanced=!battle||battle.s.front?.magic;
  const partner=advanced&&v.equippedHero&&heroes[v.equippedHero];
  const nav=known.map(key=>'<button data-page="'+key+'" class="'+(k===key?'selected':'')+'">'+powers[key].name+'</button>').join('');
  const first=discovery&&known.length===1;
  modal(powers[k].name,discovery?'Nouveau sort · Grimoire':duplicate?(a.rank===13&&v.collection.powers[k]>91?'Doublon · Rang maximal':'Doublon · Sort renforcé'):'Grimoire · '+known.length+' / 4',
    (first?'<p>La mana est débloquée ! Elle se recharge en combat. Améliore-la à l’Autel du Geste.</p>':'')+
    (known.length>1?'<div class="bookTabs">'+nav+'</div>':'')+
    '<div class="runeHead">'+glyphArt(k)+'<div><b>'+g.label+'</b><small>Rang '+a.rank+' · '+a.cost+' mana</small><small>'+(a.rank===13?'Rang maximal':a.spare+' / '+(a.rank+1)+' doublons · fusion automatique')+'</small></div></div>'+
    '<p>'+stats[k]+'</p>'+(advanced?'<p class="counterTip">'+counter[k]+'</p>':'')+
    (partner?'<p class="counterTip"><b>'+partner.name+'</b> · '+partner.answer+' Vise avec le cercle pointillé. Recharge de 8 s.</p>':'')+(k==='repair'?'':'<small>Valeurs au niveau '+(battle?.n||v.maxLevel)+' · bonus de campagne inclus</small>')+'<p>Pars du point et trace d’un seul geste sur le terrain. Relâche pour lancer. Aucun équipement requis.</p>'+
    '<button id="expandPad" aria-expanded="false">Agrandir la zone de tracé</button>'+
    '<div class="inkPad"><svg id="practice" viewBox="0 0 280 120" preserveAspectRatio="none" aria-label="Essai gratuit de la rune"><polyline fill="none" stroke="'+spellColors[k]+'" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/></svg><span id="feedback" aria-live="polite">Essaie ici · sans dépenser de mana</span></div>'+
    '<p>Mana '+(battle?Math.floor(battle.s.mana)+' / ':'')+m.max+' · +'+rate(m.regen*(battle?.s.front?.weather===3?1.1:1))+' / s</p>'+
    '<button class="action" id="closeBook">'+(battle?'Reprendre le combat':'Fermer le grimoire')+'</button>');
  $('closeBook').onclick=battle?resume:closeBox;
  for(const btn of $('box').querySelectorAll('[data-page]'))btn.onclick=()=>spellPage(btn.dataset.page);
  const pad=$('practice'),ink=pad.firstElementChild;
  const surface=pad.parentElement,box=$('box'),expand=$('expandPad');
  let previousScroll=0;
  expand.onclick=()=>{
    const large=expand.getAttribute('aria-expanded')!=='true';
    if(large)previousScroll=box.scrollTop;
    expand.setAttribute('aria-expanded',String(large));
    expand.textContent=large?'Retour à la fiche':'Agrandir la zone de tracé';
    box.scrollTop=large?0:previousScroll;
    ink.removeAttribute('points');set($('feedback'),'Essaie ici · sans dépenser de mana');
  };
  // Bloquer le défilement uniquement pour un contact commencé dans le cadre.
  surface.addEventListener('touchmove',e=>{if(e.cancelable)e.preventDefault()},{passive:false});
  let id=null,path=[];
  function plot(e){
    if(e.pointerId!==id)return;
    const rect=pad.getBoundingClientRect(),p={x:e.clientX-rect.left,y:e.clientY-rect.top};
    const last=path.at(-1);
    if(last&&Math.hypot(last.x-p.x,last.y-p.y)<1.5)return;
    appendSign(path,p);ink.setAttribute('points',path.map(q=>q.x+','+q.y).join(' '));
  }
  surface.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    e.preventDefault();
    const rect=pad.getBoundingClientRect();
    pad.setAttribute('viewBox','0 0 '+rect.width+' '+rect.height);
    id=e.pointerId;surface.setPointerCapture(id);path=[];set($('feedback'),'');plot(e);
  };
  surface.onpointermove=plot;
  surface.onpointerup=e=>{
    if(id!==e.pointerId)return;
    plot(e);id=null;
    const ok=Siege.readGlyph(path)?.key===k;
    set($('feedback'),ok?'✓ '+powers[k].name+' maîtrisé !':'Réessaie · '+g.label);
    if(ok)tone(670,.2);
  };
  surface.onpointercancel=surface.onlostpointercapture=e=>{
    if(e.pointerId===id){id=null;set($('feedback'),'Essaie à nouveau')}
  };
}
function appendSign(path,p){
  if(path.length>=192)path.splice(0,path.length,...path.filter((_,i)=>!(i%2)));
  path.push(p);
}
function releaseSign(path){
  const key=Siege.readGlyph(path)?.key,info=battle.book[key];
  if(!info)return;
  if(battle.s.mana<info.cost)return toast(powers[key].name+' · Il manque '+Math.ceil(info.cost-battle.s.mana)+' mana');
  if(key==='repair'&&battle.s.ward)return toast('Rempart déjà actif');
  if(key==='storm'&&battle.s.chain)return toast('Foudre en cours');
  const order={type:'cast',version:1,requestId:(battle.s.lastCast||0)+1,spell:key,path};
  if(sendOrder(order)){castPending=order.requestId;hud();return}
  if(CampaignSync.command(battle,order)){tone(310,.22,'triangle',.06);hud();toast(powers[key].name+' · −'+info.cost+' mana')}
  else toast(key==='fire'?'Vise le centre d’une voie.':'Trace sur les ennemis.');
}
function collection(){
  const locked=!Siege.access(v,Siege.gate);
  let html='<div class="chestPanel"><div class="chestSymbol" aria-hidden="true">✦</div><h3>Coffre du sanctuaire</h3><p>Une carte aléatoire : 50 % héros, 50 % pouvoir.</p><button id="draw" class="action" '+(locked||v.gems<Siege.drawCost?'disabled':'')+'>Ouvrir le coffre '+currency(Siege.drawCost,'gem')+'</button><small>'+(locked?'Accessible au niveau '+Siege.gate:'Solde : '+fmt(v.gems)+' gemmes')+'</small></div>';
  const hero=v.equippedHero,available=hero?Siege.gearAvailable(v,hero):[];
  html+='<div class="chestPanel gearChest"><div class="chestSymbol" aria-hidden="true">'+icon('swords')+'</div><h3>Coffre d’équipement</h3><p>'+(hero?'Pour '+heroes[hero].name+' · Une pièce ou un rang aléatoire.':'Sélectionne un héros pour ouvrir ce coffre.')+'</p><button id="drawGear" class="action" '+(locked||!hero||!available.length||v.gems<Siege.gearChestCost?'disabled':'')+'>Ouvrir '+currency(Siege.gearChestCost,'gem')+'</button><small>'+(hero?available.length?available.map(slot=>Siege.gearSlots[slot]).join(' · ')+' · Chances égales':'Équipement complet':'Aucun héros sélectionné')+'</small></div>';
  const known=Siege.learned(v);
  if(known.length)html='<button id="openBook" class="gearButton">Grimoire · '+known.length+' sort'+(known.length>1?'s':'')+' ›</button>'+html;
  const kind='heroes',pool=heroes,slot='equippedHero';
    html+=heading('Héros',Object.keys(pool).filter(k=>Siege.card(v,kind,k).level>0).length+' / '+Object.keys(pool).length);
    for(const [k,item] of Object.entries(pool)){
      const {level,spare,need}=Siege.card(v,kind,k),active=!locked&&v[slot]===k;
      html+='<div class="card collect '+(active?'equipped':!level?'locked':'')+'">'+art(k)+'<div class="info"><b>'+item.name+'</b><small>'+item.desc+' · '+Siege.arcLimit(level||1)+' cibles max.</small><small>Frappe coordonnée à proximité · '+item.link+' Recharge de 6 s.</small><small>Sort tracé · '+item.answer+' Recharge de 8 s.</small>'+(level?'<span class="lvl">Niv. '+level+' · '+(level>=13?'Max.':spare+' / '+need+' doublons')+'</span>':'')+'</div>'+(level&&!locked?'<button id="equip-'+k+'" class="'+(active?'selected':'')+'">'+(active?'Retirer':'Équiper')+'</button>':icon('lock'))+'</div>';
      if(active)html+='<button id="heroGear" class="gearButton">Équipement du héros ›</button>';
      if(level&&level<13&&!locked&&spare>=need)html+='<button class="action draw" data-kind="'+kind+'" data-fuse="'+k+'">Fusionner · '+item.name+' → niv. '+(level+1)+'</button>';
    }
  html+=heading('Grimoire',known.length+' / 4');
  for(const k of Object.keys(powers)){
    const info=Siege.spellInfo(v,k);
    html+=info.rank?'<button class="card collect" data-spell="'+k+'">'+art(k)+'<span class="info"><b>'+powers[k].name+' · Rang '+info.rank+'</b><small>'+Siege.glyphs[k].label+'</small></span><span class="cost">'+info.cost+' mana ›</span></button>':'<div class="card collect locked">'+art(k)+'<span class="info"><b>'+powers[k].name+'</b><small>À découvrir dans le coffre du sanctuaire</small></span>'+icon('lock')+'</div>';
  }
  $('content').innerHTML=html;
  for(const k in heroes)if($('equip-'+k))$('equip-'+k).onclick=()=>{v.equippedHero=v.equippedHero===k?null:k;show('collection',true)};
  if($('openBook'))$('openBook').onclick=()=>spellPage(known[0]);
  for(const btn of $('content').querySelectorAll('[data-spell]'))btn.onclick=()=>spellPage(btn.dataset.spell);
  if($('heroGear'))$('heroGear').onclick=heroEquipment;
  $('drawGear').onclick=()=>drawEquipment(false);
  for(const btn of $('content').querySelectorAll('[data-fuse]'))btn.onclick=()=>{if(Siege.fuse(v,btn.dataset.kind,btn.dataset.fuse)){show('collection',true);tone(720,.2)}};
  $('draw').onclick=()=>{
    const loot=Siege.openChest(v);if(!loot)return;
    const pool=loot.kind==='heroes'?heroes:powers,k=loot.key,first=v.collection[loot.kind][k]===1;
    show('collection',true);
    if(loot.kind==='powers'){tone(870,.4);spellPage(k,first,!first);return}
    modal(first?'Nouvelle carte !':'Doublon obtenu','Coffre ouvert','<div class="chestReveal">'+art(k)+'<h3>'+pool[k].name+'</h3><p>'+ (loot.kind==='heroes'?'Héros':'Pouvoir')+' · '+(first?'Découverte':'Doublon conservé pour fusion')+'</p></div><button class="action" id="closeLoot">Continuer</button>');
    $('closeLoot').onclick=closeBox;tone(870,.4);
  };
}
function drawEquipment(fromGear){
  const loot=Siege.openGearChest(v);if(!loot)return;
  show('collection',true);
  const slot=loot.slot,step=slot==='relic'?8:12;
  const desc=slot==='weapon'?'Dégâts':slot==='armor'?'Points de vie':'Cadence de compétence';
  modal('Équipement obtenu !','Coffre ouvert','<div class="chestReveal">'+art(slot==='armor'?'ward':slot==='weapon'?'swords':'powers')+'<h3>'+Siege.gearSlots[slot]+' · Rang '+loot.rank+'</h3><p>'+heroes[loot.hero].name+' · '+desc+' : +'+loot.rank*step+' %</p></div><button class="action" id="closeGearLoot">Continuer</button>');
  $('closeGearLoot').onclick=()=>{closeBox();if(fromGear)heroEquipment()};tone(870,.4);
}
function heroEquipment(){
  const k=v.equippedHero;if(!k||!heroes[k]||!Siege.access(v,Siege.gate))return;
  const available=Siege.gearAvailable(v,k);
  let html='<div class="line trainingHead">'+art(k)+'<span>'+heroes[k].name+'<small>'+fmt(v.gems)+' gemmes disponibles</small></span></div><p>Équipement propre à ce héros, conservé au prestige. Chaque coffre améliore une pièce non maximisée, au hasard.</p>';
  for(const [slot,name] of Object.entries(Siege.gearSlots)){
    const rank=Siege.gearRank(v,k,slot),step=slot==='relic'?8:12,desc=slot==='weapon'?'Dégâts':slot==='armor'?'Points de vie':'Cadence de compétence';
    html+='<div class="gearStatus"><div><b>'+name+' · Rang '+rank+' / 5</b><small>'+desc+' · +'+(rank+(v.temper?.[k]===slot ? .5 : 0))*step+' %</small></div><span class="gearRanks">'+Array.from({length:5},(_,i)=>'<i class="'+(i<rank?'filled':'')+'"></i>').join('')+'</span></div>';
  }
  html+='<button class="action" id="gearOpen" '+(!available.length||v.gems<Siege.gearChestCost?'disabled':'')+'>'+(!available.length?'Équipement complet':'Ouvrir le coffre '+currency(Siege.gearChestCost,'gem'))+'</button>';
  html+=heading('Forge','Une trempe par héros')+'<p>La trempe ajoute un demi-rang à une pièce possédée. Une nouvelle trempe remplace la précédente.</p>';
  for(const [id,name] of Object.entries(Siege.gearSlots)){
    const equipped=v.temper?.[k]===id;
    html+='<button data-forge="'+id+'" '+(equipped||!Siege.gearRank(v,k,id)||v.gems<12?'disabled':'')+'>'+name+' · '+(equipped?'Trempée':'12 gemmes')+'</button>';
  }
  modal('Équipement','Sanctuaire',html+'<button id="cancel">Retour</button>');
  $('cancel').onclick=closeBox;
  for(const el of $('box').querySelectorAll('[data-forge]'))el.onclick=()=>{if(Siege.forge(v,el.dataset.forge)){save();wallet();heroEquipment()}};
  $('gearOpen').onclick=()=>drawEquipment(true);
}
let simulation=null,failedWorker=false,lastFrame=0,castPending=false;
function disconnect(){
  const worker=simulation;simulation=null;worker?.terminate();castPending=false;
}
function fallback(){
  disconnect();failedWorker=true;acc=0;prev=performance.now();
  toast('Calcul local activé · combat conservé');
}
function sendOrder(m){
  if(!simulation)return false;
  try{simulation.postMessage(m);return true}catch{fallback();return false}
}
function connect(){
  if(simulation||failedWorker||paused||!battle||battle.n<7||!battle.s.hordeMode||!battle.s.powerVersion||
    !battle.s.swipeVersion||battle.s.result||battle.s.choice!==null||typeof Worker==='undefined'||
    new URLSearchParams(location.search).get('thread')==='main')return;
  try{
    const w=simulation=new Worker('campaign-worker.js?v=0360');
    lastFrame=performance.now();
    w.onerror=e=>{e.preventDefault();if(w===simulation)fallback()};
    w.onmessageerror=()=>{if(w===simulation)fallback()};
    w.onmessage=({data:m})=>{
      if(w!==simulation||blocked||paused)return;
      try{
        lastFrame=performance.now();
        battle.s=CampaignSync.decode(m,battle.s.army);battle.limit=battle.s.limit;
        battle.s.auto=v.auto;
        battle.events.push(...m.events);
        for(const a of m.answers){
          if(a.type==='pack'&&a.ok)tone(260,.16);
          if(a.type==='cast'){
            if(battle.book){
              if(a.requestId!==castPending||a.requestId!==battle.s.lastCast)continue;
              if(a.ok)toast(powers[a.spell].name+' · −'+battle.book[a.spell].cost+' mana');
            }
            castPending=false;
            if(a.ok){aiming=false;battle.manualAim=false;tone(310,.22,'triangle',.06)}
            else toast('Vise une zone valide.');
          }
        }
        if(battle.s.result){
          const {sound,auto}=v;Object.assign(v,m.village,{sound,auto});disconnect();
        }else if(battle.s.choice!==null)disconnect();
        else w.postMessage({type:'return',buffer:m.buffer},[m.buffer]);
      }catch{fallback()}
    };
    sendOrder({type:'init',s:battle.s,v,rate:speed});
  }catch{fallback()}
}
function queueAttack(a,z){
  if(!sendOrder({type:'tap',a,z}))battle.queueSwipe(a,z);
}

let cameraMode=0,frontY=null;
function frameCamera(elapsed){
  if(!cameraMode||pointer||quick?.drag)return;
  if(cameraMode===2||aiming&&v.equippedPower==='repair'){view.follow(battle.gate);return}
  let lead=0;
  for(const a of battle.s.army)if(a.foe&&a.hp>0&&a.y>lead)lead=a.y;
  if(!lead&&frontY!==null)return;
  const target=Math.min(battle.gate,lead+55);
  if(frontY===null)frontY=target;
  else if(Math.abs(target-frontY)>8)frontY+=(target-frontY)*(1-Math.exp(-elapsed*6));
  view.follow(frontY);
}
function chooseCamera(mode){
  cameraMode=mode;frontY=null;view.setFocus(null);
  $('lens').textContent=['Carte','Front','Porte'][mode];
  $('lens').setAttribute('aria-label','Vue '+$('lens').textContent+' · passer à '+['Front','Porte','Carte'][mode]);
  frameCamera(0);
}
$('lens').onclick=()=>{if(battle&&!paused&&!pointer&&!castPending)chooseCamera((cameraMode+1)%3)};
function start(n,saved,endless=false){
  if(!Number.isSafeInteger(n)||n<1||!Siege.access(v,n))return;
  if(adminSession){v.maxLevel=n;missionPage=0;save()}
  lastPaint=null;animateVillage(null);disconnect();
  cancelGesture();closeBox();main.classList.add('playing');$('toast').hidden=true;
  $('game').hidden=false;$('home').hidden=true;
  view?.dispose();battle=new Battle(v,n,saved,trial?73917:1+Math.floor(Math.random()*2147483646),{grimoire:!trial,endless,wide:v.wide});view=World.battlefield($('battle'),battle,{renderer:new URLSearchParams(location.search).get('renderer')==='canvas'?'canvas':'auto'});
  if(trial&&!saved){
    const dense=new URLSearchParams(location.search).get('horde')==='900';
    if(dense)battle.s.crowdCap=900;
    for(let i=0;i<(dense?900:600);i++)battle.invade(12+((i*137)%540));
    battle.s.energy=2;battle.s.skill=0;
  }
  $('lens').hidden=battle.height<700;chooseCamera(trial?1:0);
  $('level').textContent=trial?'Essai · sans sauvegarde':'Niveau '+n;$('place').textContent=place(n,!battle.s.mapVersion);
  speed=Math.min(speed,Siege.speeds(battle.limit).at(-1));
  $('speed').textContent='×'+speed;$('speed').title='Vitesse cible · selon la capacité de l’appareil';$('pause').innerHTML=icon('pause');
  $('coins').innerHTML=icon('gold')+'<span id="amount"></span>';
  $('horde').parentNode.querySelectorAll('em').forEach((tick,i)=>{
    tick.style.left=(100-100*Siege.tacticsAt[i])+'%';
    tick.hidden=!!battle.s.front?.endless;
  });
  $('count').innerHTML=icon('mob')+'<span id="alive"></span>';
  $('troops').className=battle.roster.length>1?'many':'';
  $('troops').innerHTML=battle.roster.map(k=>{
    const u=troops[k];
    return '<button class="squad" data-unit="'+k+'" aria-label="Appeler '+u.pack+' '+u.name+' pour une charge">'+unitArt(k)+'<b>'+u.name+'<small>Niv. '+v.levels[k]+' · '+u.role+'</small></b><span class="pack">+'+u.pack+'</span><span class="progress"><i id="progress-'+k+'"></i></span></button>';
  }).join('');
  $('reserve').innerHTML='Charges <div class="charges">'+[0,1,2].slice(0,battle.reserve).map(i=>'<span><i id="bar-'+i+'"></i></span>').join('')+'</div>';
  $('gestureStatus').hidden=!battle.s.swipeVersion;
  castButton.hidden=!battle.book&&!battle.pl;
  castButton.classList.toggle('bookMeter',!!battle.book);
  castButton.disabled=false;
  castButton.removeAttribute('aria-busy');
  castButton.removeAttribute('aria-pressed');
  castButton.removeAttribute('aria-label');
  if(battle.book)castButton.innerHTML='<span>Grimoire · <b id="manaText"></b></span><i><em id="manaFill"></em></i>';
  else
  if(battle.pl)$('enchant').innerHTML=icon(v.equippedPower)+'<span id="spellName"></span>';
  paused=false;acc=0;prev=performance.now();saveAt=prev+8000;
  lastGoals=currentGoals();goalNoteUntil=0;set($('goalNote'),'');
  hud();view.paint(1);save();
  if(battle.s.result)result();else if(battle.s.choice!==null)offer();
}
function currentGoals(){
  return trial||adminSession?null:Siege.objectives(v,battle.n,battle.s);
}
function goalLabel(goal){
  return goal.kind==='gem'?goal.reward+' gemmes':fmt(goal.reward)+' or';
}
let lastGoals=null,goalNoteUntil=0;
function updateScore(s,boss,record){
  const goals=currentGoals(),next=goals?.next;
  const score=$('score'),note=$('goalNote'),now=performance.now();
  if(goals&&lastGoals&&(goals.pendingGems>lastGoals.pendingGems||goals.pendingGold>lastGoals.pendingGold)){
    const gained=[];
    if(goals.pendingGems>lastGoals.pendingGems)gained.push('+'+(goals.pendingGems-lastGoals.pendingGems)+' gemmes');
    if(goals.pendingGold>lastGoals.pendingGold)gained.push('+'+fmt(goals.pendingGold-lastGoals.pendingGold)+' or');
    set(note,'Palier · '+gained.join(' et '));
    goalNoteUntil=now+2100;
  }
  lastGoals=goals;
  const reached=!!goals&&now<goalNoteUntil;
  if(score.hidden!==reached)score.hidden=reached;
  if(note.hidden===reached)note.hidden=!reached;
  if(reached)return;
  const breaches=fmt(s.breaches)+' brèche'+(s.breaches>1?'s':'');
  if(next){
    const value=fmt(s.kills)+'/'+fmt(next.target);
    const label=value+' éliminations pour '+goalLabel(next)+' · '+breaches;
    if(score.getAttribute('aria-label')!==label){
      score.setAttribute('aria-label',label);
      const key=next.kind+next.target;
      if(score.dataset.goal!==key){
        score.dataset.goal=key;
        score.innerHTML='<span class="nextGoal"><span></span> '+icon(next.kind)+'+'+fmt(next.reward)+'</span> · <span></span>';
      }
      set(score.firstElementChild.firstElementChild,value+(value.length>9?'':' élim.'));
      set(score.lastElementChild,breaches);
    }
  }else{
    if(score.hasAttribute('aria-label')){score.removeAttribute('aria-label');delete score.dataset.goal}
    set(score,boss?'Record · '+record+' %':fmt(s.kills)+' élim. · '+breaches+(s.hordeMode&&s.gemLoot?' · '+s.gemLoot+' gemme(s)':''));
  }
}
function nextCharge(){
  return Math.ceil(Math.max(0,1-battle.s.energy)/battle.chargeRate());
}
function hud(){
  const s=battle.s;
  const boss=!s.hordeMode&&s.boss==='active'?s.army.find(a=>a.k==='boss'):null;
  $('stats').classList.toggle('duel',!!boss);
  if(s.front)set($('level'),s.front.endless?'Veille · vague '+s.front.cycle:trial?'Essai · sans sauvegarde':'Niv. '+battle.n+' · '+Siege.seasons[s.front.weather][0]);
  set($('alive'),boss?'Colosse · '+Math.ceil(boss.hp)+' PV':'Horde · '+fmt(battle.remaining));
  const record=v.records[battle.n]?.duel||0;
  updateScore(s,boss,record);
  set($('amount'),fmt(s.coins));bar('horde',boss?boss.hp/boss.max:battle.remaining/(s.front?.endless?1000:battle.limit));
  const {friends,guard,exposed}=Siege.gateStatus(s,battle.gate);
  const hpText='Porte · '+s.hp+' / 100 PC'+(guard?' · +'+guard:'');
  set($('pc'),hpText+(exposed?' · '+exposed+' PC à risque':''));
  bar('health',s.hp/100);
  const risk=$('exposed');
  risk.style.left=(s.hp-exposed)+'%';
  risk.style.width=exposed+'%';
  $('health').parentNode.classList.toggle('danger',s.hp<=35);
  set($('rate'),friends>=Siege.ALLY_CAP?'Formation complète':rate(battle.roster.reduce((sum,k)=>sum+battle.rate(k),0))+' unités/s');
  const auto=$('auto');auto.classList.toggle('selected',s.auto);auto.setAttribute('aria-pressed',String(s.auto));
  set(auto,s.auto?'Auto activé':'Auto');
  for(let k of battle.roster)bar('progress-'+k,1-s.timers[k]*battle.rate(k));
  for(let i=0;i<battle.reserve;i++)$('bar-'+i).style.height=clamp(s.energy-i,0,1)*100+'%';
  const preferred=s.auto?Siege.defenseUnit(v):null;
  for(const el of $('troops').children){
    const chosen=preferred===el.dataset.unit;
    if(el.classList.contains('priority')!==chosen){
      el.classList.toggle('priority',chosen);
      const u=troops[el.dataset.unit];
      el.setAttribute('aria-label','Appeler '+u.pack+' '+u.name+' pour une charge'+(chosen?' · Renfort automatique':''));
    }
    const disabled=s.energy<1||Boolean(s.densityVersion&&friends+troops[el.dataset.unit].pack>Siege.ALLY_CAP);
    if(el.disabled!==disabled)el.disabled=disabled;
  }
  if(battle.book){
    castButton.disabled=!!castPending;
    castButton.setAttribute('aria-busy',String(!!castPending));
    set($('manaText'),castPending?'En cours…':Math.floor(s.mana)+' / '+battle.meter.max+' mana');
    const manaLabel='Ouvrir le grimoire · '+Math.floor(s.mana)+' sur '+battle.meter.max+' mana'+(castPending?' · lancement en cours':'');
    if(castButton.getAttribute('aria-label')!==manaLabel)castButton.setAttribute('aria-label',manaLabel);
    $('manaFill').style.width=(s.mana/battle.meter.max*100)+'%';
    if(pointer?.sign){const k=pointer.sign;set($('hint'),powers[k].name+' · '+battle.book[k].cost+' mana · '+(s.mana<battle.book[k].cost?'mana insuffisante':battle.spellAlly()?'avec '+heroes[v.equippedHero].name:
        s.front?.magic?.ready>s.t?'héros dans '+Math.ceil(s.front.magic.ready-s.t)+' s':'relâche pour lancer'));return}
  }else if(battle.pl){
    const ready=s.skill<=0&&(v.equippedPower!=='repair'||s.hp<100||battle.s.powerVersion&&!s.ward);
    if(!ready&&aiming)cancelGesture();
    $('enchant').disabled=!ready||castPending;
    $('enchant').classList.toggle('aiming',aiming);$('enchant').setAttribute('aria-pressed',String(aiming));
    $('enchant').setAttribute('aria-busy',String(castPending));
    set($('spellName'),castPending?powers[v.equippedPower].name+' · En cours…':(aiming?'Annuler · ':'')+powers[v.equippedPower].name+(s.skill>0?' · '+Math.ceil(s.skill)+' s':battle.s.swipeVersion&&!aiming?' · Viser':''));
  }
  if(battle.s.swipeVersion){
    $('gestureStatus').style.setProperty('--charge',Math.floor(s.swipeCredit*50)+'%');
    const support=battle.hl&&s.tactics?.readyAt!==undefined&&s.army.some(a=>a.k==='hero'&&a.hp>0)
      ?' · Frappe '+(s.tactics.readyAt>s.t?Math.ceil(s.tactics.readyAt-s.t)+' s':'prête'):
        battle.hl&&s.tactics?.rallies?' · Héros '+Math.max(0,Math.ceil(s.hero))+' s':'';
    const surge=s.supportVersion&&s.front&&battle.n>=3&&s.swipeCredit>=2&&s.t>=s.front.surgeAt;
    set($('gestureStatus'),surge?'Choc prêt · balaie un groupe'+support:(s.swipeHits?'Geste · '+fmt(Math.round(s.swipeDamage))+' dégâts · '+s.swipeKills+' élim.':'Geste · '+rate(battle.gestureSpec.damage)+' dégâts par coup')+support);
    if(castPending){set($('hint'),'Lancement en cours · confirmation du moteur.');return}
    if(aiming){
      const key=v.equippedPower;
      if(battle.pl>=2&&s.front&&runeHints[key]&&!quick?.drag){
        const rune=pointer?.spell&&battle.rune(pointer.path,performance.now()-pointer.started);
        set($('hint'),rune?({meteor:'Météorite',prison:'Prison',tempest:'Tempête'})[rune.id]+' · relâche pour lancer':runeHints[key]+' ou tracé simple');return;
      }
      const instructions={repair:'Trace devant la porte pour la protéger.',storm:'Trace depuis un ennemi, dirige les ricochets.',wave:'Balaie le front pour propager l’onde.',fire:'Dessine le feu sur le passage.'};
      set($('hint'),quick?.drag?'Relâche sur la carte · hors carte pour annuler':battle.s.powerVersion?instructions[v.equippedPower]:'Vise le groupe d’ennemis.');return
    }
  }
  if(s.front&&battle.n>=6&&s.army.some(a=>a.k==='fuse'&&a.special>0&&a.special<2)){
    set($('hint'),'Touche le cercle rouge pour désamorcer la charge !');return;
  }
  if(s.tactics?.signals!==undefined&&battle.n>=4&&s.army.some(a=>a.k==='herald'&&a.special>0&&a.special<=2)){
    set($('hint'),cameraMode===2?'Signal violet · passe en vue Carte !':battle.hl&&s.tactics.rallies&&s.hero>0&&!s.army.some(a=>a.k==='hero'&&a.hp>0)
      ?'Touche le cercle violet · accélère le retour du héros !':'Touche le cercle violet pour couper le signal !');return;
  }
  if(battle.n>=5&&s.swipeCredit>=2&&s.army.some(a=>battle.canParry(a))){
    set($('hint'),'Touche le chevron doré pour repousser l’ennemi !');return;
  }
  const titan=battle.n>=7&&s.front&&s.army.find(a=>a.k==='boss');
  if(titan){set($('hint'),Siege.lords[Siege.lord(battle.n)]+' · '+Math.ceil(titan.hp)+' PV · 20 PC par brèche');return}
  const rush=battle.assault();
  if(rush){
    const lane=rush.lane===0?'à gauche':rush.lane===battle.map.count-1?'à droite':'au centre';
    set($('hint'),(rush.active?'Percée ':'Assaut imminent ')+lane+' · surveille cette voie.');return;
  }
  if(s.tactics?.mark){
    set($('hint'),'Cible désignée · priorité au prochain coup allié');return;
  }
  if(s.swipeVersion&&battle.n<=2&&!s.auto&&s.energy>=1&&friends<Siege.ALLY_CAP){
    set($('hint'),battle.roster.length===1?'Charge prête · touche Lames pour un renfort.':'Charge prête · touche une troupe pour la déployer.');return;
  }
  if(s.swipeVersion&&battle.n===1&&!s.swipeHits&&s.t<12){
    set($('hint'),s.spawned?'Glisse le doigt sur les ennemis pour les blesser.':'Protège la porte · les Lames avancent seules.');return;
  }
  if(s.tactics&&s.t<12){
    set($('hint'),'Touche une cible pour la désigner ou balaie le groupe.');return;
  }
  if(boss){
    const percent=Math.floor(100*(boss.max-boss.hp)/boss.max);
    const target=[20,40,60,80].find(p=>p>Math.max(record,percent));
    set($('hint'),target?'Retire '+target+' % de ses PV pour une prime de 12 or.':'Arrête le Colosse avant la porte !');
    return;
  }
  if(battle.remaining<=10&&battle.remaining>0){
    set($('hint'),s.hordeMode?'Derniers ennemis : tiens la porte !':'Le Colosse approche. Prépare tes renforts !');
    return;
  }
  if(s.swipeVersion){set($('hint'),s.auto?'Balaie la horde · tes renforts restent automatiques.':s.energy<1?'Balaie la horde · renfort dans '+nextCharge()+' s':'Balaie la horde ou appelle des renforts.');return}
  set($('hint'),s.auto?'Renforts et tactiques automatiques.':s.energy<1?'Prochaine charge dans '+nextCharge()+' s · L’armée avance seule.':battle.pl&&v.equippedPower==='storm'?'Touche la horde pour viser la foudre.':'Touche une unité pour appeler son groupe.');
}
$('troops').onclick=e=>{
  const k=e.target.closest('button')?.dataset.unit;
  if(k&&!paused&&!sendOrder({type:'pack',k})&&battle.pack(k)){tone(260,.16);hud()}
};
$('speed').onclick=()=>{
  if(!battle)return;
  const options=Siege.speeds(battle.limit);
  speed=options[(options.indexOf(speed)+1)%options.length];sendOrder({type:'speed',rate:speed});$('speed').textContent='×'+speed;save();
};
$('auto').onclick=()=>{
  if(paused)return;
  battle.s.auto=v.auto=!v.auto;sendOrder({type:"auto",value:v.auto});hud();save();
  toast(v.auto?'Auto · '+troops[Siege.defensePlan(v).unit].name+' · plan dans Pause':'Tu commandes les renforts et les tactiques.');
};
const castButton=$('enchant');
castButton.onpointerdown=e=>{
  skipClick=false;
  if(battle?.book||!battle?.s.powerVersion||paused||pointer||quick||castPending||e.button!==0||!e.isPrimary||castButton.disabled)return;
  quick={id:e.pointerId,x:e.clientX,y:e.clientY,drag:false};
  castButton.setPointerCapture(e.pointerId);
};
function quickMove(e){
  if(!quick||quick.id!==e.pointerId)return;
  if(!quick.drag){
    if(Math.hypot(e.clientX-quick.x,e.clientY-quick.y)<10)return;
    if(!aiming)beginAim();
    quick.drag=true;skipClick=true;
  }
  const p=view.point(e.clientX,e.clientY),r=field.getBoundingClientRect();
  quick.target=inside(p)&&e.clientY>=r.top&&e.clientY<=r.bottom&&e.clientX>=r.left&&e.clientX<=r.right?p:null;
  view.setPreview(quick.target?[p]:null,v.equippedPower);
}
castButton.onpointermove=quickMove;
castButton.onpointerup=e=>{
  if(quick?.id!==e.pointerId)return;
  quickMove(e);
  const g=quick;quick=null;
  if(!g.drag)return;
  if(!g.target){cancelGesture();hud();return}
  view.setPreview(null);
  releaseSpell({spell:v.equippedPower,start:g.target,path:[g.target]},g.target);
};
castButton.onpointercancel=castButton.onlostpointercapture=e=>{
  if(quick?.id===e.pointerId){cancelGesture();hud()}
};
castButton.onclick=e=>{
  if(skipClick&&e.detail){skipClick=false;return}
  if(pointer||quick)return;
  if(paused||!battle||castPending)return;
  if(battle.book){
    if(battle.s.result||battle.s.choice!==null)return;
    disconnect();cancelGesture();paused=true;save();spellPage(Siege.learned(v)[0]);return;
  }
  if(!battle.s.swipeVersion){if(battle.power()){tone(310,.5);hud()}return}
  if(aiming){cancelGesture();hud();return}
  if(battle.s.skill>0)return;
  beginAim();
};
function beginAim(){
  aiming=true;battle.manualAim=true;sendOrder({type:"aim",value:true});frameCamera(0);hud();
};
function zap(x,y){
  if(paused||!battle)return;
  if(!battle.pl||v.equippedPower!=='storm')return;
  if(battle.strike(x,y)){tone(128,.32,'triangle',.09);hud()}
  else toast(battle.s.skill>0?'Foudre en recharge':'Vise un groupe de la horde.');
}
const field=$('battle');
function cancelGesture(){
  const capture=quick?.id;quick=null;
  if(capture!=null&&castButton.hasPointerCapture(capture))castButton.releasePointerCapture(capture);
  const id=pointer?.id;pointer=null;aiming=false;
  if(id!=null&&field.hasPointerCapture?.(id))field.releasePointerCapture(id);
  if(battle){battle.clearSwipe();battle.manualAim=false;sendOrder({type:"aim",value:false})}
  view?.clearTrail();
}
const inside=p=>p&&p.x>=0&&p.x<=Siege.W&&p.y>=0&&p.y<=battle.height;
const spellColors={storm:'#a5eaff',wave:'#84d9ff',fire:'#ffac61',repair:'#91ffc0'};
field.onpointerdown=e=>{
  if(paused||castPending||!battle||!view||battle.s.result||battle.s.choice!==null||pointer||quick||e.isPrimary===false||e.button!==0)return;
  const p=view.point(e.clientX,e.clientY);
  if(!inside(p))return;
  if(!battle.s.swipeVersion){zap(p.x,p.y);return}
  e.preventDefault();field.setPointerCapture?.(e.pointerId);
  pointer={started:performance.now(),id:e.pointerId,start:p,last:p,moved:false,spell:aiming?v.equippedPower:null,path:[p],length:0,outside:false};
  if(pointer.spell&&battle.s.powerVersion)view.setPreview(pointer.path,pointer.spell,0);
  else view.trace(p,p,pointer.spell?spellColors[pointer.spell]:'#c5f5ff');
};
function dragPoint(e){
  if(!pointer||e.pointerId!==pointer.id||paused||!battle||!view)return;
  const p=view.point(e.clientX,e.clientY);
  if(!inside(p)){pointer.last=null;pointer.outside=true;return}
  const a=pointer.last;
  if(!a){pointer.last=p;pointer.moved=true;return}
  if(Math.hypot(p.x-a.x,p.y-a.y)<1.5)return;
  pointer.moved=true;pointer.last=p;
  if(battle.book&&!pointer.outside){
    appendSign(pointer.path,p);
    const k=Siege.readGlyph(pointer.path)?.key;
    pointer.sign=battle.book[k]?k:null;
    view.setPreview(pointer.path,'glyph',0,pointer.sign);
  }
  if(pointer.spell&&battle.s.powerVersion){
    if(pointer.outside)return;
    const q=pointer.path.at(-1),d=Math.hypot(p.x-q.x,p.y-q.y),remaining=(battle.s.front&&battle.pl>=2&&['storm','wave'].includes(pointer.spell)?Math.max(305,Siege.spellLength(pointer.spell,battle.pl)):Siege.spellLength(pointer.spell,battle.pl))-pointer.length;
    if(d>0&&remaining>0&&pointer.path.length<192){
      const len=Math.min(d,remaining);
      pointer.path.push({x:q.x+(p.x-q.x)*len/d,y:q.y+(p.y-q.y)*len/d});pointer.length+=len;
    }
    view.setPreview(pointer.path,pointer.spell,pointer.length);
  }else{
    view.trace(a,p,pointer.spell?spellColors[pointer.spell]:'#c5f5ff');
    if(!pointer.spell)queueAttack(a,p);
  }
}
field.onpointermove=e=>{
  if(!pointer||pointer.id!==e.pointerId)return;
  e.preventDefault();
  const events=e.getCoalescedEvents?.();
  for(const ev of events?.length?events:[e])dragPoint(ev);
};
field.onpointerup=e=>{
  if(!pointer||pointer.id!==e.pointerId)return;
  dragPoint(e);
  const p=view.point(e.clientX,e.clientY),g=pointer;pointer=null;
  if(field.hasPointerCapture?.(e.pointerId))field.releasePointerCapture(e.pointerId);
  view?.setPreview(null);
  if(!inside(p)||paused||g.spell&&g.outside)return;
  if(g.spell)releaseSpell(g,p);
  else if(!g.moved)queueAttack(p,p);
  else if(battle.book&&!g.outside)releaseSign(g.path);
};
function releaseSpell(g,p){
    const dest=g.spell==='storm'?g.start:p;
    const hold=g.started?performance.now()-g.started:0;
    if(sendOrder({type:'cast',path:g.path,hold})){castPending=true;hud();return}
    const cast=battle.s.powerVersion?battle.castGesture(g.path,hold):battle.power(dest.x,dest.y);
    if(cast){aiming=false;battle.manualAim=false;tone(310,.22,'triangle',.06);hud()}
    else toast(g.spell==='repair'?'Trace devant la porte.':g.spell==='fire'?'Trace sur un passage de la horde.':'Vise un groupe d’ennemis.');
}
field.onpointercancel=e=>{if(pointer?.id===e.pointerId)cancelGesture()};
field.onlostpointercapture=e=>{if(pointer?.id===e.pointerId)cancelGesture()};
function resume(){closeBox();paused=false;acc=0;prev=performance.now();hud()}
function trialControls(){
  const box=document.createElement('div');box.className='practice';
  const url=new URL(location.href),dense=battle.s.crowdCap===900;
  box.innerHTML='<small>Recommencer sur la même carte</small>';
  for(const key of [...Object.keys(powers),'density']){
    const btn=document.createElement('button'),more=key==='density';
    btn.textContent=more?'Passer à '+(dense?600:900)+' ennemis':powers[key].name;
    btn.classList.toggle('selected',key===v.equippedPower);
    btn.onclick=()=>{url.searchParams.set(more?'horde':'sort',more?(dense?'600':'900'):key);if(location.href===url.href)location.reload();else location.replace(url.href)};
    box.append(btn);
  }
  $('box').append(box);
}
function pause(){
  if(!battle||paused||battle.s.result||battle.s.choice!==null)return;
  const backend=(simulation?'Worker':'Local')+' · '+view.backend;
  disconnect();cancelGesture();paused=true;save();
  const s=battle.s,goals=currentGoals(),next=goals?.next;
  const objective=s.front?.endless?'Survis aux vagues de 1 000 ennemis.':s.hordeMode?
    'Garde la porte debout jusqu’à la fin de la horde.':'Arrête le Colosse avant la porte, même s’il reste 100 PC.';
  const stock=Math.floor(s.energy);
  const lines=[stock?stock+(stock>1?' charges disponibles.':' charge disponible.'):'Prochaine charge dans '+nextCharge()+' s.'];
  if(s.hordeMode)lines.push('Les hachures montrent les PC menacés si tous les ennemis au-delà des pointillés passent avec les protections actuelles.');
  if(!s.front?.endless&&s.perks.length<Siege.tacticsAt.length)lines.push('Les traits sur la jauge indiquent les choix d’avantage à '+Siege.tacticsAt.map(f=>Math.round(f*100)+' %').join(' et ')+'.');
  lines.push('Touche une troupe pour dépenser une charge. Réserve maximale de '+battle.reserve+'.');
  if(s.swipeVersion)lines.push('Balaie un groupe pour le blesser.'+(s.tactics?' Touche une cible pour renforcer le prochain coup allié pendant 2 s.':''));
  if(s.hordeMode&&battle.n>=5&&s.swipeVersion)lines.push('Jauge pleine, touche le chevron doré pour repousser sa cible.');
  if(battle.book)lines.push('Trace un signe sur le terrain. Touche la barre de mana pour revoir les sorts.');
  else if(battle.pl)lines.push('Touche ton pouvoir, puis vise sur la carte.');
  lines.push('Auto suit ton plan de défense. Les choix déjà pris restent actifs jusqu’à la fin du combat.'+(battle.book?' Tu gardes la main sur les sorts.':''));
  if(s.front){
    const [sky,effect]=Siege.seasons[s.front.weather];
    lines.push(sky+' · '+effect);
    if(s.front.endless)lines.push('Chaque vague ajoute 14 % de PV aux ennemis. Seul l’or est conservé.');
    else if(Siege.eliteCount(battle.n,battle.limit))lines.push('Un Colosse qui passe coûte 20 PC.');
  }
  if(s.gemLoot)lines.push(fmt(s.gemLoot)+' gemmes trouvées pendant ce combat.');
  const pending=[];
  if(goals?.pendingGold)pending.push(fmt(goals.pendingGold)+' or');
  if(goals?.pendingGems)pending.push(goals.pendingGems+' gemmes');
  const danger=Siege.gateStatus(s,battle.gate);
  const threat=danger.exposed?'<small class="pending">'+danger.count+(danger.count===1?' ennemi près de la porte':' ennemis près de la porte')+' · '+danger.exposed+' PC à risque</small>':'';
  const progress=next?'<div class="goalTrack"><strong>'+fmt(s.kills)+' / '+fmt(next.target)+' éliminations</strong><b>+'+goalLabel(next)+'</b></div>'+
    '<progress aria-label="Prochain palier" max="'+next.target+'" value="'+s.kills+'"></progress>':'';
  const warning=pending.length?'<small class="pending">En terminant ce combat, même en cas de défaite · +'+pending.join(' et ')+'<br>Rentrer maintenant annule ces primes.</small>':'';
  modal('En pause',place(battle.n,!s.mapVersion)+' · '+backend,
    '<section class="battlePlan"><b>'+fmt(battle.remaining)+(battle.remaining===1?' ennemi restant · ':' ennemis restants · ')+s.hp+' PC</b><div>'+objective+'</div>'+threat+progress+warning+'</section>'+
    '<button class="action" id="resume">Reprendre</button>'+
    '<details class="battleHelp" id="planDetails"><summary>Plan de défense · Auto</summary>'+orderPanel()+'<button class="action" id="resumePlan">Reprendre le combat</button></details>'+
    '<details class="battleHelp"><summary>Commandes et conditions du combat</summary><ul>'+lines.map(line=>'<li>'+line+'</li>').join('')+'</ul></details>'+
    '<button id="audio">'+(v.sound?'Couper le son':'Activer le son')+'</button><button id="quit">Rentrer avec '+fmt(s.coins)+' or</button>');
  bindOrders();
  $('resumePlan').onclick=$('resume').onclick=resume;
  $('audio').onclick=()=>{v.sound=!v.sound;set($('audio'),v.sound?'Couper le son':'Activer le son');save()};
  if(trial){$('quit').textContent='Quitter l’essai';trialControls()}
  $('quit').onclick=()=>{if(trial){location.replace('./');return}battle.settle('retreat');closeBox();show('village')};
}
$('pause').onclick=pause;
function offer(){
  const s=battle.s;cancelGesture();paused=true;
  modal('Choisis un avantage','Conseil de guerre · '+(s.choice+1)+' / 2',
    '<p>'+(s.auto?'Les renforts automatiques reprendront après ton choix.':'Actif jusqu’à la fin de cette expédition.')+'</p><div class="picks">'+choices[s.choice].map((c,i)=>'<button data-pick="'+i+'">'+icon(c.icon)+'<b>'+c.name+'</b><small>'+c.desc+'</small><span>Choisir</span></button>').join('')+'</div>');
  for(const el of $('box').querySelectorAll('[data-pick]'))el.onclick=()=>{
    battle.pick(+el.dataset.pick);save();resume();tone(682,.27);
  };
}
function magicReport(s){
  const m=s.front?.magic;if(!m)return '';
  const lines=[];
  if(m.answers&&heroes[v.equippedHero])lines.push(heroes[v.equippedHero].name+' × '+m.answers+' · '+(m.pushed?m.pushed+' ennemis repoussés':m.healed?Math.ceil(m.healed)+' PV rendus':Math.round(m.damage)+' dégâts'));
  if(m.signals)lines.push('Foudre · '+m.signals+' signaux interrompus');
  if(m.defused)lines.push('Onde · '+m.defused+' charges désamorcées');
  if(m.ashes)lines.push('Brasier · '+m.ashes+' réanimations empêchées');
  if(m.refund)lines.push('Rempart · +'+Math.round(m.refund)+' mana');
  return lines.length?'<p class="gestureReport">'+lines.join('<br>')+'</p>':'';
}
// Une suggestion ouvre la fiche habituelle. Seul le bouton de la fiche dépense l’or.
function trainingIdea(){
  const labels={rate:'Délai',hp:'Points de vie',hit:'Dégâts'};
  const ideas=[];
  for(const key of battle.roster){
    const base=stats(key,v);
    for(const id of Object.keys(labels)){
      const cost=quote(v,key,id);
      if(cost>v.gold)continue;
      const after=stats(key,v,id)[id];
      ideas.push({key,id,cost,text:id==='rate'?summonDelay(base.rate,after):labels[id]+' · '+fmt(base[id])+' → '+fmt(after)});
    }
  }
  return ideas.sort((a,b)=>a.cost-b.cost)[0];
}
function attemptSummary(s){
  const prior=s.result.previousKills;
  if(!Number.isSafeInteger(prior)||prior<0||prior>battle.limit||trial||adminSession)return '';
  const diff=s.kills-prior;
  return '<small class="attemptDelta">'+(diff?(diff>0?'+':'−')+fmt(Math.abs(diff))+' élimination'+(Math.abs(diff)>1?'s':'')+' par rapport au dernier essai':'Autant d’éliminations qu’au dernier essai')+'</small>';
}
function result(){
  cancelGesture();paused=true;const {n,s}=battle,win=s.result.reason==='win',k=keys[n];
  const d=s.duel,ps=s.powerStats;
  const supportReport=(s.tactics?.links?'<p class="gestureReport">'+heroes[v.equippedHero].name+' · interventions coordonnées × '+fmt(s.tactics.links)+'</p>':'')+
    (s.tactics?.stops||s.tactics?.signals?'<p class="gestureReport">Signaux interrompus · '+s.tactics.stops+' / '+(s.tactics.stops+s.tactics.signals)+
      (s.tactics.savedTime?' · Retour du héros avancé de '+Number(s.tactics.savedTime.toFixed(1))+' s':'')+'</p>':'');
  const aid=magicReport(s)+(s.front?.recovery?'<p class="gestureReport">Soutien du village · '+s.front.recovery+' or inclus dans le total</p>':'')+
    (s.front?.surges?'<p class="gestureReport">Chocs de balayage · '+fmt(s.front.surges)+'</p>':'');
  const runes=!battle.book&&s.front?.runic?'<p class="gestureReport">Sorts avancés · '+s.front.runic+'</p>':'';
  const comboReport=s.tactics?.combos?'<p class="gestureReport">Frappes coordonnées · '+fmt(s.tactics.combos)+' · +'+rate(s.tactics.damage)+' dégâts</p>':'';
  const spellReport=ps?.casts?'<p class="gestureReport">Pouvoir · '+fmt(ps.casts)+' lancement(s)'+(ps.hits?' · '+fmt(Math.round(ps.damage))+' dégâts · '+fmt(ps.kills)+' éliminations':'')+(ps.healed||ps.prevented?' · '+fmt(ps.healed)+' PC restaurés · '+fmt(ps.prevented)+' PC protégés':'')+'</p>':'';
  const detail=d?'<div class="duelReport"><div class="line between"><b>PV retirés · '+d.pct+' %</b><span>'+(d.pct>d.previous?'Record !':'Record '+d.previous+' %')+'</span></div><div class="meter"><i style="width:'+d.pct+'%"></i></div><small>Record précédent · '+d.previous+' %'+(d.defense?' · Défense +'+d.defense+' or':'')+(d.bonus?' · Paliers +'+d.bonus+' or':'')+'</small></div>':'';
  const building=trial?null:keys.find((key,i)=>Siege.access(v,i+1)&&!v.levels[key]);
  const missing=building?quote(v,building)-v.gold:0;
  const idea=!win&&!trial&&!adminSession&&!s.front?.endless&&s.hordeMode&&!building?trainingIdea():null;
  const shortcut=idea?'<button class="idea" id="reviewTraining">'+unitArt(idea.key)+'<span>Voir les '+troops[idea.key].name+'<small>'+idea.text+'</small></span>'+currency(idea.cost)+'</button>':building&&missing<=0?'<button id="reviewBuild">Voir la construction · '+troops[building].building+'</button>':'';
  const tip=idea?'':building?(missing>0?'Il manque '+fmt(missing)+' or pour construire le bâtiment « '+troops[building].building+' ».':'Tu peux construire le bâtiment « '+troops[building].building+' » pour '+fmt(quote(v,building))+' or.'):win?(k&&!v.levels[k]?troops[k].building+' disponible au village.':'La prochaine expédition est ouverte.'):v.levels.blade===1&&v.gold>=30?'Au Campement, 30 or suffisent pour renforcer les Lames.':s.breaches>0&&n===1?'Augmente les invocations ou les PV des Lames pour limiter les brèches.':v.gold>=quote(v,'blade')?'Tu peux améliorer le campement au village.':'Appelle des renforts quand le front recule.';
  if(s.front?.endless){
    modal('Veille terminée','Vague '+s.front.cycle,magicReport(s)+'<p>'+fmt(s.kills)+' éliminations · '+s.breaches+' brèches</p><p>Record · '+fmt(v.survival||0)+' éliminations</p><div class="prize">'+currency(s.coins)+'</div>'+reportView(s.report,n)+'<button id="backVillage">Retour au village</button><button id="next">Rejouer la survie</button>');
    $('backVillage').onclick=()=>show('village');$('next').onclick=()=>start(10,null,true);return;
  }
  const breakdown=(s.swipeVersion&&s.swipeHits?'<p class="gestureReport">Geste · '+fmt(s.swipeHits)+' impacts · '+fmt(s.swipeKills)+' éliminations · '+fmt(Math.round(s.swipeDamage))+' dégâts</p>':'')+aid+runes+comboReport+supportReport+spellReport;
  modal(win?'Victoire':s.boss==='escaped'?'Le colosse est passé':'Porte détruite','Niveau '+n+' · '+place(n,!s.mapVersion),
    '<div class="resultStats"><div><small>Éliminations</small><b>'+fmt(s.kills)+'</b></div><div><small>Brèches</small><b>'+fmt(s.breaches)+'</b></div><div><small>Porte</small><b>'+s.hp+' / 100</b></div><div><small>Durée</small><b>'+Math.round(s.t)+' s</b></div></div><p>'+(s.boss==='escaped'?'Colosse · '+s.bossLeft+' PV restants':win?(s.hordeMode?'Horde épuisée':'Colosse vaincu'):fmt(battle.remaining)+' ennemis restants')+'</p>'+attemptSummary(s)+detail+'<div class="prize">'+currency(s.coins)+(s.result.gems?currency(s.result.gems,'gem'):'')+'</div>'+
    (s.front?.bounty?'<p class="paidBounty">Dont '+fmt(s.front.bounty)+' or de prime de campagne</p>':'')+
    (!win&&s.front?.contract?bountyPanel(n):'')+(tip?'<p>'+tip+'</p>':'')+shortcut+'<button class="action" id="backVillage">Retour au village</button><button id="next">'+(win?'Continuer · Niveau '+(n+1):'Réessayer')+'</button>');
  if(trial){
    trialControls();$('backVillage').textContent='Quitter l’essai';$('next').textContent='Rejouer l’essai';
    $('backVillage').onclick=()=>location.replace('./');$('next').onclick=()=>location.reload();return;
  }
  if(idea)$('reviewTraining').onclick=()=>{
    show('village');
    if(blocked)return;
    purchase(idea.key);
    const target=$('train-'+idea.id);
    target.classList.add('suggested');
    target.querySelector('span').insertAdjacentHTML('beforeend','<small>Suggestion · dernier combat</small>');
    target.focus({preventScroll:true});target.scrollIntoView({block:'nearest'});
  };
  else if(shortcut)$('reviewBuild').onclick=()=>{show('village');if(!blocked)purchase(building)};
  $('backVillage').onclick=()=>{closeBox();show('village')};
  $('next').onclick=()=>start(win?n+1:n);
  tone(win?830:133,.6,'triangle',.08);
}
document.addEventListener('keydown',e=>{
  if(!blocked&&e.key==='Escape'){
    if(!$('modal').hidden){if($('resume')?.isConnected&&battle&&!battle.s.result&&battle.s.choice===null)resume();else if(!battle)returnFromShop()}
    else if(battle)pause();
  }
});
document.addEventListener('visibilitychange',()=>{
  lastPaint=null;
  if(!blocked&&document.hidden){pause();save()}
  prev=performance.now();acc=0;
});
let leaving=false,lockRetry;
addEventListener('pagehide',()=>{
  leaving=true;clearTimeout(lockRetry);
  disconnect();save();writable=false;releaseLock?.();
});
function frame(t){
  requestAnimationFrame(frame);
  if(blocked)return;
  if(!battle){
    if(document.hidden)return;
    if(t>=panAt){
      const event=villageMoment(t);
      const label=event?.site?(troops[event.site]?.building||(event.site==='vault'?'Trésorerie':'Autel du Geste')):
        event?.kind==='win'?'Défilé de victoire':event?.kind==='loss'?'Réparation de la porte':null;
      if(lastPaint!==null&&!stillVillage.matches)villageTime+=clamp((t-lastPaint)/1000,0,.08);
      lastPaint=t;
      walkCaption=pan(villageTime,event,stillVillage.matches);
      const activity=tab==='village'&&walkCaption.split(' · ')[1];
      set($('region'),label||activity||'Valbrume · Niveau '+v.maxLevel);
      if(promenade){
        set($('box').querySelector('.eyebrow'),label||walkCaption);
        refreshSceneButton();
      }
      copyVillage();
      panAt=t+(stillVillage.matches?1000:30);
    }
    return;
  }
  if(paused)return;
  const elapsed=clamp((t-prev)/1000,0,.12);view.quality.sample(t-prev);prev=t;
  // Ne jamais rattraper une longue dette de simulation au détriment du tactile.
  connect();
  if(simulation&&performance.now()-lastFrame>1800)fallback();
  acc=simulation?0:Math.min(.25,acc+elapsed*speed);
  const s=battle.s,deadline=performance.now()+9;
  while(acc>=DT&&!s.result&&s.choice===null){
    battle.step();acc-=DT;
    if(performance.now()>=deadline)break;
  }
  if(battle.events.length){
    for(const e of battle.events){
      if(e.type==='cycle')toast('Vague '+s.front.cycle+' · la horde se renforce');
      else if(e.type==='boss'){toast(battle.s.hordeMode?'Colosse dans la horde · Brèche : 20 PC':'Colosse · S’il passe, la porte tombe !');tone(102,.5,'triangle',.12)}
      else if(e.type==='breach')tone(95,.12,'triangle');
      else if(e.type==='silence')tone(975,.13,'triangle',.05);
      else if(e.type==='link')tone(550,.15,'sine',.045);
      else if(e.type==='combo')tone(720,.09,'triangle',.04);
      else if(e.type==='swipeHit'&&e.x%3<1)tone(430,.045,'triangle',.018);
      else if(e.type==='cut'&&e.x%8<1)tone(350,.044,'triangle',.018);
    }
    view.consume(battle.events);battle.events.length=0;
  }
  frameCamera(elapsed);
  if(pointer?.spell==='fire')view.setPreview(pointer.path,'fire',pointer.length,performance.now()-pointer.started);
  view.paint(s.result||s.choice!==null?1:simulation?clamp((performance.now()-lastFrame)*speed/(DT*1000),0,1):clamp(acc/DT,0,1));
  if(s.result||s.choice!==null){hud();save();if(s.result)result();else offer();return}
  if(t>hudAt){hud();hudAt=t+86}
  if(t>saveAt){save();saveAt=t+8000}
}
function boot(){
  if(trial){
    v.maxLevel=7;v.sound=false;const spell=new URLSearchParams(location.search).get('sort');
    v.equippedPower=Object.hasOwn(powers,spell)?spell:'storm';v.collection.powers[v.equippedPower]=6;
    v.levels={blade:19,bow:14,pike:14};start(7);return;
  }
  if(!navigator.locks){restore();return}
  claimSave(false);
}
// Une requête en file prendrait la main pendant un simple rechargement du premier onglet.
function claimSave(waiting){
  if(leaving)return;
  if(waiting&&document.hidden){
    document.addEventListener('visibilitychange',()=>claimSave(true),{once:true});
    return;
  }
  navigator.locks.request(STORE,{ifAvailable:true},lock=>{
    if(leaving)return;
    if(!lock||(waiting&&document.hidden)){
      if(!waiting)stopWriting('La partie est ouverte dans un autre onglet. Ferme l’autre onglet pour reprendre ici automatiquement.');
      lockRetry=setTimeout(()=>claimSave(true),1500);
      return;
    }
    return new Promise(resolve=>{
      releaseLock=resolve;
      if(waiting){blocked=false;paused=false;closeBox()}
      restore();
    });
  }).catch(()=>{if(!leaving)stopWriting('Accès à la sauvegarde indisponible.')});
}
addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
boot();requestAnimationFrame(frame);
