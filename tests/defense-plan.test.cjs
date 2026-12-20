const test=require('node:test');
const assert=require('node:assert/strict');
const g=require('../engine.js');

function setup(auto=true){
  const v=g.village();
  v.auto=auto;
  v.maxLevel=2;
  v.levels.pike=1;
  v.defense={unit:'pike',picks:['armor','ask']};
  return new g.Battle(v,2,null,42,{grimoire:true});
}
function advance(b,fraction){
  b.s.next=999;
  b.s.spawned=b.s.kills=Math.ceil(fraction*b.limit);
  b.step();
}

test('Plan absent, unité verrouillée et avantages hors conseil',()=>{
  const v=g.village(),defaults={unit:'blade',picks:['rush','fury']};
  assert.deepEqual(g.defensePlan(v),defaults);
  v.defense={unit:'pike',picks:['bolt','armor']};
  assert.deepEqual(g.defensePlan(v),defaults);
});

test('Auto attend le front et dépense une seule charge pour la troupe demandée',()=>{
  const b=setup(),s=b.s;
  for(const k in s.timers)s.timers[k]=100;
  s.energy=1;
  b.produce(g.DT);
  assert.equal(s.energy,1);
  b.add('mob',0,b.line+55);
  b.produce(g.DT);
  assert.equal(s.energy,0);
  assert.equal(s.army.filter(a=>a.k==='pike').length,g.troops.pike.pack);
});

test('Conseil libre en Auto, y compris après sauvegarde',()=>{
  const b=setup();
  advance(b,.3);
  assert.deepEqual(b.s.perks,['armor']);
  advance(b,.7);
  assert.equal(b.s.choice,1);
  const resumed=new g.Battle(structuredClone(b.v),2,structuredClone(b.s));
  resumed.step();
  assert.equal(resumed.s.choice,1);
  resumed.pick(1);
  resumed.pick(0);
  assert.deepEqual(resumed.s.perks,['armor','bolt']);
});

test('Sans Auto le conseil reste manuel',()=>{
  const b=setup(false);
  advance(b,.3);
  assert.equal(b.s.choice,0);
  assert.deepEqual(b.s.perks,[]);
});
