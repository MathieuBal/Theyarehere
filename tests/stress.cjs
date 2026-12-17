'use strict';
const assert=require('node:assert/strict');
const {performance:p}=require('node:perf_hooks'),g=require('../engine.js'),Stress=require('../stress.js');
const counts=process.argv.slice(2).map(Number);
function gridDefault(){return process.env.GRID==='crowd'?[900,2000,5000,10000,25000,50000]:[900,2000,5000,10000]}
for(const count of counts.length?counts:gridDefault())for(const packed of [false,true]){
  const grid=process.env.GRID||'fine';
  const b=Stress.create(count,193,packed,grid),samples=[];
  const steps=Number(process.env.STEPS||130),warm=Math.min(30,Math.floor(steps/4));
  for(let i=0;i<steps;i++){
    const t=p.now();b.step();const ms=p.now()-t;
    if(i>=warm)samples.push(ms);
    b.events.length=0;
    assert.equal(b.s.kills+b.s.breaches+b.s.army.filter(a=>a.foe).length,b.s.spawned);
    assert.ok(b.s.army.length<b.links.length);
    assert.ok(b.s.army.every(a=>Number.isFinite(a.x)&&Number.isFinite(a.y)&&Number.isFinite(a.hp)));
  }
  const stat=Stress.summary(samples);
  console.log(JSON.stringify({count,packed,grid,remaining:b.s.army.filter(a=>a.foe).length,median:+stat.median.toFixed(2),p95:+stat.p95.toFixed(2)}));
}
