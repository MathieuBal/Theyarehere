'use strict';
// Transfert sans arrondir les coordonnées ni les PV. Conserver l'ordre exact
// des combattants permet de reprendre localement, y compris au milieu d'un sort.
const CampaignSync=(()=>{
  const types=['mob','imp','brute','boss','blade','pike','bow','ward','bomb','hero','herald','rage','aegis','fuse','grave'];
  const keys=['id','branch','x','y','px','py','r','lane','vx','vy','speed','hp','max','hit','range','cd','flash','swing','guard','special','stun','pushX','swipedUntil','haste'];
  const width=keys.length+1,bytes=n=>n*width*8;
  function encode(s,buffer){
    const {army,...state}=s,data=new Float64Array(buffer);
    if(data.length<army.length*width)throw Error('Capacité de combat');
    let p=0;
    for(const a of army){
      data[p++]=types.indexOf(a.k);
      for(const key of keys)data[p++]=a[key]??NaN;
    }
    return {state,buffer,count:army.length};
  }
  function decode(msg,army){
    const data=new Float64Array(msg.buffer);
    if(!Number.isInteger(msg.count)||msg.count<0||msg.count*width>data.length)throw Error('Trame de combat');
    let p=0;
    for(let i=0;i<msg.count;i++){
      const a=army[i]??={},type=data[p++];
      a.k=types[type];a.foe=type<4||type>=10;
      for(const key of keys){const value=data[p++];if(Number.isNaN(value)){if(key in a)delete a[key]}else a[key]=value}
    }
    army.length=msg.count;return {...msg.state,army};
  }
  function command(b,m){
    switch(m.type){
      case 'tap':return b.queueSwipe(m.a,m.z);
      case 'pack':return b.pack(m.k);
      case 'cast':{
        if(b.book){
          if(m.version!==1||!Object.hasOwn(b.book,m.spell)||!Number.isSafeInteger(m.requestId)||m.requestId<1||m.requestId<=(b.s.lastCast||0))return false;
          b.s.lastCast=m.requestId;
          return b.inscribe(m.path,m.spell);
        }
        const ok=b.castGesture(m.path,m.hold);b.manualAim=!ok;return ok}
      case 'aim':b.manualAim=m.value;if(!m.value)b.clearSwipe();break;
      case 'auto':b.v.auto=b.s.auto=m.value;break;
    }
  }
  return {bytes,encode,decode,command};
})();
if(typeof module!=='undefined')module.exports=CampaignSync;
