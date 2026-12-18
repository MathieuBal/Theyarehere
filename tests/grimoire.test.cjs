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
function party(id){
 const v=g.village();v.maxLevel=8;v.collection.powers={repair:1,fire:1,wave:1,storm:1};
 if(id){v.equippedHero=id;v.collection.heroes[id]=1}
 const b=new g.Battle(v,8,null,113,{grimoire:true});b.s.next=999;
 if(id)unit(b,'hero',200,300);
 return b;
}
function unit(b,k,x=150,y=120){
 b.add(k,0,y);const a=b.s.army.at(-1);a.x=a.px=x;if(a.foe)b.s.spawned++;return a;
}
test('Foudre coupe un signal en cours, Onde désarme seulement les charges amorcées',()=>{
 const b=party(),s=b.s,h=unit(b,'herald');h.special=1;
 assert.ok(b.inscribe(sign('storm')));assert.equal(h.special,-1);assert.equal(s.front.magic.signals,1);
 const fuse=unit(b,'fuse'),other=unit(b,'fuse',154);fuse.special=1.1;s.mana=60;
 assert.ok(b.inscribe(sign('wave')));assert.equal(fuse.special,-1);assert.equal(other.special,2);
 assert.equal(s.front.magic.defused,1);
});
test('Un Rôdeur achevé par Brasier ne consomme pas la réanimation du nécromancien',()=>{
 const b=party(),x=b.map.branches[0][120].x;
 const a=unit(b,'mob',x),grave=unit(b,'grave',x+5);a.hp=1;
 assert.ok(b.inscribe(sign('fire',x)));b.step();
 assert.equal(b.s.front.magic.ashes,1);assert.equal(grave.special,1);
 const second=unit(b,'mob',x);b.hurt(second,1e5);assert.equal(grave.special,0);assert.ok(second.hp>0);
});
test('Rempart rembourse une seule fois après reprise et jamais après la première seconde',()=>{
 for(const t of [.5,1.1]){
  const b=party();assert.ok(b.inscribe(sign('repair')));
  const c=new g.Battle(b.v,8,JSON.parse(JSON.stringify(b.s)));c.s.t=t;
  c.absorbBreach(1);c.absorbBreach(1);
  assert.equal(c.s.mana,t<1?26:14);assert.equal(c.s.front.magic.refund,t<1?12:0);
 }
});
test('Le Veilleur repousse les premiers du groupe, sans déplacer le Colosse',()=>{
 const b=party('watch'),s=b.s,group=[100,110,120,130].map(y=>unit(b,'mob',150,y)),boss=unit(b,'boss',150,150);
 assert.ok(b.inscribe(sign('repair')));assert.equal(s.front.magic.pushed,3);
 assert.equal(group[0].stun,0);assert.ok(group[3].stun>0);assert.equal(boss.stun,0);
 const c=new g.Battle(b.v,8,structuredClone(s));assert.equal(c.spellAlly(),undefined);
 c.s.t=8;assert.equal(c.spellAlly().k,'hero');
});
test('La Sentinelle soigne deux blessés selon les PV manquants en proportion',()=>{
 const b=party('iron'),group=[.8,.2,.4].map(f=>{const a=unit(b,'blade');a.hp=f*a.max;return a});
 assert.ok(b.inscribe(sign('repair')));assert.equal(group[0].guard,0);assert.equal(group[1].guard,1);
 assert.equal(group[2].guard,1);assert.ok(b.s.front.magic.healed>0);
});
test('Cendre vise les PV les plus élevés, sans intervention à vide ou sur signe refusé',()=>{
 const b=party('ash'),m=b.s.front.magic;assert.equal(b.inscribe(sign('storm')),false);
 assert.equal(m.answers,0);assert.ok(b.inscribe(sign('repair')));assert.equal(m.ready,0);
 const small=unit(b,'mob'),big=unit(b,'boss');b.s.mana=60;b.s.ward=null;
 assert.ok(b.inscribe(sign('repair')));assert.ok(big.hp<big.max);assert.equal(small.hp,small.max);
 assert.equal(m.answers,1);assert.ok(m.damage>0);
});
test('Dans la foule, le signe privilégie les menaces armées sans ajouter de cibles',()=>{
 const b=party(),s=b.s;
 for(let i=0;i<9;i++)unit(b,'mob',150+i);
 const h=unit(b,'herald',170),f=unit(b,'fuse',175);h.special=1;f.special=1;
 assert.ok(b.inscribe(sign('storm')));assert.equal(h.special,-1);
 const before=s.powerStats.hits;s.mana=60;
 assert.ok(b.inscribe(sign('wave')));assert.equal(f.special,-1);
 assert.equal(s.powerStats.hits-before,5);
});
test('Les anciennes sauvegardes sans réactions gardent les effets de leur version',()=>{
 const b=party('ash'),a=unit(b,'mob');delete b.s.front.magic;
 const c=new g.Battle(b.v,8,JSON.parse(JSON.stringify(b.s)));
 assert.ok(c.inscribe(sign('repair')));assert.equal(c.s.army.at(-1).hp,a.hp);
 c.absorbBreach(1);assert.equal(c.s.mana,14);
});
