'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const g=require('../engine.js');
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function make(k,rank=1,n=3){
  const v=g.village();v.maxLevel=n;v.equippedPower=k;v.collection.powers[k]=rank*(rank+1)/2;
  const b=new g.Battle(v,n,null,137);b.s.skill=0;b.roster=[];b.s.next=10000;
  return b;
}
function foe(b,x,y,hp=10000){
  b.add('mob',0,y);const a=b.s.army.at(-1);Object.assign(a,{x,y,px:x,py:y,hp,max:hp,speed:0});return a;
}
test('Longueur de geste bornée indépendamment du nombre de points et du rang',()=>{
  const path=[{x:100,y:100},{x:350,y:100},{x:350,y:300}];
  for(const key of ['fire','wave','storm','repair']){
    const a=g.spellPath(path,key,1,700),b=g.spellPath(path,key,13,700);
    assert.ok(a.length<=g.spellLength(key,1)+1e-8);
    assert.ok(b.length>=a.length);
    assert.equal(a.path[0].x,100);
    assert.equal(g.spellPath([{x:NaN,y:0}],key,1,700),null);
    assert.equal(g.spellPath([{x:900,y:0}],key,1,700),null);
  }
  assert.equal(g.spellPath([{x:12,y:12}], 'fire',1,700).length,0);
});
test('Brasier dessiné : attaque sur toute la ligne et plafond global par pulsation',()=>{
  const b=make('fire'),y=100,x=b.map.branches[0][y].x;
  const path=[{x:x-21,y},{x:x+21,y}];
  const a=foe(b,x-18,y),z=foe(b,x+18,y),outside=foe(b,x,y+50);
  for(let i=0;i<30;i++)foe(b,x-19+i*1.3,y);
  const ally={...a,id:999,foe:false};b.s.army.push(ally);
  assert.ok(b.castGesture(path));assert.equal(b.s.skill,20);
  assert.equal(b.s.fires[0].path.length,2);
  assert.equal(b.s.fires[0].length,42);
  b.produce(g.DT);
  const damaged=b.s.army.filter(a=>a.foe&&a.hp<a.max);
  assert.equal(damaged.length,5);assert.equal(b.s.powerStats.casts,1);assert.equal(b.s.powerStats.hits,5);assert.ok(b.s.powerStats.damage>0);assert.equal(ally.hp,ally.max);assert.equal(outside.hp,outside.max);
  assert.ok(Math.max(...damaged.map(a=>a.x))-Math.min(...damaged.map(a=>a.x))>21);
  const saved=JSON.parse(JSON.stringify(b.s)),next=new g.Battle(b.v,b.n,saved);
  assert.deepEqual(next.s.fires[0].path,b.s.fires[0].path);
  for(let i=0;i<170;i++)b.produce(g.DT);
  assert.equal(b.s.fires.length,0);
});
test('Le feu peut précéder la horde mais pas être placé hors du terrain',()=>{
  const b=make('fire'),y=90,x=b.map.branches[0][y].x;
  assert.equal(b.castGesture([{x:0,y}]),false);assert.equal(b.s.skill,0);
  assert.ok(b.castGesture([{x,y},{x,y:y+30}]));
});
test('Onde : propagation progressive, direction latérale et un seul impact par foe',()=>{
  const b=make('wave'),y=100,x=b.map.branches[0][y].x;
  const a=foe(b,x-24,y),z=foe(b,x+24,y),outside=foe(b,x,y+65);
  const path=[{x:x-24,y},{x:x+24,y}];
  assert.ok(b.castGesture(path));assert.equal(a.hp,a.max);assert.equal(z.hp,z.max);
  b.advancePowers(g.DT);
  assert.ok(a.hp<a.max);assert.equal(z.hp,z.max);assert.ok(a.pushX>0);
  const damage=a.max-a.hp;
  for(let i=0;i<20;i++)b.advancePowers(g.DT);
  assert.equal(a.max-a.hp,damage);assert.ok(z.hp<z.max);assert.equal(outside.hp,outside.max);
  assert.equal(b.s.waves.length,0);
});
test('Onde dense : limite sur le sort entier, même après une sauvegarde',()=>{
  const b=make('wave',3),y=100,x=b.map.branches[0][y].x;
  for(let i=0;i<40;i++)foe(b,x-25+i,y);
  assert.ok(b.castGesture([{x:x-25,y},{x:x+35,y}]));
  b.advancePowers(g.DT);const saved=JSON.parse(JSON.stringify(b.s));
  const resumed=new g.Battle(b.v,b.n,saved);
  for(let i=0;i<40;i++)resumed.advancePowers(g.DT);
  assert.equal(resumed.s.army.filter(a=>a.hp<a.max).length,g.arcLimit(3));
});
test('Rempart : réparation, absorption limitée et aucune annulation des brèches',()=>{
  const b=make('repair');b.s.hp=80;
  assert.equal(b.castGesture([{x:200,y:50}]),false);
  assert.ok(b.castGesture([{x:170,y:b.gate-12},{x:220,y:b.gate-12}]));
  assert.equal(b.s.hp,86);assert.equal(b.s.ward.hp,3);assert.equal(b.s.powerStats.healed,6);
  b.absorbBreach(6);assert.equal(b.s.hp,83);assert.equal(b.s.ward,null);assert.equal(b.s.powerStats.prevented,3);
  b.s.hp=100;b.s.skill=0;
  assert.ok(b.castGesture([{x:200,y:b.gate-10}]));
  for(let i=0;i<110;i++)b.advancePowers(g.DT);
  assert.equal(b.s.ward,null);b.absorbBreach(3);assert.equal(b.s.hp,97);
});
test('Foudre : cinq relais au départ, guidance transversale et coupure hors portée',()=>{
  const b=make('storm'),y=90,row=b.map.branches[0][y],x=row.x;
  const a=foe(b,x-18,y),z=foe(b,x-8,y+1);
  foe(b,x+2,y);foe(b,x+12,y);foe(b,x+18,y);
  const outside=foe(b,x,y+70);
  assert.ok(b.castGesture([{x:x-18,y},{x:x+18,y}]));
  assert.ok(a.hp<a.max);b.jump();assert.ok(z.hp<z.max||b.s.army.slice(2,5).some(a=>a.hp<a.max));
  while(b.s.chain)b.jump();
  assert.equal(b.s.army.filter(a=>a.hp<a.max).length,5);
  assert.equal(outside.hp,outside.max);
});
test('Foudre avancée : 96 relais possibles, dégât cumulé borné par ancien budget maximal',()=>{
  const b=make('storm',13,13),y=b.gate-100,x=b.map.branches[0][y].x;
  for(let i=0;i<120;i++)foe(b,x+(i%6-3)*2,y-Math.floor(i/6)*3);
  assert.ok(b.castGesture([{x,y},{x,y:y-58}]));
  while(b.s.chain)b.jump();
  const hits=b.s.army.filter(a=>a.hp<a.max);
  assert.equal(hits.length,96);
  const total=hits.reduce((s,a)=>s+a.max-a.hp,0);
  assert.ok(total<=40*12*1.23**12+96);
  // L'auto et les anciennes sauvegardes gardent leur plafond historique.
  const legacy=make('storm',13,13);legacy.s.powerVersion=0;
  for(let i=0;i<80;i++)foe(legacy,x,y);
  assert.ok(legacy.castGesture([{x,y}]));while(legacy.s.chain)legacy.jump();
  assert.equal(legacy.s.army.filter(a=>a.hp<a.max).length,40);
});
test('Pression irrégulière sans changement des premiers niveaux ni du total',()=>{
  for(let n=1;n<4;n++)for(let t=0;t<24;t++)assert.equal(g.pressurePulse(n,400,t),1);
  assert.equal(g.pressurePulse(13,0,3),1);
  assert.ok(g.pressurePulse(13,400,3)>1.4);
  assert.ok(g.pressurePulse(13,400,9)<.6);
  assert.equal(g.total(1,g.village()),100);
  assert.equal(g.denseCap(7,g.mapExtra(7)),660);
  assert.equal(g.denseCap(13,g.mapExtra(13)),900);
  const b=make('fire',1,13);assert.equal(b.s.crowdCap,900);
  const saved=JSON.parse(JSON.stringify(b.s));delete saved.densityVersion;delete saved.powerVersion;saved.crowdCap=700;
  const old=new g.Battle(b.v,b.n,saved);assert.equal(old.s.crowdCap,700);assert.equal(old.links.length,800);assert.equal(old.s.powerVersion,0);
});
test('Renforts limités à 52 alliés, jamais 900 + armée débordante',()=>{
  const b=make('fire',1,13);
  for(let i=0;i<900;i++)foe(b,200,100);
  b.s.energy=3;assert.ok(b.pack('blade'));
  while(b.s.army.filter(a=>!a.foe).length<52)b.add('blade',0,b.gate+3);
  b.s.energy=1;assert.equal(b.pack('blade'),false);
  assert.equal(b.s.energy,1);assert.ok(b.s.army.length<g.MAX_AGENTS);
});
test('La prévision respecte les cibles des quatre sorts sans modifier le combat',()=>{
  for(const k of ['storm','fire','repair','wave']){
    for(const ok of [true,false]){
      const b=make(k),y=100,x=b.map.branches[0][y].x;
      foe(b,x,y);
      const path=ok?[k==='repair'?{x:200,y:b.gate}:{x,y}]:[{x:0,y:0}];
      const before=JSON.stringify(b.s),events=b.events.length;
      assert.equal(b.forecast(path).valid,ok,k);
      assert.equal(JSON.stringify(b.s),before);assert.equal(b.events.length,events);
      assert.equal(b.castGesture(path),ok,k);
      assert.equal(b.forecast(path).valid,false);
    }
  }
});
test('Les relais prévus suivent les impacts sur une horde immobile',()=>{
  const b=make('storm'),y=100,x=b.map.branches[0][y].x;
  for(let i=0;i<6;i++)foe(b,x,y-i*13);
  const path=[{x,y},{x,y:y-50}],pred=b.forecast(path);
  assert.equal(pred.points.length,5);assert.ok(b.castGesture(path));
  const chain=b.s.chain;
  while(b.s.chain)b.jump();
  assert.deepEqual(chain.ids.map(id=>{const {x,y}=b.s.army.find(a=>a.id===id);return {x,y}}),pred.points);
});
