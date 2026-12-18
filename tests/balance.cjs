// node tests/balance.cjs [first seed] [count]. Same maps and rosters for each strategy.
const g=require('../engine.js'),assert=require('node:assert/strict');
const start=Number(process.argv[2]||1),count=Number(process.argv[3]||64);
for(const [n,levels] of [[1,{blade:1}],[3,{blade:4,pike:2}],[4,{blade:6,pike:4,bomb:2}],[5,{blade:7,pike:4,bomb:3,bow:2}]]){
 for(const mode of ['idle','tap','swipe','focus']){
 let kills=0,win=0,gold=0,seconds=0;
 for(let seed=start;seed<start+count;seed++){
 const v=g.village();v.maxLevel=n;v.levels={...levels};v.auto=true;
 const b=new g.Battle(v,n,null,seed),s=b.s;
 for(let i=0;i<12000&&!s.result;i++){
 if(i%20===0&&mode!=='idle'){
 let target=null,score=-1;
 for(const a of s.army)if(a.foe&&a.y>=0&&a.y<=b.gate&&!(a.swipedUntil>s.t)){
 const priority=a.y+(mode==='focus'&&a.k==='herald'&&a.special>0&&a.special<=2?2000:0);
 if(priority>score){target=a;score=priority}
 }
 if(target){
 const {x,y}=target;
 if(mode==='swipe')b.queueSwipe({x:Math.max(0,x-32),y},{x:Math.min(400,x+32),y});
 else b.queueSwipe({x,y},{x,y});
 }}
 b.step();b.events.length=0;
 }
 assert.ok(s.result);assert.equal(s.spawned,s.kills+s.breaches+s.army.filter(a=>a.foe).length);
 kills+=s.kills;win+=Number(s.result.reason==='win');seconds+=s.t;gold+=s.coins;
 }
 console.log(JSON.stringify({n,mode,count,kills,win,seconds,gold}));
 }
}
