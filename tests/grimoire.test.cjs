'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const g=require('../engine.js'),sync=require('../campaign-sync.js');
const sign=(k,x=150,y=120)=>g.glyphs[k].points.map(([u,v])=>({x:x+60*u-30,y:y+60*v-30}));
function setup(cards={fire:1,wave:3,repair:1,storm:1}){
  const v=g.village();v.maxLevel=8;v.collection.powers=cards;g.learn(v);
  const b=new g.Battle(v,8,null,113,{grimoire:true});
  b.s.next=999;
  return b;
}
test('Les quatre signes se lisent dans les deux sens et résistent aux petites imprécisions',()=>{
  for(const key in g.glyphs){
    const p=sign(key).map(({x,y},i)=>({x:x+2*Math.cos(i),y:y+3*Math.sin(i)}));
    assert.equal(g.readGlyph(p)?.key,key);assert.equal(g.readGlyph(p.reverse())?.key,key);
  }
  for(const path of [[],[null,null,null],sign('wave').slice(0,20),sign('fire').map((p,i)=>({x:p.x,y:100+i*25})),sign('storm').map(p=>({x:p.x,y:200}))])assert.equal(g.readGlyph(path),null);
});
test('Mana et trois améliorations disponibles seulement après la première découverte',()=>{
  const b=setup({}),v=b.v;v.gold=9000;
  assert.equal(b.s.mana,undefined);assert.ok(g.improveGesture(v,'built'));
  for(const k of ['pool','regen','focus'])assert.equal(g.improveGesture(v,k),false);
  v.collection.powers.wave=1;
  for(const k of ['pool','regen','focus'])assert.ok(g.improveGesture(v,k));
  assert.deepEqual(g.manaStats(v),{max:68,regen:2.15,discount:1});
  assert.equal(g.spellInfo(v,'wave').cost,27);
});
test('Les doublons renforcent les sorts entre deux rangs sans toucher aux héros',()=>{
  const b=setup(),v=b.v;v.fused.watch=1;v.collection.heroes.watch=6;
  for(const k in g.glyphs){
    const stat=k==='repair'?'heal':'damage';
    let prev=0;
    for(const n of [1,2,3]){
      v.collection.powers[k]=n;g.learn(v);const a=g.spellInfo(v,k);
      assert.ok(a[stat]>prev);prev=a[stat];assert.equal(a.rank,n===3?2:1);
    }
  }
  assert.equal(v.fused.watch,1);assert.equal(v.equippedPower,null);
});
test('Mana partagée, dégâts, prison, bouclier et échec gratuit',()=>{
  const b=setup(),s=b.s;
  assert.equal(b.inscribe(sign('wave')),false);assert.equal(s.mana,60);
  b.add('brute',0,120);const a=s.army.at(-1);a.x=150;a.hp=900;
  assert.ok(b.inscribe(sign('wave')));assert.ok(a.hp<900&&s.front.prison);
  assert.equal(b.inscribe(sign('repair')),false);assert.equal(s.mana,32);
  s.mana=60;assert.ok(b.inscribe(sign('storm')));assert.equal(s.mana,24);
  s.hp=80;s.mana=60;assert.ok(b.inscribe(sign('repair')));assert.equal(s.hp,86);
  s.mana=60;assert.equal(b.inscribe(sign('repair')),false);assert.equal(s.mana,60);
  assert.ok(b.inscribe(sign('fire',b.map.branches[0][120].x)));assert.equal(s.mana,20);
  assert.equal(s.powerStats.casts,4);
});
test('État autoritaire, ordre dupliqué, reprise sans rejeu et temps simulé',()=>{
  const b=setup({repair:1}),s=b.s;
  const m={type:'cast',requestId:1,version:1,spell:'repair',path:sign('repair')};
  assert.equal(b.inscribe(sign('fire')),false);
  assert.equal(sync.command(b,{...m,spell:'wave'}),false);assert.equal(s.mana,60);
  m.requestId++;const prior=structuredClone(s);
  assert.ok(sync.command(b,m));assert.equal(s.mana,14);
  const msg=structuredClone(sync.encode(s,new ArrayBuffer(sync.bytes(b.links.length))));
  const c=new g.Battle(b.v,8,sync.decode(msg,[]));
  const d=new g.Battle(b.v,8,prior);
  assert.equal(d.s.mana,60);assert.equal(c.s.mana,14);
  c.s.ward=null;c.s.mana=60;assert.equal(sync.command(c,m),false);
  c.s.choice=0;assert.equal(c.inscribe(m.path),false);c.s.choice=null;
  c.s.auto=true;c.s.mana=48;
  for(let i=0;i<40;i++)c.step();
  assert.ok(Math.abs(c.s.mana-48-2*(c.s.front.weather===3?1.1:1))<1e-6);
  assert.equal(c.s.powerStats.casts,1);
});
test('Une ancienne expédition équipée conserve sa recharge sans mana',()=>{
  const v=g.village();v.maxLevel=2;v.equippedPower='repair';v.collection.powers.repair=1;
  const old=new g.Battle(v,2,null,42);
  const restored=new g.Battle(v,2,structuredClone(old.s),42,{grimoire:true});
  assert.equal(restored.pl,1);assert.equal(restored.s.mana,undefined);
});
