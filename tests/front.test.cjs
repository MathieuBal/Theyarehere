'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const g=require('../engine.js'),sync=require('../campaign-sync.js');
const valid=(()=>{
 const js=require('node:fs').readFileSync(require.resolve('../app.js'),'utf8');
 return require('node:vm').runInNewContext('('+js.slice(js.indexOf('function valid('),js.indexOf('function download('))+')',{Siege:g,...g});
})();
function fight(n=8,k=null,options={}){
 const v=g.village();v.maxLevel=n;
 if(k){v.equippedPower=k;v.collection.powers[k]=3}
 const b=new g.Battle(v,n,null,101,options);b.s.skill=0;b.roster=[];b.s.next=1000;return b;
}
function add(b,k,x=0,y=100){
 b.add(k,0,y);const a=b.s.army.at(-1);
 a.x=a.px=b.map.branches[0][y].x+x;
 if(a.foe)b.s.spawned++;
 return a;
}
function roundtrip(b){
 const s=sync.decode(structuredClone(sync.encode(b.s,new ArrayBuffer(sync.bytes(b.links.length)))),[]);
 assert.ok(valid(JSON.parse(JSON.stringify({version:3,v:b.v,s}))));
 return new g.Battle(b.v,b.n,s);
}
test('Le cercle gèle la position, exclut le colosse et se termine après reprise',()=>{
 const b=fight(8,'wave'),a=add(b,'mob'),boss=add(b,'boss',6);
 const path=Array.from({length:25},(_,i)=>({x:a.x+22*Math.cos(i*Math.PI/12),y:a.y+22*Math.sin(i*Math.PI/12)}));
 assert.equal(b.rune(path).id,'prison');assert.equal(b.castGesture(path),true);
 assert.deepEqual(b.s.front.prison.ids,[a.id]);
 const copy=roundtrip(b);for(let i=0;i<60;i++)copy.step();
 assert.equal(copy.s.army[0].y,a.y);assert.notEqual(copy.s.army[1].y,boss.y);
 for(let i=0;i<30;i++)copy.step();assert.equal(copy.s.front.prison,null);
});
test('Maintien et zigzag via les commandes du Worker, sans double lancement',()=>{
 for(const key of ['fire','storm']){
 const b=fight(8,key),a=add(b,'mob'),{x,y}=a;
 const path=key==='fire'?[{x,y}]:[{x,y},{x:x+20,y:y+15},{x:x-10,y:y+30},{x:x+14,y:y+48}];
 const msg={type:'cast',path,hold:700};
 assert.equal(sync.command(b,msg),true);assert.equal(sync.command(b,msg),false);
 assert.equal(b.s.front.runic,1);assert.equal(b.s.powerStats.casts,1);assert.ok(a.hp<a.max);
 assert.equal(b.s.fires.length,0);
 }
});
test('Une réanimation ne donne ni butin ni élimination supplémentaire',()=>{
 const b=fight(),a=add(b,'mob'),n=add(b,'grave',3);
 b.step();b.hurt(a,1e6);assert.ok(a.hp>0);assert.equal(n.special,0);assert.equal(b.s.kills,0);
 const copy=roundtrip(b);
 for(let i=0;i<170;i++)copy.step();
 assert.equal(copy.s.kills,1);assert.equal(copy.s.report.mob.kills,1);assert.equal(copy.s.front.echoes.length,0);
});
test('Protection directionnelle et désamorçage au contact',()=>{
 const b=fight(),a=add(b,'mob'),p=add(b,'aegis',6),ally=add(b,'blade',3);
 p.y=a.y+4;b.shields=[p];b.attack(ally,a);
 assert.equal(b.hits[0],a);assert.equal(b.hits[2],p);assert.equal(b.hits[1]+b.hits[3],ally.hit);
 const c=fight(),f=add(c,'fuse');add(c,'blade',5);c.step();assert.ok(f.special<2);
 c.queueSwipe(f,f);c.step();assert.equal(f.special,-1);assert.ok(!c.events.some(e=>e.type==='blast'));
});
test('Académie et forge : coûts, progression, équipement unique et prestige',()=>{
 const v=g.village();v.gold=240;v.levels.blade=6;v.maxLevel=8;v.gems=12;
 const hit=g.stats('blade',v).hit;assert.ok(g.academy(v,'blade','lance'));assert.ok(g.stats('blade',v).hit>hit);
 assert.ok(g.academy(v,'blade','lance'));assert.equal(v.gold,0);assert.ok(!g.academy(v,'blade','lance'));
 v.equippedHero='watch';v.gear.watch={armor:1};assert.equal(g.forge(v,'weapon'),false);
 assert.ok(g.forge(v,'armor'));assert.equal(v.gems,0);assert.equal(new g.Battle(v,8).heroGear.armor,1.5);
 g.ascend(v);assert.equal(v.peak,7);assert.equal(v.temper.watch,'armor');assert.deepEqual(v.academy,{});
});
test('Contrats uniques, semaine le lundi, pas de prime répétée',()=>{
 const v=g.village(),j=g.calendar(v);j.day.count=150;j.week.count=5;
 for(const id of ['day','week']){assert.ok(g.collect(v,id));assert.equal(g.collect(v,id),false)}
 assert.equal(v.gold,20);assert.equal(v.gems,6);
 const d=g.village();g.calendar(d,Date.UTC(2026,11,20)).week.count=4;
 assert.equal(g.calendar(d,Date.UTC(2026,11,21)).week.count,0);
});
test('Survie : deux vagues, sauvegarde, un seul versement et aucune progression campagne',()=>{
 let b=fight(10,null,{endless:true});b.s.auto=true;
 for(let i=1;i<=2;i++){
 b.s.kills=b.s.spawned=b.limit;b.step();assert.equal(b.limit,1000*(i+1));assert.equal(b.s.front.cycle,i+1);
 b=roundtrip(b);
 }
 b.s.coins=38;b.settle('retreat');b.settle('loss');
 assert.equal(b.v.gold,38);assert.equal(b.v.survival,2000);assert.deepEqual(b.v.records,{});
 assert.equal(fight(9,null,{endless:true}).s.front.endless,false);
});
test('1 200 ennemis réels plus renforts, toutes les familles survivent au transfert',()=>{
 const b=fight(14,null,{wide:true});assert.equal(b.s.crowdCap,1200);
 for(let i=0;i<1200;i++)b.invade(12+i%900);
 b.s.energy=1;assert.ok(b.pack('blade'));const copy=roundtrip(b);
 for(const k of ['rage','aegis','fuse','grave'])assert.ok(copy.s.army.some(a=>a.k===k&&a.foe));
 assert.equal(copy.s.army.length,1201);assert.equal(copy.s.crowdCap,1200);
 for(let i=0;i<60;i++)copy.step();
 assert.equal(copy.s.spawned,copy.s.kills+copy.s.breaches+copy.s.army.filter(a=>a.foe).length);
});
test('Biomes, reliques et serments restent plafonnés',()=>{
 const v=g.village();v.prestige=1;v.relic='heart';v.oath='ward';
 const b=new g.Battle(v,11,null,21);assert.equal(b.s.front.weather,2);assert.equal(b.s.front.shield,10);
 b.absorbBreach(13);assert.equal(b.s.hp,97);assert.equal(b.s.front.shield,0);
 const rain=fight(5,'fire');const a=add(rain,'mob');rain.castGesture([a]);assert.equal(rain.s.fires[0].time,3);
});
test('Densité maximale sur les nouvelles campagnes, sans convertir les anciennes préférences',()=>{
 assert.equal(g.hordeLimit(false),900);assert.equal(g.hordeLimit(true),1200);
 assert.equal(g.hordeLimit(99999),900);
 assert.equal(fight(13,null,{wide:1800}).s.crowdCap,900);
 assert.equal(fight(14).s.crowdCap,900);
 const v=g.village();v.maxLevel=14;const b=new g.Battle(v,14,null,101,{wide:1800});assert.equal(b.s.crowdCap,1800);
 for(let i=0;i<1800;i++)b.invade(12+((i*137)%920));
 b.s.energy=2;assert.ok(b.pack('blade'));
 b.v.wide=false;
 const c=roundtrip(b);assert.equal(c.s.crowdCap,1800);assert.ok(c.links.length>=1854);
 assert.equal(c.s.army.filter(a=>a.foe).length,1800);
 assert.equal(valid({version:3,v:b.v,s:{...b.s,crowdCap:3001}}),false);
 for(let i=0;i<12;i++){b.step();c.step()}
 assert.deepEqual(c.s.army.map(a=>[a.id,a.x,a.y,a.hp]),b.s.army.map(a=>[a.id,a.x,a.y,a.hp]));
});
test('3 000 ennemis, réserve alliée et mouvement déterministe après reprise',()=>{
 const v=g.village();v.maxLevel=14;v.wide=3000;
 const b=new g.Battle(v,14,null,139,{wide:v.wide});
 for(let i=0;i<3000;i++)b.invade(12+((i*137)%920));
 b.s.energy=2;assert.ok(b.pack('blade'));
 b.step();const copy=roundtrip(b);
 assert.equal(copy.s.crowdCap,3000);assert.ok(copy.links.length>=3054);
 for(let i=0;i<10;i++){b.step();copy.step()}
 assert.deepEqual(copy.s.army.map(a=>[a.id,a.x,a.y,a.vx,a.vy,a.hp]),b.s.army.map(a=>[a.id,a.x,a.y,a.vx,a.vy,a.hp]));
});
test('Les contacts recyclés excluent les morts et réinitialisent tous les champs',()=>{
 const b=fight(14),a=add(b,'mob'),z=add(b,'blade',3);
 b.neighbors();assert.equal(a.to,1);assert.equal(z.to,0);
 assert.ok(a.ax<0&&z.ax>0);
 z.hp=0;b.neighbors();
 assert.equal(a.to,-1);assert.equal(a.dist,Infinity);assert.equal(a.ax,0);
 assert.equal(a.density,0);assert.equal(a.block,0);
});
test('Choc de balayage à jauge pleine, quatre voisins maximum et recharge sauvegardée',()=>{
 const b=fight(4),s=b.s;
 const a=add(b,'mob'),others=Array.from({length:6},(_,i)=>add(b,'mob',12+i));
 const boss=add(b,'boss',18),tap={x:a.x,y:100};
 const swipe=()=>{b.queueSwipe({x:a.x-10,y:100},tap);b.applySwipe(g.DT)};
 b.queueSwipe(tap,tap);b.applySwipe(g.DT);assert.equal(s.front.surges,0);
 a.swipedUntil=0;s.swipeCredit=2;swipe();
 assert.equal(s.front.surges,1);assert.equal(others.filter(u=>u.hp<u.max).length,4);
 assert.equal(boss.hp,boss.max);const copy=roundtrip(b);
 assert.equal(copy.s.front.surgeAt,2.5);
 s.t=1;s.swipeCredit=2;swipe();assert.equal(s.front.surges,1);
});
test('Soutien proportionnel après défaite uniquement sur le front actuel, une seule fois',()=>{
 for(const [n,level,reason,kills,expected] of [[5,5,'loss',200,0],[6,7,'loss',200,0],[6,6,'retreat',200,0],[6,6,'loss',500,219],[7,7,'loss',2000,450],[6,6,'loss',3190,3]]){
  const b=fight(n);b.v.maxLevel=level;b.s.kills=b.s.spawned=kills;
  b.settle(reason);assert.equal(b.s.front.recovery||0,expected);
  const gold=b.v.gold;assert.equal(gold,b.s.coins);b.settle(reason);assert.equal(b.v.gold,gold);
 }
});
test('Défi sans magie déterminé par les sorts lancés, indépendamment du grimoire',()=>{
 for(const k of ['storm','fire','repair','wave'])for(const casts of [0,1]){
  const b=fight(3,k,{grimoire:true});b.s.powerStats.casts=casts;
  b.s.spawned=b.s.kills=b.limit;b.settle('win');
  assert.equal(!!b.v.records[3].claimed.basic,!casts);
 }
});
test('Les anciennes parties gardent les puissances initiales après rechargement',()=>{
 const b=fight(6,'storm',{grimoire:true});
 const saved=structuredClone(b.s);delete saved.supportVersion;
 const c=new g.Battle(b.v,6,saved);
 assert.equal(c.book.storm.damage,g.spellInfo(b.v,'storm',1).damage);
 assert.ok(b.book.storm.damage>c.book.storm.damage);
 assert.equal(b.book.storm.cost,c.book.storm.cost);
 assert.ok(b.gestureSpec.damage>c.gestureSpec.damage);
});
test('Primes cumulées sur plusieurs défaites, versements multiples et limite permanente',()=>{
 const v=g.village();v.maxLevel=3;
 for(const [kills,bonus] of [[74,0],[1,90],[170,180],[80,90],[150,0]]){
  const b=new g.Battle(v,3,null,501),s=b.s;
  s.spawned=s.kills=kills;
  const before=v.gold;
  b.settle('loss');b.settle('loss');
  assert.equal(s.front.bounty||0,bonus);
  assert.equal(v.gold,before+30+bonus);
 }
 assert.equal(v.records[3].claimed.contract,300);
 assert.equal(g.contract(v,3),null);
 assert.ok(g.ascend(v));v.maxLevel=3;
 assert.equal(g.contract(v,3),null);
});
test('Les primes excluent la retraite, les anciennes parties et les niveaux rejoués',()=>{
 for(const mode of ['retreat','old','replay']){
  const b=fight(4);b.s.kills=b.s.spawned=300;
  if(mode==='old')delete b.s.front.contract;
  if(mode==='replay')b.v.maxLevel=5;
  const copy=new g.Battle(b.v,4,structuredClone(b.s));
  copy.settle(mode==='retreat'?'retreat':'loss');
  assert.equal(copy.v.records[4].claimed.contract,undefined);
  assert.equal(copy.s.front.bounty,undefined);
 }
});
test('Le dernier combat verse les primes acquises avant de changer de niveau',()=>{
 for(const [n,gold] of [[3,360],[4,640],[7,6800]]){
  const b=fight(n);b.s.kills=b.s.spawned=b.limit;
  const copy=new g.Battle(b.v,n,sync.decode(structuredClone(sync.encode(b.s,new ArrayBuffer(sync.bytes(b.links.length)))),[]));
  copy.settle('win');
  assert.equal(copy.s.front.bounty,gold);
  assert.equal(copy.v.maxLevel,n+1);
  assert.equal(copy.v.gold,gold+65+15*n);
  assert.equal(g.contract(copy.v,n),null);
 }
});

test('Admin : accès dès le premier niveau, profil exclu de la sauvegarde normale',()=>{
 const v=g.village(),unit=g.keys.at(-1),branch=Object.keys(g.schools)[0];
 v.gold=v.gems=5000;
 assert.equal(g.build(v,unit),false);
 assert.equal(g.academy(v,'blade',branch),false);
 assert.equal(g.openChest(v),undefined);
 v.admin=true;
 assert.equal(valid({version:3,v}),false);
 assert.ok(g.build(v,unit));
 assert.ok(g.academy(v,'blade',branch));
 assert.ok(g.academy(v,'blade',branch));
 assert.ok(g.openChest(v,()=>0));
 assert.ok(new g.Battle(v,10,null,101,{endless:true}).s.front.endless);
 delete v.admin;
 v.maxLevel=10001;
 assert.equal(valid({version:3,v}),false);
 assert.ok(valid({version:3,v},true));
});
