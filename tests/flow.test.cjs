'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {Battle,DT,village}=require('../engine.js');

// Charge soutenue, sans combattants ni dégâts à la porte. La limite de 400
// concerne le nombre de créatures présentes à la fois, pas le total du test.
for(let n=1;n<=12;n++){
  test('Flux continu au goulot · carte '+n,()=>{
    const v=village(),initial=new Battle(v,n,null,n*571);
    delete initial.s.mapExtra;delete initial.s.campaignVersion;delete initial.s.mapVersion;
    const b=new Battle(v,n,initial.s),s=b.s;
    b.roster=[];s.army.length=0;s.spawned=0;s.hp=99999;b.limit=1000;
    // Projection sur la tangente locale. Un coude réduit la composante verticale
    // même si la vitesse de progression le long du chemin augmente.
    function downstream(a){
      const slope=b.map.branches[a.branch][Math.round(a.y)].slope;
      return (a.vx*slope+a.vy)/Math.hypot(1,slope);
    }
    const gate=b.map.throat,seen=new Set(),counts=new Uint16Array(20);
    const split=new Set(),rock=b.map.rock;
    let left=0,penetration=0;
    let last=0,gap=0,lanes=0,steps=0,through=0,out=0,nt=0,no=0,maxTravel=0;
    for(let i=0;i<120/DT&&s.boss==='waiting'&&!s.result;i++){
      while(s.army.length<400&&s.spawned<48*(i+1)*DT&&s.spawned<b.limit)b.invade(-8);
      b.step();b.events.length=0;
      if(s.choice!==null)b.pick(0);
      const full=i>=16/DT&&i<36/DT,occupied=new Set();
      for(const a of s.army){
        maxTravel=Math.max(maxTravel,(a.x-a.px)**2+(a.y-a.py)**2);
        if(Math.abs(a.y-rock.y)<35){
          penetration=Math.max(penetration,rock.r+a.r-Math.hypot(a.x-rock.x,a.y-rock.y));
          if(a.y>=rock.y&&a.py<rock.y&&!split.has(a.id)){
            split.add(a.id);if(a.x<rock.x)left++;
          }
        }
        // Une seule traversée par créature, même si le front reflue.
        if(a.y>=gate&&a.py<gate&&!seen.has(a.id)){
          seen.add(a.id);
          if(full)counts[Math.floor(i*DT)-16]++;
          if(seen.size>50&&seen.size<950)gap=Math.max(gap,i-last);
          last=i;
        }
        if(full&&Math.abs(a.y-gate)<5){
          occupied.add(Math.floor(a.x/10));through+=downstream(a);nt++;
        }
        if(full&&Math.abs(a.y-gate-66)<5){out+=downstream(a);no++}
      }
      if(full){lanes+=occupied.size;steps++}
    }
    const flux=counts.reduce((sum,c)=>sum+c,0)/counts.length;
    console.log('Carte',n,'· débit',flux.toFixed(1),'/s · largeur occupée',(lanes/steps).toFixed(1),
      'secteurs de 10 px · vitesses au pont / après',(through/nt).toFixed(1),(out/no).toFixed(1),'px/s');
    console.log('Rives',left,split.size-left,'pénétration maximale',penetration.toFixed(3));
    assert.equal(split.size,1000);
    assert.ok(left>200&&left<800,'Un des deux passages est déserté');
    assert.ok(penetration<.2,'Traversée du rocher');
    assert.equal(s.breaches,1000);
    assert.equal(seen.size,1000);
    assert.ok(gap*DT<.6,'Interruption du flux pendant la charge');
    assert.ok(lanes/steps>4,'File trop étroite');
    assert.ok(Math.min(...counts)>=7,'Insuffisance du débit sur une seconde');
    assert.ok(out/no>through/nt,'Pas de reprise de vitesse en sortie');
    assert.ok(Math.sqrt(maxTravel)<2.401,'Saut de position');
  });
}
test('Une créature isolée contourne le rocher sans pression des voisines',()=>{
  for(const seed of [20,21,22,23,24,25]){
    const b=new Battle(village(),1,null,seed),s=b.s;
    s.army.length=0;s.spawned=0;b.limit=1;b.roster=[];
    b.invade(-8);
    for(let i=0;i<40/DT&&s.boss==='waiting'&&!s.result;i++){
      b.step();
      for(const a of s.army)if(a.k!=='boss')assert.equal(a.density,0);
    }
    assert.equal(s.breaches,1,'graine '+seed);
  }
});

// Les fenêtres de débit historiques ne sont pas pertinentes sur des trajets plus longs.
// Vérifier séparément le passage de la totalité des agents sur des cartes étendues.
for(const n of [4,8,12]){
  test('Carte étendue : traversée complète · niveau '+n,()=>{
    const b=new Battle(village(),n,null,n*571),s=b.s;s.hordeMode=false;
    b.roster=[];s.hp=99999;b.limit=1000;s.limit=1000;
    let penetration=0,travel=0;
    for(let i=0;i<300/DT&&s.boss==='waiting'&&!s.result;i++){
      b.step();b.events.length=0;if(s.choice!==null)b.pick(0);
      for(const a of s.army){
        travel=Math.max(travel,Math.hypot(a.x-a.px,a.y-a.py));
        if(a.k!=='boss')penetration=Math.max(penetration,b.map.rock.r+a.r-Math.hypot(a.x-b.map.rock.x,a.y-b.map.rock.y));
      }
    }
    assert.equal(s.breaches,1000);
    assert.ok(penetration<.2,'Traversée du rocher');
    assert.ok(travel<2.401,'Saut de position');
  });
}

for(const n of [7,8,9,10,11,12]){
  test('Nouvelle région : passages et collisions · '+n,()=>{
    const b=new Battle(village(),n,null,123),s=b.s;
    b.roster=[];s.hp=99999;b.limit=100;s.limit=100;
    let penetration=0;
    for(let i=0;i<180/DT&&!s.result;i++){
      b.step();b.events.length=0;if(s.choice!==null)b.pick(0);
      for(const a of s.army)penetration=Math.max(penetration,b.map.rock.r+a.r-Math.hypot(a.x-b.map.rock.x,a.y-b.map.rock.y));
    }
    assert.equal(s.breaches,100);
    assert.ok(penetration<.2);
  });
}
