/* Illustration en pixels. Les décors sont peints une fois par carte.
   La lumière, les fanions et les unités ont leur propre cycle d'animation. */
'use strict';
const World=(()=>{
  const {W,H,GATE,rng,clamp}=Siege;
  function sheet(w,h){
    const c=document.createElement('canvas');c.width=w;c.height=h;return c;
  }
  function brush(canvas,seed=12){
    const c=canvas.getContext('2d'),rand=rng(seed);
    function box(x,y,w,h,color){
      c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
    }
    function disk(x,y,r,color,ratio=1){
      c.beginPath();c.ellipse(x,y,r,r*ratio,0,0,Math.PI*2);c.fillStyle=color;c.fill();
    }
    function glow(x,y,r,color,tint='transparent'){
      const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,tint);
      box(x-r,y-r,2*r,2*r,g);
    }
    function grad(y,h,colors,w=canvas.width){
      const g=c.createLinearGradient(0,y,0,y+h);
      colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));box(0,y,w,h,g);
    }
    function poly(color,...points){
      c.fillStyle=color;c.beginPath();c.moveTo(points[0],points[1]);
      for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
      c.closePath();c.fill();
    }
    function pine(x,y,h,base,lit){
      x=Math.round(x);y=Math.round(y);h=Math.round(h);
      box(x-h*.03,y-h*.7,Math.max(1,h*.06),h*.7,base);
      for(let i=0;i<h*.9;i+=2){
        const w=Math.max(.65,(i*.22+1)*(.68+(i%(h*.21))/(h*.42)));
        const l=w*(.76+rand()*.4),r=w*(.78+rand()*.4);
        box(x-l,y-h+i,l+r,2,base);
        if(lit&&rand()>.21)box(x+r*.16,y-h+i,Math.max(1,r*.79),2,lit);
        if(lit&&i>8&&rand()>.52)box(x-l-1,y-h+i+2,l*.7,1,base);
      }
    }
    return {c,box,disk,grad,glow,poly,pine,rand};
  }

  const plots=[['blade',90,230,48,'#386279'],['pike',141,201,43,'#426b94'],['bomb',267,229,44,'#ab6441'],['bow',56,194,43,'#537954'],['ward',433,240,52,'#685c91'],['vault',350,225,43,'#ad843d'],['gesture',320,192,34,'#7565a8']];
  const plotPosition=key=>plots.find(([id])=>id===key)?.[1]/480;
  const seasonNames=['Printemps','Été','Automne','Hiver'];
  const festivalSeed=Date.now()>>>0;
  function panorama(canvas,village){
    canvas.width=480;canvas.height=264;
    const bg=sheet(480,264),{box,disk,grad,glow,poly,pine,rand:R}=brush(bg,318);
    const flags=[],fires=[],smoke=[],lights=[];
    grad(0,153,['#242755','#674688','#d36a92','#ff996e','#ffda94']);
    glow(350,78,129,'#ffb87599','#ff937500');
    for(let i=0;i<100;i++)box(R()*480,R()*65,1,1,'#ffedcb99');
    for(let i=0;i<52;i++){
      const x=R()*520-35,y=R()*93,w=R()*55;
      const tint=y<36?'#9961a6':'#f59096';
      for(let j=0;j<4;j++)box(x+j*5,y+j*2,w*(1+R()),2,tint+'80');
      box(x+10,y+8,w,1,y<36?'#c06fa2':'#ffb082');
    }
    const sky=sheet(480,160);
    sky.getContext('2d').drawImage(bg,0,0);
    bg.getContext('2d').clearRect(0,0,480,264);
    const ridge=(base,amp,col,phase)=>{
      let noise=0;
      for(let x=0;x<480;x++){
        noise=noise*.91+(R()-.5)*4;
        const y=base+amp*(Math.sin(x*.027+phase)*.64+Math.sin(x*.058+phase)*.25+Math.cos(x*.113)*.1)+noise;
        box(x,y,1,188-y,col);
      }
    };
    ridge(109,25,'#b06082',1.9);ridge(120,26,'#744a78',.6);ridge(130,20,'#4e406b',2.4);
    for(let i=0;i<370;i++){
      const x=R()*480;pine(x,157+Math.sin(x/39)*9,11+R()*29,'#363763');
    }
    grad(141,123,['#fba371','#905689','#345583','#193b62']);
    for(let i=0;i<480;i++){
      const y=141+R()*123;
      box(310+Math.sin(y*.05)*40+(R()-.5)*145,y,2+R()*16,1,R()<.42?'#ffc68c83':'#a78dcd55');
    }
    function bank(x0,y0,spread,tint){
      for(let x=0;x<480;x++){
        const d=Math.abs(x-x0)/spread;
        if(d>1)continue;
        const y=y0+d*d*48+R()*3;
        box(x,y,1,265-y,tint);
      }
    }
    bank(86,125,175,'#2c3457');bank(492,137,123,'#242f53');
    for(let i=0;i<120;i++){
      const x=R()<.55?R()*116:408+R()*73;
      pine(x,153+R()*20,30+R()*59,'#162a46','#26445a');
    }
    // Remparts et donjon au-dessus de la rivière.
    const ink='#1c1c38',slate='#423650',rose='#996371',light='#e19675';
    function windowLight(x,y,w=3,h=6){
      lights.push([x+w/2,y+h/2]);
      box(x-1,y-1,w+2,h+2,ink);box(x,y,w,h,'#fa843e');box(x,y,w-1,h-1,'#ffe692');
      glow(x+1,y+2,7,'#ff873655','#ff821300');
    }
    function tower(x,y,w,h,roof,flag=false){
      const a=x-w/2;
      box(a-2,y,w+4,h,ink);box(a,y,w,h,slate);box(x-2,y,w*.55,h,rose);box(a+w-2,y,2,h,light);
      for(let i=0;i<24;i++)box(a+R()*(w-4),y+R()*h,4,2,R()<.6?'#35233e44':'#e69a7440');
      box(a-3,y,w+6,4,ink);box(a-2,y,w+4,2,'#ac7472');box(a-3,y+h-5,w+5,4,'#291e39');
      for(let i=0;i<2;i++)windowLight(x-w*.27+i*w*.44,y+8,Math.max(2,w*.11),7);
      if(h>=40){box(a,y+21,w,3,ink);windowLight(x+1,y+30,3,8)}
      if(roof){
        const height=roof;
        for(let i=0;i<height;i++){
          const t=i/height,r=w*.68*(.32*t+.68*t*t);
          box(x-r-1,y-height+i,2*r+2,1,ink);
          box(x-r,y-height+i,r*1.25,1,i%6===5?'#182336':'#244361');
          box(x+r*.1,y-height+i,r*.9,1,i%6===5?'#263556':'#3e7490');
          box(x+r,y-height+i,1,1,'#ffb87d');
        }
        box(x-1,y-height-5,2,8,ink);box(x-1,y-height-6,2,2,'#ffcc7b');
        if(flag){box(x,y-height-19,1,18,'#211934');flags.push([x,y-height-19])}
      }else for(let i=0;i<w+5;i+=7)box(a-2+i,y-5,4,6,slate);
    }
    for(let x=65;x<300;x++){
      const z=R(),y=132+Math.pow((x-181)/113,2)*33+z*6;
      box(x,y,1,50,'#28253e');box(x,y,1,6,'#543650');
      if(R()<.21)box(x,y+5,2,R()*20,'#6f4753');
    }
    tower(146,98,22,44,31);tower(225,85,24,55,33);
    tower(188,63,29,79,35,true);tower(166,84,21,56,28);
    tower(210,101,29,46,24);tower(119,119,23,30,23,true);tower(262,118,22,35,27);
    for(let x=110;x<272;x+=8){box(x,130,8,23,slate);box(x,125,5,6,rose);box(x,125,5,1,light)}
    tower(152,115,22,42,18);tower(223,112,22,45,19,true);
    box(175,133,25,24,ink);disk(187,135,12,ink);
    box(178,135,18,22,'#bb5a37');disk(187,136,9,'#d66536');
    windowLight(182,140,11,16);glow(188,150,32,'#ffab3d99','#e5743400');
    // Pont de pierre.
    for(let x=250;x<424;x++){
      const t=(x-250)/174,y=193-Math.sin(t*Math.PI)*14;
      const h=13+Math.pow(Math.cos(t*Math.PI*3),4)*29;
      box(x,y,1,h,ink);box(x,y,1,h-4,'#453654');box(x,y,1,3,'#bb6f64');
      if(x%6<3)box(x,y-4,2,4,slate);
      if(x%10===0)box(x,y+6,5,2,'#785064');
    }
    bank(96,155,203,'#1c323e');bank(480,173,104,'#172841');
    poly('#9c5850',178,155,195,155,212,176,262,184,274,201,246,198,214,199,179,220,233,264,95,264,158,208,186,184);
    for(let i=0;i<390;i++){
      const x=R()*275,y=161+R()*100;
      box(x,y,2+R()*4,2,R()<.6?'#ffd38b35':'#17182b50');
    }
    function house(x,y,w,hue){
      const a=x-w/2,h=w*.53,y0=y-h;
      box(a-2,y0,w+4,h+3,ink);box(a,y0,w,h,'#744050');box(x,y0,w*.5,h,'#b4654d');
      box(a,y0+3,w,3,'#291d34');box(x-3,y0+5,6,h-4,'#331e2c');
      for(let j of [-.32,.22])windowLight(x+w*j,y-h*.58,4,6);
      box(x+w*.22,y0-w*.41,6,w*.34,ink);box(x+w*.22,y0-w*.41,5,4,rose);
      smoke.push([x+w*.22,y0-w*.41]);
      for(let i=0;i<w*.37;i++){
        const width=w*.27+i*.91,yy=y0-w*.37+i;
        box(x-width-2,yy,width*2+4,2,ink);
        box(x-width,yy,width*2,1,i%4===0?'#532a40':hue);
        box(x-width,yy,width*.75,1,'#24173077');
        if(i%4===1)box(x,yy,width,1,'#ffc48066');
      }
      box(a-2,y0+1,w+4,2,ink);
      poly(ink,x-w*.26,y0+4,x,y0-w*.33,x+w*.25,y0+4);
      windowLight(x-2,y0-4,4,5);
    }
    if(village?.maxLevel>=3||village?.prestige){
      const tier=Math.min(3,Math.floor(village.maxLevel/3)+(village.prestige?1:0));
      for(const x of [165,212]){
        const y=159-tier*6;
        box(x-10,y,20,182-y,ink);box(x-8,y+2,16,178-y,'#697498');
        for(let i=0;i<3;i++)box(x-9+i*7,y-4,5,7,'#9b95aa');
        box(x-2,y+7,4,9,ink);windowLight(x-1,y+8,2,5);
        if(tier>1)flags.push([x,y-8]);
      }
    }
    // Le premier plan se développe avec les quartiers réellement construits.
    for(const a of [[72,166,35],[120,170,34],[247,175,35],[404,199,45],[449,189,37]])house(...a,R()>.34?'#ad4939':'#386279');
    // Pilotis sur la rive et quai devant la trésorerie.
    for(let x=296;x<=379;x+=6){
      const h=x<340?20:52;
      if(x%12===8)box(x,185,4,h+5,ink);
      box(x,183,6,h,'#503747');box(x,183,5,h-2,'#9b6155');
    }
    const sites=new Map();
    for(const [k,x,y,size,color] of plots){
      const lv=k==='vault'?Number(!!village?.vault.built):k==='gesture'?(village?.gesture?.built?1+village.gesture.impact+village.gesture.width+village.gesture.tempo:0):village?.levels[k]||0;
      if(!lv){disk(x,y,size*.48,'#252d39',.32);box(x-9,y-4,18,2,'#787066');continue}
      const tier=Math.min(3,1+Math.floor((lv-1)/6));
      const w=size+(tier-1)*7;
      const under=sheet(w+12,w+6);
      under.getContext('2d').drawImage(bg,-x+Math.floor(under.width/2),-y+w+3);
      sites.set(k,{x,y,w,under});
      house(x,y,w,color);
      if(tier>=2){box(x-2,y-size*.88-5,3,11,'#211934');flags.push([x,y-size*.88-8])}
      if(tier>=3){glow(x,y-size*.34,18,'#ffb95a88','#ff934900')}
    }
    for(let x of [165,210,282,336,392]){
      const y=x<240?170:x===336?178:187;
      box(x,y-14,2,16,ink);box(x-2,y-14,6,6,'#fa852d');box(x-1,y-13,4,4,'#ffeb91');
      fires.push([x,y-12]);glow(x,y-12,18,'#ff912db0','#ff802700');
    }
    for(let i=0;i<54;i++){
      const x=i<26?R()*65:397+R()*100;
      pine(x,210+R()*84,41+R()*117,'#0e1a34','#182e46');
    }
    for(let x of [12,45,468,483])pine(x,275,138+R()*90,'#0b1429','#152642');
    for(let i=0;i<28;i++)pine(R()*480,280,18+R()*34,'#0c182d','#11213a');
    // Le ciel et les reliefs sont indépendants. Les maisons restent en cache.
    const a=brush(canvas),c=a.c,nightSky=sheet(480,160),daySky=sheet(480,160);
    const nightBrush=brush(nightSky,873);
    nightBrush.grad(0,160,['#0d1537','#283768','#72537e']);
    for(let i=0;i<130;i++)nightBrush.box(nightBrush.rand()*480,nightBrush.rand()*105,1+i%2,1,'#e6f4ffcc');
    brush(daySky).grad(0,160,['#3679be','#84cde6','#ffdfa0']);
    const {sin,cos,PI}=Math,turn=PI*2;
    const built=k=>k==='gesture'||k==='vault'?village?.[k]?.built:village?.levels?.[k];
    const lamps=lights.filter(([x,y])=>x>69&&x<408&&!(x<165&&y<166&&y>135)).map(([x,y])=>[x,y,6+R()*5]);
    const lantern=sheet(24,24);
    brush(lantern).glow(12,12,12,'#ffc759b0','#ff8d2900');
    // Les trajets suivent la route et les marches du pont, avec arrêt aux deux extrémités.
    function walk(t,points,seconds,pause){
      const clock=t%(2*(seconds+pause)),out=clock<seconds+pause;
      const p=out?clock:clock-seconds-pause;
      const u=(out?1:-1)*Math.min(1,p/seconds)+(out?0:1);
      const f=u*(points.length-1),i=Math.min(points.length-2,Math.floor(f));
      const [x,y]=points[i],[X,Y]=points[i+1];
      return [x+(X-x)*(f-i),y+(Y-y)*(f-i),(out?1:-1)*Math.sign(X-x||1),p<seconds];
    }
    function person(x,y,d,step,color,role,action=0){
      const champion=role==='watch'||role==='iron'||role==='ash';
      const bob=Math.abs(step)>.72?1:0;
      c.save();c.translate(Math.round(x),Math.round(y));c.scale(d,1);
      if(champion){
        c.scale(1.22,1.22);
        a.poly('#902e48',-2,-10,-9,-1,-1,-3,2,-9);
        a.poly(color,-2,-10,-7,-3,-1,-5);
      }
      a.disk(0,1,5,'#0c102677',.34);
      for(const foot of [-1,1])a.box(foot*(1.4+step),-3,2,4,ink);
      c.translate(0,-bob);
      a.box(-4,-9,8,7,ink);a.box(-3,-8,6,5,color);a.box(1,-8,2,5,'#ffefac60');
      a.box(-3,-14,7,6,ink);a.box(-2,-13,6,5,'#dc875a');a.box(0,-12,4,4,'#ffce87');a.box(2,-11,1,1,ink);
      const helm=champion||role==='guard'||role==='sword'||role==='spear';
      a.box(-4,-15,8,4,helm?'#7ea3bc':'#643745');a.box(-3,-15,5,1,helm?'#d2ebef':'#db8053');
      a.box(-3,-12,8,1,helm?'#324161':ink);
      if(helm)a.box(-3,-17,4,2,color);
      if(champion){
        a.box(-3,-13,7,1,'#ffde81');
        if(role==='iron'){a.disk(-3,-5,4,'#ffe297');a.disk(-3,-5,3,color)}
        if(role==='watch'){a.box(4,-14,2,9,'#e1faff');a.box(3,-7,4,1,'#ffca62')}
        if(role==='ash'){a.box(5,-16,1,16,'#f5a665');a.glow(5,-16,7,'#ff8745','#fc434300');a.disk(5,-16,2,'#ffda79')}
      }
      if(role==='guard'||role==='spear'){a.box(5,-17,1,18,'#c38958');a.poly('#fef2c6',3,-16,5,-21,7,-16);a.box(-4,-7,4,5,'#506287')}
      if(role==='baker'){
        a.box(-3,-16,7,4,'#fff5dc');a.box(-4,-17,9,3,'#fffbef');
        a.box(1,-8,8,5,'#8e4d32');a.disk(5,-9,4,'#f5b054',.6);a.box(4,-11,2,2,'#fff1c8');
      }
      if(role==='fisher'){a.box(-5,-13,11,2,'#ffcb6e');a.box(-2,-16,6,3,'#ba8144')}
      if(role==='load'){a.box(2,-9,7,7,ink);a.box(3,-8,5,5,'#d58b47');a.box(5,-8,1,5,'#834330')}
      if(role==='mage'){a.poly('#9d72d8',-5,-12,0,-22,5,-12);a.box(-5,-13,11,2,'#eabb77')}
      if(role==='sword'||role==='smith'){
        c.save();c.translate(3,-6);c.rotate(action*1.65-.22);
        a.box(-1,-10,2,11,'#ffdea2');
        if(role==='smith')a.box(-4,-11,8,4,'#96a4b7');else a.box(-2,-3,5,1,'#a35839');
        c.restore();
      }
      a.box(2,-7+step,2,2,'#ffcb87');c.restore();
    }
    const road=[[89,233],[129,222],[161,213],[183,193],[186,157]];
    const bridge=[[198,183],[240,190],[278,186],[315,179],[350,178],[385,185],[420,195]];
    const yard=[[143,207],[161,208],[174,191],[195,189],[225,186],[246,178]];
    const approach=built('gesture')?bridge.slice(0,3).concat([[300,192]]):bridge;
    const crossing=built('gesture')?[[341,180],[376,182],[385,198],[409,205]]:bridge;
    // Étal couvert à côté de la place.
    for(const x of [115,137])box(x,209,2,15,ink);
    box(113,216,28,8,ink);box(114,217,26,5,'#a66641');
    for(let i=0;i<6;i++){
      const tint=i%2?'#f7d893':'#c24644';
      box(112+5*i,202,5,8,tint);disk(114+5*i,210,2.6,tint);
      box(116+i*4,215,3,3,i%2?'#e98b46':'#90ba57');
    }
    // Un chantier utilise uniquement le rectangle de terrain caché par la maison.
    function scaffold(x,y,w,h,age){
      const timber='#ae6d3e',edge='#ffd082',dark='#462a32';
      const left=x-w/2,right=x+w/2;
      for(const post of [left,right]){
        a.box(post-1,y-h,4,h+2,dark);a.box(post,y-h,2,h,timber);
        a.box(post,y-h,1,h,edge);
      }
      for(let j=1;j<=3;j++){
        const py=y-Math.round(h*j/4);
        a.box(left-3,py,w+7,4,dark);a.box(left-3,py,w+7,1,edge);
        a.box(left-3,py+1,w+7,1,timber);
      }
      // Poulie et charge de madriers.
      a.box(right-14,y-h,22,3,dark);a.box(right-14,y-h,22,1,edge);
      const lift=(1-cos(age*2))*.5*(h-13);
      a.disk(right-9,y-h+1,3,dark);a.disk(right-9,y-h+1,1.5,edge);
      a.box(right-9,y-h+3,1,h-10-lift,edge);
      for(let i=0;i<3;i++){
        a.box(right-16,y-lift-9+3*i,15,3,dark);
        a.box(right-15,y-lift-9+3*i,14,2,i===1?timber:edge);
      }
      const hit=Math.max(0,cos(age*6))**4;
      person(left+4,y-Math.round(h/4),1,0,'#e69035','smith',hit);
      for(let i=0;i<4;i++){
        const q=(age*6/turn+i*.04)%1;
        if(q<.32)a.box(left+14+sin(i*4)*q*23,y-h/4-5-26*q+65*q*q,2,2,'#ffec99');
      }
    }
    function homecoming(age,won,people){
      // La troupe remonte la route du pont. La bannière franchit la porte en premier.
      for(let i=0;i<5;i++){
        const q=(age-i*.72)/7;
        if(q<0||q>1)continue;
        const x=296-109*Math.min(1,q*1.35);
        const y=187+sin(q*PI)*5-30*clamp((q-.72)/.28,0,1);
        people.push([x,y,-1,sin(age*11+i),won?'#f4af40':'#8195bb',i===0&&!won?'load':'guard']);
        if(!i&&won){
          a.box(x-5,y-32,1,29,'#ffe1a0');
          for(let j=0;j<16;j++){
            const top=y-32+sin(age*6-j*.45)*j*.12;
            a.box(x-4+j,top,1,j<12?10:7,'#c5364b');a.box(x-4+j,top,1,1,'#ffcf6e');
          }
          a.box(x+1,y-29,3,4,'#ffe391');
        }
      }
      if(won){
        for(let i=0;i<58;i++){
          const q=(age-i*.085)/3.1;
          if(q<0||q>1)continue;
          const x=185+sin(37*i)*(22+64*q)+sin(q*14+i)*5;
          const y=150-270*q*(1-q)+36*q;
          a.box(x,y,1+Math.abs(sin(age*7+i))*2,2,['#ffdb67','#76ffdb','#ff8499'][i%3]);
        }
      }else{
        scaffold(187,157,31,34,age);
        const x=173-26*clamp((age-5)*.8,0,1);
        people.push([x,174,1,sin(age*9),'#bc6b40','load']);
      }
    }
    // Végétation précalculée, superposée en fondu au changement de saison.
    const scenery=seasonNames.map((name,index)=>{
      const layer=sheet(480,264),b=brush(layer,719),random=b.rand;
      if(index===3){
        // Seulement les arêtes dégagées du donjon et du rempart.
        for(const [x,y,w] of [[188,63,29],[225,85,24],[146,98,22],[262,118,22],[152,115,22],[223,112,22]]){
          b.box(x-w/2-2,y-2,w+4,2,'#d3ebff');
          for(let j=0;j<w;j+=6)b.box(x-w/2+j,y,2,2,'#a8c5ed');
        }
      }
      const palette=[['#914564','#eb8498','#ffccc0'],['#195153','#359466','#abd268'],
        ['#932f30','#df6536','#ffbc45'],['#354674','#95b6d2','#e1f4ff']][index];
      for(const [x,y,h] of [[30,179,49],[98,150,29],[276,171,29],[390,161,39],[457,197,47],[42,246,33],[121,258,26],[412,261,21]]){
        b.box(x-2,y-h,5,h,ink);b.box(x+1,y-h,1,h,'#88504b');
        for(let j=0;j<15;j++){
          const dx=Math.round((random()-.5)*h*.83),dy=Math.round(random()*h*.44);
          const cx=x+dx,cy=y-h+dy+Math.abs(dx)*.34,r=Math.round(h*(.11+random()*.13));
          b.disk(cx,cy,r,palette[0],.83);
          b.disk(cx+1,cy-2,r*.89,palette[1],.78);
          for(let k=0;k<6;k++)b.box(cx-r*.6+random()*r*1.25,cy-r*.72+random()*r*.55-1,2+random()*3,2,palette[2]);
        }
      }
      for(let j=0;j<75;j++){
        const x=52+random()*225,y=239+random()*22;
        if(x>107&&x<220)continue;
        b.box(x,y,2,2,palette[1]);b.box(x+1,y-2,2,2,palette[2]);
      }
      if(index===3){
        for(const [x,y,w] of [[120,170,34],[247,175,35]]){
          const top=y-.9*w;
          for(let j=0;j<w*.34;j++){
            const r=w*.27+j*.91;
            for(const sign of [-1,1])b.box(x+sign*r-2,top+j-1,4,2,'#deefff');
          }
          b.box(x-w*.27,top-1,w*.54,2,'#fafaff');
        }
      }
      return layer;
    });
    function weather(t,index,alpha){
      if(alpha<=0)return;
      c.globalAlpha=alpha;
      if(index===1){
        for(let i=0;i<8;i++){
          const x=74+i*29+sin(t*.9+i)*16,y=226+sin(i*4+t*1.5)*15;
          const wing=1+Math.abs(sin(14*t+i))*2;
          a.disk(x-wing,y,wing,i%2?'#ffbd50':'#a0eaff',.65);
          a.disk(x+wing,y,wing,i%2?'#ffbd50':'#a0eaff',.65);
        }
      }else{
        const snow=index===3;
        for(let i=0;i<(snow?99:36);i++){
          const y=(i*67+t*(12+i%9))%272-4;
          const x=(i*139+sin(t*1.4+i)*7+y*(snow?.17:.51))%480;
          a.box(x,y,snow?1+i%2:2+sin(t*5+i),snow?1+i%2:2,snow?'#eff6ffcc':index?'#ffad41df':'#ffcdd9dd');
        }
      }
      c.globalAlpha=1;
    }
    function festivities(t,night){
      const slot=Math.floor(t/24),p=t%24;
      if(p>14)return '';
      const pick=rng(festivalSeed+Math.imul(slot,32452843));
      // L'ordre varie entre les promenades. Aucun tirage de combat n'est consommé.
      pick();
      const kind=Math.floor(pick()*3);
      c.globalAlpha=clamp(Math.min(p,14-p),0,1);
      if(kind===0){
        // Des lanternes de papier quittent la place.
        for(let i=0;i<12;i++){
          const u=p-i*.46;
          if(u<0)continue;
          const x=161+i*7+u*5+sin(u+i)*6,y=183-u*16;
          c.drawImage(lantern,x-12,y-12);
          a.box(x-3,y-4,7,8,'#ce5440');a.box(x-2,y-3,5,6,'#ffd676');a.box(x-1,y+4,3,2,ink);
        }
      }else if(kind===1){
        // Une caravane de barques traverse le lac derrière le pont.
        for(let i=0;i<3;i++){
          const x=276+p*8-i*22,y=150+i*5+sin(t*2+i);
          if(x<278||x>377)continue;
          a.box(x-12,y+4,13,1,'#ffe9b577');
          a.poly(ink,x-10,y,x+10,y,x+6,y+4,x-6,y+4);
          a.box(x,y-17,1,18,ink);a.poly(i===1?'#e26e42':'#ffe6b1',x+2,y-16,x+9,y-2,x+2,y-2);
        }
      }else{
        for(let i=0;i<3;i++){
          const x=405-23*p+i*39,y=61+i*14+sin(t+i)*4;
          a.disk(x,y,9,ink,1.18);a.disk(x,y,8,i===1?'#3981a9':'#d35352',1.15);
          a.disk(x,y,3,'#ffcb71',3);a.box(x-3,y+10,1,4,ink);a.box(x+3,y+10,1,4,ink);
          a.box(x-3,y+14,7,4,'#653439');
          if(night)c.drawImage(lantern,x-12,y-3);
        }
      }
      c.globalAlpha=1;
      return ['Lâcher de lanternes','Voiliers sur le lac','Montgolfières'][kind];
    }
    return (t,event=null,quiet=false)=>{
      const season=Math.floor(t/120)%4,next=(season+1)%4;
      const blend=clamp((t%120-114)/6,0,1);
      const site=sites.get(event?.site);
      const age=event?.age||0;
      const raising=site&&event.kind==='build'&&age<5;
      const phase=t*turn/120,night=clamp(sin(phase)*1.6,0,1),day=clamp(-sin(phase)*1.6,0,1);
      c.drawImage(sky,0,0);
      if(night||day){c.globalAlpha=night||day;c.drawImage(night?nightSky:daySky,0,0);c.globalAlpha=1}
      const sunX=300+55*cos(phase),sunY=77+49*sin(phase);
      c.globalAlpha=1-night;
      a.glow(sunX,sunY,60,'#ffcc7c77','#ff997700');a.disk(sunX,sunY,27,'#fff0b5');
      c.globalAlpha=1;
      if(night){
        const x=296-72*cos(phase),y=125-85*sin(phase);
        c.globalAlpha=night;a.glow(x,y,40,'#b1e2ff66','#9dbdff00');a.disk(x,y,15,'#e3f7ff');
        a.disk(x+4,y-4,12,'#879acd');c.globalAlpha=1;
      }
      for(let i=0;i<7;i++){
        const x=(t*(2+i%3)+i*91)%620-100,y=15+i*11;
        for(let j=0;j<4;j++)a.box(x+j*7,y+j*2,36+j*7,2,day>.4?'#fff5ce80':'#eda5c334');
      }
      c.drawImage(bg,0,0);
      if(raising){
        const {x,y,w,under}=site;
        const height=Math.ceil((w+3)*(1-age/5));
        c.drawImage(under,0,0,under.width,height,x-Math.floor(under.width/2),y-w-3,under.width,height);
      }
      c.globalAlpha=1-blend;c.drawImage(scenery[season],0,0);
      if(blend){c.globalAlpha=blend;c.drawImage(scenery[next],0,0)}
      c.globalAlpha=1;
      if(night)a.box(0,0,480,264,'rgba(9,19,64,'+night*.44+')');

      c.globalAlpha=.25+.7*night;
      for(const [x,y,r] of lamps){
        if(raising&&Math.abs(x-site.x)<site.w/2&&y>site.y-site.w&&y<site.y)continue;
        c.drawImage(lantern,x-r,y-r,2*r,2*r);
      }
      c.globalAlpha=1;
      // Relève des gardes, livraison des vivres et promeneurs.
      const people=[];
      // Le marché ferme ses volets le soir, les poules rejoignent le perchoir.
      const rest=clamp((sin(phase)-.42)*3,0,1);
      const shutter=Math.floor(rest*11);
      for(let i=0;i<shutter;i++)a.box(115,210+i,24,1,i%3?'#7b4840':'#402735');
      if(shutter)a.box(115,209+shutter,24,1,'#d7a268');
      if(site&&age<6){
        c.globalAlpha=clamp((6-age)*2,0,1);
        scaffold(site.x,site.y,site.w,site.w,age);
        c.globalAlpha=1;
      }
      const returning=event?.kind==='win'||event?.kind==='loss';
      const open=k=>built(k)&&event?.site!==k;
      if(returning){
        homecoming(age,event.kind==='win',people);
        people.push([174,193,1,0,'#4699c5','guard'],[201,193,-1,0,'#4699c5','guard']);
      }
      function route(path,time,duration,wait,color,role){
        const [x,y,d,moving]=walk(time,path,duration,wait);
        people.push([x,y,d,moving?sin(time*10):0,color,role]);
      }
      const hero=village?.equippedHero;
      if(hero&&village.maxLevel>=2&&village.collection?.heroes?.[hero]){
        route(returning?[[148,211],[157,212],[171,210]]:[[187,157],[192,181],[183,201],[165,217],[198,224]],t+1,10,3,
          {watch:'#5e99e9',iron:'#51cbba',ash:'#f26041'}[hero],hero);
      }
      if(!returning){
        route(road,t+3,10,1.8,'#da6247','load');
        route(approach,t+6,built('gesture')?9:17,1.6,'#4699c5','guard');
      }
      const [mx,my,md,shopping]=walk(t+1,[[138,226],[157,219],[177,209],[194,193]],6,2.8);
      if(rest<1)people.push([mx+(187-mx)*rest,my+(156-my)*rest,md,shopping||rest?sin(t*10):0,'#d789bf','villager']);
      if(!returning)route(yard,t+2,11,2,'#62b39b','villager');
      if(!returning&&open('pike'))for(let i=0;i<2;i++)route(crossing,t+12+i*1.15,built('gesture')?8:17,1.6,'#ed795b','spear');
      if(open('ward'))route([[420,238],[392,222],[402,203],[423,195]],t,7,2,'#9578c9','guard');
      if(open('vault'))route([[351,230],[379,229],[383,203],[380,186],[352,180]],t+5,9,2,'#ffd663','load');
      if(rest<1&&!returning&&event?.site!=='pike'){
        const [bx,by,bd,busy]=walk(t+4,[[121,172],[149,180],[165,199],[148,218],[136,226]],9,4);
        people.push([bx+(121-bx)*rest,by+(172-by)*rest,bd,busy?sin(t*9):0,'#ede1bd','baker']);
      }
      // Le pêcheur lance sa ligne depuis le quai puis remonte sa prise.
      if(!returning&&event?.site!=='vault'){
        const cast=t%10,tip=clamp((cast-7)*.8,0,1)*clamp(10-cast,0,1);
        const x=334+tip*9,y=249-tip*23;
        people.push([349,236,-1,0,'#52b9a2','fisher']);
        c.beginPath();c.moveTo(346,229);c.lineTo(333+tip*8,217-tip*8);
        c.strokeStyle='#e2b279';c.lineWidth=1.5;c.stroke();
        c.lineTo(x,y);c.strokeStyle='#ffedbd';c.lineWidth=.6;c.stroke();
        a.box(x-1,y-1,3,3,'#ff6850');
        if(tip>.12){a.disk(x,y+3,2,'#97e6ff',1.6);a.box(x-2,y+5,4,2,'#5d9bb4')}
      }
      // Mannequin d'entraînement et lanceur de flèches.
      const strike=Math.max(0,cos(t*4))**5;
      a.box(218,201,2,14,'#5e372b');a.box(213+strike*2,200,9,10,'#b0783c');
      a.box(214+strike*2,201,9,2,'#ffda80');a.box(211,205,15,2,'#865030');
      people.push([205,215,1,0,'#52b2ce','sword',strike]);
      if(open('bow')){
        const u=(t%3)/3;
        people.push([105,186,-1,0,'#87c454','archer']);
        a.disk(75,177,6,'#ffe7b0');a.disk(75,177,4,'#a44b41');a.disk(75,177,2,'#ffdf95');
        a.box(96,174,1,10,'#ffda88');a.box(94-19*clamp((u-.35)*4,0,1),177,7,1,'#fbead6');
      }
      if(open('bomb')){
        people.push([246,235,1,0,'#ed8e44','smith',strike]);
        a.box(255,226,11,4,'#718196');a.box(258,229,5,5,ink);
        const u=(t*4/turn)%1;
        if(u<.36)for(let i=0;i<6;i++)a.box(257+sin(i*8)*u*30,226-u*(32+i*5)+u*u*90,2,2,'#ffd869');
      }
      if(open('gesture')){
        people.push([303,194,1,0,'#aa77ee','mage']);
        for(let i=0;i<3;i++){
          const x=319+sin(t*2+i*turn/3)*14,y=154+cos(t*2+i*turn/3)*5;
          a.glow(x,y,8,'#ac78ff','#853eff00');a.disk(x,y,1.6,'#fff3ff');
        }
      }
      people.sort((x,y)=>x[1]-y[1]);
      for(const p of people){
        person(...p);
        if(night&&(p[5]==='guard'||p[5]==='villager')){
          const x=p[0]+p[2]*5,y=p[1]-5+p[3];
          c.globalAlpha=night;
          c.drawImage(lantern,x-12,y-12);
          a.box(x-1,y-2,3,4,'#fff192');c.globalAlpha=1;
        }
      }
      // Au bord de l'eau, les poules picorent et se suivent.
      for(let i=0;i<3;i++){
        const [px,py,d,moving]=walk(t+i*.8,[[155,236],[173,223],[192,229],[222,236]],8,2);
        const x=px+(99+8*i-px)*rest,y=py+(235-py)*rest;
        if(rest===1){
          a.disk(x,y,4,i?'#f8cb77':'#fff3d4',.55);a.box(x+1,y-3,3,2,'#ffe2a6');continue;
        }
        const h=moving?sin(t*14+i):2+sin(t*5);
        a.disk(x,y+1,4,'#18112d66',.45);a.box(x-3,y-4,6,4,i?'#f8cb77':'#fff3d4');
        a.box(x+d*3-1,y-6+h,3,3,'#fff3d4');a.box(x+d*3,y-7+h,2,1,'#ff6752');
      }
      // Un chat fait halte près des volailles avant de repartir vers le quai.
      const [cx,cy,dir,running]=walk(t+4,[[196,244],[233,244],[276,238],[292,226]],7,3);
      c.save();c.translate(Math.round(cx),Math.round(cy));c.scale(dir,1);
      const paw=running?Math.round(sin(t*16)):0;
      a.box(-4,-5,9,4,'#e58644');a.box(1,-8,5,6,'#ef9953');
      a.box(1,-10,1,3,'#ea8147');a.box(4,-10,1,3,'#ea8147');a.box(4,-7,1,1,ink);
      a.box(-4+paw,-2,2,3,ink);a.box(2-paw,-2,2,3,ink);
      for(let i=0;i<6;i++)a.box(-4-i*.6+sin(t*3+i*.3),-5-i,2,2,i>3?'#fff0c8':'#da7543');
      c.restore();
      if(night)for(let i=0;i<18;i++){
        const x=80+i*20+sin(t+i)*6,y=156+(i*37)%95+sin(t*.7+i)*6;
        c.globalAlpha=night*(.5+.5*sin(t*2+i));a.box(x,y,2,2,'#f5ff9b');
      }
      c.globalAlpha=1;
      for(const [x,y] of flags)for(let i=0;i<21;i++){
        const m=y+Math.sin(t*4-i*.38)*i*.12;
        a.box(x-i,m,1,i>14?6:9,'#e3493f');a.box(x-i,m,1,1,'#ffb164');
      }
      for(const [x,y] of fires)a.glow(x,y,9+3*Math.sin(t*5+x),'#ffed8b88','#ff934900');
      for(const [x,y] of smoke)for(let i=0;i<4;i++){
        if(raising&&Math.abs(x-site.x)<site.w/2&&Math.abs(y-site.y)<site.w+4)continue;
        const q=(t*.37+x+i*.25)%1;
        c.globalAlpha=(1-q)*.3;
        a.disk(x+2+q*7,y-q*18,1+q*3,'#ffdfc5');
      }
      c.globalAlpha=1;
      for(let j=0;j<5;j++){
        const x=490-(t*12+j*12)%540,y=44+Math.sin(t*.8+j)*6+j*2,h=Math.sin(t*5+j)*2;
        a.poly('#45244c',x-4,y-h,x,y,x+4,y-h,x,y+2);
      }
      for(let i=0;i<27;i++){
        const x=303+(i*73+sin(t+i)*4)%72,y=202+i*13%52;
        if(y>239||x<331&&y>209)a.box(x,y,2+sin(i+t*2)*2,1,night>.5?'#b8e4faaa':'#ffd08fa0');
      }
      for(let i=0;i<15;i++){
        const x=284+(i*47+sin(t+i)*6)%87;
        a.box(x,144+i*11%21,4+sin(i+t*2)*4,1,night>.5?'#b2dcff80':'#ffedb090');
      }
      weather(t,season,1-blend);weather(t,next,blend);
      const happening=quiet||event?'':festivities(t,night);
      return seasonNames[season]+(happening?' · '+happening:'');
    };
  }

  function landscape(b){
    const H=b.height,GATE=b.gate;
    const bg=sheet(W,H),{box,grad,disk,poly,pine,glow,rand:R,c}=brush(bg,b.n*72);
    const {rows,branches,throat}=b.map, lights=[];
    const theme=b.map.biome??(b.n-1)%3;
    const biomes=[
      {floor:['#696887','#727392','#686982','#7c7893'],edge:'#355555',sky:['#121e38','#20314e','#182b49','#121d33'],plant:'#1c424b',prop:'pine'},
      {floor:['#8d777f','#806974','#856e79','#9d8382'],edge:'#544058',sky:['#221c35','#38263e','#2a293f','#19192c'],plant:'#553b53',prop:'pine'},
      {floor:['#537286','#5a7b8e','#5b7994','#648595'],edge:'#274959',sky:['#121e38','#20314e','#182b49','#121d33'],plant:'#233657',prop:'pine'},
      {floor:['#7a8084','#8d9190','#6d7980','#949a9b'],edge:'#455761',sky:['#202b39','#4c5a68','#2d4352','#1b2935'],plant:'#3b5660',prop:'mist'},
      {floor:['#976a55','#a87c60','#89604e','#b48767'],edge:'#794e41',sky:['#34212a','#533131','#39242e','#251c29'],plant:'#775043',prop:'dead'},
      {floor:['#54736f','#66857d','#49615f','#78958a'],edge:'#304e4d',sky:['#102c35','#204b4d','#1b393f','#11252d'],plant:'#305e50',prop:'reeds'},
      {floor:['#76615e','#876d65','#675251','#967a6e'],edge:'#684137',sky:['#241d26','#4a3030','#352329','#211a26'],plant:'#53362f',prop:'ember'},
      {floor:['#777d71','#8d9180','#686d67','#a0a18a'],edge:'#4c504e',sky:['#1c222b','#343c42','#252d36','#182129'],plant:'#47564c',prop:'grave'},
      {floor:['#93877a','#a69b83','#82776f','#b4a78b'],edge:'#5a514f',sky:['#272331','#423947','#302b3a','#211f2d'],plant:'#59514b',prop:'ruin'},
      {floor:['#50516a','#676378','#44485e','#746b82'],edge:'#362f4d',sky:['#131329','#30253e','#1c1932','#121326'],plant:'#463451',prop:'crystal'},
      {floor:['#8ca5b1','#a5bbc4','#748f9f','#b9ced2'],edge:'#506e82',sky:['#182b42','#3e5972','#2b465e','#172a3d'],plant:'#6a91a1',prop:'snow'},
      {floor:['#887d70','#9d907d','#766d63','#aca089'],edge:'#564c49',sky:['#211e2c','#42353b','#302b32','#211d2a'],plant:'#615248',prop:'ruin'}
    ];
    const {floor,edge,sky,plant,prop}=biomes[theme]||biomes[0];
    const inside=(x,y,r=0)=>rows[clamp(y|0,0,H)].some(i=>x>=i.l-r&&x<=i.h+r);
    grad(0,H,sky);
    // Rochers, ruisseaux, bosquets et vestiges.
    for(let i=0;i<1900;i++){
      const x=R()*400,y=R()*H;
      if(inside(x,y,13))continue;
      box(x,y,2+R()*11,1,R()>.4?'#4a7f944a':'#0a142d77');
    }
    function rock(x,y,r){
      disk(x,y+3,r,'#0e162a',.6);
      poly('#17213a',x-r,y,x-r*.6,y-r*.64,x+r*.55,y-r*.7,x+r,y,x+r*.4,y+r*.49,x-r*.6,y+r*.41);
      poly('#2e405b',x-r,y,x-r*.57,y-r*.65,x+r*.5,y-r*.7,x+r*.7,y-r*.2,x-r*.22,y+r*.08);
      box(x-r*.44,y-r*.66,r*.77,1,'#597187');
    }
    for(let i=0;i<430;i++){
      const x=R()*400,y=R()*H;
      if(!inside(x,y,17))rock(x,y,4+R()*16);
    }
    for(let y=0;y<H+40;y+=6)for(let i=0;i<6;i++){
      const x=R()*400,h=22+R()*52;
      if(inside(x,y,13)||inside(x,y-h*.5,13)||inside(x,y-h,8))continue;
      if(prop==='pine'||prop==='mist'||prop==='snow'){
        pine(x,y,h,'#101d2e',plant);
        if(prop==='snow')for(let j=0;j<4;j++)box(x-h*.12-j*h*.03,y-h*.74+j*h*.14,h*.24+j*h*.07,2,'#bcd5dd');
        if(prop==='mist'&&R()<.20)glow(x,y,36,'#9bafbb35','#8faac000');
      }else if(prop==='dead'||prop==='ember'){
        box(x-1,y-h*.7,3,h*.7,'#231d29');
        poly(plant,x-2,y-h*.35,x-h*.25,y-h*.7,x,y-h*.43,x+h*.19,y-h*.83,x+2,y-h*.30);
        if(prop==='ember'&&R()<.16)glow(x,y,23,'#f77c384d','#e84b1700');
      }else if(prop==='reeds'){
        for(let j=0;j<5;j++)box(x+j*2-4,y-h*.18-j%3*3,1,h*.18+j%3*3,plant);
        if(R()<.18)disk(x,y,8,'#315a5855',.5);
      }else if(prop==='grave'||prop==='ruin'){
        const size=prop==='grave'?7:12;
        box(x-size/2,y-h*.25,size,h*.25,'#232735');box(x-size/2+1,y-h*.25+2,size-3,h*.25-2,plant);
        box(x-size/2-2,y-h*.25-2,size+4,3,'#838078');
        if(prop==='grave'){box(x-1,y-h*.29-3,2,8,'#b1aa91');box(x-4,y-h*.29,8,2,'#b1aa91')}
        else if(R()<.3)glow(x,y,20,'#ffc47133','#ffb46f00');
      }else if(prop==='crystal'){
        poly('#28223c',x-8,y,x-5,y-h*.4,x+2,y-h*.6,x+8,y-h*.24,x+6,y);
        poly('#6b527d',x-5,y-1,x-3,y-h*.36,x+2,y-h*.55,x+2,y);
        if(R()<.2)glow(x,y-h*.2,22,'#ac78dc55','#9256ba00');
      }
    }
    for(let y=0;y<H;y++)for(const r of rows[y]){
      const w=r.h-r.l;
      box(r.l-12,y,w+24,1,'#0f1729');box(r.l-9,y,w+18,1,edge);
      box(r.l-7,y,w+14,1,'#202940');box(r.l-3,y,w+6,1,'#101829');
      box(r.l,y,w,1,floor[0]);
    }
    // Dalles irrégulières et ombres des murs, découpées sur le contour réel.
    for(let y=0;y<H;y+=9){
      for(let x=-(y%2)*10;x<W;){
        const w=Math.ceil(12+R()*14),color=floor[Math.floor(R()*4)];
        if(inside(x+w*.5,y,20))for(let j=y;j<y+9&&j<H;j++){
          for(let row of rows[j]){
            const a=Math.max(x,row.l),end=Math.min(x+w,row.h);
            if(end<=a)continue;
            box(a,j,end-a,1,j===y?'#494c683d':color);
            if(j===y+1)box(a,j,end-a,1,'#f3d9d618');
            if(a===x)box(a,j,1,1,'#292d4b28');
          }
        }
        x+=w;
      }
    }
    for(let i=0;i<2400;i++){
      const x=R()*400,y=R()*H;
      if(inside(x,y))box(x,y,1+R()*2,1,R()<.5?'#27274944':'#e0cec630');
    }
    for(let y=0;y<H;y++){
      for(const row of rows[y])for(let side of [-1,1]){
        const at=side<0?row.l:row.h;
        for(let i=0;i<15;i++)box(at-i*side,y,1.3,1,'rgba(9,12,39,'+(.56*(1-i/15)**2)+')');
        box(at+side*2,y,side*5,1,y%11===0?'#151d34':'#414961');
        box(at+side*6,y,side*2,1,y%11===0?'#22253b':'#758094');
        if(R()<.5)box(at+side*9,y,side*(3+R()*5),2,R()<.5?'#243e45':edge);
        if(R()<.13)box(at+side*8,y,side*4,2,'#759368');
        if(R()<.04)rock(at+side*(15+R()*5),y,3+R()*5);
      }
    }
    // Monolithe de schiste. Son emprise reprend le disque de collision.
    {
      const {x,y,r}=b.map.rock;
      c.save();c.translate(Math.round(x),y);c.scale(r/20,r/20);
      disk(2,5,23,'#0c102763',.92);disk(0,0,20,'#151931');
      poly('#232b47',-20,2,-16,-13,-6,-20,8,-19,18,-9,20,6,12,16,0,20,-13,15);
      poly('#39455e',-18,0,-13,-13,-4,-18,8,-16,16,-7,11,4,0,12,-9,9);
      poly('#627589',-16,-5,-9,-15,3,-18,13,-12,7,-6,-6,-3);
      poly('#475b77',-16,-5,-6,-3,-9,9,-18,0);
      poly('#819390',-14,-9,-8,-16,4,-18,-3,-14);
      poly('#1a233b',-5,13,4,3,7,-7,8,2,14,5,6,6);
      for(let j=0;j<20;j++){
        const a=j*.22,xx=15*Math.cos(a+2.6),yy=15*Math.sin(a+2.6);
        box(xx,yy,3,2,j%3?'#3c665d':'#80a16c');
      }
      box(-6,-8,2,6,'#a6efde');box(-4,-6,3,2,'#a6efde');box(-1,-10,2,5,'#a6efde');
      glow(-3,-6,13,'#61ffd84d','#59ffd400');c.restore();
    }
    // Petit pont matérialisant le goulot.
    for(let y=throat-21;y<=throat+21;y++){
      const row=rows[y][0];
      box(row.l,y,row.h-row.l,1,y%6===0?'#322639ab':'#b976454d');
      if(y%6===1)box(row.l,y,row.h-row.l,1,'#ffc07965');
      for(const x of [row.l-6,row.h+2])box(x,y,5,1,'#64505a');
    }
    function tower(x,y,banner=false){
      box(x-11,y-13,22,29,'#10152c');box(x-9,y-12,18,26,'#404564');
      for(let j=0;j<5;j++){
        box(x-9,y+j*5-9,18,1,'#242b48');box(x-6+j%2*8,y+j*5-8,1,4,'#272d47');
      }
      box(x-12,y-13,24,7,'#222744');box(x-11,y-13,22,4,'#767a96');
      for(let i=-1;i<=1;i++){box(x+i*8-3,y-17,6,6,'#535675');box(x+i*8-3,y-17,6,2,'#9795a8')}
      if(banner){
        box(x-5,y-7,10,16,'#16799a');poly('#16799a',x-5,y+9,x+5,y+9,x,y+14);
        poly('#ffe1a3',x,y-5,x+3,y,x,y+5,x-3,y);
      }
    }
    function torch(x,y){
      box(x-3,y-3,6,12,'#201929');box(x-4,y,8,3,'#b15b31');
      glow(x,y,56,'#ff9348b5','#ff703400');glow(x,y,23,'#ffd678c0','#ff802e00');
      lights.push([x,y]);
    }
    for(let y=52;y<throat-50;y+=98){
      for(const row of rows[y]){
        const xx=(y<100||rows[y].length>1)?[row.l-5,row.h+5]:[row.l-5];
        for(let x of xx)if(!lights.some(([a,h])=>h===y&&Math.abs(a-x)<25))torch(x,y);
      }
    }
    for(let y of [throat-23,throat+23]){
      const row=rows[y][0];
      for(const x of [row.l-6,row.h+6]){box(x-6,y-5,12,14,'#312637');box(x-5,y-6,10,4,'#c49171');torch(x,y)}
    }
    for(let x of [rows[GATE-74][0].l-6,rows[GATE-74][0].h+6])torch(x,GATE-74);
    grad(GATE+1,35,['#141d34','#0f1929']);
    for(let j=0;j<4;j++)for(let x=4-j%2*11;x<400;x+=23){
      box(x,GATE+2+j*9,22,8,j%2?'#383d5b':'#444a69');box(x,GATE+2+j*9,22,1,'#717a96');
      if(!j){box(x,GATE-7,13,9,'#343955');box(x,GATE-7,13,2,'#78839c')}
    }
    box(145,GATE,110,36,'#2c273d');
    for(let i=0;i<14;i++){box(145+i*8,GATE,6,36,'#674450');box(145+i*8,GATE,1,36,'#cb7752')}
    box(145,GATE+8,110,4,'#2f3445');box(145,GATE+24,110,4,'#2f3445');
    for(let x of [48,134,266,352]){tower(x,GATE+5,true);torch(x+Math.sign(200-x)*12,GATE-6)}
    glow(200,H,76,'#ffc25fb0','#ff873500');
    const vignette=c.createRadialGradient(200,H*.485,110,200,H*.485,Math.max(319,H*.63));
    vignette.addColorStop(0,'#090d2100');vignette.addColorStop(1,'#080c244f');box(0,0,W,H,vignette);
    return {bg,lights};
  }

  // Pions ronds vus du dessus : une bille commune, un couvre-chef distinct.
  // Les accessoires indiquent la classe, sans changer l'encombrement physique.
  const sprites=Object.create(null);
  function sprite(k,flash,step,attack=false){
    // Accès direct à 8 variantes, sans tableau ni chaîne recréés à chaque agent.
    const cache=sprites[k]||(sprites[k]=[]);
    const id=(flash?4:0)+(step?2:0)+(attack?1:0);
    if(cache[id])return cache[id];
    const sprite=sheet(40,40),{box,poly,disk,c}=brush(sprite);
    const foe=Object.hasOwn(Siege.bestiary,k),ink='#111426';
    const palette={
      blade:['#326e83','#91d7e2','#d5f6ef'],
      pike:['#394f84','#8db5ef','#d5e5fc'],
      bomb:['#854b32','#e2a565','#ffe1a3'],
      bow:['#355d44','#91bd83','#dbedbd'],
      ward:['#514772','#b6a7df','#e3daf5'],
      hero:['#896132','#e4ba65','#fff0ad'],
      mob:['#752d43','#c65d6c','#ffaaa2'],
      imp:['#873d32','#e28557','#ffce91'],
      brute:['#673043','#b16c77','#f1b3a5'],
      rage:['#6d2023','#db4530','#ffa244'],
      grave:['#144340','#339877','#9ff8af'],
      aegis:['#29334e','#5475a8','#a6ebfb'],
      fuse:['#311c31','#8f3434','#ffd45c'],
      herald:['#472449','#9850aa','#f1b6ff'],
      boss:['#53263d','#a94b65','#f5a56a']
    };
    const [dark,mid,light]=palette[k];
    c.translate(20,20);
    const lift=attack?-1:step*.35;
    // Ombre, contour circulaire et volume de la bille. Aucun corps humanoïde.
    disk(0,5,14,'#080d1966',.79);
    disk(0,0,14.4,ink);
    disk(0,0,12.9,dark);
    disk(0,-.8,11.4,mid);
    disk(-3,-4,6.1,light,.72);
    disk(-3,-3,5.1,mid,.75);
    disk(5,6,5.6,dark,.72);
    // Liseré supérieur fin, lisible même à très petite taille.
    c.beginPath();c.arc(0,0,11.4,3.55,5.3);c.strokeStyle=light;c.lineWidth=1.35;c.stroke();
    c.save();
    c.translate(0,lift);
    function roundHat(radius,base,top){
      disk(0,0,radius+1.4,ink);disk(0,0,radius,base);
      disk(-.7,-1.2,radius*.70,top);
    }
    function crest(x,y,fill){
      poly(ink,x-3,y+2,x,y-5,x+3,y+2);
      poly(fill,x-1.6,y+1,x,y-3,x+1.6,y+1);
    }
    if(k==='blade'){
      // Casque rond, fente horizontale claire et courte lame latérale.
      roundHat(8.5,'#718b9b','#d5e3e7');
      box(-5,-1,10,3,'#263b4d');box(-3,-1,6,1,'#e1faff');
      box(9,-12-(attack?3:0),3,13,ink);
      box(10,-12-(attack?3:0),1,12,'#e6f4f2');
      box(7,0-(attack?3:0),7,2,'#d7ad72');
    }else if(k==='pike'){
      // Casque à crête verticale et lance, silhouette immédiatement reconnaissable.
      roundHat(8.2,'#788cb9','#c5dcf4');
      box(-2,-9,4,16,ink);box(-1,-9,2,14,'#609de2');
      box(10,-14-(attack?2:0),2,28,'#302b32');box(10,-12-(attack?2:0),1,24,'#dbc19a');
      poly(ink,7,-13-(attack?2:0),11,-18-(attack?2:0),14,-13-(attack?2:0));
      poly('#e7f2ff',9,-13-(attack?2:0),11,-16-(attack?2:0),12,-13-(attack?2:0));
    }else if(k==='bomb'){
      // Chapeau conique vu du dessus, large bord et fiole d'ambre.
      roundHat(10.3,'#754a37','#b57a4a');
      poly(ink,-6,3,-4,-7,0,-12,5,-7,7,3,0,6);
      poly('#e3ab6b',-4,2,-3,-6,0,-10,3,-6,5,2,0,4);
      box(-5,3,10,2,'#563c36');
      disk(11,5-(attack?3:0),4.2,ink);disk(11,5-(attack?3:0),2.8,'#ffb74d');
      box(10,0-(attack?3:0),2,3,'#f8e6bf');
    }else if(k==='bow'){
      // Capuchon pointu et arbalète horizontale sur le bord avant.
      poly(ink,-9,5,-9,-3,0,-12,9,-3,9,5,0,8);
      poly('#64885b',-7,4,-7,-3,0,-9,7,-3,7,4,0,6);
      poly('#adc997',-5,-2,0,-7,5,-2,0,1);
      const y=-6-(attack?3:0);
      poly(ink,-13,y,-9,y-4,0,y,9,y-4,13,y,9,y+3,-9,y+3);
      poly('#d5b47b',-11,y,-9,y-2,0,y+1,9,y-2,11,y,9,y+1,-9,y+1);
      box(-1,y-5,3,12,'#eee0b5');
    }else if(k==='ward'){
      // Casque lourd à pans et grand écu en croissant.
      poly(ink,-8,-9,8,-9,10,-3,10,5,6,9,-6,9,-10,5,-10,-3);
      poly('#a6a7c7',-7,-7,7,-7,8,-2,8,4,5,7,-5,7,-8,4,-8,-2);
      box(-5,-3,10,3,'#4c4667');
      const y=attack?-2:0;
      poly(ink,-12,-6+y,-5,-9+y,2,-5+y,0,5+y,-5,11+y,-12,6+y,-15,0+y);
      poly('#8378c1',-11,-5+y,-5,-7+y,0,-4+y,-2,4+y,-5,9+y,-11,5+y,-13,0+y);
      box(-7,-5+y,2,11,'#e7dcb1');box(-11,-1+y,9,2,'#e7dcb1');
    }else if(k==='hero'){
      // Couronne dorée à trois pointes.
      roundHat(9.4,'#a98041','#f0d48a');
      for(const x of [-6,0,6])crest(x,-6-(attack?2:0),'#fff0ae');
      box(-7,-2,14,4,'#e3b45b');disk(0,0,2.2,'#9b3b56');
    }else if(k==='rage'){
      poly(ink,-12,1,-14,-13,-5,-7,0,-16,5,-7,14,-13,12,1,0,9);
      poly('#ff6627',-9,0,-11,-9,-4,-4,0,-12,4,-4,11,-9,9,0,0,5);
      box(-6,0,12,2,'#ffec75');
    }else if(k==='grave'){
      disk(0,-2,9,ink);disk(0,-3,7,'#ccffd5');box(-4,1,8,7,'#ccffd5');
      disk(-3,-3,2.4,ink);disk(3,-3,2.4,ink);
      box(-1,4,2,4,ink);box(9,-9,2,19,'#174439');disk(10,-11,3,'#8eff86');
    }else if(k==='aegis'){
      poly(ink,-11,-8,0,-12,11,-8,10,5,0,13,-10,5);
      poly('#91cfee',-9,-6,0,-10,9,-6,8,4,0,10,-8,4);
      poly('#334f84',0,-8,7,-5,6,3,0,8);
      box(-1,-6,2,12,'#fff0ba');
    }else if(k==='fuse'){
      disk(0,1,10,ink);disk(0,1,7,'#503446');box(-2,-12,4,5,ink);
      disk(3,-12,step?4:3,'#ffad38');disk(3,-12,2,'#ffffb3');
      box(-1,-4,2,6,'#ffe692');box(-1,4,2,2,'#ff9b50');
    }else if(k==='herald'){
      roundHat(9,'#52255c','#ba72d5');
      poly(ink,-8,-6,0,-15,8,-6,0,4);
      poly('#ffdd91',-5,-6,0,-12,5,-6,0,0);
      box(-5,2,10,2,'#ffecb3');
      box(8,-16,2,27,'#f1cc86');
      poly('#c96df2',10,-15,19,-15,16,-11,19,-7,10,-7);
    }else if(k==='imp'){
      // Deux oreilles triangulaires, accent cuivre.
      poly(ink,-10,-2,-14,-13,-4,-7,4,-7,14,-13,10,-2,7,6,-7,6);
      poly('#ec9365',-9,-3,-11,-10,-3,-5,3,-5,11,-10,9,-3,6,4,-6,4);
      disk(-3,1,1.8,'#fff0b0');disk(3,1,1.8,'#fff0b0');
    }else if(k==='mob'){
      roundHat(8.5,'#8e4053','#d3777d');
      poly(ink,-8,-4,-12,-10,-4,-7,4,-7,12,-10,8,-4);
      poly('#f4b69a',-8,-5,-10,-8,-5,-6,5,-6,10,-8,8,-5);
      box(-5,1,3,2,'#ffd9a1');box(2,1,3,2,'#ffd9a1');
    }else{
      // Brute et Colosse : casques ronds, cornes plus massives.
      roundHat(10.4,k==='boss'?'#6d354a':'#884a5d',k==='boss'?'#b7606d':'#ce9292');
      for(const m of [-1,1]){
        poly(ink,m*7,-3,m*14,-15,m*15,-4,m*10,3);
        poly('#e8b285',m*8,-3,m*13,-12,m*13,-4,m*10,1);
      }
      box(-5,1,3,3,'#ffcf83');box(2,1,3,3,'#ffcf83');
      if(k==='boss'){crest(0,-8,'#ffd28c');disk(0,5,2.5,'#ed6571')}
    }
    c.restore();
    if(flash){c.globalCompositeOperation='source-atop';box(-20,-20,40,40,'#fff9d399')}
    cache[id]=sprite;return sprite;
  }
  // Ajustement purement visuel, avec hystérésis : aucun agent n'est supprimé.
  function qualityController(){
    const scales=[2,1.5,1,.75];let tier=0,slow=0,fast=0;
    return {
      get tier(){return tier},get scale(){return scales[tier]},
      sample(ms){
        if(!Number.isFinite(ms)||ms<2||ms>250)return;
        if(ms>23){slow++;fast=0}
        else if(ms<17.5){fast++;slow=Math.max(0,slow-1)}
        else{slow=Math.max(0,slow-1);fast=0}
        if(slow>=24&&tier<scales.length-1){tier++;slow=fast=0}
        if(fast>=240&&tier>0){tier--;slow=fast=0}
      }
    };
  }
  function cameraFrame(width,height,H,focus=null){
    const scale=Math.min(width/W,height/(focus==null?H:Math.min(H,470)));
    const y=height>=H*scale?(height-H*scale)/2:clamp(height/2-focus*scale,height-H*scale,0);
    return {scale,x:(width-W*scale)/2,y,low:Math.floor(-y/scale)-64,high:Math.ceil((height-y)/scale)+64};
  }
  // Les instantanés sont triés par ligne entière. Marge pour les pieds et les effets du colosse.
  function visibleRange(snap,v){
    function lower(y){
      let lo=0,hi=snap.count;
      while(lo<hi){const mid=(lo+hi)>>1;if((snap.instances[mid*12+3]|0)<y)lo=mid+1;else hi=mid}
      return lo;
    }
    return [lower(v.low),lower(v.high+1)];
  }
  function battlefield(canvas,b,options={}){
    const H=b.height;
    const {bg,lights}=landscape(b),baseCtx=canvas.getContext('2d',{alpha:false});
    let ctx=baseCtx,gpu=null,gpuCanvas=null,overlay=null,overlayCtx=null,disposed=false;
    const parent=canvas.parentNode;
    function layer(){
      const c=document.createElement('canvas');
      Object.assign(c.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',display:'block'});
      c.setAttribute('aria-hidden','true');return c;
    }
    function releaseLayers(){
      gpuCanvas?.removeEventListener('webglcontextlost',lost);
      gpu?.dispose();gpu=null;gpuCanvas?.remove();overlay?.remove();
      gpuCanvas=overlay=overlayCtx=null;ctx=baseCtx;
    }
    function lost(){if(!disposed){releaseLayers();paint(1)}}
    if(options.renderer!=='canvas'&&parent&&typeof HordeGPU!=='undefined'){
      try{
        gpuCanvas=layer();gpu=HordeGPU.create(gpuCanvas,sprite,b.links.length);
        if(gpu){
          overlay=layer();overlayCtx=overlay.getContext('2d');
          parent.insertBefore(gpuCanvas,canvas.nextSibling);
          parent.insertBefore(overlay,gpuCanvas.nextSibling);
          gpuCanvas.addEventListener('webglcontextlost',lost);
        }else releaseLayers();
      }catch(error){releaseLayers()}
    }
    const marks=sheet(W,H),stains=brush(marks),fx=[],trail=[];
    const halo=sheet(56,56);brush(halo).glow(28,28,28,'#ffaf4699','#ffad4000');
    // Le fond est indépendant de la simulation. Les positions sont interpolées
    // entre les deux derniers pas, même à 60, 90 ou 120 Hz.
    const rows=new Int32Array(H+80),links=new Int32Array(b.links.length),quality=qualityController();
    let preview=null,prediction=null,predictAt=0,focus=null,submitted=0;
    function viewport(width,height){
      return cameraFrame(width,height,H,focus);
    }
    function point(clientX,clientY){
      const rect=canvas.getBoundingClientRect(),v=viewport(rect.width,rect.height);
      return {x:(clientX-rect.left-v.x)/v.scale,y:(clientY-rect.top-v.y)/v.scale};
    }
    function trace(a,z,color){
      trail.push({a,z,color,t:performance.now()});if(trail.length>90)trail.shift();
    }
    function setPreview(path,k,length=0,hold=0){if(!path||!preview)prediction=null;preview=path?{path,k,length,hold}:null}
    function clearTrail(){trail.length=0;preview=null}
    function strokePath(path,r,color,alpha=1){
      if(!path?.length)return;
      ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=r*2;ctx.lineCap='round';ctx.lineJoin='round';
      ctx.beginPath();
      if(path.length===1){ctx.arc(path[0].x,path[0].y,r,0,Math.PI*2);ctx.fill()}
      else{ctx.moveTo(path[0].x,path[0].y);for(let i=1;i<path.length;i++)ctx.lineTo(path[i].x,path[i].y);ctx.stroke()}
      ctx.globalAlpha=1;ctx.lineCap='butt';ctx.lineJoin='miter';
    }
    function paint(alpha){
      if(disposed)return;ctx=baseCtx;
      const s=b.s,t=s.t,realNow=performance.now();
      const width=Math.max(1,Math.round(canvas.clientWidth*quality.scale)),height=Math.max(1,Math.round(canvas.clientHeight*quality.scale));
      if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
      const v=viewport(canvas.width,canvas.height);
      ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#0f1a2e';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.setTransform(v.scale,0,0,v.scale,v.x,v.y);
      ctx.imageSmoothingEnabled=false;ctx.drawImage(bg,0,0);ctx.drawImage(marks,0,0);
      for(const [x,y] of lights){
        const f=Math.sin(x+t*7)+Math.cos(y+13*t),d=23+2*f;
        ctx.drawImage(halo,x-d,y-d,2*d,2*d);
        ctx.fillStyle='#ff7024';ctx.fillRect(x-3,y-6-f,6,7+f);
        ctx.fillStyle='#fff4a8';ctx.fillRect(x-2,y-4-f,4,5+f);ctx.fillRect(x+f,y-9-f,2,3);
      }
      for(let i=0;i<(quality.tier>=2?12:38);i++){
        const x=(i*93+Math.sin(t+i)*4)%400,y=H-(i*71+t*(4+i%6))%H;
        ctx.fillStyle=i%3?'#ffeaaa9c':'#a7ffff88';ctx.fillRect(x,y,1.4,1.4);
      }
      if(s.front?.weather){
        const mode=s.front.weather;
        ctx.fillStyle=mode===1?'#96beff73':mode===2?'#f0fcffbb':'#ffaf5dba';
        for(let i=0;i<(quality.tier>1?30:90);i++){
          const x=(i*119+t*14+Math.sin(t+i)*7)%400,y=(i*67+t*(mode===1?184:23))%H;
          ctx.fillRect(x,mode===3?H-y:y,mode===1?1:2,mode===1?7:2);
        }
      }
      for(const f of s.fires){
        if(f.path){
          const fade=Math.min(1,f.time/.4);
          strokePath(f.path,f.radius,'#f85f28',.26*fade);
          strokePath(f.path,f.radius*.76,'#ffb447',.20*fade);
          strokePath(f.path,Math.max(1,f.radius*.12),'#ffe3a2',.52*fade);
          const count=Math.min(quality.tier>=2?12:34,Math.max(8,Math.ceil(f.length/5)));
          for(let i=0;i<count;i++){
            const p=Siege.pathPoint(f.path,f.length*i/Math.max(1,count-1)),j=Math.sin(i*13.8+t*4),k=Math.cos(i*8.6+t*3);
            const x=p.x+j*f.radius*.65,y=p.y+k*f.radius*.65,d=9+4*Math.sin(i*2.7+t*7);
            ctx.globalAlpha=fade*.72;ctx.drawImage(halo,x-d,y-d,d*2,d*2);
            ctx.fillStyle='#ffed87';ctx.fillRect(x-1,y-(t*12+i*3)%11,2,3);
            ctx.fillStyle='#fa7334';ctx.fillRect(x+2,y-2,3,7);
          }
          ctx.globalAlpha=1;
        }else{
          ctx.fillStyle='#ff752a55';ctx.beginPath();ctx.arc(f.x,f.y,22+3*(b.pl-1),0,7);ctx.fill();
          for(let i=0;i<(quality.tier>=2?8:23);i++)ctx.drawImage(halo,f.x+Math.sin(i*12)*i*2-16,f.y+Math.cos(i*13+t)*i*2-16,32,32);
        }
      }
      const snap=b.renderSnapshot||null;
      const [first,end]=snap?visibleRange(snap,v):[0,0];
      submitted=0;
      if(!snap){
        rows.fill(-1);
        for(let i=0;i<s.army.length;i++){
          const a=s.army[i],row=(a.y|0)+48;
          if(row-48<v.low||row-48>v.high)continue;
          links[i]=rows[row];rows[row]=i;submitted++;
        }
      }
      let gpuDrawn=false;
      if(gpu?.active){
        try{
          if(snap)gpu.usePacked(snap.instances,end-first,first);
          else{
            gpu.begin();
            for(let j=0;j<rows.length;j++)for(let i=rows[j];i!==-1;i=links[i])gpu.add(s.army[i]);
          }
          gpuDrawn=gpu.draw(width,height,v,alpha,t);
        }catch(error){gpuDrawn=false}
      }
      if(gpuDrawn){
        if(overlay.width!==width||overlay.height!==height){overlay.width=width;overlay.height=height}
        ctx=overlayCtx;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,width,height);
        ctx.setTransform(v.scale,0,0,v.scale,v.x,v.y);ctx.imageSmoothingEnabled=false;
      }else if(gpuCanvas){releaseLayers()}
      function drawAgent(a){
        if(gpuDrawn&&a.guard<=0&&a.k!=='hero'&&a.k!=='boss')return;
        const x=a.px+(a.x-a.px)*alpha,y=a.py+(a.y-a.py)*alpha;
        const motion=Math.min(1,(Math.abs(a.vx)+Math.abs(a.vy))/40);
        const bob=Math.sin(t*16+a.id*5)*motion, swing=Math.sin(a.swing*17)*(a.foe?1:-1)*2;
        const r=a.r*(a.foe?1.95:2.15);
        if(a.guard>0||a.k==='hero'){
          ctx.lineWidth=1.5;ctx.strokeStyle=a.k==='hero'?'#ffdd72':'#93ffd3';
          ctx.beginPath();ctx.arc(x,y,r*.84,0,7);ctx.stroke();
        }
        if(!gpuDrawn)ctx.drawImage(sprite(a.k,a.flash>0,bob>0?1:0,a.swing>0),x-r,y-r+bob*.87+swing,r*2,r*2);
        if(a.k==='hero'&&s.tactics?.readyAt!==undefined){
          const charge=clamp(1-(s.tactics.readyAt-t)/6,0,1);
          ctx.beginPath();ctx.arc(x,y,r+1,-Math.PI/2,Math.PI*(2*charge-.5));
          ctx.strokeStyle=charge===1?'#fff5b4':'#e6b76b';ctx.lineWidth=1.5;ctx.stroke();
        }
        if(a.k==='boss'&&s.front){
          const sigil=Siege.lord(b.n);
          ctx.fillStyle=['#ffd884','#e69cff','#8fffc1'][sigil];
          for(let i=0;i<=sigil;i++)ctx.fillRect(x-2-sigil*3+i*6,y-9,4,6);
        }
        if(a.k==='boss'&&a.special<1&&y>b.line-24){
          ctx.strokeStyle='#ff9f62';ctx.lineWidth=2;ctx.beginPath();
          ctx.arc(x,y,54,0,Math.PI*2);ctx.stroke();
        }
        if(a.k==='hero'||a.k==='boss'){
          ctx.fillStyle='#131127';ctx.fillRect(x-15,y-r-2,30,5);
          ctx.fillStyle=a.foe?'#ff5463':'#ffde6e';ctx.fillRect(x-14,y-r-1,28*a.hp/a.max,3);
        }
      }
      if(snap){
        const reusable={};
        submitted=end-first;
        for(let i=first;i<end;i++){
          if(gpuDrawn&&!CrowdSnapshot.decorated(snap,i))continue;
          drawAgent(CrowdSnapshot.unpack(snap,i,reusable));
        }
      }else for(let j=0;j<rows.length;j++)for(let i=rows[j];i!==-1;i=links[i])drawAgent(s.army[i]);
      if(s.front&&!snap){
        const prison=s.front.prison;
        if(prison){
          ctx.save();ctx.translate(prison.x,prison.y);ctx.rotate(t*.8);
          ctx.beginPath();ctx.arc(0,0,prison.r,0,7);ctx.fillStyle='#57caff35';ctx.fill();
          ctx.strokeStyle='#9af7ff';ctx.lineWidth=2;ctx.stroke();
          ctx.fillStyle='#dcffff';
          for(let i=0;i<10;i++){ctx.rotate(Math.PI/5);ctx.fillRect(prison.r-2,-2,4,4)}
          ctx.restore();
        }
        for(const a of s.army){
          if(a.k==='fuse'&&a.special>0&&a.special<2){
            ctx.beginPath();ctx.arc(a.x,a.y,28,0,7);ctx.fillStyle='#ff49383c';ctx.fill();
            ctx.beginPath();ctx.arc(a.x,a.y,14,-Math.PI/2,Math.PI*(1.5-2*a.special/1.4));ctx.strokeStyle='#ff6557';ctx.lineWidth=3;ctx.stroke();
          }else if(a.k==='rage'&&a.hp<a.max/2){
            ctx.fillStyle='#ff9938';ctx.fillRect(a.x-2,a.y-11,4,6);
          }else if(a.k==='grave'&&a.special===1){
            ctx.strokeStyle='#76ff94';ctx.beginPath();ctx.arc(a.x,a.y,10,0,7);ctx.stroke();
          }
        }
      }
      // A late pass keeps the signal and its targets visible above the crowd.
      if(s.tactics?.signals!==undefined&&!snap){
        for(const a of s.army){
          if(a.y<v.low||a.y>v.high)continue;
          if(a.haste>0){
            ctx.beginPath();ctx.moveTo(a.x-3,a.y-10);ctx.lineTo(a.x,a.y-6);ctx.lineTo(a.x+3,a.y-10);
            ctx.strokeStyle='#ffaeff';ctx.lineWidth=2;ctx.stroke();
          }
          if(a.k!=='herald'||a.special<=0)continue;
          const x=a.px+(a.x-a.px)*alpha,y=a.py+(a.y-a.py)*alpha;
          const rally=s.tactics.rallies?.find(r=>r.id===a.id);
          if(rally){
            ctx.save();
            ctx.fillStyle='#fff0ff';ctx.lineCap='round';
            ctx.globalAlpha=.95;
            for(const u of b.signalPack(a,rally.ids)){
              const tx=u.px+(u.x-u.px)*alpha,ty=u.py+(u.y-u.py)*alpha;
              ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty);
              ctx.strokeStyle='#2c083e';ctx.lineWidth=5;ctx.stroke();
              ctx.strokeStyle='#ed99ff';ctx.lineWidth=2.5;ctx.stroke();
              ctx.beginPath();ctx.arc(tx,ty,3,0,Math.PI*2);
              ctx.strokeStyle='#7a1db1';ctx.lineWidth=2;ctx.stroke();ctx.fill();
            }
            ctx.restore();
          }
          ctx.save();ctx.translate(x,y);
          if(rally){
            ctx.beginPath();ctx.arc(0,0,16,0,Math.PI*2);
            ctx.strokeStyle='#e38cff';ctx.lineWidth=2;ctx.stroke();
            ctx.scale(1.12,1.12);
          }
          ctx.beginPath();ctx.moveTo(-6,-14);ctx.lineTo(0,-22);ctx.lineTo(6,-14);ctx.lineTo(0,-10);ctx.closePath();
          ctx.fillStyle='#cc6ff6';ctx.fill();ctx.strokeStyle='#301544';ctx.lineWidth=2;ctx.stroke();
          if(a.special<=2){
            ctx.beginPath();ctx.arc(0,0,14,0,Math.PI*2);
            ctx.strokeStyle='#301544';ctx.lineWidth=5;ctx.stroke();
            ctx.beginPath();ctx.arc(0,0,14,-Math.PI/2,Math.PI*(1.5-a.special));
            ctx.strokeStyle='#efacff';ctx.lineWidth=3;ctx.stroke();
          }
          ctx.restore();
        }
      }
      const rush=b.assault?.();
      if(rush&&v.low<62){
        const x=b.map.branches[rush.lane][18].x;
        ctx.save();ctx.translate(x,12);ctx.lineJoin='round';
        for(let i=0;i<3;i++){
          const y=8*i+4*(t*2%1);
          ctx.beginPath();ctx.moveTo(-9,y);ctx.lineTo(0,y+5);ctx.lineTo(9,y);
          ctx.lineWidth=5;ctx.strokeStyle='#321529';ctx.stroke();
          ctx.lineWidth=2.5;ctx.strokeStyle=rush.active?'#ff7958':'#ffda79';ctx.stroke();
        }
        ctx.restore();
      }
      if(s.tactics?.mark){
        const m=s.tactics.mark,a=s.army.find(u=>u.id===m.id);
        if(a){
          const x=a.px+(a.x-a.px)*alpha,y=a.py+(a.y-a.py)*alpha,r=a.r+5;
          ctx.save();ctx.translate(x,y);
          for(let i=0;i<4;i++){
            ctx.rotate(Math.PI/2);ctx.beginPath();ctx.moveTo(r-5,-r);ctx.lineTo(r,-r);ctx.lineTo(r,-r+5);
            ctx.strokeStyle='#142331';ctx.lineWidth=4;ctx.stroke();ctx.strokeStyle='#8effff';ctx.lineWidth=2;ctx.stroke();
          }
          ctx.beginPath();ctx.arc(0,0,r+4,-Math.PI/2,-Math.PI/2+Math.PI*Math.max(.01,m.until-t));
          ctx.strokeStyle='#a5ffff';ctx.lineWidth=1.3;ctx.stroke();ctx.restore();
        }
      }
      for(const w of s.waves||[]){
        const p=Siege.pathPoint(w.path,w.travel),angle=Math.atan2(p.dy,p.dx),r=w.radius;
        ctx.save();ctx.translate(p.x,p.y);ctx.rotate(angle);
        ctx.strokeStyle='#5fbfff';ctx.globalAlpha=.24;ctx.lineWidth=9;
        ctx.beginPath();ctx.ellipse(0,0,r*.63,r,0,-Math.PI/2,Math.PI/2);ctx.stroke();
        ctx.strokeStyle='#b8f5ff';ctx.globalAlpha=.9;ctx.lineWidth=2.5;ctx.stroke();
        ctx.strokeStyle='#75c9fa';ctx.lineWidth=1.5;ctx.globalAlpha=.45;
        ctx.beginPath();ctx.ellipse(-r*.34,0,r*.45,r*.85,0,-Math.PI/2,Math.PI/2);ctx.stroke();ctx.restore();
      }
      if(s.ward){
        const y=b.gate-5,hp=s.ward.hp,alpha=Math.min(1,s.ward.time/.4);
        ctx.save();ctx.globalAlpha=.2*alpha;ctx.fillStyle='#77ffc0';
        ctx.beginPath();ctx.ellipse(200,y,55,18,0,Math.PI,0);ctx.fill();
        ctx.globalAlpha=.28*alpha;ctx.strokeStyle='#5dfeb2';ctx.lineWidth=9;ctx.stroke();
        ctx.globalAlpha=.92*alpha;ctx.strokeStyle='#c2ffdb';ctx.lineWidth=2;ctx.stroke();
        if(s.ward.counterUntil>t){
          ctx.beginPath();ctx.strokeStyle='#a5eaff';ctx.lineWidth=3;
          ctx.ellipse(200,y,61,24,0,Math.PI,Math.PI*(1+s.ward.counterUntil-t));ctx.stroke();
        }
        for(let i=0;i<Math.min(12,Math.ceil(hp/2));i++)ctx.fillRect(200-(Math.ceil(hp/2)*5)/2+i*5,y-7,3,4);
        ctx.restore();
      }
      for(let i=fx.length-1;i>=0;i--){
        const f=fx[i],q=f.real?(realNow-f.rt)/(f.life*1000):(t-f.t)/f.life;
        if(q>=1){fx[i]=fx[fx.length-1];fx.pop();continue}
        ctx.globalAlpha=clamp(1-q,0,1);ctx.strokeStyle=f.color;ctx.fillStyle=f.color;
        ctx.lineWidth=f.type==='line'?1.5:2;ctx.beginPath();
        if(f.type==='coin'){
          ctx.fillStyle='#be702c';ctx.fillRect(f.x-2,f.y-14*q,4,5);
          ctx.fillStyle=f.color==='#b99aff'?'#b99aff':'#ffde65';ctx.fillRect(f.x-1,f.y-14*q,3,4);
        }else if(f.type==='link'){
          const u=Math.min(1,q*3),x=f.x+(f.tx-f.x)*u,y=f.y+(f.ty-f.y)*u;
          ctx.moveTo(f.x,f.y);ctx.lineTo(x,y);ctx.lineWidth=5;ctx.globalAlpha*=.35;ctx.stroke();
          ctx.globalAlpha=1-q;ctx.lineWidth=1.6;ctx.fillRect(x-2,y-2,4,4);
        }else if(f.type==='silence'){
          ctx.lineWidth=2.4;
          for(let j=0;j<4;j++){
            const start=j*1.57+.12+q*.5,r=f.size*(.6+q);
            ctx.moveTo(f.x+r*Math.cos(start),f.y+r*Math.sin(start));
            ctx.arc(f.x,f.y,r,start,(j+1)*1.57-.12-q*.5);
          }
          ctx.moveTo(f.x-9,f.y+9);ctx.lineTo(f.x+9,f.y-9);
        }else if(f.type==='aegis'){
          ctx.moveTo(f.x-7,f.y-6);ctx.lineTo(f.x,f.y-9);ctx.lineTo(f.x+7,f.y-6);
          ctx.lineTo(f.x+6,f.y+2);ctx.lineTo(f.x,f.y+8);ctx.lineTo(f.x-6,f.y+2);ctx.closePath();
        }else if(f.type==='combo'){
          ctx.save();ctx.translate(f.x,f.y);ctx.rotate(.25+q*.5);
          ctx.lineWidth=2.5;ctx.beginPath();
          for(let i=0;i<6;i++){
            ctx.rotate(Math.PI/3);ctx.moveTo(f.size*q,0);ctx.lineTo(f.size*(1+q),0);
          }
          ctx.restore();ctx.strokeStyle='#ffe793';ctx.lineWidth=2;
        }else if(f.type==='parry'){
          const y=f.y-24*q;
          ctx.lineWidth=3;
          for(let j=0;j<2;j++){ctx.moveTo(f.x-10,y+8*j);ctx.lineTo(f.x,y-6+8*j);ctx.lineTo(f.x+10,y+8*j)}
        }else if(f.type==='slash'){
          ctx.lineWidth=3.5;ctx.arc(f.x,f.y,12+q*18,Math.PI*(q-1),Math.PI*q);
        }else if(f.type==='meteor'||f.type==='blast'){
          if(f.type==='meteor'){ctx.moveTo(f.x-54*(1-q),f.y-98*(1-q));ctx.lineTo(f.x,f.y);ctx.lineWidth=7;ctx.stroke()}
          ctx.beginPath();ctx.lineWidth=3;ctx.arc(f.x,f.y,f.size*Math.sqrt(q),0,7);
          for(let j=0;j<12;j++){
            const d=q*f.size*(1+j%3*.25);
            ctx.fillRect(f.x+Math.sin(j*2.4)*d,f.y+Math.cos(j*2.4)*d-38*q*(1-q),3,3);
          }
        }else if(f.type==='bolt'){
          ctx.moveTo(f.x,f.y);
          for(let j=1;j<=7;j++)ctx.lineTo(f.x+Math.sin(j*8+f.x)*j*1.3,f.y-j*10);
          ctx.strokeStyle='#478fff99';ctx.lineWidth=6*(1-q);ctx.stroke();
          ctx.strokeStyle='#e2ffff';ctx.lineWidth=2*(1-q);ctx.moveTo(f.x+3+q*10,f.y);ctx.arc(f.x,f.y,3+q*10,0,7);
        }else if(f.type==='arc'){
          const dx=f.tx-f.x,dy=f.ty-f.y;
          ctx.moveTo(f.x,f.y);
          for(let j=1;j<=6;j++){
            const offset=j===6?0:.14*Math.sin(j*13.8+f.x);
            ctx.lineTo(f.x+dx*j/6-dy*offset,f.y+dy*j/6+dx*offset);
          }
          if(quality.tier<2&&Math.abs(dx)+Math.abs(dy)>10){
            ctx.moveTo(f.x+dx*.5,f.y+dy*.5);ctx.lineTo(f.x+dx*.66-dy*.27,f.y+dy*.66+dx*.27);
          }
          ctx.lineWidth=5;ctx.strokeStyle='#408eff88';ctx.stroke();
          ctx.lineWidth=1.6;ctx.strokeStyle='#efffff';
          ctx.fillRect(f.tx-1.5,f.ty-1.5,3,3);
        }else if(f.type==='swipeHit'||f.type==='waveHit'||f.type==='fireHit'){
          ctx.lineWidth=1.6;ctx.arc(f.x,f.y,f.size*(.6+q*.7),0,Math.PI*2);
          for(let j=0;j<4;j++){const a=j*Math.PI/2+.5,r=f.size*(.5+q);ctx.moveTo(f.x+Math.cos(a)*r,f.y+Math.sin(a)*r);ctx.lineTo(f.x+Math.cos(a)*(r+4),f.y+Math.sin(a)*(r+4))}
        }else if(f.type==='cut')ctx.arc(f.x,f.y,f.size,-2+q*4,q*4);
        else if(f.type==='line'){ctx.moveTo(f.x,f.y);ctx.lineTo(f.tx,f.ty)}
        else if(f.type==='fall'){
          const lift=f.color==='#86ff95'?-24*q:38*q*(q-1);
          const size=f.size>8?4:2;
          for(let m=0;m<(quality.tier>=2?2:5);m++){
            const angle=m*2.4+f.x,spread=q*(7+f.size);
            ctx.fillRect(f.x+f.tx*q*.15+Math.sin(angle)*spread,f.y+f.ty*q*.12+Math.cos(angle)*spread+lift,size,size);
          }
        }else{
          ctx.arc(f.x,f.y,f.size*(.18+.82*Math.sqrt(q)),0,7);
          ctx.globalAlpha*=.23;ctx.fill();ctx.globalAlpha*=4;
        }
        ctx.stroke();
      }
      // La traînée repose sur le temps réel, pas la vitesse de simulation.
      // Les segments restent exactement alignés sur le geste même au dézoom.
      const now=realNow;ctx.lineCap='round';ctx.lineJoin='round';
      for(let i=trail.length-1;i>=0;i--){
        const f=trail[i],q=(now-f.t)/190;
        if(q>=1){trail.splice(i,1);continue}
        ctx.globalAlpha=(1-q)*.25;ctx.strokeStyle=f.color;ctx.lineWidth=12*(1-q)+2;
        ctx.beginPath();ctx.moveTo(f.a.x,f.a.y);ctx.lineTo(f.z.x,f.z.y);ctx.stroke();
        ctx.globalAlpha=(1-q)*.9;ctx.lineWidth=2.2*(1-q)+.5;ctx.strokeStyle='#e7fbff';ctx.stroke();
        if(f.a.x===f.z.x&&f.a.y===f.z.y){ctx.beginPath();ctx.arc(f.z.x,f.z.y,5+q*7,0,Math.PI*2);ctx.stroke()}
      }
      ctx.lineCap='butt';ctx.lineJoin='miter';ctx.globalAlpha=1;
      // Mark only the foremost breakthrough. Keep the centre of the sprite clear.
      if(s.hordeMode&&!preview&&b.n>=5&&s.swipeCredit>=2){
        let near=null;
        for(const a of s.army)if(b.canParry(a)&&(!near||a.y>near.y))near=a;
        if(near){
          const x=near.x,y=near.y-near.r-6;
          ctx.beginPath();ctx.moveTo(x-6,y-5);ctx.lineTo(x,y);ctx.lineTo(x+6,y-5);
          ctx.strokeStyle='#36152a';ctx.lineWidth=5;ctx.stroke();
          ctx.strokeStyle='#ffcb70';ctx.lineWidth=2.5;ctx.stroke();
        }
      }
      if(preview?.k==='glyph'){
        const color=({storm:'#a5eaff',wave:'#84d9ff',fire:'#ffac61',repair:'#91ffc0'})[preview.hold];
        if(color&&b.book&&s.mana>=b.book[preview.hold].cost&&b.spellAlly()){
          const sign=Siege.readGlyph(preview.path);
          if(sign){
            ctx.save();ctx.translate(sign.x,sign.y);
            ctx.strokeStyle=({watch:'#ffdc70',iron:'#8affce',ash:'#ff9651'})[b.v.equippedHero];
            ctx.setLineDash([6,5]);ctx.lineDashOffset=-t*22;ctx.lineWidth=1.6;
            ctx.beginPath();ctx.arc(0,0,80,0,Math.PI*2);ctx.stroke();ctx.restore();
          }
        }
        strokePath(preview.path,5,color||'#78cdff',.23);strokePath(preview.path,1.5,color||'#e4faff');
      }else if(preview){
        const {k,length,hold}=preview,raw=preview.path,rune=b.rune(raw,hold);
        const path=Siege.spellPath(raw,k,b.pl,b.height)?.path||raw;
        if(rune){
          const {x,y,r,id}=rune;
          const valid=id==='meteor'?b.crossesRoad(path,length):id==='tempest'?b.pathTargets(raw,14).length:b.areaTargets(x,y,r,true,Siege.arcLimit(b.pl)+1).some(a=>a.k!=='boss');
          const color=!valid?'#ff6655':id==='meteor'?'#ffb969':'#96faff';
          if(id==='tempest'){strokePath(raw,14,color,.25);strokePath(raw,2,color)}
          else{
            ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();
            ctx.fillStyle=color+'38';ctx.fill();
          }
          return;
        }
        if(!prediction||now>=predictAt){prediction=b.forecast(path);predictAt=now+65}
        const c=!prediction.valid?'#ff957c':{storm:'#92eaff',wave:'#7ed4ff',fire:'#ff9b4a',repair:'#7bffc3'}[k];
        const radius=k==='fire'?(length<5?22+3*(b.pl-1):12+1.6*(b.pl-1)):k==='wave'?(length<5?26+3*(b.pl-1):18+2*(b.pl-1)):k==='repair'?8:4;
        if(k==='repair'){
          ctx.fillStyle='#73ffd02b';ctx.fillRect(115,b.gate-60,170,120);
          ctx.strokeStyle='#adffda';ctx.lineWidth=1.5;ctx.strokeRect(115,b.gate-60,170,120);
        }
        strokePath(path,radius,c,.24);
        if(k==='storm'){
          const links=prediction.points;
          if(links.length>1){strokePath(links,3,'#051c41',.8);strokePath(links,1.3,c)}
          for(let i=0;i<links.length;i++){
            const p=links[i];ctx.beginPath();ctx.arc(p.x,p.y,i?3:9,0,7);
            ctx.strokeStyle='#122441';ctx.lineWidth=4;ctx.stroke();
            ctx.strokeStyle=i?c:'#fff';ctx.lineWidth=2;ctx.stroke();
          }
        }
        if(!prediction.valid){
          const p=path[0];ctx.strokeStyle=c;ctx.lineWidth=3;ctx.beginPath();
          ctx.moveTo(p.x-6,p.y-6);ctx.lineTo(p.x+6,p.y+6);
          ctx.moveTo(p.x+6,p.y-6);ctx.lineTo(p.x-6,p.y+6);ctx.stroke();
        }
        strokePath(path,1.8,c,.9);
        const end=path.at(-1),q=Math.min(1,length/Siege.spellLength(k,b.pl));
        ctx.beginPath();ctx.strokeStyle=c;ctx.lineWidth=2;ctx.arc(end.x,end.y,8,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.max(.04,q));ctx.stroke();
      }
    }
    let falls=0;
    function consume(events){
      for(const f of events){
        if(f.type==='boss')continue;
        if(f.type==='meteor'||f.type==='blast'||f.type==='fireHit'&&falls%4===0)stains.disk(f.x,f.y,f.size*.65,'#31182057',.74);
        if(f.type==='fall'){
          if(++falls%36===0){
            stains.c.globalCompositeOperation='destination-out';stains.box(0,0,W,H,'#00000066');
            stains.c.globalCompositeOperation='source-over';
          }
          stains.disk(f.x,f.y,f.size+2,'#30193255',.67);
        }
        f.life=['swipeHit','waveHit','fireHit'].includes(f.type) ? .23:f.type==='arc' ? .26:f.type==='fall' ? 0.36:f.type==='line'||f.type==='cut' ? 0.17:.48;
        f.t=b.s.t;
        f.real=['slash','blast','meteor','silence','aegis','link','combo','parry','arc','bolt','swipeHit','waveHit','fireHit','breach'].includes(f.type);
        if(f.real)f.rt=performance.now();
        if(fx.length<190)fx.push(f);
        else if(f.real){
          const replace=fx.findIndex(e=>!e.real);
          if(replace>=0)fx[replace]=f;
        }
      }
    }
    return {paint,consume,point,trace,clearTrail,setPreview,quality,
      get backend(){return gpu?.active?'WebGL 2':'Canvas 2D'},
      follow(y){focus=clamp(y,0,H)},
      setFocus(y){focus=Number.isFinite(y)?clamp(y,0,H):null;clearTrail()},
      get spriteCount(){return gpu?.active?gpu.count:submitted},
      dispose(){if(!disposed){disposed=true;releaseLayers()}}
    };
  }
  return {panorama,plots,plotPosition,battlefield,sprite,qualityController,cameraFrame,visibleRange};
})();
if(typeof module!=='undefined')module.exports=World;
