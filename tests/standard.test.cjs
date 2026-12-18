'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const g=require('../engine.js'),sync=require('../campaign-sync.js');
function make(id,n=7){
 const v=g.village();v.maxLevel=n;
 if(id){v.equippedHero=id;v.collection.heroes[id]=1}
 const b=new g.Battle(v,n,null,101);b.s.next=1000;b.roster=[];
 return b;
}
function add(b,k,dx=0){
 b.add(k,0,b.line-80);const a=b.s.army.at(-1);
 const x=b.map.branches[0][b.line-80].x+dx;
 Object.assign(a,{x,px:x,cd:5});return a;
}
test('Porte-étendard : dès le niveau 4 et pas de remplacement des colosses ni de changement du total',()=>{
 for(const n of [1,2,3,4,7,13]){
 const b=make(null,n),s=b.s;
 for(let i=0;i<Math.min(800,b.limit);i++)b.invade();
 assert.equal(s.spawned,s.army.length);
 assert.equal(s.army.filter(a=>a.k==='herald').length,n<4?0:2);
 for(let i=0;i<s.spawned;i++)assert.equal(s.army[i].k==='boss',g.eliteAt(n,b.limit,i));
 }
});
test('Signal unique, 8 voisins maximum, exclusion du colosse et des alliés, reprise Worker',()=>{
 const b=make(),a=add(b,'herald');const pack=Array.from({length:10},(_,i)=>add(b,'mob',i));
 const ally=add(b,'blade'),boss=add(b,'boss');
 b.signal(a,g.DT);assert.equal(b.s.tactics.signals,0);
 for(let i=0;i<100;i++)b.signal(a,g.DT);
 assert.equal(b.s.tactics.signals,1);assert.equal(pack.filter(u=>u.haste>0).length,8);
 for(const u of [a,ally,boss])assert.equal(u.haste,undefined);
 const msg=structuredClone(sync.encode(b.s,new ArrayBuffer(sync.bytes(b.links.length))));
 const copy=new g.Battle(b.v,7,sync.decode(msg,[]));
 assert.equal(copy.s.army[0].foe,true);assert.equal(copy.s.army[0].k,'herald');assert.equal(copy.s.army[1].haste,2.5);
 copy.hurt(copy.s.army[0],1e6);assert.equal(copy.s.report.herald.kills,1);
 for(let i=0;i<103;i++)copy.step();
 assert.ok(copy.s.army.every(u=>!u.haste));
});
test('Un tap au milieu de la foule interrompt le bon signal, même après sauvegarde',()=>{
 const b=make(),other=add(b,'mob'),a=add(b,'herald',4);
 b.signal(a,g.DT);
 const next=new g.Battle(b.v,7,JSON.parse(JSON.stringify(b.s)));
 next.queueSwipe(other,other);next.step();
 assert.equal(next.s.tactics.stops,1);assert.equal(next.s.tactics.mark.id,a.id);
 for(let i=0;i<100;i++)next.step();
 assert.equal(next.s.tactics.signals,0);
});
for(const id of ['iron','ash','watch'])test('Soutien du héros '+id+' sur frappe réelle, recharge partagée et portée',()=>{
 const b=make(id),h=add(b,'hero',15),ally=add(b,'blade',5),a=add(b,'brute');
 const pack=Array.from({length:5},(_,i)=>add(b,'mob',24+i));
 ally.cd=0;h.special=4;
 b.queueSwipe(a,a);b.step();
 assert.equal(b.s.tactics.links,1);assert.equal(b.s.tactics.combos,1);
 if(id==='iron')assert.ok(ally.guard>0);
 if(id==='ash')assert.ok(pack.some(u=>u.hp<u.max));
 if(id==='watch')assert.ok(pack.some(u=>u.stun>0));
 b.heroLink(a);assert.equal(b.s.tactics.links,1);
 b.s.t+=7;h.x=a.x+90;b.heroLink(a);assert.equal(b.s.tactics.links,1);
 h.x=a.x;b.heroLink(a);assert.equal(b.s.tactics.links,2);
});
test('Expédition ancienne conservée sans nouvelle menace',()=>{
 const b=make();delete b.s.report.herald;
 for(const k of ['stops','signals','links','readyAt'])delete b.s.tactics[k];
 const old=new g.Battle(b.v,7,b.s);for(let i=0;i<200;i++)old.invade();
 assert.equal(old.s.army.some(a=>a.k==='herald'),false);
});
test('Le signal démarre en amont si une unité défend en avant du défilé',()=>{
 const b=make(),a=add(b,'herald');a.y=35;
 b.signal(a,g.DT);assert.equal(a.special,3);
 const ally=add(b,'blade');ally.y=119;
 b.signal(a,g.DT);assert.ok(a.special<2);
 const p={x:a.x+14,y:a.y};b.queueSwipe(p,p);b.applySwipe(g.DT);
 assert.equal(b.s.tactics.stops,1);
});
test('Validation des sauvegardes avec et sans porte-étendard',()=>{
 const js=require('node:fs').readFileSync(require.resolve('../app.js'),'utf8');
 const valid=require('node:vm').runInNewContext('('+js.slice(js.indexOf('function valid('),js.indexOf('function download('))+')',{Siege:g,...g});
 const b=make();for(let i=0;i<130;i++)b.invade();
 const data=JSON.parse(JSON.stringify({version:3,v:b.v,s:b.s}));
 assert.equal(valid(data),true);
 data.s.army[120].haste=999;assert.equal(valid(data),false);
 data.s.army[120].k='mob';delete data.s.army[120].haste;
 delete data.s.report.herald;data.s.tactics={mark:null,combos:0,damage:0};
 assert.equal(valid(data),true);
});
test('Le groupe annoncé reste fixé après transfert, sans recruter de remplaçant',()=>{
 const b=make(),a=add(b,'herald'),out=add(b,'mob',10),stay=add(b,'brute',12);
 b.signal(a,g.DT);
 const late=add(b,'mob',2);out.x+=80;
 const copy=new g.Battle(b.v,7,sync.decode(structuredClone(sync.encode(b.s,new ArrayBuffer(sync.bytes(b.links.length)))),[]));
 const [source]=copy.s.army;
 assert.deepEqual(copy.s.tactics.rallies,[{id:a.id,ids:[out.id,stay.id]}]);
 assert.deepEqual(copy.signalPack(source,copy.s.tactics.rallies[0].ids).map(u=>u.id),[stay.id]);
 copy.signal(source,2);
 assert.equal(copy.s.army.find(u=>u.id===stay.id).haste,2.5);
 assert.ok(copy.s.army.filter(u=>[late.id,out.id].includes(u.id)).every(u=>!u.haste));
 assert.deepEqual(copy.s.tactics.rallies,[]);
});
test('Une interruption unique avance le retour du héros absent sans accumuler de crédit',()=>{
 for(const [timer,active,gain] of [[30,false,6],[2,false,2],[30,true,0]]){
  const b=make('ash'),a=add(b,'herald');b.s.hero=timer;
  if(active)add(b,'hero');
  b.signal(a,g.DT);b.stopSignal(a);b.stopSignal(a);
  assert.equal(b.s.tactics.stops,1);assert.equal(b.s.tactics.savedTime,gain);
  assert.equal(b.s.hero,timer-gain);assert.deepEqual(b.s.tactics.rallies,[]);
 }
});
test('La mort du porte-étendard libère les liens et les anciennes sauvegardes gardent leur sélection',()=>{
 const b=make('iron'),a=add(b,'herald');b.signal(a,g.DT);b.hurt(a,a.hp);b.step();
 assert.deepEqual(b.s.tactics.rallies,[]);
 const old=make('iron'),h=add(old,'herald');delete old.s.tactics.rallies;delete old.s.tactics.savedTime;
 old.signal(h,g.DT);const late=add(old,'mob');old.signal(h,2);
 assert.equal(late.haste,2.5);
});
