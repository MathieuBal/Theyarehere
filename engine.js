/* They Are Here · simulation indépendante du rendu et de l'horloge du navigateur. */
'use strict';
const Siege = (() => {
  const W=400, H=510, GATE=474, DT=1/40;
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  const mix=(a,b,t)=>a+(b-a)*t;
  function rng(seed) {
    return ()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  }
  const troops={
    blade:{name:'Lames',building:'Campement',role:'Mêlée rapide',rate:1.25,hp:21,hit:9,range:14,period:.56,cost:0,price:55,pack:4},
    pike:{name:'Piquiers',building:'Caserne',role:'Frappe deux cibles',rate:.49,hp:26,hit:15,range:24,period:.76,cost:365,price:175,pack:5},
    bomb:{name:'Alchimistes',building:'Atelier',role:'Explosion de zone',rate:.17,hp:15,hit:12,range:58,period:1.65,cost:810,price:275,pack:2},
    bow:{name:'Arbalétriers',building:'Archerie',role:'Tir perforant',rate:.38,hp:17,hit:25,range:83,period:1.05,cost:1540,price:410,pack:4},
    ward:{name:'Gardiens',building:'Bastion',role:'Protège les alliés',rate:.4,hp:90,hit:18,range:17,period:.83,cost:2700,price:575,pack:3}
  };
  const keys=Object.keys(troops);
  const heroes={
    watch:{name:'Le Veilleur',desc:'Toutes les 6 s, une lame de lumière balaie le front.',hp:145,hit:28,cd:6},
    iron:{name:'La Sentinelle',desc:'Toutes les 5 s, soigne et protège les alliés proches.',hp:235,hit:20,cd:5},
    ash:{name:'Cendre',desc:'Toutes les 7 s, embrase un groupe à distance.',hp:95,hit:40,cd:7}
  };
  const powers={
    storm:{name:'Foudre',desc:'Vise sur la carte. Touche au plus 6 ennemis proches, sans les étourdir.',cd:18},
    wave:{name:'Onde',desc:'Repousse et blesse les ennemis au front.',cd:14},
    fire:{name:'Brasier',desc:'Brûle les ennemis dans un large cercle pendant 4 s.',cd:20},
    repair:{name:'Rempart',desc:'Restaure 18 PC au niveau 1, puis 4 de plus par niveau.',cd:23}
  };
  const choices=[
    [{id:'rush',name:'Relève',icon:'blade',desc:'+20 % de troupes invoquées par seconde.'},
     {id:'armor',name:'Cuirasse',icon:'ward',desc:'L’armée subit 20 % de dégâts en moins.'}],
    [{id:'fury',name:'Ferveur',icon:'fire',desc:'Toutes les troupes frappent 25 % plus vite.'},
     {id:'bolt',name:'Réserves',icon:'storm',desc:'Les renforts se rechargent deux fois plus vite.'}]
  ];
  const places=['Les Deux Pins','La Serpentine','Trois Rivières','Le Col des brumes','La Combe rouge','Le Val englouti'];
  const place=n=>places[(n-1)%places.length];
  const total=n=>Math.min(3600,Math.round(750*1.24**(n-1)));
  function tier(count=0) {
    const lv=Math.floor((Math.sqrt(1+8*count)-1)/2);
    return {lv,need:lv+1,part:count-lv*(lv+1)/2};
  }
  function village() {
    return {training:{},prestige:0,stars:0,legacy:{income:0,armor:0},fallen:0,gold:0,gems:0,levels:{blade:1},maxLevel:1,records:{},collection:{heroes:{},powers:{}},
      equippedHero:null,equippedPower:null,auto:false,sound:true};
  }
  function reward(v){
    return Math.max(v.maxLevel-1,v.fallen>=3?1:0);
  }
  function ascend(v){
    const gain=reward(v);
    if(!gain)return false;
    v.stars+=gain;v.prestige++;v.fallen=0;
    v.gold=0;v.training={};v.levels={blade:1};v.maxLevel=1;
    for(const n of Object.keys(v.records))v.records[n]={claimed:v.records[n].claimed||{}};
    return true;
  }
  function invest(v,k){
    if(!['income','armor'].includes(k)||v.stars<v.legacy[k]+1)return false;
    v.stars-=++v.legacy[k];return true;
  }
  function ranks(v,k){
    // Les niveaux antérieurs à la spécialisation sont conservés.
    const rank=Math.max(0,(v.levels[k]||1)-1);
    return v.training[k]||{hit:rank,hp:rank,rate:rank};
  }
  function quote(v,k,stat){
    if(!v.levels[k])return troops[k].cost;
    const r=ranks(v,k);
    const rank=stat?r[stat]:Math.min(r.hit,r.hp,r.rate);
    return Math.floor(troops[k].price*1.27**rank);
  }
  function build(v,k,stat){
    if(!keys.includes(k)||(!v.levels[k]&&v.maxLevel<=keys.indexOf(k)))return false;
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
  function draw(v,kind,random=Math.random) {
    if(v.gems<100||!['heroes','powers'].includes(kind))return;
    const pool=Object.keys(kind==='heroes'?heroes:powers), k=pool[Math.floor(random()*pool.length)];
    v.gems-=100;
    const bag=v.collection[kind]; bag[k]=(bag[k]||0)+1;
    const slot=kind==='heroes'?'equippedHero':'equippedPower';
    if(!v[slot])v[slot]=k;
    return k;
  }
  function stats(k,v,preview){
    const t=troops[k],r={...ranks(v,k)};
    if(preview)r[preview]++;
    return {rate:t.rate*(1+r.rate*.16),hp:Math.round(t.hp*(1+.18*r.hp)*(1+.08*v.legacy.armor)),hit:Math.round(t.hit*(1+.20*r.hit))};
  }
  // Même géométrie pour le sol, la navigation et les collisions. Les jonctions
  // sont des unions d'intervalles, sans changement brutal de repère local.
  function terrain(n,seed=0) {
    const rand=rng(9817+n*110351+Math.imul(seed,2654435761)), count=seed?1+(seed%3):[2,1,3,2,1,3][(n-1)%6];
    const sign=seed?(rand()<.5?1:-1):n%2?1:-1, fork=215+rand()*53, bend=32+rand()*36;
    const throat=Math.round(fork+38);
    const branches=[], rows=[], smooth=t=>t*t*(3-2*t);
    const cycle=seed?335+rand()*110:375;
    const mid=y=>200+sign*bend*Math.sin((y-112)*Math.PI*2/cycle)*Math.sin(Math.PI*clamp(y/469,0,1));
    for(let i=0;i<count;i++) {
      const start=count===1?145+rand()*108:66+268*i/(count-1)+rand()*12-6;
      const varX=(rand()-.5)*53;
      function center(y) {
        const f=smooth(clamp((y-56)/(fork-56),0,1));
        return mix(start+varX*Math.sin(y*.022),mid(y),f);
      }
      const arr=[];
      for(let y=0;y<=H;y++){
        const slope=(center(y+1)-center(y-1))*.5, x=center(y);
        const base=mix(count===3?35:count===2?43:53,52,smooth(clamp((y-fork+40)/90,0,1)))+5*Math.sin(y*.047+n);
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
    return {branches,rows,count,fork,throat};
  }
  const CELL=20, COL=24, SIZE=COL*34;
  const cell=(x,y)=>(Math.floor(y/CELL)+5)*COL+Math.floor(x/CELL)+2;
  class Battle {
    constructor(v,n,saved,mapSeed=0) {
      mapSeed=saved?saved.mapSeed||0:mapSeed;
      this.v=v;this.n=n;this.map=terrain(n,mapSeed);
      this.line=this.map.throat+8;
      this.spec={};this.roster=keys.filter(k=>v.levels[k]);
      for(const k of this.roster)this.spec[k]=stats(k,v);

      this.hl=tier(v.collection.heroes[v.equippedHero]).lv;
      this.pl=tier(v.collection.powers[v.equippedPower]).lv;
      this.head=new Int32Array(SIZE);this.links=new Int32Array(800);
      this.hits=[];this.events=[];this.enemies=new Int32Array(3);
      this.s=saved||{n,mapSeed,t:0,seed:n*75371,id:0,hp:100,kills:0,breaches:0,coins:0,
        spawned:0,next:0,timers:{},army:[],perks:[],choice:null,energy:1,skill:0,hero:0,
        fires:[],result:null,auto:v.auto};
      this.limit=total(n);
      // Au-delà du premier tour de cartes, amortir la hausse des statistiques.
      const difficulty=n<=6?n-1:5+2*Math.log1p((n-6)/3);
      this.healthScale=1.32**difficulty;
      this.damageScale=1.24**difficulty;
      if(!saved){
        for(const k of this.roster)this.s.timers[k]=0;
        // La colonne est déjà visible à l'arrivée, les défenseurs arrivent depuis la porte.
        for(let i=0;i<Math.min(188,94*this.map.count);i++)this.invade(6+this.rand()*150);
      }
    }
    rand(){const s=this.s;return (s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0)/4294967296}
    get remaining(){return this.limit-this.s.kills-this.s.breaches}
    perk(k){return this.s.perks.includes(k)}
    rate(k){return this.spec[k].rate*(this.perk('rush')?1.2:1)}
    emit(type,x,y,size,color,tx=0,ty=0){if(this.events.length<220)this.events.push({type,x,y,size,color,tx,ty})}
    add(k,branch,y) {
      const s=this.s, boss=k==='boss',heavy=k==='brute',swift=k==='imp',hero=k==='hero';
      const foe=boss||heavy||swift||k==='mob';
      const t=foe?null:hero?heroes[this.v.equippedHero]:this.spec[k];
      const row=this.map.branches[branch][Math.max(0,Math.round(y))];
      const amp=this.healthScale, r=boss?12:heavy?6.6:swift?3.5:foe?4.5:hero?8.7:k==='ward'?6.5:5.2;
      const lane=(this.rand()-.5)*1.66;
      const x=row.x+lane*(row.r-r);
      const hp=foe?(boss?340:heavy?29:swift?6:9)*amp:hero?t.hp+this.hl*28:t.hp;
      const hit=foe?(boss?17:heavy?8:4)*this.damageScale:hero?t.hit+this.hl*6:t.hit;
      const range=foe?(boss?22:heavy?15:11):hero?(this.v.equippedHero==='ash'?58:21):troops[k].range;
      const speed=(foe?(boss?27:heavy?22:swift?46:28):k==='ward'?46:hero?60:57)*(.91+.19*this.rand());
      s.army.push({id:s.id++,k,foe,branch,x,y,px:x,py:y,r,lane,vx:0,vy:foe?speed:-speed,speed,
        hp,max:hp,hit,range,cd:this.rand()*.29,flash:0,swing:0,guard:0,special:2,stun:0});
    }
    invade(y=-9) {
      const s=this.s,i=s.spawned++,p=this.rand();
      const boss=i===Math.floor(this.limit*.86);
      const k=boss?'boss':p<.065+.006*Math.min(this.n,7)?'brute':p<.18?'imp':'mob';
      this.add(k,i%this.map.count,y);
      if(boss)this.emit('boss',200,70,0,'');
    }
    pack(k){
      if(this.s.result||this.s.choice!==null||!this.spec[k]||this.s.energy<1||this.s.army.length>630)return false;
      this.s.energy-=1;
      for(let i=0;i<troops[k].pack;i++)this.add(k,this.s.id%this.map.count,GATE+this.rand()*12);
      this.emit('ring',200,GATE,49,'#63ffea');return true;
    }
    hurt(a,dmg){
      if(a.hp<=0)return;
      if(!a.foe)dmg*=(a.guard>0 ? 0.52:1)*(this.perk('armor') ? 0.8:1);
      a.hp-=dmg;a.flash=.095;
      if(a.hp>0)return;
      if(a.foe){
        this.s.kills++;
        this.s.coins+=a.k==='boss'?45:a.k==='brute'?2:this.s.kills%2;
        this.s.coins+=Math.floor(this.s.kills*this.v.legacy.income/10)-Math.floor((this.s.kills-1)*this.v.legacy.income/10);
      }
      this.emit('fall',a.x,a.y,a.r,a.foe?'#fa6e79':'#83dfff');
    }
    burst(x,y,r,damage,color,push=0){
      this.emit('ring',x,y,r,color);
      for(const b of this.s.army)if(b.foe&&b.hp>0&&(b.x-x)**2+(b.y-y)**2<r*r){
        this.hurt(b,damage);
        if(push){b.stun=push;b.vy=-70}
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
    strike(x,y){
      const s=this.s;
      if(s.result||s.choice!==null||this.v.equippedPower!=='storm'||!this.pl||s.skill>0)return false;
      if(x==null){const f=this.focus();if(!f)return false; x=f.x;y=f.y}
      const dist=a=>(a.x-x)**2+(a.y-y)**2;
      const victims=s.army.filter(a=>a.foe&&a.hp>0&&dist(a)<32**2).sort((a,b)=>dist(a)-dist(b)).slice(0,6);
      if(!victims.length)return false;
      s.skill=powers.storm.cd;
      this.emit('bolt',x,y,32,'#b3ffff');
      for(const a of victims){
        this.emit('line',x,y,1,'#b3ffff',a.x,a.y);
        this.hurt(a,5+this.pl);
      }
      return true;
    }
    power(){
      const s=this.s,k=this.v.equippedPower;
      if(s.result||s.choice!==null||!k||!this.pl||s.skill>0)return false;
      if(k==='storm')return this.strike();
      if(k==='repair'){
        if(s.hp>=100)return false;
        s.hp=Math.min(100,s.hp+14+4*this.pl);this.emit('ring',200,GATE,80,'#66ffad');
      }else{
        const f=this.focus();if(!f)return false;
        if(k==='wave')this.burst(f.x,f.y,47,6+3*this.pl,'#81ceff',.68);
        else s.fires.push({x:f.x,y:f.y,time:4,tick:0});
      }
      s.skill=powers[k].cd;return true;
    }
    pick(i) {
      const s=this.s;
      if(s.choice===null||!choices[s.choice]?.[i])return;
      s.perks.push(choices[s.choice][i].id);s.choice=null;
    }
    settle(reason){
      const s=this.s,v=this.v;
      if(s.result)return;
      const win=reason==='win';
      const rec=v.records[this.n]??={tries:0,best:-1,claimed:{}};
      rec.claimed??={};rec.tries++;rec.last=s.hp;rec.kills=s.kills;
      let gems=0;
      if(win){
        if(!s.breaches&&!rec.claimed.clean){gems+=15;rec.claimed.clean=true}
        if(!v.equippedHero&&!v.equippedPower&&!rec.claimed.basic){gems+=20;rec.claimed.basic=true}
        rec.won=true;rec.best=Math.max(rec.best,s.hp);
        v.maxLevel=Math.max(v.maxLevel,this.n+1);
      }
      if(reason==='loss'){
        v.fallen++;
        // Une première défaite complète finance au moins une spécialisation.
        if(this.n===1&&v.levels.blade===1)s.coins=Math.max(troops.blade.price,s.coins);
      }
      v.gems+=gems;v.gold+=s.coins;
      s.result={reason,gems};
    }
    produce(dt){
      const s=this.s;
      let foe=0,friend=0,hero=false;
      this.enemies.fill(0);
      for(const a of s.army)if(a.hp>0){
        if(a.foe){foe++;if(a.y<this.map.fork)this.enemies[a.branch]++}
        else {friend++;if(a.k==='hero')hero=true}
      }
      const fraction=s.spawned/this.limit;
      const pressure=(11.5+fraction*4+Math.sin(s.t*.58)*6)*(1+.12*Math.min(this.n-1,12));
      s.next=Math.max(-.08,s.next-dt);
      while(s.next<=0&&s.spawned<this.limit&&foe<420){
        this.invade();foe++;s.next+=1/pressure;
      }
      for(const k of this.roster){
        s.timers[k]-=dt;
        if(s.timers[k]<=0){
          if(friend<52){
            this.add(k,s.id%this.map.count,GATE+3);friend++;
          }
          s.timers[k]+=1/this.rate(k);
        }
      }
      if(this.hl&&!hero&&(s.hero-=dt)<=0){this.add('hero',0,GATE);s.hero=15}
      s.skill=Math.max(0,s.skill-dt);
      s.energy=Math.min(3,s.energy+dt*(this.perk('bolt')?2:1)/8);
      for(let i=s.fires.length-1;i>=0;i--){
        const f=s.fires[i];f.time-=dt;f.tick-=dt;
        if(f.tick<=0){this.burst(f.x,f.y,42,2+this.pl,'#ff9348');f.tick+=.5}
        if(f.time<=0)s.fires.splice(i,1);
      }
      if(s.auto){
        if(s.skill<=0&&this.pl&&(this.v.equippedPower!=='repair'||s.hp<=82))this.power();
        if(s.energy>=1&&friend<18){
          const f=this.focus();
          if(f&&f.y>this.line+40)this.pack('blade');
        }
      }
    }

    // Une paire de voisins n'est évaluée qu'une fois. La pression latérale
    // se transmet dans la file et le contact ralentit ceux qui suivent.
    neighbors() {
      const army=this.s.army,head=this.head,links=this.links;
      head.fill(-1);
      for(let i=0;i<army.length;i++){
        const a=army[i];if(a.hp<=0)continue;
        a.ax=0;a.ay=0;a.block=0;a.to=-1;a.dist=Infinity;a.flow=0;a.density=0;
        const c=cell(a.x,a.y);
        for(let cy=c-COL;cy<=c+COL;cy+=COL)for(let cx=cy-1;cx<=cy+1;cx++){
          for(let j=head[cx];j!==-1;j=links[j]){
            const b=army[j],dx=b.x-a.x,dy=b.y-a.y,d2=dx*dx+dy*dy;
            if(d2>400)continue;
            const same=a.foe===b.foe;
            if(!same){
              if(a.dist>d2){a.to=j;a.dist=d2}
              if(b.dist>d2){b.to=i;b.dist=d2}
            }
            if(same&&a.foe){
              const weight=1-d2/400;
              a.density+=weight;b.density+=weight;
              a.flow+=weight*b.vy;b.flow+=weight*a.vy;
            }
            const rest=a.r+b.r+(same?1:1.6);
            if(d2>=rest*rest)continue;
            const d=Math.sqrt(d2)||.001, overlap=rest-d;
            const force=(same?15:24)*overlap/d;
            const x=dx*force,y=dy*force,wa=a.r>8 ? 0.48:1,wb=b.r>8 ? 0.48:1;
            a.ax-=x*wa;a.ay-=y*wa;b.ax+=x*wb;b.ay+=y*wb;
            if(same){
              const aft=(a.foe?dy:-dy)>0?a:b;
              aft.block=Math.max(aft.block,Math.min(.86,overlap*.28)*Math.abs(dy)/d);
            }
          }
        }
        links[i]=head[c];head[c]=i;
      }
    }
    aim(a){
      let best=a.to,d2=a.dist;
      if(a.range>19&&d2>400&&a.cd<.2){
        const c=cell(a.x,a.y),steps=Math.ceil(a.range/CELL);
        for(let row=c-COL*steps;row<=c+COL*steps;row+=COL)for(let col=row-steps;col<=row+steps;col++){
          if(col<0||col>=SIZE)continue;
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
      a.cd=(a.foe?(boss?1.12:.84):hero ? 0.55:troops[k].period)*(this.perk('fury')&&!a.foe ? 0.8:1);
      a.swing=.18;
      this.hits.push(b,a.hit);
      if(k==='bomb'||boss){
        const r=boss?28:23;this.emit('ring',b.x,b.y,r,boss?'#ff5368':'#ffb85b');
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
          for(const ally of s.army)if(!ally.foe&&ally.hp>0&&(ally.x-a.x)**2+(ally.y-a.y)**2<r*r){
            ally.guard=hero?2.5:1;if(hero)ally.hp=Math.min(ally.max,ally.hp+15*this.hl);
          }
          if(hero)this.emit('ring',a.x,a.y,r,'#62ffd2');
        }else this.burst(b.x,b.y,id==='ash'?55:40,a.hit*1.65,id==='ash'?'#ff9755':'#fff79d',.2);
        if(hero)a.special=heroes[id].cd;
      }
    }
    move(a,dt,contact) {
      const {branches,rows,fork,count}=this.map, s=this.s;
      const iy=clamp(Math.round(a.y),0,H);
      // Au confluent, les renforts privilégient une branche encore occupée.
      if(!a.foe&&iy>=fork-50&&iy<=fork+12){
        for(let i=0;i<count;i++)if(this.enemies[i]>this.enemies[a.branch]+6||(!this.enemies[a.branch]&&this.enemies[i]))a.branch=i;
      }
      const m=branches[a.branch][iy], dir=a.foe?1:-1;
      const holding=!a.foe&&a.y<this.line+18+12*a.lane&&a.to<0;
      // Advection dans le sens du courant. Un voisin devant ralentit
      // la file, mais ne dispose jamais d'un verrou sur la section.
      const slip=a.foe ? 0.58:1;
      let forward=contact||holding?0:dir*a.speed*(1-a.block*slip)/Math.sqrt(1+m.slope*m.slope);
      if(a.foe&&!contact){
        forward*=1-.27*m.pinch;
        if(a.density>.1)forward=mix(forward,a.flow/a.density,Math.min(.38,a.density*.09));
      }
      let lateral=(m.x+a.lane*(m.r-a.r)*.88-a.x)*2.1;
      if(!a.foe&&a.y<this.line)forward=36;
      if(a.to>=0&&!contact)lateral=(s.army[a.to].x-a.x)*3.2;
      if(!a.foe&&iy<fork-50&&!this.enemies[a.branch]&&s.spawned===this.limit&&!contact){
        // Remonter vers le confluent si les derniers ennemis sont ailleurs.
        if(iy<fork-55){a.branch=branches.findIndex(b=>a.x>=b[iy].l&&a.x<=b[iy].h);if(a.branch<0)a.branch=0}
      }
      const retreat=!a.foe&&!contact&&s.spawned===this.limit&&!this.enemies[a.branch]&&iy<fork-54;
      const vy=a.stun>0?-56:retreat?36:forward;
      const side=clamp((a.x-m.x)/m.r,-1,1);
      const vx=vy*(m.slope+side*m.dr)+(contact?0:clamp(lateral,-42,42));
      const damp=Math.min(1,dt*15);
      a.vx+=damp*(vx+a.ax-a.vx);a.vy+=damp*(vy+a.ay-a.vy);
      const speed2=a.vx*a.vx+a.vy*a.vy;
      if(speed2>94**2){const f=94/Math.sqrt(speed2);a.vx*=f;a.vy*=f}
      a.px=a.x;a.py=a.y;
      a.y=clamp(a.y+a.vy*dt,a.foe?-39:Math.min(a.py,this.line),GATE+15);
      a.x+=a.vx*dt;
      // Une paroi oblique dévie le mouvement. Au partage des eaux on évite
      // d'envoyer un agent d'un bord à l'autre d'un seul pas.
      const row=rows[Math.max(0,Math.round(a.y))];
      let best=Infinity,wall=0;
      for(let i=0;i<row.length;i++){
        const w=row[i], x=clamp(a.x,w.l+a.r,w.h-a.r), gap=Math.abs(x-a.x);
        if(gap<best){best=gap;wall=x}
      }
      if(best>0){
        const shift=clamp(wall-a.x,-2,2);
        a.x+=shift;a.vx+=shift*6;
        if(best>2&&a.py>a.y)a.y=a.py;
      }
      if(!a.foe&&row.length===count&&count>1&&iy<fork-42) {
        for(let j=0;j<count;j++){
          const b=branches[j][iy];if(a.x>=b.l&&a.x<=b.h){a.branch=j;break}
        }
      }
      const travel=(a.x-a.px)**2+(a.y-a.py)**2;
      if(travel>2.4**2){
        const scale=2.4/Math.sqrt(travel);
        a.x=a.px+(a.x-a.px)*scale;a.y=a.py+(a.y-a.py)*scale;
      }
      if(a.foe&&a.y>=GATE&&a.hp>0){
        a.hp=0;s.breaches++;s.hp=Math.max(0,s.hp-(a.k==='boss'?30:a.k==='brute'?5:2));
        this.emit('breach',a.x,GATE,23,'#ff7461');
      }
    }
    step() {
      const dt=DT,s=this.s;
      if(s.result||s.choice!==null)return;
      s.t+=dt;this.produce(dt);this.neighbors();
      this.hits.length=0;
      for(const a of s.army)if(a.hp>0){
        a.cd-=dt;a.special-=dt;
        a.flash=Math.max(0,a.flash-dt);a.swing=Math.max(0,a.swing-dt);
        a.stun=Math.max(0,a.stun-dt);a.guard=Math.max(0,a.guard-dt);
        const b=this.aim(a);
        a.contact=!!b;
        if(b&&a.cd<=0&&a.stun<=0)this.attack(a,b);
      }
      for(let i=0;i<this.hits.length;i+=2)this.hurt(this.hits[i],this.hits[i+1]);
      let count=0;
      for(const a of s.army)if(a.hp>0){
        this.move(a,dt,a.contact);
        if(a.hp>0)s.army[count++]=a;
      }
      s.army.length=count;
      if(s.hp<=0)this.settle('loss');
      else if(this.remaining<=0)this.settle('win');
      else if(s.perks.length<2&&1-this.remaining/this.limit>=[.27,.62][s.perks.length]){
        s.choice=s.perks.length;
        if(s.auto)this.pick(0);
      }
    }
  }
  return {W,H,GATE,DT,Battle,terrain,rng,clamp,troops,keys,choices,heroes,powers,tier,village,ranks,reward,ascend,invest,draw,build,stats,quote,place,total};
})();
if(typeof module!=='undefined')module.exports=Siege;
