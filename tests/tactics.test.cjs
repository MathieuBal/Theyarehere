'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const g=require('../engine.js'),sync=require('../campaign-sync.js');
function setup(){
  const b=new g.Battle(g.village(),3,null,101);
  b.roster=[];b.s.next=1000;
  const x=b.map.branches[0][100].x;
  for(const [k,dx] of [['brute',0],['mob',8],['blade',10],['blade',11]]){
    b.add(k,0,100);Object.assign(b.s.army.at(-1),{x:x+dx,y:100,cd:k==='blade'?0:5});
  }
  return b;
}
test('Un tap désigne une seule cible et une seule attaque est bonifiée',()=>{
  const b=setup(),[a,other,ally]=b.s.army;
  b.queueSwipe(a,a);b.step();
  assert.equal(b.s.swipeHits,1);assert.equal(b.s.tactics.combos,1);
  assert.equal(b.s.tactics.damage,Math.min(ally.hit*.2,b.gestureSpec.damage));
  assert.equal(b.s.tactics.mark,null);assert.ok(a.hp<a.max-ally.hit);
  assert.equal(b.s.swipeCredit,1);
});
test('Une cible hors de portée reste intacte après le geste et la marque expire après reprise',()=>{
  const b=setup(),[a]=b.s.army;b.s.army.length=1;
  b.queueSwipe(a,a);b.step();
  const msg=structuredClone(sync.encode(b.s,new ArrayBuffer(sync.bytes(b.links.length))));
  const copy=new g.Battle(b.v,3,sync.decode(msg,[]));
  assert.equal(copy.s.tactics.mark.id,a.id);
  for(let i=0;i<82;i++)copy.step();
  assert.equal(copy.s.tactics.mark,null);assert.equal(copy.s.tactics.combos,0);
  assert.equal(copy.s.army[0].hp,a.hp);
});
test('Balayer ou taper à charge partielle ne désigne pas de cible',()=>{
  for(const tap of [false,true]){
    const b=setup(),[a]=b.s.army;
    if(tap)b.s.swipeCredit=.4;
    b.queueSwipe(a,tap?a:{x:a.x+15,y:a.y});b.applySwipe(g.DT);
    assert.equal(b.s.tactics.mark,null);assert.ok(b.s.swipeHits);
  }
});
test('Percées annoncées : changement de voie, même composition et même aléatoire',()=>{
  const b=setup(),old=setup();delete old.s.tactics;
  assert.equal(b.assault(59),null);assert.equal(b.assault(60).active,false);
  assert.equal(b.assault(78).active,true);assert.notEqual(b.assault(78).lane,b.assault(198).lane);
  for(let i=0;i<300;i++){
    b.invade();old.invade();
    const u=b.s.army.at(-1),v=old.s.army.at(-1);
    assert.equal(u.k,v.k);assert.equal(b.s.seed,old.s.seed);
    assert.equal(u.branch,b.assault(i)?.active?b.assault(i).lane:v.branch);
  }
  assert.equal(old.assault(78),null);
  for(const [n,seed] of [[1,101],[2,101],[4,102]])assert.equal(new g.Battle(g.village(),n,null,seed).assault(78),null);
});
