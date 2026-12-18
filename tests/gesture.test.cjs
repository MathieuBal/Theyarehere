'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const g=require('../engine.js');

test('Geste de départ gratuit, autel et spécialisations exclusives',()=>{
  const v=g.village(),base=g.gestureStats(v);
  assert.equal(base.damage,2.4);assert.equal(base.tempo,3);
  assert.equal(g.improveGesture(v,'impact'),false);
  v.gold=150;assert.ok(g.improveGesture(v,'built'));assert.equal(v.gold,115);
  const built=g.gestureStats(v);assert.ok(built.damage>base.damage&&built.radius>base.radius&&built.tempo>base.tempo);
  assert.ok(g.improveGesture(v,'impact'));assert.equal(v.gold,80);
  assert.ok(g.gestureStats(v).damage>base.damage);
  assert.equal(g.gestureStats(v).radius,built.radius);
  assert.ok(g.improveGesture(v,'width'));assert.equal(v.gold,35);
  assert.equal(g.improveGesture(v,'tempo'),false);
  assert.equal(g.improveGesture(v,'bad'),false);
  v.fallen=3;assert.ok(g.ascend(v));assert.deepEqual(v.gesture,g.gesture());
});

function fixture(){
  const v=g.village(),b=new g.Battle(v,1,null,123);
  for(let i=0;i<6;i++)b.add('mob',0,100+i);
  b.add('blade',0,100);
  const a=b.s.army[0],ally=b.s.army.at(-1);
  for(let i=0;i<6;i++){b.s.army[i].x=100+i*12;b.s.army[i].y=100}
  ally.x=108;ally.y=100;
  return {b,v,ally,a};
}
test('Balayage continu, intersection du segment, aucune frappe alliée',()=>{
  const {b,ally,a}=fixture(),hp=ally.hp;
  assert.ok(b.queueSwipe({x:90,y:100},{x:170,y:100}));
  b.applySwipe(g.DT);
  assert.ok(a.hp<a.max);assert.equal(ally.hp,hp);
  assert.equal(b.s.swipeHits,2);assert.ok(b.s.swipeDamage<=2*b.gestureSpec.damage+1e-8);
  assert.equal(b.s.swipeCredit,0);
  assert.ok(b.queueSwipe({x:100,y:100},{x:170,y:100}));
  b.s.t+=g.DT;b.applySwipe(g.DT);
  assert.ok(b.s.swipeDamage>2*b.gestureSpec.damage);
  assert.ok(b.s.swipeDamage<3*b.gestureSpec.damage);
  assert.equal(ally.hp,hp);
});
test('Tap, cooldown individuel, plafond indépendant du nombre d’événements',()=>{
  const {b,a}=fixture(),p={x:a.x,y:a.y};
  for(let i=0;i<1000;i++)b.queueSwipe(p,p);
  assert.equal(b.swipeSegments.length,32);
  b.applySwipe(g.DT);assert.equal(b.s.swipeHits,1);
  const hp=a.hp;
  for(let i=0;i<15;i++){b.s.t+=g.DT;b.queueSwipe(p,p);b.applySwipe(g.DT)}
  assert.equal(a.hp,hp);
  for(let i=0;i<30;i++){b.s.t+=g.DT;b.queueSwipe(p,p);b.applySwipe(g.DT)}
  assert.ok(a.hp<hp);
  assert.equal(b.queueSwipe({x:NaN,y:100},p),false);
  assert.equal(b.queueSwipe({x:-5,y:100},p),false);
  b.s.choice=0;assert.equal(b.queueSwipe(p,p),false);
});
test('Un doigt ne peut dépasser le débit soutenu, même si les cibles sont infinies',()=>{
  const {b}=fixture();const spec=b.gestureSpec;
  for(let i=0;i<400;i++){
    for(let j=0;j<6;j++){const a=b.s.army[j];a.hp=1000;a.swipedUntil=0}
    b.s.t+=g.DT;
    for(let j=0;j<32;j++)b.queueSwipe({x:90,y:100},{x:175,y:100});
    b.applySwipe(g.DT);
  }
  assert.ok(b.s.swipeDamage<=spec.damage*(2+10*spec.tempo)+1e-6);
  assert.ok(b.s.swipeDamage>spec.damage*20);
});
test('Sauvegarde persistante, anciennes batailles sans nouveau geste',()=>{
  const {b,v,a}=fixture();b.queueSwipe({x:a.x,y:a.y},{x:a.x,y:a.y});b.applySwipe(g.DT);
  const copy=JSON.parse(JSON.stringify(b.s)),next=new g.Battle(v,1,copy);
  assert.equal(next.s.swipeCredit,b.s.swipeCredit);assert.equal(next.s.swipeHits,1);
  assert.equal(next.s.army[0].swipedUntil,b.s.army[0].swipedUntil);
  delete copy.swipeVersion;const old=new g.Battle(v,1,copy);
  assert.equal(old.s.swipeVersion,0);assert.equal(old.queueSwipe({x:100,y:100},{x:100,y:100}),false);
});
test('Visée manuelle des pouvoirs : emplacement choisi, raté sans recharge',()=>{
  for(const key of ['storm','fire','wave','repair']){
    const v=g.village();v.maxLevel=2;v.equippedPower=key;v.collection.powers[key]=1;
    const b=new g.Battle(v,2,null,19);b.s.skill=0;b.s.hp=80;
    b.add('mob',0,100);const a=b.s.army[0],hp=a.hp;
    assert.equal(b.power(0,0),false);assert.equal(b.s.skill,0);
    assert.ok(key==='repair'?b.power(200,b.gate):b.power(a.x,a.y));
    assert.ok(b.s.skill>0);
    if(key==='wave'||key==='storm')assert.ok(a.hp<hp);
    if(key==='fire')assert.equal(b.s.fires[0].x,a.x);
    if(key==='repair')assert.equal(b.s.hp,86);
  }
});
test('Parade à la porte : tap précis, coût complet et immunité du Colosse',()=>{
  for(const [n,k,charge,offset,drag,expected] of [
    [7,'mob',2,30,0,true],[5,'brute',2,65,0,true],[4,'mob',2,30,0,false],
    [7,'boss',2,30,0,false],[7,'mob',1,30,0,false],[7,'mob',2,66,0,false],[7,'mob',2,30,20,false]
  ]){
    const b=new g.Battle(g.village(),n,null,73917);
    b.add(k,0,b.gate-offset);const a=b.s.army[0],p={x:a.x,y:a.y};
    b.s.swipeCredit=charge;b.queueSwipe(p,{x:p.x+drag,y:p.y});b.applySwipe(g.DT);
    assert.equal(a.stun>0,expected);assert.equal(b.s.swipeHits,1);
    if(expected){assert.equal(b.s.swipeCredit,0);assert.ok(a.vy<0);assert.ok(!b.canParry(a))}
  }
});
