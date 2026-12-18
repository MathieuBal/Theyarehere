'use strict';
// Transfert sans arrondir les coordonnées ni les PV. Conserver l'ordre exact
// des combattants permet de reprendre localement, y compris au milieu d'un sort.
const CampaignSync=(()=>{
  const types=['mob','imp','brute','boss','blade','pike','bow','ward','bomb','hero','herald','rage','aegis','fuse','grave'];
  // Format stable, une ligne de 25 doubles par unité. Les accès directs
  // évitent les lectures et écritures dynamiques sur chaque champ à 40 Hz.
  const width=25,bytes=n=>n*width*8;
  function encode(s,buffer){
    const {army,...state}=s,data=new Float64Array(buffer);
    if(data.length<army.length*width)throw Error('Capacité de combat');
    let p=0;
    for(const a of army){
      data[p++]=types.indexOf(a.k);
      data[p++]=a.id??NaN;data[p++]=a.branch??NaN;data[p++]=a.x??NaN;
      data[p++]=a.y??NaN;data[p++]=a.px??NaN;data[p++]=a.py??NaN;
      data[p++]=a.r??NaN;data[p++]=a.lane??NaN;data[p++]=a.vx??NaN;
      data[p++]=a.vy??NaN;data[p++]=a.speed??NaN;data[p++]=a.hp??NaN;
      data[p++]=a.max??NaN;data[p++]=a.hit??NaN;data[p++]=a.range??NaN;
      data[p++]=a.cd??NaN;data[p++]=a.flash??NaN;data[p++]=a.swing??NaN;
      data[p++]=a.guard??NaN;data[p++]=a.special??NaN;data[p++]=a.stun??NaN;
      data[p++]=a.pushX??NaN;data[p++]=a.swipedUntil??NaN;data[p++]=a.haste??NaN;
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
      a.id=data[p++];a.branch=data[p++];a.x=data[p++];
      a.y=data[p++];a.px=data[p++];a.py=data[p++];
      a.r=data[p++];a.lane=data[p++];a.vx=data[p++];
      a.vy=data[p++];a.speed=data[p++];a.hp=data[p++];
      a.max=data[p++];a.hit=data[p++];a.range=data[p++];
      a.cd=data[p++];a.flash=data[p++];a.swing=data[p++];
      a.guard=data[p++];a.special=data[p++];a.stun=data[p++];
      const pushX=data[p++];
      if(!Number.isNaN(pushX))a.pushX=pushX;else if("pushX" in a)delete a.pushX;
      const swipedUntil=data[p++];
      if(!Number.isNaN(swipedUntil))a.swipedUntil=swipedUntil;else if("swipedUntil" in a)delete a.swipedUntil;
      const haste=data[p++];
      if(!Number.isNaN(haste))a.haste=haste;else if("haste" in a)delete a.haste;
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
