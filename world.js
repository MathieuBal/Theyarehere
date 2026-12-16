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

  function panorama(canvas){
    canvas.width=480;canvas.height=264;
    const bg=sheet(480,264),{box,disk,grad,glow,poly,pine,rand:R}=brush(bg,318);
    const flags=[],fires=[],smoke=[];
    grad(0,153,['#242755','#674688','#d36a92','#ff996e','#ffda94']);
    glow(350,78,129,'#ffb87599','#ff937500');
    for(let i=0;i<100;i++)box(R()*480,R()*65,1,1,'#ffedcb99');
    for(let i=0;i<52;i++){
      const x=R()*520-35,y=R()*93,w=R()*55;
      const tint=y<36?'#9961a6':'#f59096';
      for(let j=0;j<4;j++)box(x+j*5,y+j*2,w*(1+R()),2,tint+'80');
      box(x+10,y+8,w,1,y<36?'#c06fa2':'#ffb082');
    }
    disk(350,77,32,'#ffda88');disk(350,77,29,'#fff0b5');
    for(let i=0;i<6;i++)box(297+R()*45,81+i*5,25+R()*45,1+i*.25,'#ffc181');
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
    for(const a of [[72,166,35],[120,170,34],[247,175,35],[56,194,61],[141,201,59],[404,199,45],[449,189,37],[267,229,57],[90,230,56],[433,240,74]])house(...a,R()>.34?'#ad4939':'#386279');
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
    const a=brush(canvas),c=a.c;
    return t=>{
      c.drawImage(bg,0,0);
      for(const [x,y] of flags)for(let i=0;i<21;i++){
        const m=y+Math.sin(t*4-i*.38)*i*.12;
        a.box(x-i,m,1,i>14?6:9,'#e3493f');a.box(x-i,m,1,1,'#ffb164');
      }
      for(const [x,y] of fires)a.glow(x,y,9+3*Math.sin(t*5+x),'#ffed8b88','#ff934900');
      for(const [x,y] of smoke)for(let i=0;i<4;i++){
        const q=(t*.37+x+i*.25)%1;
        c.globalAlpha=(1-q)*.3;
        a.disk(x+2+q*7,y-q*18,1+q*3,'#ffdfc5');
      }
      c.globalAlpha=1;
      for(let j=0;j<5;j++){
        const x=490-(t*12+j*12)%540,y=44+Math.sin(t*.8+j)*6+j*2,h=Math.sin(t*5+j)*2;
        a.poly('#45244c',x-4,y-h,x,y,x+4,y-h,x,y+2);
      }
      for(let i=0;i<27;i++)a.box(299+((i*73+Math.sin(t+i)*4)%83),200+i*13%52,2+Math.sin(i+t*2)*2,1,'#ffd08fa0');
    };
  }

  function landscape(b){
    const H=b.height,GATE=b.gate;
    const bg=sheet(W,H),{box,grad,disk,poly,pine,glow,rand:R,c}=brush(bg,b.n*72);
    const {rows,branches,throat}=b.map, lights=[];
    const theme=(b.n-1)%3;
    const floor=[['#696887','#727392','#686982','#7c7893'],['#8d777f','#806974','#856e79','#9d8382'],['#537286','#5a7b8e','#5b7994','#648595']][theme];
    const edge=['#355555','#544058','#274959'][theme];
    const inside=(x,y,r=0)=>rows[clamp(y|0,0,H)].some(i=>x>=i.l-r&&x<=i.h+r);
    grad(0,H,['#121e38','#20314e','#182b49','#121d33']);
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
      const blue=theme===2||R()<.21;
      pine(x,y,h,blue?'#0c1932':'#0b1b2e',blue?'#233657':'#1c424b');
      if(R()<.12)glow(x,y,32,'#118e9340','#16849e00');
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

  // Atlas des créatures et des chevaliers. Pas de tracés vectoriels par soldat en jeu.
  const sprites=new Map();
  function sprite(k,flash,step,attack=false){
    const id=[k,Number(flash),step,Number(attack)].join(':');
    if(sprites.has(id))return sprites.get(id);
    const sprite=sheet(40,40),p=brush(sprite),{box,poly,disk,c}=p;
    const foe=['brute','boss','imp','mob'].includes(k),ink='#120f21';
    c.translate(20,20);
    const color={mob:'#d74d68',brute:'#ac4468',boss:'#962856',imp:'#ee7347',blade:'#48dbec',pike:'#8fcaff',bow:'#8cd285',bomb:'#ee9260',hero:'#ffc052',ward:'#7b90f8'}[k];
    disk(0,8,12,'#100d2255',.55);
    const stride=attack?0:step*2, metal='#e7f2ef', shade='#526a87';
    const weapon=attack?-3:0;
    function limb(x,y,h=7){box(x,y,5,h,ink);box(x+1,y+1,3,h-2,shade)}
    function helm(x,y,width,tint){
      box(x-1,y+2,width+2,7,ink);box(x,y,width,8,ink);
      box(x+1,y+1,width-2,5,tint);box(x+1,y+5,width-2,2,'#192436');
      box(x+2,y+5,width-4,1,'#e1ffff');
    }
    function sword(x,y,len){
      poly(ink,x-2,y+len,x-2,y+3,x,y-1,x+3,y+3,x+3,y+len);
      poly(metal,x-1,y+len-1,x-1,y+4,x,y+1,x+1,y+4,x+1,y+len-1);
      box(x-4,y+len,9,3,ink);box(x-3,y+len,7,1,'#dfad62');box(x,y+len+3,2,4,metal);
    }
    if(foe){
      if(k==='imp'){
        // Longues oreilles, silhouette étroite et bondissante.
        limb(-5,5+stride,7);limb(1,7-stride,7);
        poly(ink,-8,-4,-15,-15,-5,-9,5,-9,15,-15,8,-4,6,8,-6,8);
        poly('#e67639',-6,-4,-12,-12,-3,-7,3,-7,12,-12,6,-4,4,6,-4,6);
        box(-5,-1,3,3,'#fff8a0');box(2,-1,3,3,'#fff8a0');
        poly('#ffd08c',-4,5,0,9,4,5);
      }else if(k==='mob'){
        limb(-6,5+stride);limb(1,7-stride);
        poly(ink,-11,-4,-13,-10,-6,-6,-4,-10,5,-10,7,-6,13,-10,11,-4,9,9,-9,9);
        box(-8,-5,16,12,'#943750');box(-6,-8,12,8,color);
        box(-5,-2,3,3,'#ffcb64');box(2,-2,3,3,'#ffcb64');box(-4,3,8,2,'#48162c');
        box(-11,1,3,6,'#ef806f');box(8,1,3,6,'#ef806f');
      }else{
        const big=k==='boss';
        limb(-9,6+stride,8);limb(4,8-stride,8);
        poly(ink,-16,-7,-11,-12,-7,-11,-5,-15,5,-15,7,-11,11,-12,16,-7,17,7,9,12,-9,12,-17,7);
        poly(big?'#74304e':'#8c4961',-14,-6,-8,-10,-5,-7,5,-7,8,-10,14,-6,15,7,8,10,-8,10,-15,7);
        box(-6,-10,12,9,color);box(-5,-3,10,5,'#40182d');
        box(-5,-5,4,2,'#ffd265');box(1,-5,4,2,'#ffd265');
        for(const m of [-1,1]){
          poly(ink,m*9,-4,m*16,-15,m*15,1,m*10,3);
          poly('#d2a079',m*10,-4,m*15,-11,m*14,0);
          box(m<0?-15:8,1+weapon,7,7,'#b56368');
        }
        if(big){poly('#ffd477',-7,-11,-9,-18,-3,-14,0,-19,3,-14,9,-18,7,-11);box(-2,1,4,7,'#ff4c59')}
      }
    }else if(k==='blade'){
      // Fantassin étroit, épée courte et cape turquoise.
      limb(-5,5+stride);limb(1,7-stride);
      poly(ink,-7,-5,5,-6,8,8,0,12,-8,8);
      poly('#238d9e',-5,-3,4,-4,5,7,0,10,-6,7);
      box(-4,-2,8,7,'#769eb1');box(-2,-2,4,7,color);
      helm(-5,-11,10,metal);sword(9,-10+weapon,12);
    }else if(k==='pike'){
      // Lance sur toute la hauteur du sprite, casque à crête.
      limb(-5,5+stride);limb(1,7-stride);
      box(-7,-5,14,13,ink);box(-5,-3,10,10,'#5478a1');box(-3,-2,6,8,'#94c9ff');
      helm(-6,-11,12,'#bccff5');box(-2,-15,4,5,'#77afff');
      box(9,-14+weapon,3,30,ink);box(10,-12+weapon,1,26,'#d7ad72');
      poly(ink,7,-12+weapon,10,-19+weapon,14,-12+weapon);
      poly('#f0f9ff',9,-12+weapon,10,-17+weapon,12,-12+weapon);
      box(5,-1,6,3,'#dce9ff');
    }else if(k==='bomb'){
      // Capuchon pointu, robe évasée, fiole lumineuse.
      limb(-5,7+stride,5);limb(1,9-stride,5);
      poly(ink,-9,10,-6,-4,-9,-8,0,-16,8,-8,6,-4,10,10,0,13);
      poly('#a35c2b',-7,9,-4,-3,4,-3,8,9,0,11);
      poly('#f0a250',-7,-7,0,-13,6,-7,3,-3,-3,-3);
      box(-4,-7,8,4,'#432c38');box(-2,-6,4,1,'#ffecb3');
      box(-6,5,11,2,'#664128');box(-4,3,3,4,'#ffda80');
      disk(10,-2+weapon,6,ink);disk(10,-2+weapon,4,'#f8b84c');
      box(9,-9+weapon,3,5,'#f5e7c7');box(8,-4+weapon,2,2,'#fff9cf');
    }else if(k==='bow'){
      // Capuche verte et arbalète transversale.
      limb(-5,5+stride);limb(1,7-stride);
      poly(ink,-8,-7,0,-13,8,-7,7,9,-7,9);
      poly('#416d49',-6,-6,0,-11,6,-6,5,7,-5,7);
      box(-3,-6,6,4,'#142d2a');box(-2,-5,4,1,'#d2f7b0');
      box(-2,-1,4,7,'#94bb68');box(-10,1,4,7,'#87673b');
      const y=-2+weapon;
      poly(ink,-15,y-4,-10,y-8,0,y-3,10,y-8,15,y-4,10,y+3,-10,y+3);
      poly('#dfbd75',-13,y-4,-10,y-6,0,y-1,10,y-6,13,y-4,10,y+1,-10,y+1);
      box(-2,y-9,4,14,ink);box(-1,y-9,2,12,'#fbedd0');
      if(!attack)box(-1,y-12,2,5,'#eaf6a5');
    }else if(k==='ward'){
      // Masse carrée et grand écu violet.
      limb(-8,6+stride,8);limb(3,8-stride,8);
      box(-12,-7,24,17,ink);box(-10,-5,20,13,'#6c73a8');
      box(-10,-6,5,6,'#bbc7df');box(5,-6,5,6,'#bbc7df');
      helm(-7,-12,14,'#deddf2');
      poly(ink,-17,-5,-7,-8,0,-5,0,7,-8,14,-17,7);
      poly('#8c83e9',-15,-4,-7,-6,-2,-4,-2,6,-8,11,-15,6);
      box(-9,-3,3,10,'#f6e5ad');box(-13,0,10,3,'#f6e5ad');
      box(11,-7+weapon,3,15,'#d7c78b');box(9,-9+weapon,7,5,metal);
    }else{
      // Héros doré, cape pourpre et grande lame.
      limb(-6,5+stride);limb(2,7-stride);
      poly(ink,-12,-5,9,-6,13,12,0,15,-13,12);
      poly('#a74458',-10,-3,7,-4,11,10,0,13,-11,10);
      box(-7,-4,14,12,'#b58b3f');box(-4,-2,8,7,'#ffd477');
      helm(-7,-12,14,'#f5d477');poly('#fff1b2',-6,-12,-4,-16,0,-13,4,-16,6,-12);
      sword(12,-15+weapon,17);
    }
    if(flash){c.globalCompositeOperation='source-atop';box(-20,-20,40,40,'#fff9d6b3')}
    sprites.set(id,sprite);return sprite;
  }
  function battlefield(canvas,b){
    const H=b.height;
    const {bg,lights}=landscape(b),ctx=canvas.getContext('2d',{alpha:false});
    const marks=sheet(W,H),stains=brush(marks),fx=[];
    const halo=sheet(56,56);brush(halo).glow(28,28,28,'#ffaf4699','#ffad4000');
    // Le fond est indépendant de la simulation. Les positions sont interpolées
    // entre les deux derniers pas, même à 60, 90 ou 120 Hz.
    const rows=new Int16Array(H+80),links=new Int16Array(800);
    function viewport(width,height){
      const scale=Math.min(width/W,height/H);
      return {scale,x:(width-W*scale)/2,y:(height-H*scale)/2};
    }
    function point(clientX,clientY){
      const rect=canvas.getBoundingClientRect(),v=viewport(rect.width,rect.height);
      return {x:(clientX-rect.left-v.x)/v.scale,y:(clientY-rect.top-v.y)/v.scale};
    }
    function paint(alpha){
      const s=b.s,t=s.t;
      const width=Math.max(1,Math.round(canvas.clientWidth*2)),height=Math.max(1,Math.round(canvas.clientHeight*2));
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
      for(let i=0;i<38;i++){
        const x=(i*93+Math.sin(t+i)*4)%400,y=H-(i*71+t*(4+i%6))%H;
        ctx.fillStyle=i%3?'#ffeaaa9c':'#a7ffff88';ctx.fillRect(x,y,1.4,1.4);
      }
      for(const f of s.fires){
        ctx.fillStyle='#ff752a55';ctx.beginPath();ctx.arc(f.x,f.y,22+3*(b.pl-1),0,7);ctx.fill();
        for(let i=0;i<23;i++)ctx.drawImage(halo,f.x+Math.sin(i*12)*i*2-16,f.y+Math.cos(i*13+t)*i*2-16,32,32);
      }
      rows.fill(-1);
      for(let i=0;i<s.army.length;i++){
        const a=s.army[i],row=(a.y|0)+48;
        links[i]=rows[row];rows[row]=i;
      }
      for(let j=0;j<rows.length;j++)for(let i=rows[j];i!==-1;i=links[i]){
        const a=s.army[i],x=a.px+(a.x-a.px)*alpha,y=a.py+(a.y-a.py)*alpha;
        const motion=Math.min(1,(Math.abs(a.vx)+Math.abs(a.vy))/40);
        const bob=Math.sin(t*16+a.id*5)*motion, swing=Math.sin(a.swing*17)*(a.foe?1:-1)*2;
        const r=a.r*(a.foe?1.95:2.20);
        if(a.guard>0||a.k==='hero'){
          ctx.lineWidth=1.5;ctx.strokeStyle=a.k==='hero'?'#ffdd72':'#93ffd3';
          ctx.beginPath();ctx.arc(x,y,r*.84,0,7);ctx.stroke();
        }
        ctx.drawImage(sprite(a.k,a.flash>0,bob>0?1:0,a.swing>0),x-r,y-r+bob*.87+swing,r*2,r*2);
        // Repère compact sous les alliés quand les détails de l'armure deviennent minuscules.
        if(!a.foe&&a.k!=='hero'&&r*2*v.scale<24){
          const colors={blade:'#48dbec',pike:'#8fcaff',bomb:'#ee9260',bow:'#8cd285',ward:'#b1a3ff'};
          ctx.fillStyle='#111a2b';ctx.fillRect(x-4,y+r*.48,8,3);
          ctx.fillStyle=colors[a.k];ctx.fillRect(x-3,y+r*.48+1,6,1.5);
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
      for(let i=fx.length-1;i>=0;i--){
        const f=fx[i],q=(t-f.t)/f.life;
        if(q>=1){fx[i]=fx[fx.length-1];fx.pop();continue}
        ctx.globalAlpha=clamp(1-q,0,1);ctx.strokeStyle=f.color;ctx.fillStyle=f.color;
        ctx.lineWidth=f.type==='line'?1.5:2;ctx.beginPath();
        if(f.type==='coin'){
          ctx.fillStyle='#be702c';ctx.fillRect(f.x-2,f.y-14*q,4,5);
          ctx.fillStyle=f.color==='#b99aff'?'#b99aff':'#ffde65';ctx.fillRect(f.x-1,f.y-14*q,3,4);
        }else if(f.type==='bolt'){
          ctx.arc(f.x,f.y,3+q*10,0,7);
        }else if(f.type==='arc'){
          const dx=f.tx-f.x,dy=f.ty-f.y;
          ctx.moveTo(f.x,f.y);
          for(let j=1;j<=6;j++){
            const offset=j===6?0:.14*Math.sin(j*13.8+f.x);
            ctx.lineTo(f.x+dx*j/6-dy*offset,f.y+dy*j/6+dx*offset);
          }
          ctx.lineWidth=5;ctx.strokeStyle='#408eff88';ctx.stroke();
          ctx.lineWidth=1.6;ctx.strokeStyle='#efffff';
          ctx.fillRect(f.tx-1.5,f.ty-1.5,3,3);
        }else if(f.type==='cut')ctx.arc(f.x,f.y,f.size,-2+q*4,q*4);
        else if(f.type==='line'){ctx.moveTo(f.x,f.y);ctx.lineTo(f.tx,f.ty)}
        else if(f.type==='fall'){
          for(let m=0;m<4;m++)ctx.fillRect(f.x+Math.sin(m*1.6)*q*13,f.y+Math.cos(m*1.6)*q*11-q*6,2,2);
        }else{
          ctx.arc(f.x,f.y,f.size*(.18+.82*Math.sqrt(q)),0,7);
          ctx.globalAlpha*=.23;ctx.fill();ctx.globalAlpha*=4;
        }
        ctx.stroke();
      }
      ctx.globalAlpha=1;
    }
    let falls=0;
    function consume(events){
      for(const f of events){
        if(f.type==='boss')continue;
        if(f.type==='fall'){
          if(++falls%36===0){
            stains.c.globalCompositeOperation='destination-out';stains.box(0,0,W,H,'#00000066');
            stains.c.globalCompositeOperation='source-over';
          }
          stains.disk(f.x,f.y,f.size+2,'#30193255',.67);
        }
        f.life=f.type==='arc' ? .26:f.type==='fall' ? 0.36:f.type==='line'||f.type==='cut' ? 0.17:.48;
        f.t=b.s.t;
        if(fx.length<190)fx.push(f);
      }
    }
    return {paint,consume,point};
  }
  return {panorama,battlefield,sprite};
})();
