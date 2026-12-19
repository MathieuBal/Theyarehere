'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.Siege=require('../engine.js');
const {plots,paths,festival,festivities}=require('../world.js');
test('Les sept parcelles au gabarit maximal restent disjointes, même avec toiture et fanion',()=>{
  assert.equal(plots.length,7);
  const boxes=plots.map(([key,x,y,w])=>({key,l:x-.54*w,r:x+.54*w,t:y-1.04*w,b:y+.08*w}));
  for(const [i,a] of boxes.entries()){
    assert.ok(a.l>=0&&a.r<=480&&a.t>=0&&a.b<=264,a.key);
    for(const b of boxes.slice(i+1)){
      assert.ok(a.r+3<b.l||b.r+3<a.l||a.b+3<b.t||b.b+3<a.t,a.key+' / '+b.key);
    }
  }
});
test('Trajets du village continus sur deux cycles, y compris les pauses et demi-tours',()=>{
  for(const [name,path] of Object.entries(paths)){
    const dt=1/60;
    let [x,y]=path(0);
    for(let i=1;i<=Math.ceil(path.period*2/dt);i++){
      const [u,v]=path(i*dt);
      assert.ok(Math.hypot(u-x,v-y)<=path.speed*dt+1e-8,name+' à '+(i*dt));
      x=u;y=v;
    }
  }
});
test('Chaque cycle propose toutes les animations sans répétition, même entre cycles',()=>{
  let last;
  for(let i=0;i<100;i++){
    const cycle=new Set();
    for(let j=0;j<festivities.length;j++){
      const n=i*festivities.length+j,k=festival(n);
      assert.ok(festivities[k]);assert.equal(festival(n),k);assert.notEqual(k,last);
      cycle.add(k);last=k;
    }
    assert.equal(cycle.size,festivities.length);
  }
});
test('La caméra vise la scène visible et se désactive entre deux spectacles',()=>{
  const {festivalPosition}=require('../world.js');
  for(let i=0;i<festivities.length;i++){
    const t=i*20,k=festival(i);
    assert.equal(festivalPosition(t+16),null);
    if(k===1){
      assert.equal(festivalPosition(t+5),340/480);
      assert.equal(festivalPosition(t+10),140/480);
    }else assert.equal(festivalPosition(t+8),(k===0?350:[2,4,7].includes(k)?264:215)/480);
  }
});
test('Le chargement est déposé pendant la pause et reste sur place au retour',()=>{
  const {delivery}=require('../world.js');
  for(const [path,dx,dy] of [[paths.gold,10,-3],[paths.supplies,10,-3],[paths.bread,13,-16]]){
    const turn=path.period/2,[x,y]=path(turn);
    let last=delivery(path,0,dx,dy);
    assert.equal(last.fade,0);
    for(let i=1;i<path.period*60;i++){
      const t=i/60,a=delivery(path,t,dx,dy);
      assert.ok(Math.hypot(a.cargoX-last.cargoX,a.cargoY-last.cargoY)<.5);
      if(t>=turn){
        assert.ok(Math.hypot(a.cargoX-x-dx,a.cargoY-y-dy)<1e-6);
      }
      last=a;
    }
    assert.ok(last.fade<.04);
  }
});
test('Une prise sur quatre est emportée par le chat sans saut au bord du panier',()=>{
  const {fishing}=require('../world.js');
  for(let i=0;i<12;i++){
    const catchTime=i*10+9.35,a=fishing(catchTime+.001),b=fishing(catchTime-.001);
    assert.equal(a.steal,i%4===0);
    assert.ok(Math.hypot(a.fishX-b.fishX,a.fishY-b.fishY)<.1);
    if(a.steal){
      assert.equal(a.running,false);
      assert.equal(a.fishX,a.x+5);
      const run=fishing(i*10+12);
      assert.ok(run.running&&run.fishX===run.x-5&&run.opacity===1);
    }
    assert.equal(fishing(i*10+15).opacity,0);
  }
});
