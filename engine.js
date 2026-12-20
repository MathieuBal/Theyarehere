/* They Are Here · simulation indépendante du rendu et de l'horloge du navigateur. */
'use strict';
const Siege = (() => {
  const W=400, H=510, GATE=474, DT=1/40;
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  const mix=(a,b,t)=>a+(b-a)*t;
  function rng(seed) {
    return ()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  }
  const balance={bossHP:825,bruteShare:.10,duel:45,milestone:12,bladeBonus:.115};
  const bestiary={
    rage:{level:3,name:'Berserker',cost:4,trait:'Accélère de 48 % sous la moitié de ses PV.',tip:'Achève-le avec une frappe coordonnée.'},
    aegis:{level:5,name:'Protecteur',cost:5,trait:'Intercepte 45 % des dégâts directs des troupes sur ses voisins arrière.',tip:'Désigne son bouclier ou utilise un sort.'},
    fuse:{level:6,name:'Incendiaire',cost:4,trait:'Explose après 1,4 s au contact.',tip:'Touche le cercle rouge pour désamorcer sa charge.'},
    grave:{level:8,name:'Nécromancien',cost:5,trait:'Réanime un Rôdeur proche pour 4 s, une seule fois.',tip:'Élimine le crâne vert avant la mêlée.'},
    mob:{name:'Rôdeur',cost:3,trait:'Avance en groupe.',tip:'Balaie les rangs serrés avant le contact.'},
    imp:{name:'Éclaireur',cost:3,trait:'Rapide et fragile.',tip:'Touche les éclaireurs qui dépassent ta première ligne.'},
    brute:{name:'Brute',cost:6,trait:'Lente, résistante et puissante au contact.',tip:'Envoie des renforts avant qu’elle atteigne la porte.'},
    herald:{name:'Porte-étendard',cost:4,trait:'Accélère jusqu’à 8 ennemis proches pendant 2,5 s.',tip:'Touche le cercle violet pour couper les liens. Si le héros est absent, il revient jusqu’à 6 s plus tôt.'},
    boss:{name:'Colosse',cost:20,trait:'Avance même au contact et frappe autour de lui.',tip:'Garde des renforts pour sa traversée. Son cercle annonce une frappe de zone.'}
  };
  const makeReport=()=>Object.fromEntries(Object.keys(bestiary).map(k=>[k,{kills:0,breaches:0,loss:0}]));
  const troops={
    blade:{name:'Lames',building:'Campement',role:'Mêlée rapide',rate:.25,hp:34,hit:10,range:14,period:.56,cost:0,price:30,pack:1},
    pike:{name:'Piquiers',building:'Caserne',role:'Frappe deux cibles',rate:.19,hp:34,hit:17,range:24,period:.76,cost:365,price:175,pack:2},
    bomb:{name:'Alchimistes',building:'Atelier',role:'Explosion de zone',rate:.19,hp:20,hit:16,range:58,period:1.65,cost:810,price:275,pack:2},
    bow:{name:'Arbalétriers',building:'Archerie',role:'Tir perforant',rate:.22,hp:23,hit:30,range:83,period:1.05,cost:1540,price:410,pack:2},
    ward:{name:'Gardiens',building:'Bastion',role:'Protège les alliés',rate:.20,hp:110,hit:22,range:17,period:.83,cost:2700,price:575,pack:2}
  };
  const keys=Object.keys(troops);
  const previousTroops={blade:troops.blade,pike:{...troops.pike,rate:.16,hp:26,hit:15},bomb:{...troops.bomb,rate:.17,hp:15,hit:12},bow:{...troops.bow,rate:.2,hp:17,hit:25},ward:{...troops.ward,rate:.18,hp:90,hit:18}};
  const heroes={
    watch:{answer:'Repousse les trois ennemis les plus avancés près du signe, hors Colosses.',link:'Le Veilleur repousse deux ennemis proches.',name:'Le Veilleur',desc:'Toutes les 6 s, une lame de lumière balaie le front.',hp:145,hit:28,cd:6},
    iron:{answer:'Soigne les deux alliés les plus blessés près du signe et les protège pendant 1 s.',link:'La Sentinelle protège trois alliés proches.',name:'La Sentinelle',desc:'Toutes les 5 s, soigne et protège les alliés proches.',hp:235,hit:20,cd:5},
    ash:{answer:'Frappe la cible qui a le plus de PV près du signe, même un Colosse.',link:'Cendre brûle jusqu’à trois ennemis voisins.',name:'Cendre',desc:'Toutes les 7 s, embrase un groupe à distance.',hp:95,hit:40,cd:7}
  };
  const powers={
    storm:{name:'Foudre',desc:'Trace le départ et la direction de l’arc. Il ricoche sur de vrais relais ; un trou dans le flux le coupe.',cd:18},
    wave:{name:'Onde',desc:'Balaie le front : une onde parcourt ton tracé et repousse les créatures vers l’amont.',cd:14},
    fire:{name:'Brasier',desc:'Dessine une traînée enflammée pendant 4 s. Un toucher pose un foyer circulaire.',cd:20},
    repair:{name:'Rempart',desc:'Trace devant la porte pour restaurer ses PC et créer un bouclier temporaire.',cd:23}
  };
  const choices=[
    [{id:'rush',name:'Relève',icon:'blade',desc:'+20 % de troupes invoquées par seconde.'},
     {id:'armor',name:'Cuirasse',icon:'ward',desc:'L’armée subit 20 % de dégâts en moins.'}],
    [{id:'fury',name:'Ferveur',icon:'fire',desc:'Toutes les troupes frappent 25 % plus vite.'},
     {id:'bolt',name:'Réserves',icon:'storm',desc:'Les renforts se rechargent deux fois plus vite.'}]
  ];
  // Les anciennes sauvegardes conservent Lames / Relève / Ferveur.
  function defenseUnit(v){
    const unit=v.defense?.unit;
    return keys.includes(unit)&&v.levels[unit]?unit:'blade';
  }
  function defensePlan(v){
    const prefs=v.defense;
    const unit=defenseUnit(v);
    const picks=choices.map((pair,i)=>{
      const id=prefs?.picks?.[i];
      return id==='ask'||pair.some(c=>c.id===id)?id:pair[0].id;
    });
    return {unit,picks};
  }
  const places=['Les Deux Pins','La Serpentine','Trois Rivières','Le Col des brumes','La Combe rouge','Le Val englouti'];
  const regions=[...places,'Les Gorges de cendre','La Chaussée des morts','Les Trois Sanctuaires','Le Canyon d’obsidienne','Les Landes gelées','Les Ruines du royaume'];
  const place=(n,legacy=false)=>(legacy?places:regions)[(n-1)%(legacy?places.length:regions.length)];
  // Les six premières zones conservent leurs tracés équilibrés ; les six suivantes
  // disposent de familles propres, avec des variantes déterministes par graine.
  const profiles=[
    {count:2,fork:230,bend:64,cycle:280,shape:.24},
    {count:1,fork:245,bend:23,cycle:430,shape:0},
    {count:3,fork:220,bend:40,cycle:350,shape:.12},
    {count:2,fork:252,bend:55,cycle:260,shape:.32},
    {count:1,fork:236,bend:48,cycle:320,shape:.20},
    {count:3,fork:245,bend:28,cycle:410,shape:0}
  ];
  const mapProfile=n=>n<=6?null:profiles[(n-7)%profiles.length];
  // Le geste de base est gratuit. L'autel est un investissement militaire distinct.
  const gesture=()=>({built:false,pool:0,regen:0,focus:0,impact:0,width:0,tempo:0});
  const gestureLimits={pool:8,regen:8,focus:5,impact:20,width:10,tempo:12};
  function gestureCost(v,k){
    if(k==='built')return 35;
    if(!Object.hasOwn(gestureLimits,k))return Infinity;
    return Math.round(({pool:55,regen:75,focus:100,impact:35,width:45,tempo:50})[k]*1.36**(v.gesture?.[k]||0));
  }
  function gestureStats(v,preview){
    const g=v.gesture||gesture(),rank=k=>clamp((g.built?g[k]||0:0)+(preview===k?1:0),0,gestureLimits[k]);
    return {damage:(g.built?2.8:2.4)*1.22**rank('impact'),radius:(g.built?8:7)+1.25*rank('width'),tempo:(g.built?3.2:3)*1.15**rank('tempo')};
  }
  function improveGesture(v,k){
    if(k!=='built'&&!Object.hasOwn(gestureLimits,k))return false;
    if(['pool','regen','focus'].includes(k)&&!learned(v).length)return false;
    const g=v.gesture||gesture(),cost=gestureCost(v,k);
    if(k==='built'?g.built:!g.built||g[k]>=gestureLimits[k])return false;
    if(v.gold<cost)return false;
    v.gesture=g;v.gold-=cost;
    if(k==='built')g.built=true;else g[k]=(g[k]||0)+1;
    return true;
  }
  function segmentDistance(x,y,p,q){
    const dx=q.x-p.x,dy=q.y-p.y,len=dx*dx+dy*dy;
    const t=len?clamp(((x-p.x)*dx+(y-p.y)*dy)/len,0,1):0;
    return {d:(x-p.x-t*dx)**2+(y-p.y-t*dy)**2,t};
  }
  // Longueur indépendante de la fréquence des événements et du zoom.
  const stormLimit=rank=>[0,5,6,7,9,12,16,22,30,40,52,66,80,96][clamp(rank,0,13)];
  const spellLength=(k,rank)=>k==='storm'?Math.min(520,60+36*(rank-1)):k==='repair'?Math.min(120,54+5*(rank-1)):Math.min(180,(k==='fire'?42:48)+10*(rank-1));
  function spellPath(raw,k,rank,height){
    if(!Array.isArray(raw)||!raw.length||raw.length>192||!Object.hasOwn(powers,k)||!rank)return null;
    const max=spellLength(k,rank),path=[];let length=0;
    for(const p of raw){
      if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>W||p.y<0||p.y>height)return null;
      if(!path.length){path.push({x:p.x,y:p.y});continue}
      const q=path.at(-1),d=Math.hypot(p.x-q.x,p.y-q.y);
      if(d<1)continue;
      const take=Math.min(d,max-length);
      if(take<=0)break;
      path.push({x:mix(q.x,p.x,take/d),y:mix(q.y,p.y,take/d)});
      length+=take;if(length>=max||path.length>=192)break;
    }
    return {path,length};
  }
  function pathPoint(path,length){
    let rest=length;
    for(let i=1;i<path.length;i++){
      const a=path[i-1],z=path[i],d=Math.hypot(z.x-a.x,z.y-a.y);
      if(rest<=d||i===path.length-1)return {x:mix(a.x,z.x,clamp(rest/d,0,1)),y:mix(a.y,z.y,clamp(rest/d,0,1)),dx:(z.x-a.x)/d,dy:(z.y-a.y)/d};
      rest-=d;
    }
    return {...path[0],dx:0,dy:-1};
  }
  function pathDistance(a,path){
    if(path.length===1)return {d:(a.x-path[0].x)**2+(a.y-path[0].y)**2,along:0,dx:0,dy:-1};
    let best={d:Infinity,along:0},along=0;
    for(let i=1;i<path.length;i++){
      const p=path[i-1],q=path[i],len=Math.hypot(q.x-p.x,q.y-p.y);
      const m=segmentDistance(a.x,a.y,p,q);
      if(!len){if(m.d<best.d)best={d:m.d,along,dx:0,dy:-1};continue}
      if(m.d<best.d)best={d:m.d,along:along+m.t*len,dx:(q.x-p.x)/len,dy:(q.y-p.y)/len};
      along+=len;
    }
    return best;
  }
  const treasury=()=>({built:false,chance:0,value:0,size:0,extra:0,gem:0});
  const total=(n,v)=>Math.min(60000,Math.round(Math.min(40000,100*2**(n-1))*(1+(v?.vault.extra||0)*.25)));
  // Les grandes hordes restent finies : accélérer leur arrivée sans augmenter le plafond simultané.
  const hordePressure=limit=>1+.5*clamp(Math.log10(Math.max(1000,limit)/1000)/Math.log10(60),0,1);
  // Débit global monotone, indépendant du nombre d'entrées et des achats du joueur.
  const spawnRate=(n,limit,spawned,legacy=false)=>{
    const progress=clamp(spawned/limit,0,1);
    const opening=clamp(spawned/Math.min(limit,240),0,1);
    return .7+(20*(1+(legacy ? .12 : .25)*Math.min(n-1,12))*hordePressure(limit)-.7)*(.75*opening**.75+.25*progress**.75);
  };
  const speeds=limit=>limit>=10000?[1,2,4,8]:limit>=1000?[1,2,4]:[1,2];
  const gemChance=(limit,rank=0)=>Math.min(.002,20/limit)*clamp(rank,0,10)/10;
  const eliteCount=(n,limit)=>n<7||limit<1000?0:Math.min(4,1+Math.floor((n-7)/2));
  const eliteAt=(n,limit,i)=>{const count=eliteCount(n,limit);return Array.from({length:count},(_,j)=>Math.floor(limit*(.35+.45*j/Math.max(1,count-1)))).includes(i)};
  // Un contrat par front, sans renouvellement après prestige.
  const contracts={
    3:{step:75,gold:90,count:4},
    4:{step:150,gold:160,count:4},
    7:{step:650,gold:850,count:8}
  };
  function contract(v,n){
    const c=contracts[n];
    if(!c||n!==v.maxLevel)return null;
    const value=v.records[n]?.claimed?.contract??0,limit=c.step*c.count;
    if(!Number.isSafeInteger(value)||value<0||value>=limit)return null;
    return {...c,value,limit,left:c.step-value%c.step};
  }
  const challenges=[['kill10','Éliminer 10 % de la horde',5,.1],['kill25','Éliminer 25 % de la horde',5,.25],['kill50','Éliminer 50 % de la horde',10,.5],['kill75','Éliminer 75 % de la horde',10,.75],['first','Première victoire',10],['clean','Victoire sans brèche',15],['basic','Gagner sans héros ni sort lancé',20]];
  // Objectifs affichés en combat. Seul settle attribue les récompenses.
  function objectives(v,n,s){
    if(!s.hordeMode||s.front?.endless||s.result)return null;
    const claimed=v.records[n]?.claimed||{};
    let next=null,pendingGems=0,pendingGold=0;
    for(const [id,,reward,fraction] of challenges){
      if(!fraction||claimed[id])continue;
      const target=Math.ceil(s.limit*fraction);
      if(s.kills>=target)pendingGems+=reward;
      else if(!next&&target<=s.limit-s.breaches)next={target,reward,kind:'gem'};
    }
    const c=s.front?.contract&&contract(v,n);
    if(c){
      const value=Math.min(c.limit,c.value+s.kills);
      pendingGold=(Math.floor(value/c.step)-Math.floor(c.value/c.step))*c.gold;
      const target=s.kills+c.step-value%c.step;
      if(value<c.limit&&target<=s.limit-s.breaches&&(!next||target<next.target))
        next={target,reward:c.gold,kind:'gold'};
    }
    return {next,pendingGems,pendingGold};
  }
  const tacticsAt=Object.freeze([.27,.62]);
  const gateZone=65;
  // Projection à protections constantes. Aucun dégât n’est appliqué ici.
  function gateStatus(s,gateY){
    let friends=0,incoming=0,count=0;
    for(const a of s.army){
      if(a.hp<=0)continue;
      if(!a.foe){friends++;continue}
      if(!s.hordeMode||a.y<gateY-gateZone||a.y>gateY)continue;
      incoming+=bestiary[a.k].cost;count++;
    }
    const guard=(s.ward?.hp||0)+(s.front?.shield||0);
    return {friends,count,guard,exposed:clamp(incoming-guard,0,s.hp)};
  }
  const dropRate=v=>50+5*v.vault.chance;
  const incomeScale=n=>Math.min(1,Math.sqrt(1600/Math.min(40000,100*2**(n-1))));
  const lootValue=v=>1+.25*v.vault.value;
  // Revenu théorique à élimination complète, hors victoire et primes uniques.
  const incomeReference=(v,n=v.maxLevel)=>Math.round(total(n,v)*(incomeScale(n)*(dropRate(v)/100*lootValue(v)+Math.min(4,n)/4)+(v.legacy?.income||0)/4));
  const vaultLimits={chance:10,value:8,size:8,gem:10};
  function vaultCost(v,k){
    if(k==='built')return 30;
    return Math.round(({chance:45,value:85,size:25,gem:100})[k]*1.75**(v.vault[k]||0));
  }
  function improve(v,k){
    const t=v.vault;
    if(k==='built'?t.built:!t.built||!Object.hasOwn(vaultLimits,k)||t[k]>=vaultLimits[k])return false;
    const cost=vaultCost(v,k);
    if(v.gold<cost)return false;
    v.gold-=cost;
    if(k==='built')t.built=true;
    else {t[k]=(t[k]||0)+1;if(k==='size')t.extra=t.size}
    return true;
  }
  function tier(count=0) {
    const lv=Math.floor((Math.sqrt(1+8*count)-1)/2);
    return {lv,need:lv+1,part:count-lv*(lv+1)/2};
  }
  // Un seul trait, sans bouton de sélection. Les modèles sont en coordonnées relatives.
  const glyphs={
    storm:{cost:36,label:'Dessine un Z sur la horde',points:[[0,0],[1,0],[0,1],[1,1]]},
    wave:{cost:28,label:'Ferme un cercle autour des ennemis',points:Array.from({length:33},(_,i)=>[.5+.5*Math.sin(i*Math.PI/16),.5-.5*Math.cos(i*Math.PI/16)])},
    fire:{cost:40,label:'Trace une pointe ∧ sur une voie',points:[[0,1],[.5,0],[1,1]]},
    repair:{cost:46,label:'Trace un V pour protéger la porte',points:[[0,0],[.5,1],[1,0]]}
  };
  const learned=v=>Object.keys(glyphs).filter(k=>v.collection.powers[k]>0);
  function learn(v){
    v.equippedPower=null;
    for(const k of learned(v))(v.fused??={})[k]=Math.min(13,tier(v.collection.powers[k]).lv);
  }
  function manaStats(v,preview){
    const rank=k=>Math.min(gestureLimits[k],(v.gesture?.[k]||0)+(preview===k?1:0));
    return {max:60+8*rank('pool'),regen:(2+.15*rank('regen'))*(v.relic==='seal'?1.08:1),discount:rank('focus')};
  }
  // Compensation additive liée à la carte, sans multiplier les rangs ni la forge.
  const support=n=>clamp(n-2,0,10);
  function spellInfo(v,k,stage=v.maxLevel){
    const n=v.collection.powers[k]||0,rank=Math.min(13,tier(n).lv),spare=rank===13?0:tier(n).part;
    const power=rank+spare/(rank+1),limit=arcLimit(rank),scale=1.23**(power-1);
    return {rank,spare,power,limit,cost:glyphs[k].cost-manaStats(v).discount,
      damage:k==='storm'?(12*scale+4*support(stage))*limit/stormLimit(rank):k==='wave'?9.6*scale+3*support(stage):2.88*scale+.8*support(stage),
      heal:Math.floor(6+4*(power-1)),shield:Math.min(24,3+2*(rank-1)),duration:2.5+.2*(power-1)};
  }
  function readGlyph(raw){
    if(!Array.isArray(raw)||raw.length<3||raw.length>192)return null;
    let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity,len=0;
    const lengths=[0];
    for(const [i,p] of raw.entries()){
      if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))return null;
      l=Math.min(l,p.x);r=Math.max(r,p.x);t=Math.min(t,p.y);b=Math.max(b,p.y);
      if(i)lengths.push(len+=Math.hypot(p.x-raw[i-1].x,p.y-raw[i-1].y));
    }
    const w=r-l,h=b-t,x=(l+r)/2,y=(t+b)/2;
    if(Math.min(w,h)<17||w/h<.43||w/h>2.3||len>5*Math.max(w,h))return null;
    const result=key=>({key,x,y,r:clamp((w+h)/4,24,52)});
    const start=raw[0],end=raw.at(-1);
    // Échantillonnage à distance fixe pour ignorer la vitesse du doigt.
    let j=1;
    const pts=Array.from({length:33},(_,i)=>{
      const at=len*i/32;
      while(j<raw.length-1&&lengths[j]<at)j++;
      const a=raw[j-1],z=raw[j],f=(at-lengths[j-1])/(lengths[j]-lengths[j-1]||1);
      return [(mix(a.x,z.x,f)-l)/w,(mix(a.y,z.y,f)-t)/h];
    });
    if(Math.hypot(start.x-end.x,start.y-end.y)<.32*Math.max(w,h)){
      let area=0,err=0;
      for(const [i,[u,v]] of pts.entries()){
        const [a,z]=pts[(i+1)%pts.length];area+=u*z-v*a;err+=Math.abs(Math.hypot(u-.5,v-.5)-.5);
      }
      return Math.abs(area)>1.05&&Math.abs(area)<1.9&&err/33<.105?result('wave'):null;
    }
    if(start.x>end.x)pts.reverse();
    for(const key of ['repair','fire','storm']){
      const model=glyphs[key].points,side=1/(2+Math.hypot(w,h)/w);
      let err=0,max=0;
      for(const [i,[u,v]] of pts.entries()){
        const a=i/32,s=key!=='storm'?a*2:a<side?a/side:a>1-side?3-(1-a)/side:1+(a-side)/(1-2*side);
        const m=Math.min(model.length-2,Math.floor(s)),p=model[m],q=model[m+1];
        const d=Math.hypot(u-mix(p[0],q[0],s-m),v-mix(p[1],q[1],s-m));
        err+=d;max=Math.max(max,d);
      }
      if(err/33<.153&&max<.36)return result(key);
    }
    return null;
  }
  const schools={
    lance:['Fer de lance','+15 % de dégâts, −10 % de PV'],
    bastion:['Mur de boucliers','+22 % de PV, −10 % de cadence'],
    relay:['Rotation','+14 % de cadence, −10 % de dégâts']
  };
  const relics={
    bell:[3,'Cloche du guet','Une charge de renfort au départ'],
    shard:[5,'Éclat de givre','+12 % de cadence du geste'],
    seal:[7,'Sceau du mage','+8 % de régénération de mana'],
    heart:[9,'Cœur de pierre','Absorbe les 6 premiers PC perdus']
  };
  const seasons=[
    ['Clair','Visibilité dégagée.'],
    ['Pluie','Le feu dure 3 s. Les créatures ordinaires avancent 6 % moins vite.'],
    ['Gel','Les Éclaireurs ralentissent de 18 %. Les charges reviennent 8 % moins vite.'],
    ['Cendres','Les invocations ralentissent de 5 %. La mana se régénère 10 % plus vite.']
  ];
  const climate=n=>n<4?0:[0,1,2,0,1,0,3,1,0,3,2,0][(n-1)%12];
  const lords=['Fracasse-mur','Meneur des cendres','Dévoreur'];
  const lord=n=>(n-7)%3;
  function calendar(v,now=Date.now()){
    const day=Math.floor(now/86400000),week=Math.floor((day+3)/7);
    const j=v.journal??={};
    if(!j.day||j.day.key<day)j.day={key:day,count:0,paid:false};
    if(!j.week||j.week.key<week)j.week={key:week,count:0,paid:false};
    return j;
  }
  function collect(v,period){
    const j=calendar(v),daily=period==='day',p=j[period];
    if(!['day','week'].includes(period)||p.paid||p.count<(daily?150:5))return false;
    p.paid=true;if(daily)v.gold+=20;else v.gems+=6;return true;
  }
  function academy(v,k,branch){
    if(!keys.includes(k)||!(v.levels[k]>=(v.admin?1:3))||!Object.hasOwn(schools,branch))return false;
    const book=v.academy??={},prior=book[k];
    if(prior?.branch===branch&&prior.rank>=2)return false;
    const upgrade=prior?.branch===branch,cost=upgrade?180:60;
    if(v.gold<cost||upgrade&&!v.admin&&v.levels[k]<6)return false;
    v.gold-=cost;book[k]={branch,rank:upgrade?2:1};return true;
  }
  function forge(v,slot){
    const id=v.equippedHero;
    if(!id||!Object.hasOwn(gearSlots,slot)||!gearRank(v,id,slot))return false;
    if(v.temper?.[id]===slot||v.gems<12)return false;
    v.gems-=12;(v.temper??={})[id]=slot;return true;
  }
  function pattern(raw,key){
    if(!raw?.[0]||raw.length>192||!['wave','storm'].includes(key))return null;
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity,area=0,len=0,turns=0,anchor=raw[0].x,dir=0;
    for(let i=0;i<raw.length;i++){
      const p=raw[i],q=raw[(i+1)%raw.length];
      if(!p||!q||!Number.isFinite(p.x)||!Number.isFinite(p.y))return null;
      left=Math.min(left,p.x);right=Math.max(right,p.x);top=Math.min(top,p.y);bottom=Math.max(bottom,p.y);
      area+=p.x*q.y-q.x*p.y;
      if(i+1<raw.length)len+=Math.hypot(p.x-q.x,p.y-q.y);
      if(Math.abs(p.x-anchor)>=13){
        const d=Math.sign(p.x-anchor);if(dir&&d!==dir)turns++;dir=d;anchor=p.x;
      }
    }
    const w=right-left,h=bottom-top,gap=Math.hypot(raw[0].x-raw.at(-1).x,raw[0].y-raw.at(-1).y);
    if(key==='wave'&&len<=305&&Math.min(w,h)>=23&&Math.max(w,h)<=92&&gap<Math.min(w,h)*.42&&Math.abs(area)>w*h&&len<4.4*Math.max(w,h))
      return {id:'prison',x:(left+right)/2,y:(top+bottom)/2,r:Math.min(42,(w+h)/4)};
    if(key==='storm'&&turns>=2&&h>=22&&len<=300)return {id:'tempest'};
    return null;
  }
  function village() {
    return {vault:treasury(),gesture:gesture(),training:{},prestige:0,stars:0,legacy:{income:0,armor:0,force:0,tempo:0},fallen:0,gold:0,gems:0,levels:{blade:1},maxLevel:1,records:{},collection:{heroes:{},powers:{}},
      equippedHero:null,equippedPower:null,gear:{},auto:false,sound:true};
  }
  function reward(v){
    return Math.max(v.maxLevel-1,v.fallen>=3?1:0);
  }
  const restartGold=v=>Math.min(150,30*reward(v));
  function ascend(v){
    const gain=reward(v);
    if(!gain)return false;
    const seedGold=restartGold(v);
    v.stars+=gain;v.prestige++;v.fallen=0;
    v.peak=Math.max(v.peak||0,v.maxLevel-1);v.academy={};v.gold=seedGold;v.vault=treasury();v.gesture=gesture();v.training={};v.levels={blade:1};v.maxLevel=1;
    for(const n of Object.keys(v.records))v.records[n]={claimed:v.records[n].claimed||{}};
    return true;
  }
  function invest(v,k){
    if(!['income','armor','force','tempo'].includes(k))return false;
    const rank=v.legacy?.[k]||0;
    if(v.stars<rank+1)return false;
    v.legacy??={};v.legacy[k]=rank+1;v.stars-=rank+1;return true;
  }
  function ranks(v,k){
    // Les niveaux antérieurs à la spécialisation sont conservés.
    const rank=Math.max(0,(v.levels[k]||1)-1);
    return v.training[k]||{hit:rank,hp:rank,rate:rank};
  }
  function quote(v,k,stat){
    if(!v.levels[k])return Math.round(troops[k].cost*(1+.1*Math.max(0,keys.indexOf(k)-1)));
    const r=ranks(v,k);
    const rank=stat?r[stat]:Math.min(r.hit,r.hp,r.rate);
    return Math.floor(troops[k].price*(k==='blade'?1.22:1.27)**rank*1.04**Math.max(0,rank-8)*1.06**Math.max(0,rank-15));
  }
  function build(v,k,stat){
    if(!keys.includes(k)||(!v.levels[k]&&!access(v,keys.indexOf(k)+1)))return false;
    if(v.levels[k]&&!['rate','hit','hp'].includes(stat))return false;
    const cost=quote(v,k,stat);
    if(v.gold<cost)return false;
    v.gold-=cost;
    if(v.levels[k]){
      v.training[k]={...ranks(v,k)};
      v.training[k][stat]++;
    }
    v.levels[k]=(v.levels[k]||0)+1;
    return true;
  }
  const access=(v,level)=>v.admin===true||v.maxLevel>=level;
  const gate=2,drawCost=120;
  const gearSlots={weapon:'Arme',armor:'Armure',relic:'Relique'};
  const gearRank=(v,k,slot)=>v.gear?.[k]?.[slot]||0;
  const gearChestCost=80;
  const gearAvailable=(v,k)=>Object.keys(gearSlots).filter(slot=>gearRank(v,k,slot)<5);
  function openGearChest(v,random=Math.random){
    const k=v.equippedHero;
    if(!access(v,gate)||!k||!Object.hasOwn(heroes,k)||!v.collection.heroes[k]||v.gems<gearChestCost)return;
    const pool=gearAvailable(v,k);
    if(!pool.length)return;
    const slot=pool[Math.floor(random()*pool.length)];
    if(!slot)return;
    v.gems-=gearChestCost;v.gear??={};v.gear[k]??={};
    const rank=v.gear[k][slot]=gearRank(v,k,slot)+1;
    return {hero:k,slot,rank};
  }
  // Le stock inclut la carte de départ et tous les doublons obtenus.
  // Les rangs acquis avant la fusion manuelle sont conservés.
  const arcLimit=level=>[0,5,6,7,9,11,14,17,20,24,28,32,36,40][Math.min(13,level)];
  function card(v,kind,key){
    const count=v.collection[kind][key]||0;
    const level=v.fused?.[key]??tier(count).lv;
    const spare=count-level*(level+1)/2;
    return {level,spare,need:level+1,active:access(v,gate)?level:0};
  }
  function fuse(v,kind,key){
    if(!access(v,gate)||!['heroes','powers'].includes(kind)||!Object.hasOwn(v.collection[kind],key))return false;
    const {level,spare,need}=card(v,kind,key);
    if(!level||level>=13||spare<need)return false;
    v.fused??={};v.fused[key]=level+1;
    return true;
  }
  function draw(v,kind,random=Math.random) {
    if(!access(v,gate)||v.gems<drawCost||!['heroes','powers'].includes(kind))return;
    const pool=Object.keys(kind==='heroes'?heroes:powers), k=pool[Math.floor(random()*pool.length)];
    v.gems-=drawCost;
    v.fused??={};v.fused[k]=card(v,kind,k).level||1;
    const bag=v.collection[kind]; bag[k]=(bag[k]||0)+1;
    const slot=kind==='heroes'?'equippedHero':'equippedPower';
    if(!v[slot])v[slot]=k;
    return k;
  }
  function openChest(v,random=Math.random){
    if(!access(v,gate)||v.gems<drawCost)return;
    const kind=random()<.5?'heroes':'powers';
    const key=draw(v,kind,random);return key?{kind,key}:undefined;
  }
  const bossBonus=v=>Math.min(1.2,ranks(v,'blade').hit*balance.bladeBonus);
  function stats(k,v,preview,legacy=false){
    const t=(legacy?previousTroops:troops)[k],r={...ranks(v,k)};
    if(preview)r[preview]++;
    const spec={rate:t.rate*(1+r.rate*.22)*(1+.15*(v.legacy?.tempo||0)),hp:Math.round(t.hp*(1+.23*r.hp)*(1+.15*(v.legacy?.armor||0))),hit:Math.round(t.hit*(1+.25*r.hit)*(1+.15*(v.legacy?.force||0)))};
    const path=v.academy?.[k];
    if(!legacy&&path){
      const tier=path.rank===2?1.5:1;
      if(path.branch==='lance'){spec.hit*=1+.15*tier;spec.hp*=.9}
      if(path.branch==='bastion'){spec.hp*=1+.22*tier;spec.rate*=.9}
      if(path.branch==='relay'){spec.rate*=1+.14*tier;spec.hit*=.9}
      spec.hit=Math.round(spec.hit);spec.hp=Math.round(spec.hp);
    }
    return spec;
  }
  // Même géométrie pour le sol, la navigation et les collisions. Les jonctions
  // sont des unions d'intervalles, sans changement brutal de repère local.
  const mapExtra=n=>Math.min(600,60*Math.max(0,n-1));
  // La capacité simultanée suit la longueur des grandes cartes, sans dépasser les tableaux de 800 agents.
  const crowdCap=(n,extra)=>n<7?420:Math.min(700,Math.round(420*((GATE+extra)/GATE)**.8));
  const MAX_AGENTS=1024,ALLY_CAP=52,MAX_HORDE=3000;
  // Conserver les préférences 0.21, où wide était un booléen.
  const hordeLimit=wide=>wide===MAX_HORDE||wide===1800?wide:wide===true||wide===1200?1200:900;
  const slots=cap=>cap>900?Math.max(1280,cap+80):MAX_AGENTS;
  const denseCap=(n,extra)=>Math.min(900,crowdCap(n,extra)+35*Math.max(0,n-7));
  // Alternance progressive de poussées et respirations sans changer le nombre total.
  const pressurePulse=(n,spawned,t)=>1+clamp((n-3)*.10,0,.42)*clamp((spawned-100)/140,0,1)*Math.sin(t*2*Math.PI/12);
  const crowdBoost=(n,spawned)=>1+.45*clamp((n-6)/3,0,1)*clamp(spawned/160,0,1);
  // Compensation partielle : la distance reste significative, sans ralentir excessivement le front.
  const mobSpeedScale=extra=>1+.35*extra/GATE;
  function terrain(n,seed=0,extra=mapExtra(n),version=0) {
    const H=510+extra,GATE=474+extra;
    const originalY=y=>y<=100+extra?y*100/(100+extra):y-extra;
    const rand=rng(9817+n*110351+Math.imul(seed,2654435761)), profile=version?mapProfile(n):null;
    const count=profile?.count??(seed?1+(seed%3):[2,1,3,2,1,3][(n-1)%6]);
    const sign=seed?(rand()<.5?1:-1):n%2?1:-1, randomFork=rand(),randomBend=rand();
    const baseFork=profile?profile.fork+(randomFork-.5)*12:215+randomFork*53,fork=baseFork+extra;
    const bend=profile?profile.bend+(randomBend-.5)*8:32+randomBend*36;
    const throat=Math.round(fork+38);
    const branches=[], rows=[], smooth=t=>t*t*(3-2*t);
    const cycle=profile?profile.cycle+(rand()-.5)*24:seed?335+rand()*110:375;
    const mid=y=>{const z=originalY(y),phase=(z-112)*Math.PI*2/cycle;
      return 200+sign*bend*(Math.sin(phase)+(profile?.shape||0)*Math.sin(phase*2))*Math.sin(Math.PI*clamp(z/469,0,1))};
    for(let i=0;i<count;i++) {
      const start=count===1?145+rand()*108:66+268*i/(count-1)+rand()*12-6;
      const varX=(rand()-.5)*53;
      function center(y) {
        const z=originalY(y),f=smooth(clamp((z-56)/(baseFork-56),0,1));
        return mix(start+varX*Math.sin(z*.022),mid(y),f);
      }
      const arr=[];
      for(let y=0;y<=H;y++){
        const slope=(center(y+1)-center(y-1))*.5, x=center(y);
        const base=mix(count===3?35:count===2?43:53,52,smooth(clamp((y-fork+40)/90,0,1)))+5*Math.sin(originalY(y)*.047+n);
        const pinch=smooth(clamp(1-Math.abs(y-throat)/69,0,1));
        const width=mix(base,30+2*(n%3),pinch)+9*smooth(clamp(1-Math.abs(y-throat-72)/60,0,1));
        const r=Math.min(width*Math.sqrt(1+slope*slope*.65),x-9,W-9-x);
        arr.push({x,slope,r,l:x-r,h:x+r,pinch});
      }
      for(let y=0;y<=H;y++){
        const lo=Math.max(0,y-5),hi=Math.min(H,y+5);
        arr[y].dr=(arr[hi].r-arr[lo].r)/(hi-lo);
      }
      branches.push(arr);
    }
    for(let y=0;y<=H;y++){
      const row=[];
      for(const b of branches) {
        const prev=row.at(-1),a=b[y];
        if(prev&&prev.h>=a.l)prev.h=Math.max(prev.h,a.h);
        else row.push({l:a.l,h:a.h});
      }
      rows.push(row);
    }
    // Une vasque commune en amont du pont laisse deux passages autour du roc.
    const ry=throat-60;
    const entry=branches.reduce((sum,b)=>sum+b[ry-75].x,0)/count;
    const axis=mix(entry,mid(throat),.55);
    const rock={x:mix(mid(ry),axis,.68),y:ry,r:17+rand()*4};
    for(let y=ry-55;y<=ry+55;y++){
      const extent=74*Math.sqrt(Math.max(0,1-((y-ry)/55)**2));
      if(!extent)continue;
      const row=rows[y],lo=rock.x-extent,hi=rock.x+extent;
      if(row.length===1){row[0].l=Math.min(row[0].l,lo);row[0].h=Math.max(row[0].h,hi)}
      else if(Math.abs(y-ry)<=30)rows[y]=[{l:Math.min(lo,row[0].l),h:Math.max(hi,row.at(-1).h)}];
    }
    const route=routes(rows,rock,GATE);
    return {branches,rows,count,fork,throat,rock,route,height:H,gate:GATE,extra,version,biome:version?(n-1)%regions.length:(n-1)%3};
  }

  // Distances à la porte sur une grille de 4 px. Chaque cellule regarde les
  // sorties accessibles de la rangée suivante. Le coût est la distance réelle
  // du segment. L'anticipation sur quatre rangées lisse les changements de cap.
  function routes(rows,rock,gate){
    const endRow=Math.floor((gate+2)/4);
    const costs=new Float32Array(101*(endRow+2)).fill(Infinity);
    const next=new Int32Array(costs.length),field=new Float32Array(costs.length);
    const length=Array.from({length:11},(_,i)=>Math.hypot(i-5,1));
    for(let j=endRow;j>=0;j--){
      const y=j*4;
      for(const row of rows[y]){
        for(let i=Math.ceil((row.l+6)/4);i*4<row.h-6;i++){
          const x=i*4,k=j*101+i;
          if((x-rock.x)**2+(y-rock.y)**2<(rock.r+6)**2)continue;
          if(j===endRow){costs[k]=Math.max(0,Math.abs(x-200)-35);continue}
          for(let d=-5;d<=5;d++){
            if(i+d<0||i+d>100)continue;
            const target=k+101+d, cost=costs[target]+length[d+5];
            if(cost>=costs[k])continue;
            if(!rows[y+2].some(r=>x+d*2>r.l+5&&x+d*2<r.h-5))continue;
            if((x+d*2-rock.x)**2+(y+2-rock.y)**2<(rock.r+6)**2)continue;
            costs[k]=cost;next[k]=target;
          }
          let end=k;
          for(let h=0;h<4&&next[end];h++)end=next[end];
          if(end!==k)field[k]=(end%101-i)/(Math.floor(end/101)-j);
          else field[k]=NaN;
        }
      }
    }
    for(let k=0;k<field.length;k++)if(!Number.isFinite(costs[k]))field[k]=NaN;
    return field;
  }
  const CELL=20;
  class Battle {
    constructor(v,n,saved,mapSeed=0,options={}) {
      mapSeed=saved?saved.mapSeed||0:mapSeed;
      const extra=!saved&&options.longMap===true?1710:mapExtra(n);
      this.v=v;this.n=n;this.map=terrain(n,mapSeed,saved?saved.mapExtra??0:extra,saved?saved.mapVersion??0:1);
      this.gate=this.map.gate;this.height=this.map.height;
      this.line=this.map.throat+8;
      this.spec={};this.roster=keys.filter(k=>v.levels[k]);
      const balanceVersion=saved?saved.balanceVersion??0:1;
      for(const k of this.roster)this.spec[k]=stats(k,v,undefined,!balanceVersion);

      this.reserve=access(v,5)?3:access(v,3)?2:1;
      const collectionVersion=saved?saved.collectionVersion??0:1;
      const unlocked=access(v,collectionVersion?gate:8);
      this.hl=unlocked?card(v,'heroes',v.equippedHero).level:0;
      this.pl=unlocked?card(v,'powers',v.equippedPower).level:0;
      this.heroGear=Object.fromEntries(Object.keys(gearSlots).map(k=>[k,collectionVersion?gearRank(v,v.equippedHero,k):0]));
      this.magic=2.4*1.25**(this.pl-1)*1.22**Math.max(0,this.pl-3);
      this.valor=1.18**(this.hl-1)*1.25**Math.max(0,this.hl-3);
      const densityVersion=saved?saved.densityVersion??0:1;
      // Quadrillage expérimental fin : même rayon physique, moins de voisins hors rayon.
      this.crowdGrid=!saved&&!!options.crowdGrid;
      this.cellSize=options.fineGrid||this.crowdGrid?10:CELL;
      this.cols=Math.ceil(W/this.cellSize)+4;
      this.rowPad=this.cellSize===10?7:5;
      this.head=new Int32Array(this.cols*(Math.ceil(this.height/this.cellSize)+this.rowPad+5));
      // Capacité de laboratoire isolée : la campagne et ses sauvegardes gardent leur plafond.
      const capacity=!saved&&Number.isInteger(options.capacity)?clamp(options.capacity,MAX_AGENTS,65536):densityVersion?MAX_AGENTS:800;
      const wide=saved?saved.crowdCap:n>=14?hordeLimit(options.wide):900;
      this.links=new Int32Array(wide>900?Math.max(capacity,slots(wide)):capacity);
      if(this.crowdGrid)this.mass=new Float64Array(this.head.length*6);
      this.hits=[];this.events=[];
      this.s=saved||{n,mapSeed,t:0,seed:n*75371,id:0,hp:100,kills:0,breaches:0,coins:0,
        spawned:0,next:0,timers:{},army:[],perks:[],choice:null,energy:0,skill:8,hero:10,
        fires:[],result:null,auto:v.auto};
      if(!saved&&!options.capacity)this.s.supportVersion=1;
      if(this.s.supportVersion&&this.hl)this.valor+=.19*support(n);
      if((saved?saved.mana!==undefined:options.grimoire)&&learned(v).length){
        this.book=Object.fromEntries(learned(v).map(k=>[k,spellInfo(v,k,this.s.supportVersion?n:1)]));
        this.meter=manaStats(v);
        this.s.mana=clamp(this.s.mana??this.meter.max,0,this.meter.max);
        this.pl=this.book.storm?.rank||0;
      }
      this.s.hordeMode??=!saved;
      if(!saved){
        this.s.report=makeReport();
        if(!options.capacity)this.s.front={weather:climate(n),endless:!!options.endless&&n>=10&&access(v,10),cycle:1,echoes:[],shield:0,runic:0};
        this.s.tactics={mark:null,combos:0,damage:0,signals:0,stops:0,links:0,readyAt:0};
      }
      if(!saved&&this.s.front&&!this.s.front.endless&&contract(v,n))this.s.front.contract=true;
      if(!saved&&this.s.front&&n>=4){
        this.s.tactics.rallies=[];
        this.s.tactics.savedTime=0;
      }
      if(!saved&&this.book&&this.s.front)this.s.front.magic={
        ready:0,answers:0,pushed:0,healed:0,damage:0,signals:0,defused:0,ashes:0,refund:0
      };
      this.s.swipeVersion??=saved?0:1;
      this.s.powerVersion??=saved?0:1;
      this.s.densityVersion=densityVersion;
      this.s.waves??=[];
      this.s.ward??=null;
      this.s.powerStats??={casts:0,hits:0,damage:0,kills:0,healed:0,prevented:0};
      this.gestureSpec=gestureStats(v);
      this.s.swipeCredit??=2;
      this.s.swipeHits??=0;this.s.swipeKills??=0;this.s.swipeDamage??=0;
      this.swipeSegments=[];this.manualAim=false;
      this.s.balanceVersion=balanceVersion;
      this.s.collectionVersion=collectionVersion;
      this.s.gemRate??=saved?Math.min(.0015,12/(saved.limit||total(n,v))):gemChance(total(n,v),v.vault.gem||0);
      this.s.economyVersion??=saved?0:1;
      this.s.goldRemainder??=0;
      this.s.vaultRemainder??=0;
      this.s.gemSeed??=((mapSeed^Math.imul(n+1,0x9e3779b9))>>>0);
      this.s.gemLoot??=0;
      this.s.mapExtra=this.map.extra;
      this.s.mapVersion=this.map.version;
      this.s.campaignVersion??=saved?0:1;
      this.s.mobSpeedScale=this.s.campaignVersion?(this.s.mobSpeedScale??(saved?1:mobSpeedScale(this.map.extra))):1;
      this.s.crowdCap=this.s.campaignVersion?(this.s.crowdCap??(saved?420:densityVersion?denseCap(n,this.map.extra):crowdCap(n,this.map.extra))):420;
      this.s.energy=Math.min(this.reserve,this.s.energy);
      this.limit=this.s.limit??total(n,v);
      this.s.limit=this.limit;
      const f=this.s.front;
      if(f){
        if(!saved&&wide>900)this.s.crowdCap=wide;
        if(!saved&&f.endless)this.limit=this.s.limit=1000;
        if(v.relic==='bell'&&!saved)this.s.energy=1;
        if(v.relic==='heart'&&!saved)f.shield=6;
        if(v.relic==='shard')this.gestureSpec.tempo*=1.12;
        if((v.prestige||v.admin)&&v.oath==='ward'&&!saved)f.shield+=4;
        const slot=v.temper?.[v.equippedHero];
        if(this.heroGear[slot])this.heroGear[slot]+=.5;
      }
      this.s.boss??='waiting';
      if(saved&&this.s.boss==='active')this.s.bossMax??=this.s.army.find(a=>a.k==='boss').max;
      this.s.lootSeed??=(mapSeed^((n+1)*12137))>>>0;
      // Au-delà du premier tour de cartes, amortir la hausse des statistiques.
      const difficulty=n<=6?n-1:5+2*Math.log1p((n-6)/3);
      this.healthScale=(this.s.campaignVersion?1.48:1.32)**difficulty*(1+.09*clamp(n-7,0,10))*(balanceVersion&&this.s.campaignVersion?.90**Math.max(0,difficulty-3):1);
      // Offset the rising base HP without multiplying altar upgrades a second time.
      if(f&&n>=4)this.gestureSpec.damage+=Math.min(15,1.35*(this.healthScale-2));
      if(this.s.supportVersion&&f){
        this.gestureSpec.damage+=Math.min(22,2*support(n));
        f.surgeAt??=0;f.surges??=0;
      }
      this.damageScale=(this.s.campaignVersion?1.34:1.24)**difficulty*(balanceVersion&&this.s.campaignVersion?.94**Math.max(0,difficulty-3):1);
      if(!saved){
        this.roster.forEach((k,i)=>{this.s.timers[k]=i*.85});
        // Aucun ennemi préchargé : toutes les créatures entrent par les sorties de la carte.
      }
    }
    rand(){const s=this.s;return (s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0)/4294967296}
    get remaining(){return this.limit-this.s.kills-this.s.breaches}
    perk(k){return this.s.perks.includes(k)}
    rate(k){return this.spec[k].rate*(this.s.front?.weather===3 ? .95 : 1)*(this.perk('rush')?1.2:1)}
    emit(type,x,y,size,color,tx=0,ty=0){if(this.events.length<220)this.events.push({type,x,y,size,color,tx,ty})}
    add(k,branch,y) {
      const s=this.s, boss=k==='boss',heavy=k==='brute',swift=k==='imp',hero=k==='hero';
      const herald=k==='herald',foe=Object.hasOwn(bestiary,k);
      const t=foe?null:hero?heroes[this.v.equippedHero]:this.spec[k];
      const row=this.map.branches[branch][Math.max(0,Math.round(y))];
      const amp=this.healthScale*(s.front?.endless?1+.14*(s.front.cycle-1):1), r=boss?14:bestiary[k]?.level?6.2:herald?7:heavy?6.6:swift?3.5:foe?4.5:hero?8.7:k==='ward'?6.5:5.2;
      const lane=(this.rand()-.5)*1.66;
      const x=row.x+lane*(row.r-r);
      const hp=foe?(boss?(s.hordeMode?260:balance.bossHP):herald?18:({rage:14,aegis:25,fuse:8,grave:17})[k]|| (heavy?29:swift?6:9))*amp:hero?Math.round(t.hp*.43*this.valor*(1+.12*this.heroGear.armor)):t.hp;
      const hit=foe?(boss?23:heavy?8:4)*this.damageScale:hero?Math.round(t.hit*.45*this.valor*(1+.12*this.heroGear.weapon)):t.hit;
      const range=foe?(boss?25:heavy?15:11):hero?(this.v.equippedHero==='ash'?58:21):troops[k].range;
      const speed=(foe?(boss?31:heavy?22:swift?46:28):k==='ward'?46:hero?60:57)*(.91+.19*this.rand())*(foe&&!boss?s.mobSpeedScale:1);
      s.army.push({id:s.id++,k,foe,branch,x,y,px:x,py:y,r,lane,vx:0,vy:foe?speed:-speed,speed,
        hp,max:hp,hit,range,cd:this.rand()*.29,flash:0,swing:0,guard:0,special:herald?3:k==='fuse'?2:k==='grave'?1:2,stun:0});
    }
    // Indexed by arrivals so a full battlefield stalls the warning and the charge together.
    assault(i=this.s.spawned){
      const count=this.map.count;
      if(!this.s.tactics||this.n<3||count<2||i<60||i>=this.limit)return null;
      const span=this.n<5?120:300,phase=(i-60)%span;
      const warning=this.n<5?18:60,group=this.n<5?15:36;
      if(phase>=warning+group||i-phase+warning>=this.limit)return null;
      const lane=(this.s.mapSeed+Math.floor((i-60)/span))%count;
      return {lane,active:phase>=warning};
    }
    invade(y=-9) {
      const s=this.s,i=s.spawned++,p=this.rand();
      const standard=this.n>=4&&s.tactics?.signals!==undefined&&i>=120&&(i-120)%600===0;
      const slot=i%180;
      const theme=(this.n-1)%12;
      const elite=s.front&&s.campaignVersion&&(slot===42&&this.n>=3?'rage':slot===88&&this.n>=5?'aegis':slot===143&&this.n>=6?'fuse':slot===166&&this.n>=8?'grave':
        slot===66&&this.n>=5?(theme===10?'aegis':theme===7&&this.n>=8?'grave':theme===6&&this.n>=6?'fuse':'rage'):null);
      const k=s.hordeMode&&(s.front?.endless?i%1000===800:eliteAt(this.n,this.limit,i))?'boss':standard?'herald':elite|| (p<(this.n===1?balance.bruteShare:.065)+.006*Math.min(this.n,7)?'brute':p<.18?'imp':'mob');
      const rush=this.assault(i);
      this.add(k,rush?.active?rush.lane:i%this.map.count,y);
      if(k==='boss')this.emit('boss',200,70,0,'');
    }
    summonBoss(){
      const s=this.s;
      s.chain=null;s.boss='active';s.bossMax=balance.bossHP*this.healthScale;
      this.add('boss',Math.floor(this.rand()*this.map.count),32);
      this.emit('boss',200,70,0,'');
    }
    chargeRate(){
      return (this.s.front?.weather===2 ? .92 : 1)*(this.perk('bolt')?2:1)/8;
    }
    pack(k){
      if(this.s.result||this.s.choice!==null||!this.spec[k]||this.s.energy<1||this.s.army.length+troops[k].pack>(this.s.densityVersion?Math.min(this.s.crowdCap+ALLY_CAP+1,this.links.length-1):Math.min(760,this.links.length-1)))return false;
      if(this.s.densityVersion&&this.s.army.filter(a=>!a.foe&&a.hp>0).length+troops[k].pack>ALLY_CAP)return false;
      this.s.energy-=1;
      for(let i=0;i<troops[k].pack;i++)this.add(k,this.s.id%this.map.count,this.gate+this.rand()*12);
      this.emit('ring',200,this.gate,49,'#63ffea');return true;
    }
    // Les événements tactiles sont regroupés jusqu'au prochain pas fixe.
    // Les crédits internes bornent les dégâts dans le temps, sans recharge
    // bloquante ni bouton : un contact peut infliger une fraction de coup.
    queueSwipe(p,q){
      if(!this.s.swipeVersion||this.s.result||this.s.choice!==null||this.swipeSegments.length>=32)return false;
      const valid=pt=>pt&&Number.isFinite(pt.x)&&Number.isFinite(pt.y)&&pt.x>=0&&pt.x<=W&&pt.y>=0&&pt.y<=this.height;
      if(!valid(p)||!valid(q))return false;
      this.swipeSegments.push([{x:p.x,y:p.y},{x:q.x,y:q.y}]);
      return true;
    }
    clearSwipe(){this.swipeSegments.length=0}
    canParry(a){
      return this.n>=5&&this.s.hordeMode&&this.s.swipeVersion&&this.s.swipeCredit>=2&&
        a.foe&&a.hp>0&&a.k!=='boss'&&a.y>=this.gate-gateZone&&a.y<=this.gate&&(a.swipedUntil||0)<=this.s.t;
    }
    applySwipe(dt){
      const s=this.s,spec=this.gestureSpec;
      if(!s.swipeVersion)return;
      s.swipeCredit=Math.min(2,s.swipeCredit+dt*spec.tempo);
      if(!this.swipeSegments.length)return;
      const segments=this.swipeSegments.splice(0);
      if(s.swipeCredit<.025)return;
      const targets=[];
      for(const a of s.army){
        if(!a.foe||a.hp<=0||a.y<0||a.y>this.gate||(a.swipedUntil||0)>s.t)continue;
        const r=spec.radius+a.r*.45;
        for(let i=0;i<segments.length;i++){
          const [p,q]=segments[i],m=segmentDistance(a.x,a.y,p,q);
          const tap=p.x===q.x&&p.y===q.y;
          const radius=tap&&(a.k==='herald'||a.k==='fuse')&&a.special>0&&a.special<=2?Math.max(16,r):r;
          if(m.d<=radius*radius){targets.push({a,order:i+m.t,d:m.d,tap});break}
        }
      }
      // A single tap on the charging standard takes precedence over overlapping sprites.
      const interrupt=h=>h.tap&&(h.a.k==='herald'||h.a.k==='fuse'&&h.a.special<2)&&h.a.special>0&&h.a.special<=2;
      targets.sort((a,b)=>Number(interrupt(b))-Number(interrupt(a))||a.order-b.order||a.d-b.d||a.a.id-b.a.id);
      for(const {a,tap} of targets){
        if(s.swipeCredit<.025)break;
        if(a.hp<=0)continue;
        const part=Math.min(1,s.swipeCredit),damage=spec.damage*part*(a.k==='boss'?.65:1);
        const parry=tap&&this.canParry(a)&&a.hp>damage;
        s.swipeCredit=parry?0:Math.max(0,s.swipeCredit-part);
        // Un seul choc à jauge pleine, même si le doigt envoie plusieurs segments.
        if(!tap&&s.front&&s.supportVersion&&this.n>=3&&part===1&&s.swipeCredit===1&&s.t>=s.front.surgeAt){
          const nearby=this.areaTargets(a.x,a.y,28,true,7).filter(u=>u!==a&&u.k!=='boss'&&u.y>=0).slice(0,4);
          if(nearby.length){
            s.front.surgeAt=s.t+2.5;s.front.surges++;
            this.emit('ring',a.x,a.y,28,'#78edff');
            for(const u of nearby){
              const shock=Math.min(damage*.65,5+support(this.n)*2);
              s.swipeDamage+=Math.min(u.hp,shock);s.swipeHits++;this.hurt(u,shock);
              if(u.hp<=0)s.swipeKills++;
            }
          }
        }
        if(tap&&a.k==='herald'&&a.special>0&&a.special<=2)this.stopSignal(a);
        if(tap&&a.k==='fuse'&&a.special>0&&a.special<2){a.special=-1;this.emit('silence',a.x,a.y,18,'#8efaff')}
        if(parry){
          a.stun=Math.max(a.stun,.34);a.vy=-56;
          this.emit('parry',a.x,a.y,a.r+5,'#ffdb85');
        }
        a.swipedUntil=s.t+.55;
        s.swipeHits++;s.swipeDamage+=Math.min(a.hp,damage);
        this.hurt(a,damage);
        if(a.hp<=0)s.swipeKills++;
        else if(tap&&s.tactics&&part===1)s.tactics.mark={id:a.id,until:s.t+2};
        this.emit('swipeHit',a.x,a.y,a.r+3,'#b9edff');
        if(!tap&&part===1&&s.front&&(this.v.prestige||this.v.admin)&&this.v.oath==='frost'&&a.k!=='boss'&&a.hp>0)a.stun=Math.max(a.stun,.1);
        if(tap&&s.tactics)break;
      }
    }
    hurt(a,dmg,burn=false){
      if(a.hp<=0)return;
      if(!a.foe)dmg*=(a.guard>0 ? 0.52:1)*(this.perk('armor') ? 0.8:1);
      a.hp-=dmg;a.flash=.095;
      if(a.hp>0)return;
      if(a.foe){
        const s=this.s,f=s.front;
        if(f&&a.k==='mob'&&this.graves?.length&&!f.echoes.some(e=>e.id===a.id)){
          const necro=this.graves.find(u=>u.hp>0&&u.special===1&&(a.x-u.x)**2+(a.y-u.y)**2<48**2);
          if(necro&&burn&&f.magic){
            f.magic.ashes++;this.emit('silence',a.x,a.y,14,'#ffb373');
          }else if(necro){
            necro.special=0;a.hp=a.max*.25;f.echoes.push({id:a.id,end:s.t+4});
            this.emit('link',necro.x,necro.y,1,'#93ff9a',a.x,a.y);return;
          }
        }
        if(a.k==='boss'&&!s.hordeMode){
          s.boss='down';s.coins+=65+15*this.n;
        }else{
          s.kills++;if(s.report)s.report[a.k].kills++;
          if(s.hordeMode&&!s.front?.endless){
            s.gemSeed=(Math.imul(s.gemSeed,1664525)+1013904223)>>>0;
            if(s.gemSeed/4294967296<s.gemRate){s.gemLoot++;this.emit('coin',a.x,a.y,3,'#b99aff')}
          }
          let gold=s.kills%4===0?Math.min(4,this.n):0;
          // Tirage indépendant des trajectoires et de la composition de la horde.
          s.lootSeed=(Math.imul(s.lootSeed,1664525)+1013904223)>>>0;
          if(s.lootSeed/4294967296<dropRate(this.v)/100){
            if(s.economyVersion){
              s.vaultRemainder+=this.v.vault.value;
              gold+=1+Math.floor(s.vaultRemainder/4);
              s.vaultRemainder%=4;
            }else gold+=1+this.v.vault.value;
            this.emit('coin',a.x,a.y,3,'#ffcb48');
          }
          if(s.economyVersion){
            const scaled=s.goldRemainder+gold*incomeScale(this.n);
            const paid=Math.floor(scaled+1e-10);
            s.coins+=paid;s.goldRemainder=Math.max(0,scaled-paid);
          }else s.coins+=gold;
          s.coins+=Math.floor(s.kills*(this.v.legacy?.income||0)/4)-Math.floor((s.kills-1)*(this.v.legacy?.income||0)/4);
        }
      }
      this.emit('fall',a.x,a.y,a.r,a.k==='grave'?'#86ff95':a.k==='fuse'?'#ffaf52':a.foe?'#fa6e79':'#83dfff',a.vx,a.vy);
    }
    // Un sort de faible rang ne peut pas exploiter une densité arbitraire.
    // Les cibles les plus proches du point d'impact ont la priorité.
    areaTargets(x,y,r,foe,limit,priority){
      return this.s.army.filter(a=>a.foe===foe&&a.hp>0&&(a.x-x)**2+(a.y-y)**2<r*r)
        .sort((a,b)=>(priority?Number(priority(b))-Number(priority(a)):0)||((a.x-x)**2+(a.y-y)**2)-((b.x-x)**2+(b.y-y)**2)||a.id-b.id)
        .slice(0,limit);
    }
    spellHurt(a,damage,burn=false){
      if(a.hp<=0)return;
      const p=this.s.powerStats;
      p.hits++;p.damage+=Math.min(a.hp,damage);this.hurt(a,damage,burn);
      if(a.hp<=0)p.kills++;
    }
    burst(x,y,r,damage,color,push=0,limit=Infinity,spell=false,burn=false){
      this.emit('ring',x,y,r,color);
      for(const b of this.areaTargets(x,y,r,true,limit)){
        if(spell)this.spellHurt(b,damage,burn);else this.hurt(b,damage);
        if(push&&b.k!=='boss'){b.stun=push;b.pushX=0;b.vy=-70}
      }
    }
    focus(){
      let lead=null;
      for(const a of this.s.army)if(a.foe&&a.hp>0&&a.y>=0&&(!lead||a.y>lead.y))lead=a;
      if(!lead)return null;
      let x=0,y=0,c=0;
      for(const a of this.s.army)if(a.foe&&a.hp>0&&(a.x-lead.x)**2+(a.y-lead.y+26)**2<50**2){
        x+=a.x;y+=a.y;c++;
      }
      return c?{x:x/c,y:y/c}:lead;
    }
    strike(x,y,guide){
      const s=this.s;
      if(this.book||s.result||s.choice!==null||this.v.equippedPower!=='storm'||!this.pl||s.skill>0)return false;
      if(x==null){const f=this.focus();if(!f)return false; x=f.x;y=f.y}
      const first=this.firstRelay(x,y);
      if(!first)return false;
      s.skill=this.cooldown('storm');s.powerStats.casts++;
      s.chain={x:first.x,y:first.y,ids:[],wait:0};
      if(guide&&this.s.powerVersion){s.chain.guide=guide;s.chain.guideIndex=1;s.chain.limit=stormLimit(this.pl)}
      this.emit('bolt',first.x,first.y,12,'#b3ffff');
      this.jump(first);
      return true;
    }
    conducts(from,to){
      const {rock,rows}=this.map;
      const steps=Math.ceil(Math.hypot(to.x-from.x,to.y-from.y)/3);
      for(let i=1;i<steps;i++){
        const x=mix(from.x,to.x,i/steps),y=mix(from.y,to.y,i/steps);
        if((x-rock.x)**2+(y-rock.y)**2<rock.r**2||
           !rows[Math.round(y)].some(r=>x>=r.l&&x<=r.h))return false;
      }
      return true;
    }
    firstRelay(x,y,priority=false){
      const dist=a=>(a.x-x)**2+(a.y-y)**2;
      let first=null,best=32**2,signal=null,near=24**2;
      for(const a of this.s.army)if(a.foe&&a.hp>0&&a.y>=0){
        const d=dist(a);
        if(d<best){first=a;best=d}
        if(priority&&d<near&&a.k==='herald'&&a.special>0&&a.special<=2){signal=a;near=d}
      }
      return signal||first;
    }
    nextRelay(c){
    let target=null;
      const radius=20+this.pl*1.6;
      // Pendant le tracé, le relais suit le prochain point du geste.
      // Après celui-ci, il reprend son trajet à contre-courant.
      const guide=c.guide;
      if(guide)while(c.guideIndex<guide.length&&Math.hypot(guide[c.guideIndex].x-c.x,guide[c.guideIndex].y-c.y)<Math.max(8,radius*.65))c.guideIndex++;
      const waypoint=guide?.[c.guideIndex],gx=waypoint?waypoint.x-c.x:0,gy=waypoint?waypoint.y-c.y:-1,gn=Math.hypot(gx,gy)||1;
      let best=-Infinity;
      for(const a of this.s.army){
        if(!a.foe||a.hp<=0||a.y<0||c.ids.includes(a.id))continue;
        const up=c.y-a.y,d=Math.hypot(c.x-a.x,up);
        if(d>radius)continue;
        const forward=((a.x-c.x)*gx+(a.y-c.y)*gy)/gn;
        if(forward< -6)continue;
        const score=waypoint?forward-.36*d-.23*Math.hypot(waypoint.x-a.x,waypoint.y-a.y):up-.36*d;
        if(score>best&&this.conducts(c,a)){target=a;best=score}
      }
      return target;
    }
    jump(target){
      const s=this.s,c=s.chain;
      if(!target)target=this.nextRelay(c);
      if(!target){s.chain=null;return}
      this.emit('arc',c.x,c.y,1,'#93ecff',target.x,target.y);
      c.x=target.x;c.y=target.y;c.ids.push(target.id);
      c.wait+=Math.max(.025,.075-.004*this.pl);
      const scale=c.limit?arcLimit(this.pl)/c.limit:1;
      const damage=(this.book?.storm?.damage??12*1.23**(this.pl-1)*scale)*Math.max(.55,1-.022*(c.ids.length-1));
      if(s.front?.magic&&target.k==='herald'&&target.special>0&&target.special<=2){
        this.stopSignal(target);s.front.magic.signals++;
      }
      this.spellHurt(target,Math.round(damage));
      if(c.ids.length>=(c.limit||arcLimit(this.pl)))s.chain=null;
    }
    cooldown(key){
      return powers[key].cd*(this.s.front?.weather===3 ? .90 : 1)*(this.s.front&&this.v.relic==='seal' ? .92 : 1)/(1+Math.max(0,this.pl-4)*.18);
    }
    heal(){return Math.min(60,6+4*(this.pl-1))}
    power(x,y){
      const s=this.s,k=this.v.equippedPower;
      if(this.book||s.result||s.choice!==null||!k||!this.pl||s.skill>0)return false;
      if(k==='storm')return this.strike(x,y);
      if(k==='repair'){
        if(s.hp>=100||x!=null&&(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(y-this.gate)>65||Math.abs(x-200)>95))return false;
        const heal=Math.min(100-s.hp,this.heal());s.hp+=heal;s.powerStats.healed+=heal;this.emit('ring',200,this.gate,80,'#66ffad');
      }else{
        const f=x==null?this.focus():Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&x<=W&&y>=0&&y<=this.gate?{x,y}:null;if(!f)return false;
        if(x!=null&&!this.areaTargets(f.x,f.y,(k==='wave'?26:22)+3*(this.pl-1),true,1).length)return false;
        if(k==='wave')this.burst(f.x,f.y,26+3*(this.pl-1),4*this.magic,'#81ceff',.25+.04*(this.pl-1),arcLimit(this.pl),true);
        else s.fires.push({x:f.x,y:f.y,time:s.front?.weather===1?3:4,tick:0});
      }
      s.skill=this.cooldown(k);s.powerStats.casts++;return true;
    }
    pathTargets(path,r,excluded=[]){
      const ids=new Set(excluded),hits=[];
      for(const a of this.s.army){
        if(!a.foe||a.hp<=0||a.y<0||a.y>this.gate||ids.has(a.id))continue;
        const m=pathDistance(a,path);
        if(m.d<(r+a.r*.25)**2)hits.push({a,...m});
      }
      return hits.sort((a,b)=>a.along-b.along||a.d-b.d||a.a.id-b.a.id);
    }
    crossesRoad(path,length){
        const onRoad=path.some(p=>p.y<=this.gate&&this.map.rows[Math.round(p.y)]?.some(r=>p.x>=r.l&&p.x<=r.h)&&(p.x-this.map.rock.x)**2+(p.y-this.map.rock.y)**2>this.map.rock.r**2);
        // Un trait peut aussi traverser une voie étroite entre deux échantillons.
        const intersects=onRoad||Array.from({length:Math.ceil(length/5)+1},(_,i)=>pathPoint(path,Math.min(length,i*5))).some(p=>p.y<=this.gate&&this.map.rows[Math.round(p.y)]?.some(r=>p.x>=r.l&&p.x<=r.h)&&(p.x-this.map.rock.x)**2+(p.y-this.map.rock.y)**2>this.map.rock.r**2);
        return intersects;
    }
    canWard(path){
      return !this.s.ward&&path.some(p=>Math.abs(p.y-this.gate)<60&&Math.abs(p.x-200)<85);
    }
    // Predict on the current positions only. Never advance the fight or RNG.
    forecast(raw){
      const k=this.v.equippedPower,trace=spellPath(raw,k,this.pl,this.height);
      const points=[],out={valid:false,points};
      if(!trace||this.s.skill>0||this.s.result||this.s.choice!==null)return out;
      const {path,length}=trace;
      if(k==='storm'){
        const c={ids:[],guide:path,guideIndex:1};
        let a=this.firstRelay(path[0].x,path[0].y);
        while(a){
          points.push({x:a.x,y:a.y});c.ids.push(a.id);c.x=a.x;c.y=a.y;
          if(points.length>=Math.min(8,stormLimit(this.pl)))break;
          a=this.nextRelay(c);
        }
        out.valid=points.length>0;
      }else if(k==='repair')out.valid=this.canWard(path);
      else if(k==='fire')out.valid=this.crossesRoad(path,length);
      else if(k==='wave'){
        const radius=length<5?26+3*(this.pl-1):18+2*(this.pl-1);
        for(const a of this.s.army){
          if(a.foe&&a.hp>0&&a.y>=0&&a.y<=this.gate&&pathDistance(a,path).d<(radius+a.r*.25)**2){out.valid=true;break}
        }
      }
      return out;
    }
    rune(raw,hold=0){
      if(!this.s.front||this.pl<2||!Array.isArray(raw)||!raw.length||raw.length>192||
        raw.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>W||p.y<0||p.y>this.height))return null;
      const key=this.v.equippedPower;
      if(key==='fire'&&hold>=650&&raw.every(p=>Math.hypot(p.x-raw[0].x,p.y-raw[0].y)<9))
        return {id:'meteor',x:raw[0].x,y:raw[0].y,r:30};
      return pattern(raw,key);
    }
    // Une réaction par sort réussi, plafonnée et indépendante de la frappe au toucher.
    spellAlly(){
      const s=this.s,m=s.front?.magic;
      if(!m||!this.hl||s.t<m.ready)return;
      const hero=s.army.find(a=>a.k==='hero'&&a.hp>0&&a.stun<=0);
      return hero;
    }
    answerSpell(x,y){
      const hero=this.spellAlly();
      if(!hero)return;
      const s=this.s,m=s.front.magic;
      const id=this.v.equippedHero,guard=id==='iron',ash=id==='ash';
      const targets=s.army.filter(a=>a.hp>0&&a.y>=0&&a.foe!==guard&&
        (guard?a.hp<a.max:ash||a.k!=='boss')&&(a.x-x)**2+(a.y-y)**2<=80**2);
      if(!targets.length)return;
      const score=guard?a=>a.hp/a.max:ash?a=>-a.hp:a=>-a.y;
      targets.sort((a,b)=>score(a)-score(b)||a.id-b.id);
      const color=guard?'#8affce':ash?'#ff9651':'#ffdc70';
      for(const a of targets.slice(0,ash?1:guard?2:3)){
        this.emit('link',hero.x,hero.y,2,color,a.x,a.y);
        if(guard){
          const heal=Math.min(a.max-a.hp,Math.ceil(hero.max*.12));
          a.hp+=heal;m.healed+=heal;a.guard=Math.max(a.guard,1);
          this.emit('aegis',a.x,a.y,14,color);
        }else if(ash){
          const hit=Math.round(hero.hit*1.6);
          m.damage+=Math.min(a.hp,hit);this.hurt(a,hit);
          this.emit('meteor',a.x,a.y,16,color);
        }else{
          a.stun=Math.max(a.stun,.65);a.vy=-56;a.pushX=0;m.pushed++;
          this.emit('parry',a.x,a.y,12,color);
        }
      }
      m.ready=s.t+8;m.answers++;
    }
    inscribe(raw,expected){
      const s=this.s;
      if(!this.book||s.result||s.choice!==null||!Array.isArray(raw)||raw.length>192||
        raw.some(p=>!p||p.x<0||p.x>W||p.y<0||p.y>this.height))return false;
      const sign=readGlyph(raw);
      if(!sign||expected!==undefined&&expected!==sign.key||!this.book[sign.key])return false;
      const {x,y,r,key}=sign,info=this.book[key],{cost,rank,damage,limit}=info;
      if(s.mana<cost)return false;
      if(key==='storm'){
        if(s.chain)return false;
        const first=this.firstRelay(x,y,!!s.front?.magic)||this.pathTargets(raw,16)[0]?.a;
        if(!first)return false;
        s.chain={x:first.x,y:first.y,ids:[],wait:0,limit:stormLimit(rank)};
        this.emit('bolt',first.x,first.y,12,'#b3ffff');this.jump(first);
      }else if(key==='wave'){
        const targets=this.areaTargets(x,y,r,true,limit,s.front?.magic?
          a=>a.k==='fuse'&&a.special>0&&a.special<2:null);
        if(!targets.length)return false;
        const ids=[];
        for(const a of targets){
          if(s.front?.magic&&a.k==='fuse'&&a.special>0&&a.special<2){
            a.special=-1;s.front.magic.defused++;this.emit('silence',a.x,a.y,18,'#8efaff');
          }
          this.spellHurt(a,damage);
          if(a.k!=='boss'&&a.hp>0){a.stun=Math.max(a.stun,.45);a.vy=-56;ids.push(a.id)}
        }
        if(rank>=2&&s.front&&ids.length)s.front.prison={x,y,r,ids,end:s.t+2};
        this.emit('ring',x,y,r,'#81ceff');
      }else if(key==='fire'){
        const path=[{x,y}],radius=22+2*(rank-1);
        if(!this.crossesRoad(path,0))return false;
        if(rank>=2){this.burst(x,y,radius,damage*2,'#ffb052',.2,limit,true,true);this.emit('meteor',x,y,radius,'#ffd891')}
        s.fires.push({x,y,path,length:0,radius,time:s.front?.weather===1?3:4,tick:0});
        this.emit('ring',x,y,radius,'#ffc075');
      }else{
        if(s.ward)return false;
        const heal=Math.min(100-s.hp,info.heal);s.hp+=heal;s.powerStats.healed+=heal;
        s.ward={time:info.duration,hp:info.shield};
        if(s.front?.magic)s.ward.counterUntil=s.t+1;
        this.emit('ring',200,this.gate,65,'#89ffb7');
      }
      s.mana-=cost;s.powerStats.casts++;if(s.front)s.front.runic++;
      this.answerSpell(x,y);
      return true;
    }
    castGesture(raw,hold=0){
      if(this.book)return this.inscribe(raw);
      const s=this.s,k=this.v.equippedPower;
      if(!this.pl||s.skill>0||s.result||s.choice!==null||!k)return false;
      if(!s.powerVersion){const p=k==='storm'?raw?.[0]:raw?.at(-1);return p?this.power(p.x,p.y):false}
      const traced=spellPath(raw,k,this.pl,this.height);
      if(!traced)return false;
      const {path,length}=traced,first=path[0];
      const rune=this.rune(raw,hold);
      if(rune){
        const {id,x,y,r}=rune;
        if(id==='prison'){
          const ids=this.areaTargets(x,y,r,true,arcLimit(this.pl)+1).filter(a=>a.k!=='boss').slice(0,arcLimit(this.pl)).map(a=>a.id);
          if(!ids.length)return false;
          s.front.prison={x,y,r,ids,end:s.t+2};
        }else if(id==='meteor'){
          if(!this.crossesRoad(path,length))return false;
          this.burst(x,y,r,6*this.magic,'#ffb052',.2,arcLimit(this.pl),true);
          this.emit('meteor',x,y,r,'#ffd891');
        }else{
          const targets=this.pathTargets(raw,14).slice(0,stormLimit(this.pl));
          if(!targets.length)return false;
          let prev=first;
          for(const {a} of targets){
            this.emit('arc',prev.x,prev.y,1,'#a7faff',a.x,a.y);
            this.spellHurt(a,Math.round(8*1.23**(this.pl-1)*arcLimit(this.pl)/stormLimit(this.pl)));prev=a;
          }
        }
        s.front.runic++;s.powerStats.casts++;s.skill=this.cooldown(k);return true;
      }
      if(k==='storm')return this.strike(first.x,first.y,path);
      if(k==='repair'){
        // Le bouclier n'est créé que par un geste réellement placé devant la porte.
        if(!this.canWard(path))return false;
        const heal=Math.min(100-s.hp,this.heal());s.hp+=heal;s.powerStats.healed+=heal;
        s.ward={time:2.5+.2*(this.pl-1),hp:Math.min(24,3+2*(this.pl-1))};
        this.emit('ring',200,this.gate,65,'#89ffb7');
      }else if(k==='fire'){
        const radius=length<5?22+3*(this.pl-1):12+1.6*(this.pl-1);
        // Il est permis de poser du feu dans un passage avant que la horde n'arrive.
        if(!this.crossesRoad(path,length))return false;
        s.fires.push({x:first.x,y:first.y,path,length,radius,time:s.front?.weather===1?3:4,tick:0});
        this.emit('ring',first.x,first.y,radius,'#ffc075');
      }else if(k==='wave'){
        const radius=length<5?26+3*(this.pl-1):18+2*(this.pl-1);
        if(!this.pathTargets(path,radius).length)return false;
        s.waves.push({path,length,radius,travel:0,ids:[],time:0});
      }else return false;
      s.skill=this.cooldown(k);s.powerStats.casts++;return true;
    }
    advancePowers(dt){
      const s=this.s;
      if(s.ward){s.ward.time-=dt;if(s.ward.time<=0||s.ward.hp<=0)s.ward=null}
      for(let i=s.waves.length-1;i>=0;i--){
        const w=s.waves[i],old=w.travel;
        w.travel=Math.min(w.length,old+210*dt);w.time+=dt;
        const from=pathPoint(w.path,old),to=pathPoint(w.path,w.travel);
        // Le segment d'impact avance réellement le long du tracé.
        for(const hit of this.pathTargets([from,to],w.radius,w.ids)){
          if(w.ids.length>=arcLimit(this.pl))break;
          const a=hit.a;w.ids.push(a.id);this.spellHurt(a,4*this.magic);
          if(a.hp>0&&a.k!=='boss'){
            a.stun=Math.max(a.stun,.25+.04*(this.pl-1));
            a.pushX=to.dx*38;a.vx=a.pushX;a.vy=-56;
          }
          this.emit('waveHit',a.x,a.y,a.r+5,'#b1ebff');
        }
        if(w.travel>=w.length){
          this.emit('ring',to.x,to.y,w.radius,'#81ceff');s.waves.splice(i,1);
        }
      }
    }
    absorbBreach(cost){
      const s=this.s;
      if(s.ward){const block=Math.min(s.ward.hp,cost);s.ward.hp-=block;cost-=block;s.powerStats.prevented+=block;
        if(block&&s.front?.magic&&this.meter&&s.t<=s.ward.counterUntil){
          const refund=Math.min(12,this.meter.max-s.mana);
          s.mana+=refund;s.front.magic.refund+=refund;delete s.ward.counterUntil;
          this.emit('aegis',200,this.gate,46,'#81eaff');
        }
        if(block)this.emit('ring',200,this.gate,40,'#91ffc0');
        if(s.ward.hp<=0)s.ward=null;
      }
      if(s.front?.shield){const block=Math.min(s.front.shield,cost);cost-=block;s.front.shield-=block}
      s.hp=Math.max(0,s.hp-cost);
    }
    pick(i) {
      const s=this.s;
      if(s.choice===null||!choices[s.choice]?.[i])return;
      s.perks.push(choices[s.choice][i].id);s.choice=null;
    }
    settle(reason){
      const s=this.s,v=this.v;
      if(s.result||reason==='win'&&(s.hordeMode?(this.remaining>0||s.hp<=0):s.boss!=='down'))return;
      const win=reason==='win';
      if(s.front?.endless){
        v.survival=Math.max(v.survival||0,s.kills);
        v.gold+=s.coins;s.result={reason,gems:0};return;
      }
      if(s.front&&reason!=='retreat'){
        const j=calendar(v);
        j.day.count=Math.min(150,j.day.count+s.kills);
        if(win)j.week.count=Math.min(5,j.week.count+1);
        if(win)v.peak=Math.max(v.peak||0,this.n);
      }
      const rec=v.records[this.n]??={tries:0,best:-1,claimed:{}};
      const previousKills=s.hordeMode&&rec.lastRun?.count===this.limit&&rec.lastRun.reason!=='retreat'&&
        Number.isSafeInteger(rec.kills)&&rec.kills>=0&&rec.kills<=this.limit?rec.kills:null;
      rec.claimed??={};rec.tries++;rec.last=s.hp;rec.kills=s.kills;
      const c=s.front?.contract&&s.hordeMode&&contract(v,this.n);
      if(c&&(win||reason==='loss')){
        const value=Math.min(c.limit,c.value+s.kills);
        const bonus=(Math.floor(value/c.step)-Math.floor(c.value/c.step))*c.gold;
        rec.claimed.contract=value;
        s.front.bounty=bonus;
      }
      let gems=0;
      // Une seule prime de passage, conservée avec les défis au prestige.
      if(win&&this.n===7&&!rec.claimed.entry){rec.claimed.entry=true;gems+=60}
      if(s.hordeMode){
        gems+=s.gemLoot;
        if(reason!=='retreat')for(const [id,,value,fraction] of challenges){
          if(!rec.claimed[id]&&(fraction?s.kills>=Math.ceil(this.limit*fraction):id==='first'&&win)){rec.claimed[id]=true;gems+=value}
        }
      }else if(this.n>=8&&reason!=='retreat')gems+=Math.floor(s.kills/150);
      if(win){
        if(!s.breaches&&!rec.claimed.clean){gems+=15;rec.claimed.clean=true}
        if(!this.hl&&(this.book?s.powerStats.casts===0:!this.pl)&&!rec.claimed.basic){gems+=20;rec.claimed.basic=true}
        rec.won=true;rec.best=Math.max(rec.best,s.hp);
        v.maxLevel=Math.max(v.maxLevel,this.n+1);
      }
      if(reason==='loss'){
        v.fallen++;
        // Le front actuel amortit la baisse du rendement par ennemi dès la carte 6.
        if(s.supportVersion&&s.front&&this.n===v.maxLevel&&this.n>=6){
          // Réduire la prime près de la victoire pour préserver l'intérêt de finir.
          const scale=incomeScale(this.n);
          const recovery=Math.floor(Math.min(450,s.kills*(1-scale)*1.5,(this.limit-s.kills)*scale*.5));
          s.coins+=recovery;s.front.recovery=recovery;
        }
        // Une défaite avant le duel finance au moins un premier achat.
        if(s.boss==='waiting')s.coins=Math.max(30,s.coins+20);
      }
      // Les paliers ne sont payés qu'une fois par niveau et par cycle.
      if(s.hordeMode&&win)s.coins+=65+15*this.n;
      if(!s.hordeMode&&(win||s.boss==='escaped')){
        const max=s.bossMax||balance.bossHP*this.healthScale;
        const pct=win?100:clamp(Math.floor(100*(max-s.bossLeft)/max),0,99);
        const previous=rec.duel||0;
        const stages=p=>[20,40,60,80].filter(x=>x<=p).length;
        const bonus=Math.max(0,stages(pct)-stages(previous))*balance.milestone;
        const defense=win?0:Math.round(balance.duel+pct*.2);
        s.duel={pct,previous,bonus,defense};
        s.coins+=bonus+defense;
        rec.duel=Math.max(previous,pct);
      }
      if(c&&(win||reason==='loss'))s.coins+=s.front.bounty;
      rec.lastRun={map:s.mapSeed,count:this.limit,seconds:Math.round(s.t),gold:s.coins,reason,breaches:s.breaches,report:s.report};
      v.gems+=gems;v.gold+=s.coins;
      s.result={reason,gems};
      if(previousKills!==null&&reason!=='retreat')s.result.previousKills=previousKills;
    }
    produce(dt){
      const s=this.s;
      let foe=0,friend=0,hero=false;
      let imbalance=0;this.lead=null;
      const rock=this.map.rock;
      for(const a of s.army)if(a.hp>0){
        if(a.foe){
          foe++;
          if(!this.lead||a.y>this.lead.y)this.lead=a;
          const d=Math.abs(a.y-rock.y);
          if(d<40&&Math.abs(a.x-rock.x)<65)imbalance+=(a.x<rock.x?1:-1)*(1-d/40);
        }
        else {friend++;if(a.k==='hero')hero=true}
      }
      this.bias=clamp(imbalance/10,-1,1);
      const pressure=spawnRate(this.n,this.limit,s.spawned,!s.campaignVersion)*(s.crowdCap>420?crowdBoost(this.n,s.spawned):1)*(s.densityVersion?pressurePulse(this.n,s.spawned,s.t):1);
      const cap=s.crowdCap;
      s.next=Math.max(-.08,s.next-dt);
      while(s.next<=0&&s.spawned<this.limit&&foe<cap&&s.army.length<this.links.length-1){
        this.invade();foe++;s.next+=1/pressure;
      }
      if(foe>=cap||s.army.length>=this.links.length-1)s.next=Math.max(0,s.next);
      for(const k of this.roster){
        s.timers[k]-=dt;
        if(s.timers[k]<=0){
          if(friend<ALLY_CAP&&s.army.length<this.links.length-1){
            this.add(k,s.id%this.map.count,this.gate+3);friend++;
          }
          s.timers[k]+=1/this.rate(k);
        }
      }
      if(this.hl&&!hero&&(s.hero-=dt)<=0&&s.army.length<this.links.length-1){this.add('hero',0,this.gate);s.hero=30}
      if(this.book)s.mana=Math.min(this.meter.max,s.mana+dt*this.meter.regen*(s.front?.weather===3?1.1:1));
      s.skill=Math.max(0,s.skill-dt);
      if(s.chain&&(s.chain.wait-=dt)<=0)this.jump();
      s.energy=Math.min(this.reserve,s.energy+dt*this.chargeRate());
      for(let i=s.fires.length-1;i>=0;i--){
        const f=s.fires[i];f.time-=dt;f.tick-=dt;
        if(f.tick<=0){
          if(f.path){
            const all=this.pathTargets(f.path,f.radius),limit=this.book?.fire?.limit??arcLimit(this.pl);
            // Répartir les impacts sur la traînée, sans multiplier le plafond par segment.
            const targets=all.length<=limit?all:Array.from({length:limit},(_,j)=>all[Math.floor((j+.5)*all.length/limit)]);
            for(const {a} of targets){
              this.spellHurt(a,this.book?.fire?.damage??1.2*this.magic,true);this.emit('fireHit',a.x,a.y,a.r+3,'#ffb85b');
            }
          }else this.burst(f.x,f.y,22+3*(this.pl-1),1.2*this.magic,'#ff9348',0,arcLimit(this.pl),true);
          f.tick+=.5
        }
        if(f.time<=0)s.fires.splice(i,1);
      }
      this.advancePowers(dt);
      if(s.auto){
        if(!this.book&&!this.manualAim&&s.skill<=0&&this.pl&&(this.v.equippedPower!=='repair'||s.hp<=100-this.heal()))this.power();
        if(s.energy>=1&&friend<18){
          const f=this.focus();
          if(f&&f.y>this.line+40){
            const unit=defenseUnit(this.v);
            this.pack(this.roster.includes(unit)?unit:'blade');
          }
        }
      }
    }

    // Une paire de voisins n'est évaluée qu'une fois. La pression latérale
    // se transmet dans la file et le contact ralentit ceux qui suivent.
    // Une ligne par unité vivante dans un tampon réutilisé. Garder l'ordre
    // des paires et les doubles pour reproduire exactement la physique.
    neighbors() {
      if(this.crowdGrid)return this.crowdNeighbors();
      const army=this.s.army,head=this.head,links=this.links,cs=this.cellSize,cols=this.cols,pad=this.rowPad,span=20/cs;
      const p=this.contacts??=new Float64Array(links.length*16);
      head.fill(-1);
      for(let i=0;i<army.length;i++){
        const a=army[i];if(a.hp<=0)continue;
        const x=a.x,y=a.y,r=a.r,foe=+a.foe,vx=a.vx,vy=a.vy,wa=r>8 ? .48 : 1;
        let ax=0,ay=0,block=0,to=-1,dist=Infinity,flow=0,flowX=0,density=0,gx=0,gy=0;
        const c=(Math.floor(y/cs)+pad)*cols+Math.floor(x/cs)+2;
        for(let cy=c-cols*span;cy<=c+cols*span;cy+=cols)for(let cx=cy-span;cx<=cy+span;cx++){
          for(let j=head[cx];j!==-1;j=links[j]){
            const b=j*16,dx=p[b]-x,dy=p[b+1]-y,d2=dx*dx+dy*dy;
            if(d2>400)continue;
            const same=foe===p[b+3];
            if(!same){
              if(dist>d2){to=j;dist=d2}
              if(p[b+10]>d2){p[b+9]=i;p[b+10]=d2}
            }else if(foe){
              const weight=1-d2/400,w=weight*weight;
              density+=weight;p[b+13]+=weight;
              flow+=weight*p[b+5];p[b+11]+=weight*vy;
              flowX+=weight*p[b+4];p[b+12]+=weight*vx;
              gx-=dx*w;gy-=dy*w;p[b+14]+=dx*w;p[b+15]+=dy*w;
            }
            const rest=r+p[b+2]+(same?1:1.6);
            if(d2>=rest*rest)continue;
            const d=Math.sqrt(d2)||.001,overlap=rest-d,force=(same?15:24)*overlap/d;
            const fx=dx*force,fy=dy*force,wb=p[b+2]>8 ? .48 : 1;
            ax-=fx*wa;ay-=fy*wa;p[b+6]+=fx*wb;p[b+7]+=fy*wb;
            if(same){
              const pressure=Math.min(.86,overlap*.28)*Math.abs(dy)/d;
              if((foe?dy:-dy)>0)block=Math.max(block,pressure);
              else p[b+8]=Math.max(p[b+8],pressure);
            }
          }
        }
        // Position, rayon, camp, vitesse, poussée, blocage, cible, distance,
        // flux vertical et horizontal, densité et gradient de densité.
        const h=i*16;
        p[h]=x;p[h+1]=y;p[h+2]=r;p[h+3]=foe;p[h+4]=vx;p[h+5]=vy;
        p[h+6]=ax;p[h+7]=ay;p[h+8]=block;p[h+9]=to;p[h+10]=dist;
        p[h+11]=flow;p[h+12]=flowX;p[h+13]=density;p[h+14]=gx;p[h+15]=gy;
        links[i]=head[c];head[c]=i;
      }
      for(let i=0;i<army.length;i++){
        const a=army[i],h=i*16;if(a.hp<=0)continue;
        a.ax=p[h+6];a.ay=p[h+7];a.block=p[h+8];a.to=p[h+9];a.dist=p[h+10];
        a.flow=p[h+11];a.flowX=p[h+12];a.density=p[h+13];a.gx=p[h+14];a.gy=p[h+15];
      }
    }
    // Laboratoire de très grandes hordes : le champ de foule résume uniquement
    // les cellules très chargées entre monstres. Les contacts adverses, PV,
    // attaques et cibles restent individuels. Aucun changement de la campagne.
    crowdNeighbors(){
      const army=this.s.army,head=this.head,links=this.links,mass=this.mass,cs=this.cellSize,cols=this.cols,pad=this.rowPad,span=20/cs;
      head.fill(-1);mass.fill(0);
      const exactLimit=army.length>20000?2:army.length>10000?4:8;
      for(let i=0;i<army.length;i++){
        const a=army[i];if(a.hp<=0)continue;
        a.ax=0;a.ay=0;a.block=0;a.to=-1;a.dist=Infinity;a.flow=0;a.flowX=0;a.density=0;a.gx=0;a.gy=0;
        const c=(Math.floor(a.y/cs)+pad)*cols+Math.floor(a.x/cs)+2;
        links[i]=head[c];head[c]=i;
        if(a.foe){const m=c*6;mass[m]++;mass[m+1]+=a.x;mass[m+2]+=a.y;mass[m+3]+=a.vx;mass[m+4]+=a.vy;mass[m+5]+=a.r}
      }
      // Impulsion locale, individuelle dans les cases peu chargées.
      function force(a,dx,dy,d2,r,count,vx,vy,aggregate){
        if(d2>400)return;
        const w=1-d2/400,amount=w*count;
        a.density+=amount;a.flow+=amount*vy;a.flowX+=amount*vx;
        const local=w*w*(aggregate?Math.min(count,8):count);
        a.gx-=dx*local;a.gy-=dy*local;
        const rest=a.r+r+1;
        if(d2>=rest*rest)return;
        const d=Math.sqrt(d2)||.001,overlap=rest-d;
        const f=15*overlap/d*(aggregate?Math.min(count,8):count)*(a.r>8?.48:1);
        a.ax-=dx*f;a.ay-=dy*f;
        if(dy>0)a.block=Math.max(a.block,Math.min(.86,overlap*.28)*dy/d);
      }
      for(let i=0;i<army.length;i++){
        const a=army[i];if(a.hp<=0)continue;
        const c=(Math.floor(a.y/cs)+pad)*cols+Math.floor(a.x/cs)+2;
        for(let cy=c-cols*span;cy<=c+cols*span;cy+=cols)for(let cx=cy-span;cx<=cy+span;cx++){
          if(a.foe){
            const m=cx*6,count=mass[m],self=cx===c?1:0,n=count-self;
            if(n<=0)continue;
            if(count<=exactLimit){
              for(let j=head[cx];j!==-1;j=links[j]){
                const b=army[j];if(j===i||!b.foe)continue;
                const dx=b.x-a.x,dy=b.y-a.y,d2=dx*dx+dy*dy;
                force(a,dx,dy,d2,b.r,1,b.vx,b.vy,false);
              }
            }else{
              let dx=(mass[m+1]-self*a.x)/n-a.x,dy=(mass[m+2]-self*a.y)/n-a.y;
              // Centre de pression exactement confondu : déviation stable et déterministe.
              if(dx*dx+dy*dy<.0001){const angle=a.id*2.399963;dx=Math.cos(angle)*.01;dy=Math.sin(angle)*.01}
              force(a,dx,dy,dx*dx+dy*dy,(mass[m+5]-self*a.r)/n,n,(mass[m+3]-self*a.vx)/n,(mass[m+4]-self*a.vy)/n,true);
            }
          }else{
            // Les ennemis ne parcourent plus toutes les paires entre eux.
            // Chaque allié effectue néanmoins tous ses vrais contacts.
            for(let j=head[cx];j!==-1;j=links[j]){
              const b=army[j];if(j===i||(!b.foe&&j>=i))continue;
              const dx=b.x-a.x,dy=b.y-a.y,d2=dx*dx+dy*dy;if(d2>400)continue;
              const same=!b.foe;
              if(!same){
                if(a.dist>d2||(a.dist===d2&&j>a.to)){a.to=j;a.dist=d2}
                if(b.dist>d2||(b.dist===d2&&i>b.to)){b.to=i;b.dist=d2}
              }
              const rest=a.r+b.r+(same?1:1.6);if(d2>=rest*rest)continue;
              const d=Math.sqrt(d2)||.001,overlap=rest-d,f=(same?15:24)*overlap/d;
              const x=dx*f,y=dy*f,wa=a.r>8?.48:1,wb=b.r>8?.48:1;
              a.ax-=x*wa;a.ay-=y*wa;b.ax+=x*wb;b.ay+=y*wb;
              if(same){const aft=dy<0?a:b;aft.block=Math.max(aft.block,Math.min(.86,overlap*.28)*Math.abs(dy)/d)}
            }
          }
        }
      }
    }
    aim(a){
      const target=this.marked;
      if(target&&!a.foe&&a.cd<=0&&target.hp>0){
        const range=a.range+Math.max(0,target.r-5);
        if((target.x-a.x)**2+(target.y-a.y)**2<=range*range)return target;
      }
      let best=a.to,d2=a.dist;
      if(a.range>19&&d2>400&&a.cd<.2){
        const cs=this.cellSize,cols=this.cols,c=(Math.floor(a.y/cs)+this.rowPad)*cols+Math.floor(a.x/cs)+2,steps=Math.ceil(a.range/cs);
        for(let row=c-cols*steps;row<=c+cols*steps;row+=cols)for(let col=row-steps;col<=row+steps;col++){
          if(col<0||col>=this.head.length)continue;
          for(let i=this.head[col];i!==-1;i=this.links[i]){
            const b=this.s.army[i];
            if(b.foe===a.foe)continue;
            const dd=(b.x-a.x)**2+(b.y-a.y)**2;
            if(dd<d2){best=i;d2=dd}
          }
        }
      }
      if(best<0)return null;
      const b=this.s.army[best], reach=a.range+Math.max(0,b.r-5);
      return d2<=reach*reach?b:null;
    }
    attack(a,b){
      const k=a.k, s=this.s, boss=k==='boss', hero=k==='hero';
      // Les rangs offensifs restent utiles quand un coup suffit sur un ennemi faible.
      const rank=k==='blade'?ranks(this.v,k).hit:0;
      const tempo=1+Math.min(1.25,rank*.08+Math.max(0,rank-4)*.16);
      const period=a.foe?(boss?1.12:.84):hero ? .55:troops[k].period/tempo;
      a.cd=period*(this.perk('fury')&&!a.foe ? .8:1);
      a.swing=.18;
      const bonus=k==='blade'&&b.k==='boss'&&!s.hordeMode?bossBonus(this.v):0;
      if(!a.foe&&b===this.marked){
        this.comboIndex=this.hits.length;
        this.marked=null;s.tactics.mark=null;
      }
      const shield=!a.foe&&b.k!=='aegis'&&b.k!=='boss'&&this.shields?.find(u=>u.hp>0&&u.y>=b.y&&(u.x-b.x)**2+(u.y-b.y)**2<28**2);
      this.hits.push(b,a.hit*(1+bonus)*(shield ? .55 : 1));
      if(shield){this.hits.push(shield,a.hit*.45);this.emit('line',b.x,b.y,1,'#92caff',shield.x,shield.y)}
      if(k==='bomb'||boss){
        const r=boss?28:23;this.emit(boss?'ring':'blast',b.x,b.y,r,boss?'#ff5368':'#ffb85b');
        for(const other of s.army)if(other!==b&&other.foe!==a.foe&&(other.x-b.x)**2+(other.y-b.y)**2<r*r){
          this.hits.push(other,a.hit*.64);
        }
      }else if(k==='bow'||k==='pike'){
        let extra=null,dist=k==='bow'?36**2:16**2;
        for(const other of s.army)if(other!==b&&other.foe&&other.hp>0){
          const dx=other.x-b.x,dy=other.y-b.y,d=dx*dx+dy*dy;
          if(d<dist&&(k==='pike'||(dy<0&&Math.abs(dx)<9))){extra=other;dist=d}
        }
        if(extra)this.hits.push(extra,a.hit*.85);
        this.emit('line',a.x,a.y,1,k==='bow'?'#ffde87':'#9af6ff',(extra||b).x,(extra||b).y);
      }else if(!a.foe)this.emit('cut',b.x,b.y,10,'#fff6b8');
      if(k==='ward'||(hero&&a.special<=0)){
        const id=hero?this.v.equippedHero:null;
        if(!hero||id==='iron'){
          const r=hero?64:26;
          for(const ally of this.areaTargets(a.x,a.y,r,false,hero?arcLimit(this.hl):Infinity)){
            ally.guard=hero?Math.min(2.5,.65+.16*(this.hl-1)):1;if(hero)ally.hp=Math.min(ally.max,ally.hp+5*this.valor);
          }
          if(hero)this.emit('ring',a.x,a.y,r,'#62ffd2');
        }else this.burst(b.x,b.y,(id==='ash'?28:23)+3*(this.hl-1),a.hit*1.25,id==='ash'?'#ff9755':'#fff79d',.2,arcLimit(this.hl));
        if(hero)this.emit(id==='watch'?'slash':id==='ash'?'blast':'aegis',id==='iron'?a.x:b.x,id==='iron'?a.y:b.y,id==='ash'?28+3*(this.hl-1):23,id==='watch'?'#ffeb8c':id==='ash'?'#ff9b48':'#80ffd4');
        if(hero)a.special=heroes[id].cd/(1+.08*this.heroGear.relic);
      }
    }
    // special = 3 before the choke, 2..0 during the signal, -1 once spent.
    signalPack(a,ids){
      const distance=u=>(u.x-a.x)**2+(u.y-a.y)**2;
      const pack=this.s.army.filter(u=>u.foe&&u.hp>0&&u.k!=='boss'&&u.k!=='herald'&&
        (!ids||ids.includes(u.id))&&distance(u)<=45**2);
      return ids?pack:pack.sort((u,v)=>distance(u)-distance(v)||u.id-v.id).slice(0,8);
    }
    clearSignal(a){
      const list=this.s.tactics?.rallies;
      if(!list)return;
      const i=list.findIndex(r=>r.id===a.id);
      if(i>=0)return list.splice(i,1)[0].ids;
    }
    stopSignal(a){
      if(a.special<=0||a.special>2)return;
      const s=this.s;
      this.clearSignal(a);
      if(s.tactics.rallies&&this.hl&&s.hero>0&&!s.army.some(u=>u.k==='hero'&&u.hp>0)){
        const gain=Math.min(6,s.hero);
        s.hero-=gain;s.tactics.savedTime+=gain;
      }
      a.special=-1;this.s.tactics.stops++;
      this.emit('silence',a.x,a.y,20,'#a4fff3');
    }
    signal(a,dt){
      if(a.special<0)return;
      if(a.special===3){
        if(a.y<this.line-100){
          if(a.y<18||!this.s.army.some(u=>!u.foe&&u.hp>0&&(u.x-a.x)**2+(u.y-a.y)**2<120**2))return;
        }
        a.special=2;
        this.s.tactics.rallies?.push({id:a.id,ids:this.signalPack(a).map(u=>u.id)});
      }
      if(a.stun>0){this.stopSignal(a);return}
      if((a.special-=dt)>0)return;
      a.special=-1;this.s.tactics.signals++;
      for(const u of this.signalPack(a,this.clearSignal(a)))u.haste=Math.max(u.haste||0,2.5);
      this.emit('ring',a.x,a.y,45,'#ec91ff');
    }
    heroLink(target){
      const s=this.s,t=s.tactics;
      if(!this.hl||t?.readyAt===undefined||s.t<t.readyAt)return;
      const hero=s.army.find(a=>a.k==='hero'&&a.hp>0&&a.stun<=0&&
        (a.x-target.x)**2+(a.y-target.y)**2<=75**2);
      if(!hero)return;
      const id=this.v.equippedHero,protect=id==='iron',fire=id==='ash';
      const nearby=this.areaTargets(target.x,target.y,42,!protect,4)
        .filter(a=>protect||a.k!=='boss'||fire).slice(0,protect||fire?3:2);
      if(!nearby.length)return;
      t.links++;t.readyAt=s.t+6;
      const color=protect?'#84ffcd':fire?'#ffa452':'#ffed97';
      this.emit('link',hero.x,hero.y,1,color,target.x,target.y);
      for(const a of nearby){
        if(protect)a.guard=Math.max(a.guard,1.2);
        else if(fire)this.hurt(a,Math.min(10,hero.hit*.24));
        else {a.stun=Math.max(a.stun,.22);a.vy=-56}
        this.emit(protect?'aegis':fire?'fireHit':'parry',a.x,a.y,a.r+5,color);
      }
    }
    move(a,dt,contact) {
      const {branches,rows}=this.map, s=this.s;
      const iy=clamp(Math.round(a.y),0,this.height);
      const m=branches[a.branch][iy];
      const rock=this.map.rock;
      let vx=0,vy=0;
      if(a.k==='boss'&&contact){
        // Le colosse continue de marcher sous les coups.
        vy=10;vx=vy*m.slope;
      }else if(a.foe&&!contact&&a.stun<=0){
        const density=clamp((a.density-.4)/3.6,0,1);
        const speed=a.speed*(a.k==='rage'&&a.hp<a.max*.5?1.48:1)*(s.front?.weather===2&&a.k==='imp'?.82:s.front?.weather===1&&a.k!=='boss'?.94:1)*(a.haste>0?1.24:1)*(1-.45*a.block)*(1-.32*m.pinch);
        const k=Math.round(iy/4)*101+Math.round(a.x/4);
        const slope=this.map.route[k];
        const guide=Number.isFinite(slope)?slope:m.slope;
        // Liberté latérale en masse, trajet direct en solitaire.
        const heading=mix(guide,m.slope,.32*density);
        vy=speed/Math.hypot(1,heading);vx=vy*heading;
        if(a.density>.1){
          vx=mix(vx,a.flowX/a.density,.32*density);
          vy=mix(vy,a.flow/a.density,.26*density);
          vx+=a.gx*density*1.35;vy+=a.gy*density*.56;
        }
        // La pression de l'onde incidente est déviée le long de la pierre.
        const dx=a.x-rock.x,dy=a.y-rock.y;
        // Une surpression sur une rive est transmise au courant amont.
        if(dy<0&&dy>-95){
          const coupling=Math.max(0,1-Math.abs(dy+48)/47);
          vx+=density*coupling*this.bias*32;
        }
        if(dy<5&&Math.abs(dy)<rock.r+a.r+24){
          const dist=Math.hypot(dx,dy)||.01;
          if(dist<rock.r+a.r+24){
            const side=Math.sign(dx)||Math.sign(a.lane)||1;
            const weight=clamp(1-(dist-rock.r-a.r)/24,0,1);
            const along=speed*(1+.5*density);
            vx=mix(vx,side*Math.max(0,-dy/dist)*along,weight);
            vy=mix(vy,Math.abs(dx/dist)*along,weight);
          }
        }
        if(a.to>=0)vx=mix(vx,(s.army[a.to].x-a.x)*2,.5);
      }else if(!a.foe&&!contact){
        // Intercepter la menace la plus proche de la porte, puis revenir
        // au contact local. La position du front dépend des combattants.
        const target=a.to>=0?s.army[a.to]:this.lead;
        const gap=(target?target.y:this.gate)-a.y;
        const chase=target?clamp(1-Math.abs(gap)/75,0,1):0;
        const channel=m.x+a.lane*(m.r-a.r)*.8;
        vy=clamp(gap*4,-a.speed,a.speed)*(1-a.block)/Math.hypot(1,m.slope);
        const x=target?mix(channel,target.x,chase):channel;
        vx=vy*m.slope*(1-chase)+clamp((x-a.x)*3,-44,44);
        const dy=a.y-rock.y,dx=a.x-rock.x;
        if(Math.abs(dy)<rock.r+34&&Math.abs(dx)<rock.r+a.r+4&&dy*vy<0){
          vx+=(Math.sign(dx)||1)*42;
        }
      }
      if(a.stun>0){vy=-56;vx+=a.pushX||0}else a.pushX=0;
      if(a.k==='boss'){
        a.ax*=.12;a.ay*=.06;
        if(a.special<0&&a.y>this.line-24){
          const angry=a.hp<a.max*.5;
          a.special=angry?3.5:5;
          if(s.front&&lord(this.n)===0){
            for(const ally of this.areaTargets(a.x,a.y,54,false,4))ally.guard=0;
          }else if(s.front&&lord(this.n)===1){
            for(const u of this.areaTargets(a.x,a.y,54,true,9))if(u!==a)u.haste=1.8;
          }else if(s.front&&lord(this.n)===2)a.hp=Math.min(a.max,a.hp+a.max*.015);
          this.emit('ring',a.x,a.y,54,'#ff5269');
          for(const u of s.army)if(!u.foe&&(u.x-a.x)**2+(u.y-a.y)**2<54**2){
            this.hurt(u,a.hit*.82);
          }
        }
      }
      const damp=Math.min(1,dt*15);
      a.vx+=damp*(vx+a.ax-a.vx);a.vy+=damp*(vy+a.ay-a.vy);
      if(a.foe&&Math.abs(a.y-rock.y)<rock.r+a.r+5){
        const dx=a.x-rock.x,dy=a.y-rock.y,d=Math.hypot(dx,dy)||.001;
        if(d<rock.r+a.r+3){
          const nx=dx/d,ny=dy/d,impact=Math.max(0,-a.vx*nx-a.vy*ny);
          const turn=impact*.82*(Math.sign(dx)||1);
          a.vx+=impact*nx-turn*ny;a.vy+=impact*ny+turn*nx;
        }
      }
      const speed2=a.vx*a.vx+a.vy*a.vy;
      if(speed2>94**2){const f=94/Math.sqrt(speed2);a.vx*=f;a.vy*=f}
      a.px=a.x;a.py=a.y;
      a.y=clamp(a.y+a.vy*dt,a.foe?-39:0,this.gate+15);
      a.x+=a.vx*dt;
      // Une paroi oblique dévie le mouvement. Au partage des eaux on évite
      // d'envoyer un agent d'un bord à l'autre d'un seul pas.
      const row=rows[Math.max(0,Math.round(a.y))];
      let best=Infinity,wall=0,edge=0;
      for(let i=0;i<row.length;i++){
        const w=row[i], x=clamp(a.x,w.l+a.r,w.h-a.r), gap=Math.abs(x-a.x);
        if(gap<best){best=gap;wall=x;edge=i}
      }
      if(best>0){
        const shift=clamp(wall-a.x,-2,2);
        // Retirer la composante normale au mur, conserver la tangente.
        const lower=rows[Math.max(0,iy-2)],upper=rows[Math.min(this.height,iy+2)];
        if(lower.length===row.length&&upper.length===row.length&&edge>=0){
          const side=shift>0?'l':'h',slope=(upper[edge][side]-lower[edge][side])/4;
          const normal=(a.vx-slope*a.vy)/(1+slope*slope);
          if(normal*shift<0){a.vx-=normal;a.vy+=normal*slope}
        }
        a.x+=shift;
        if(best>2)a.y=a.py;
      }
      const dx=a.x-rock.x,dy=a.y-rock.y,rr=rock.r+a.r;
      if(dx*dx+dy*dy<rr*rr){
        const scale=rr/(Math.hypot(dx,dy)||.001);
        a.x=rock.x+dx*scale;a.y=rock.y+dy*scale;
      }
      const travel=(a.x-a.px)**2+(a.y-a.py)**2;
      if(travel>2.4**2){
        const scale=2.4/Math.sqrt(travel);
        a.x=a.px+(a.x-a.px)*scale;a.y=a.py+(a.y-a.py)*scale;
      }
      // Ne pas sauter d'une rive à l'autre au bout d'un éperon fin.
      if(best>0){
        const banks=rows[Math.max(0,Math.round(a.y))];
        let outside=true;
        for(const bank of banks)if(a.x>=bank.l&&a.x<=bank.h){outside=false;break}
        if(outside){
          a.x=a.px;a.y=a.py;a.vx=0;
        }
      }
      if(a.foe&&a.y>=this.gate&&a.hp>0){
        if(a.k==='boss')s.bossLeft=Math.ceil(a.hp);
        a.hp=0;
        if(a.k==='boss'&&!s.hordeMode){s.boss='escaped';s.hp=0}
        else {
          const before=s.hp;s.breaches++;
          this.absorbBreach(s.hordeMode?bestiary[a.k].cost:(a.k==='brute'?5:2));
          if(s.report){const stats=s.report[a.k];stats.breaches++;stats.loss+=before-s.hp}
        }
        this.emit('breach',a.x,this.gate,23,'#ff7461');
      }
    }
    step() {
      const dt=DT,s=this.s;
      if(s.result||s.choice!==null)return;
      s.t+=dt;
      if(s.front){
        if(s.front.prison?.end<=s.t)s.front.prison=null;
        this.graves??=[];this.shields??=[];this.graves.length=0;this.shields.length=0;
        for(const u of s.army){
          if(u.k==='grave'&&u.special===1)this.graves.push(u);
          if(u.k==='aegis')this.shields.push(u);
        }
        const echoes=s.front.echoes;
        for(let i=echoes.length-1;i>=0;i--){
          const a=s.army.find(u=>u.id===echoes[i].id);
          if(!a||s.t>=echoes[i].end){if(a)this.hurt(a,a.hp);echoes.splice(i,1)}
        }
      }
      this.produce(dt);this.applySwipe(dt);this.neighbors();
      const tactics=s.tactics,mark=tactics?.mark;
      this.marked=mark&&mark.until>s.t?s.army.find(a=>a.id===mark.id&&a.foe&&a.hp>0):null;
      if(mark&&!this.marked)tactics.mark=null;
      this.comboIndex=-1;
      this.hits.length=0;
      for(const a of s.army)if(a.hp>0){
        if(a.foe&&s.front?.prison?.ids.includes(a.id)){a.contact=false;continue}
        a.cd-=dt;
        if(a.haste>0)a.haste=Math.max(0,a.haste-dt);
        if(a.k==='herald')this.signal(a,dt);
        else if(a.k==='fuse'){
          if(a.special>0&&a.special<2&&a.stun<=0&&(a.special-=dt)<=0){
            this.emit('blast',a.x,a.y,28,'#ff9b48');
            for(const ally of this.areaTargets(a.x,a.y,28,false,4))this.hurt(ally,a.hit*1.6);
            this.hurt(a,a.hp);continue;
          }
        }else if(a.k!=='grave')a.special-=dt;
        a.flash=Math.max(0,a.flash-dt);a.swing=Math.max(0,a.swing-dt);
        a.stun=Math.max(0,a.stun-dt);a.guard=Math.max(0,a.guard-dt);
        const b=this.aim(a);
        a.contact=!!b;
        if(a.k==='fuse'&&b&&a.special===2)a.special=1.4;
        if(b&&a.cd<=0&&a.stun<=0&&!(a.k==='fuse'&&a.special>0))this.attack(a,b);
      }
      let coordinated=null;
      for(let i=0;i<this.hits.length;i+=2){
        const target=this.hits[i],base=this.hits[i+1];
        let extra=0;
        if(i===this.comboIndex&&target.hp>0){
          extra=Math.min(base*.2,this.gestureSpec.damage,Math.max(0,target.hp-base));
          coordinated=target;tactics.combos++;tactics.damage+=extra;
          this.emit('combo',target.x,target.y,target.r+6,'#ffe799');
        }
        this.hurt(target,base+extra);
      }
      let count=0;
      if(coordinated)this.heroLink(coordinated);
      // Ne compacter qu’après les déplacements, car les cibles sont référencées par indice.
      for(const a of s.army)if(a.hp>0&&!(a.foe&&s.front?.prison?.ids.includes(a.id)))this.move(a,dt,a.contact);
      for(const a of s.army){
        if(a.hp>0)s.army[count++]=a;
        else if(a.k==='herald')this.clearSignal(a);
      }
      s.army.length=count;
      if(s.hp<=0)this.settle('loss');
      else if(s.front?.endless&&this.remaining<=0){
        s.front.cycle++;this.limit=s.limit+=1000;
        s.next=2;this.emit('cycle',200,this.gate,30,'#ffe792');
      }
      else if(s.hordeMode?this.remaining<=0:s.boss==='down')this.settle('win');
      else if(!s.hordeMode&&this.remaining<=0&&s.boss==='waiting')this.summonBoss();
      else if(s.perks.length<tacticsAt.length&&1-this.remaining/this.limit>=tacticsAt[s.perks.length]){
        s.choice=s.perks.length;
        if(s.auto){
          const id=defensePlan(this.v).picks[s.choice];
          if(id!=='ask')this.pick(choices[s.choice].findIndex(c=>c.id===id));
        }
      }
    }
  }
  return {access,defenseUnit,defensePlan,contract,objectives,tacticsAt,gateZone,gateStatus,ALLY_CAP,MAX_HORDE,hordeLimit,slots,learn,learned,glyphs,readGlyph,manaStats,spellInfo,calendar,collect,academy,forge,schools,relics,seasons,climate,lords,lord,pattern,bestiary,stormLimit,spellLength,spellPath,pathPoint,denseCap,pressurePulse,MAX_AGENTS,gesture,gestureLimits,gestureCost,gestureStats,improveGesture,openChest,openGearChest,gearChestCost,gearAvailable,gearSlots,gearRank,incomeScale,lootValue,incomeReference,gemChance,eliteCount,eliteAt,challenges,crowdCap,crowdBoost,mobSpeedScale,mapExtra,spawnRate,hordePressure,speeds,arcLimit,gate,drawCost,card,fuse,bossBonus,W,H,GATE,DT,Battle,terrain,rng,clamp,troops,keys,choices,heroes,powers,tier,village,ranks,reward,ascend,invest,draw,build,stats,quote,place,total,restartGold,dropRate,vaultLimits,vaultCost,improve};
})();
if(typeof module!=='undefined')module.exports=Siege;
