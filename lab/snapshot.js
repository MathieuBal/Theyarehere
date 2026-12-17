/* Format partagé Worker / GPU : 12 floats par instance, 4 floats de décoration.
 * Un seul ArrayBuffer transférable, sans sérialisation des objets ni copie sur le thread UI. */
'use strict';
const CrowdSnapshot=(()=>{
  const gpu=typeof module!=='undefined'?require('./gpu.js'):HordeGPU;
  const stride=gpu.stride,extra=4;
  const bytes=capacity=>capacity*(stride+extra)*4;
  function views(buffer,capacity){
    if(!(buffer instanceof ArrayBuffer)||buffer.byteLength!==bytes(capacity))throw new RangeError('Buffer de horde invalide');
    return {instances:new Float32Array(buffer,0,capacity*stride),decor:new Float32Array(buffer,capacity*stride*4,capacity*extra)};
  }
  function packer(battle){
    const capacity=battle.links.length,rows=new Int32Array(battle.height+80),links=new Int32Array(capacity);
    return {
      capacity,allocate:()=>new ArrayBuffer(bytes(capacity)),
      write(buffer){
        const {instances,decor}=views(buffer,capacity),army=battle.s.army;
        if(army.length>capacity)throw new RangeError('Horde au-delà de sa capacité');
        rows.fill(-1);let foes=0;
        for(let i=0;i<army.length;i++){const a=army[i],row=Math.max(0,Math.min(rows.length-1,(a.y|0)+48));links[i]=rows[row];rows[row]=i;if(a.foe)foes++}
        let n=0;
        for(let row=0;row<rows.length;row++)for(let i=rows[row];i!==-1;i=links[i]){
          const a=army[i];gpu.pack(instances,n,a);const p=n*extra;
          decor[p]=a.guard;decor[p+1]=a.hp;decor[p+2]=a.max;decor[p+3]=a.special;n++;
        }
        return {buffer,count:n,foes,capacity};
      }
    };
  }
  function read(msg){
    if(!Number.isInteger(msg.capacity)||msg.capacity<1||msg.capacity>65536||!Number.isInteger(msg.count)||msg.count<0||msg.count>msg.capacity||!Number.isInteger(msg.foes)||msg.foes<0||msg.foes>msg.count)throw new RangeError('Instantané de horde invalide');
    return {...views(msg.buffer,msg.capacity),buffer:msg.buffer,count:msg.count,foes:msg.foes,capacity:msg.capacity};
  }
  const decorated=(s,i)=>s.decor[i*extra]>0||s.instances[i*stride+8]===5||s.instances[i*stride+8]===9;
  function unpack(s,i,a={}){
    const j=i*stride,k=i*extra,v=s.instances,d=s.decor;
    a.px=v[j];a.py=v[j+1];a.x=v[j+2];a.y=v[j+3];a.r=v[j+4];a.vx=v[j+5];a.vy=v[j+6];a.id=v[j+7];
    a.k=gpu.types[v[j+8]];a.flash=v[j+9];a.swing=v[j+10];a.foe=!!v[j+11];
    a.guard=d[k];a.hp=d[k+1];a.max=d[k+2];a.special=d[k+3];return a;
  }
  return {bytes,packer,read,decorated,unpack};
})();
if(typeof module!=='undefined')module.exports=CrowdSnapshot;
