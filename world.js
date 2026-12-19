/* Village vectoriel et champ de bataille en pixels. Les décors sont peints une fois par carte.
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

  // Repère logique commun au dessin et aux boutons. Les rangs décorent une
  // parcelle sans modifier son gabarit. Les routes ne dépendent pas des achats.
  const plots=[
    ['blade',102,207,54,'#307f9a'],['pike',126,131,48,'#3968a6'],
    ['bomb',199,233,54,'#bc5130'],['bow',43,177,44,'#42936b'],
    ['ward',435,165,49,'#525e94'],['vault',405,233,53,'#bf7928'],
    ['gesture',302,139,47,'#8762b7']
  ];
  const plotPosition=key=>plots.find(([id])=>id===key)?.[1]/480;
  const seasonNames=['Printemps','Été','Automne','Hiver'];
  const festivalSeed=Date.now()>>>0;
  const festivities=['Voiliers sur le lac','Montgolfières','Jonglage sur la place','Duel de la garde','Partie de balle','Bal du marché','Tir à la corde','Corde à sauter','Papillons du mage'];
  // Un tirage par cycle, indépendant de la sauvegarde et des tirages de combat.
  function festival(slot){
    const cycle=Math.floor(slot/festivities.length),pick=rng(festivalSeed+Math.imul(cycle,32452843));
    const order=festivities.slice(2).map((_,i)=>i+2);
    for(let i=order.length-1;i>0;i--){
      const j=Math.floor(pick()*(i+1));
      [order[i],order[j]]=[order[j],order[i]];
    }
    const sky=pick()<.5?0:1;
    order.splice(3,0,sky);
    order.push(1-sky);
    return order[slot%order.length];
  }
  const squareX=kind=>kind===2||kind===4||kind===7?264:215;
  const balloonX=(p,i)=>500-40*p+i*40;
  function festivalPosition(t){
    const p=t%20;
    if(p>=16)return null;
    const kind=festival(Math.floor(t/20));
    return (kind===0?350:kind===1?clamp(balloonX(p,1),0,480):squareX(kind))/480;
  }
  // Distance parcourue en unités de décor, y compris au demi-tour et après une pause.
  function itinerary(points,speed,wait=1,period=null){
    const distances=[0];
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i],p=points[i-1];
      distances.push(distances[i-1]+Math.hypot(x-p[0],y-p[1]));
    }
    const length=distances.at(-1);
    // Certaines tournées se calent sur une action du décor, même si le chemin évolue.
    if(period)speed=length/(period/2-wait);
    const duration=length/speed+wait;
    const position=t=>{
      const phase=t%(duration*2),dir=phase<duration?1:-1;
      const travel=Math.min(length,(phase%duration)*speed),s=dir===1?travel:length-travel;
      let i=1;while(i<points.length-1&&distances[i]<s)i++;
      const [x,y]=points[i-1],[X,Y]=points[i],q=(s-distances[i-1])/(distances[i]-distances[i-1]);
      return [x+(X-x)*q,y+(Y-y)*q,Math.sign(X-x||1)*dir,travel<length];
    };
    return Object.assign(position,{period:duration*2,speed,wait});
  }
  const paths={
      supplies:itinerary([[107,213],[140,222],[161,192],[200,166],[211,134]],11,2),
      bridge:itinerary([[291,163],[320,157],[350,155],[381,158],[415,166]],12,1.5),
      bread:itinerary([[79,121],[93,134],[132,143],[184,150],[216,159],[239,171],[239,200],[258,207]],13,4),
      hero:itinerary([[211,134],[206,158],[180,181],[154,195],[141,219]],10,3),
      watch:itinerary([[430,170],[446,182],[444,226],[418,237]],11,1),
      gold:itinerary([[394,238],[380,239],[380,212],[378,191],[396,169]],9,3),
      cat:itinerary([[71,228],[118,220],[154,224],[182,245],[215,244],[227,211],[276,211],[291,216]],null,2,40),
      hens:itinerary([[76,228],[111,229],[123,216],[143,215]],7,3)
    };
  // L'objet suit le porteur, puis reste au point de livraison pendant le retour.
  function delivery(path,t,dx,dy){
    const phase=t%path.period,turn=path.period/2,start=turn-path.wait;
    const [x,y,d,moving]=path(t);
    const [tx,ty]=path(turn);
    const q=clamp((phase-start)/1.2,0,1);
    const fade=clamp(Math.min(phase,path.period-phase)*2,0,1);
    return {x,y,d,moving,fade,cargoX:x+5+(tx+dx-x-5)*q,
      cargoY:y-7+(ty+dy-y+7)*q-12*q*(1-q)};
  }
  // Le chat attend au panier de la huitième à la dixième seconde, une prise sur quatre.
  function fishing(t){
    const phase=t%40,cast=t%10;
    const pull=clamp((cast-7)*.8,0,1)*clamp((10-cast)*2,0,1);
    const toss=clamp((cast-8.25)/1.1,0,1);
    const [x,y,d,running]=paths.cat(t+10);
    const steal=phase>=9.35&&phase<14;
    const fishX=steal?x+5-10*clamp((phase-9.75)*2,0,1):327-pull*7-24*toss;
    const fishY=steal?y-5:229-pull*25+(211-229+pull*25)*toss-60*toss*(1-toss);
    const opacity=steal?clamp(14-phase,0,1):clamp(Math.min((cast-7)*5,(10-cast)*3),0,1);
    return {x,y,d,running,pull,fishX,fishY,opacity,steal};
  }
  function panorama(canvas,village){
    const W=480,H=264,S=3,{sin,cos,PI}=Math,tau=PI*2;
    if(canvas.width!==W*S||canvas.height!==H*S){canvas.width=W*S;canvas.height=H*S}
    const screen=canvas.getContext('2d'),ink='#253047',cream='#fff0c0',wood='#764231';
    const background=sheet(W*S,H*S);
    let c=background.getContext('2d');
    function setup(ctx){
      c=ctx;c.setTransform(S,0,0,S,0,0);c.lineJoin='round';c.lineCap='round';
    }
    setup(c);
    function finish(fill,stroke,width){
      if(fill){c.fillStyle=fill;c.fill()}
      if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
    }
    function shape(points,fill,stroke=null,width=.95){
      c.beginPath();c.moveTo(points[0],points[1]);
      for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
      if(fill)c.closePath();finish(fill,stroke,width);
    }
    const line=(color,w,...xy)=>shape(xy,null,color,w);
    function oval(x,y,rx,ry,col,edge=null,w=.85){
      c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);finish(col,edge,w);
    }
    function rect(x,y,w,h,col,edge=null,lw=.8){
      c.fillStyle=col;c.fillRect(x,y,w,h);
      if(edge){c.strokeStyle=edge;c.lineWidth=lw;c.strokeRect(x,y,w,h)}
    }
    function path(d,col,edge=null,w=1){
      const p=new Path2D(d);
      if(col){c.fillStyle=col;c.fill(p)}
      if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke(p)}
    }
    function local(x,y,s,fn){
      c.save();c.translate(x,y);c.scale(s,s);fn();c.restore();
    }
    function wash(y,h,top,bottom){
      const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,top);g.addColorStop(1,bottom);rect(0,y,W,h,g);
    }
    function light(x,y,r,color){
      const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'#ffb74500');rect(x-r,y-r,r*2,r*2,g);
    }
    function pine(x,y,s){
      local(x,y,s,()=>{
        rect(-1, -8,2,8,ink);
        for(let i=0;i<3;i++){
          const r=9-i*2,h=-3-i*6;
          shape([-r,h,0,h-14,r,h,0,h+2],'#194657','#173948',.6);
          shape([-r,h,0,h-14,-1,h-6,3,h-4,-3,h-4,0,h-1],'#39736b');
        }
      });
    }
    const rand=rng(6123);
    // Aiguilles enneigées et vallée lointaine.
    shape([0,44,55,59,86,42,122,66,156,48,180,69,247,40,269,60,296,49,359,78,415,36,480,51,480,121,0,121],'#a2b4d1');
    for(const [x,y,w] of [[5,34,72],[78,27,64],[122,48,51],[257,26,68],[300,45,46],[405,25,70],[463,45,50]]){
      const d=108-y;
      local(x,y,1,()=>{
        shape([-w,d,-.54*w,d*.45,-.43*w,d*.47,0,0,.24*w,d*.28,.34*w,d*.25,w,d],'#7794b5');
        shape([0,0,.24*w,d*.28,.34*w,d*.25,w,d,.38*w,d,.14*w,d*.56,.03*w,d*.63],'#526b99');
        shape([-.43*w,d*.47,0,0,.24*w,d*.28,.34*w,d*.25,.49*w,d*.42,.23*w,d*.35,.27*w,d*.47,.05*w,d*.26,-.04*w,d*.39,-.08*w,d*.22,-.29*w,d*.45,-.25*w,d*.33],'#fff4e3');
        shape([0,0,.24*w,d*.28,.34*w,d*.25,.49*w,d*.42,.23*w,d*.35,.27*w,d*.47,.05*w,d*.26],'#c0d8ec');
      });
    }
    path('M0 50Q82 68 129 84Q186 48 262 73Q338 99 401 66L480 52V127H0Z','#467885');
    for(let i=0;i<140;i++){
      const x=rand()*480,y=81+8*sin(x/44)+rand()*12;
      shape([x-4,y,x,y-6-rand()*12,x+4,y],'#315c6b');
    }
    wash(86,178,'#70ccca','#287ba2');
    for(let i=0;i<135;i++)rect(300+rand()*120,87+rand()*177,rand()*13+.6,.6,'#dbfcf5a0');
    // La rivière reste dégagée entre les deux berges.
    const banks='M0 69Q55 57 113 90L237 83Q298 74 346 93Q343 104 326 114L334 139L301 176Q323 202 303 217Q298 243 267 270H0ZM480 74Q429 63 394 87L372 108L369 134L393 155L368 190L375 209L337 270H480Z';
    c.save();c.translate(0,6);path(banks,'#47636a','#c5f7df',2);c.restore();
    path(banks,'#90b859','#284c49',1.4);
    path('M0 75Q74 66 137 101T315 105L333 95Q293 90 233 100Q128 134 0 106ZM0 248Q55 218 124 237L211 264H0ZM454 73L480 70V254L434 203L452 152L385 127Z','#51865b');
    for(let i=0;i<73;i++){
      const x=rand()*480;if(x>320&&x<400)continue;
      pine(x,91+rand()*9,rand()*.63+.32);
    }
    for(let i=0;i<230;i++){
      const x=rand()*480,y=104+rand()*160;
      if(x>272&&x<398)continue;
      oval(x,y,1+rand()*6,.5+rand(),rand()<.52?'#d7dc724d':'#2e705741');
    }
    function lane(d,width){
      path(d,null,'#66854a',width+4);path(d,null,'#e1b273',width+1);path(d,null,'#f3d195',width-2);
    }
    lane('M105 118Q165 132 210 157L213 123',11);
    lane('M38 169Q62 135 147 148L210 161Q247 164 280 150L310 135',10);
    lane('M101 200Q130 222 156 194L209 158L302 163M152 193Q135 233 125 270M142 226Q193 268 247 225L276 193L303 164',13);
    lane('M398 164L425 171Q463 207 405 238L383 270',12);
    oval(161,170,28,14,'#dbc195','#c59963',2);
    // Arc du pont et ses claveaux.
    path('M292 160Q350 140 404 160V187L390 189Q351 146 308 189L292 185Z','#655469',ink,1.6);
    path('M307 187Q350 145 390 187',null,'#baa187',5);
    for(let i=0;i<12;i++){
      const u=i/11;
      line('#62576a',.9,307+83*u,187-84*u*(1-u),305+87*u,183-88*u*(1-u));
    }
    path('M292 157Q350 138 403 157L405 169Q350 152 292 169Z','#e7c599',ink,1.4);
    path('M292 167Q350 150 405 167',null,'#a16a48',2);
    for(let x=295;x<405;x+=18){
      const y=167-9*sin((x-292)*PI/113);
      rect(x-2,y-6,4,8,'#91838b',ink);rect(x-3,y-7,6,2,cream,ink);
    }
    // Forteresse, pierre en deux tons et toitures ardoise.
    function arch(x,y,w,h,color,stroke=ink){
      c.beginPath();c.moveTo(x-w/2,y);c.lineTo(x-w/2,y-h+w/2);
      c.arc(x,y-h+w/2,w/2,PI,tau);c.lineTo(x+w/2,y);c.closePath();finish(color,stroke,1);
    }
    function tower(x,y,r,h,roof){
      local(x,y,1,()=>{
        rect(-r,-h,2*r,h,'#fae0aa',ink,1.4);rect(1,-h,r-1,h,'#ab8180');
        rect(-r,-h+3,2*r,3,'#765574');rect(-r-1,-h,2*r+2,3,'#ffedbc',ink);
        for(let j=0;j<h-10;j+=15)for(const dx of [-.5,.36])arch(dx*r,-h+14+j,3,7,'#3b3d56');
        for(let j=0;j<7;j++)rect(-r+rand()*(2*r-4),-h+rand()*h,3,1,'#8f5a4944');
        const b=-h,top=b-roof;
        path('M'+(-r-4)+' '+b+' Q-4 '+(b-7)+' 0 '+top+' Q5 '+(b-7)+' '+(r+4)+' '+b+'Z','#28557b',ink,1.5);
        shape([0,top+3,1,b-8,8,b-1,-r-1,b-1,-5,b-9],'#4c94ad');
        line('#facc81',1.5,-r-3,b,r+3,b);line(ink,1,0,top-5,0,top);
        oval(0,top-4,1.6,1.6,'#ffd978',ink);
      });
    }
    tower(190,116,10,49,25);tower(229,115,10,44,26);
    tower(210,109,14,54,30);
    rect(171,93,81,35,'#c89e84',ink,1.6);
    for(let x=172;x<251;x+=9){
      rect(x,88,6,7,'#ffe8bc',ink);rect(x,105,6,2,'#aa7263');
    }
    rect(171,95,81,4,'#78536b');
    tower(174,132,11,38,21);tower(249,132,11,38,21);
    arch(211,131,32,31,'#ebc19b');arch(211,131,22,25,'#392c41');
    arch(211,131,15,20,'#a8583e',wood);rect(211,113,6,17,'#69383e');
    line(ink,1,211,113,211,131);rect(206,120,10,2,'#d49949');
    for(const x of [190,232]){
      shape([x-5,96,x+5,96,x+5,110,x,115,x-5,110],'#b03c45',ink);
      shape([x,99,x+3,105,x,109,x-3,105],'#ffda79');
    }
    // Les clôtures restent en retrait des routes.
    function fence(x,y,count,dy){
      for(const h of [2,6])line(wood,2,x,y-h,x+count*9,y+dy*count-h);
      for(let j=0;j<=count;j++){
        rect(x+9*j-1.2,y+j*dy-9,2.4,10,'#b57644',wood,.6);
        rect(x+9*j-1.2,y+j*dy-9,2.4,1.3,'#ffde94');
      }
    }
    fence(5,193,5,1.3);fence(243,257,4,-3);fence(433,247,4,-1);fence(260,132,2,-1);
    // Moulin, étal, fontaine et jetée.
    shape([60,116,67,80,81,80,89,116],'#fff0c7',ink,1.3);
    shape([77,82,81,80,89,116,77,116],'#bd8080');
    shape([62,83,74,68,86,83],'#b74a3b',ink,1.4);
    arch(73,116,7,12,wood);
    for(let i=0;i<7;i++)rect(277+i*6,211-i*.5,6,14,'#ab7049',wood);
    rect(314,205,3,17,'#6d4032',ink);
    for(const x of [248,279])rect(x,178,2,24,wood,ink);
    rect(247,195,36,8,'#975339',ink);rect(248,195,34,2,'#ecab67');
    for(let i=0;i<7;i++){
      const x=244+i*6,col=i%2?'#fff0be':'#e45745';
      shape([x+3,173,x+8,173,x+6,186,x,186],col,wood,.5);oval(x+3,186,3.1,2.4,col,wood,.5);
      oval(x+3,194,2.5,2.4,i%2?'#faad37':'#a2c94e',wood,.55);
    }
    oval(161,173,15,7,'#687083',ink);oval(161,170,15,6,'#ffdfae',ink);
    oval(161,170,12,4.6,'#4fc3cb','#39778f');rect(159,157,4,13,'#b3a498',ink);
    oval(161,157,7,3,'#eed5b5',ink);oval(161,156,6,2,'#58c7d8');
    for(const [x,y,z] of [[7,150,2],[13,183,1.5],[21,226,2.2],[468,153,2.5],[463,226,2.2],[473,253,2.7],[64,251,1.5]])pine(x,y,z);
    const lamps=[[145,211],[197,131],[225,131],[243,173],[296,166],[397,168]];
    for(const [x,y] of lamps){
      line(ink,1.8,x,y,x,y-14);
      rect(x-2,y-2,4,2,wood,ink,.5);
      rect(x-2,y-16,4,5,'#f8bc56',ink);
      shape([x-3,y-16,x,y-19,x+3,y-16],'#49768a',ink,.65);
    }
    const owned=k=>k==='gesture'||k==='vault'?village?.[k]?.built:village?.levels?.[k];
    const sites=[];
    // Maison à colombages vue de trois quarts. Toutes les décorations tiennent
    // entre -25 et +25 sur l'axe horizontal et entre -51 et +3 en hauteur.
    function house(k,color,rank){
      const vault=k==='vault',mage=k==='gesture',forge=k==='bomb',fort=k==='ward';
      oval(0,0,24,3,'#33423966');
      if(forge||k==='blade'){
        rect(10,-41,6,20,'#b27459',ink,1.3);
        rect(9,-42,8,4,'#ffe0a2',ink);
      }
      shape([-21,-23,-10,-35,19,-27,20,-4,-6,0,-21,-4],'#ffdfa9',ink,1.35);
      shape([-6,-21,20,-26,20,-4,-6,0],'#ac7162',ink);
      for(const x of [-20,-7,7,19])line(wood,2,x,-23,x,x===-7?-1:-4);
      line(wood,1.6,-21,-16,-6,-13,20,-17);
      line(wood,1.6,7,-16,18,-5);line(wood,1.6,8,-5,18,-16);
      arch(-13,-2,8,13,'#674033');line('#c97a43',1,-15,-11,-15,-4);
      oval(-11,-7,.9,.9,'#ffec88');
      for(const x of [1,13]){
        rect(x-3,-14,6,7,'#ffbc4c',ink,1.1);rect(x-2,-13,2,5,'#fff6b7');
        line(wood,.8,x,-14,x,-7);line(wood,.8,x-3,-11,x+3,-11);
      }
      if(fort){
        rect(-21,-33,42,12,'#bec4ce',ink);
        for(let x=-21;x<20;x+=9)rect(x,-39,6,9,'#dee2de',ink);
        rect(-22,-29,44,4,color,ink);for(let x=-17;x<20;x+=8)rect(x,-24,3,5,ink);
      }else if(mage){
        path('M-24 -20 Q-4 -31 -2 -47 Q4 -31 24 -22 Q6 -16 -24 -20Z',color,ink,1.4);
        path('M-2 -46Q4 -31 24 -22L4 -20Z','#302d65');
        path('M-24 -20Q6 -16 24 -22',null,'#f8cb6a',1.8);
        oval(-2,-47,2.4,2.4,'#a8ffff',ink);
      }else{
        shape([-24,-21,-11,-39,10,-41,24,-24,-4,-20],color,ink,1.6);
        shape([-10,-38,-4,-21,23,-24,11,-29],'#131f4766');
        for(let j=0;j<3;j++)line('#ffffff4a',.9,-8+j*2,-35+j*4,11+j*3,-37+j*4);
        line('#ffcd84',1.5,-11,-38,10,-40);
        shape([-24,-21,-11,-39,1,-20,-7,-19,-12,-29,-18,-20],color,ink,1.2);
        line(cream,1.5,-23,-21,-11,-37,-1,-21);
        line(ink,1.4,0,-20,24,-24);
      }
      // Enseignes de guilde.
      const sy=fort?-26:mage?-16:-22;
      oval(1,sy,6.6,6.6,ink,'#f8c763',1.25);
      local(1,sy,.84,()=>{
        if(vault){oval(0,0,4.6,4.6,'#ffc251');rect(-1,-2,2,4,wood)}
        else if(mage)shape([-4,0,0,-6,4,0,0,6],'#91f7ff');
        else if(fort)shape([-5,-4,5,-4,4,2,0,6,-4,2],'#bbd9ed');
        else if(forge){oval(-1,1,4,4,'#e0e5ef');line('#ffc557',1.4,1,-2,1,-5,5,-4)}
        else if(k==='bow'){path('M-3 -5Q6 0 -3 5Z',null,cream,1.2);line(cream,1,-5,0,5,0)}
        else{line(cream,1.6,-4,5,4,-5);line(cream,1.6,-4,0,1,4);if(k==='pike')line(cream,1.5,-4,-5,4,5)}
      });
      if(rank>=2){
        line(ink,1.2,6,-38,6,-50);shape([6,-50,20,-47,6,-43],'#f4b840',wood,.6);
      }
      if(rank>=3)line('#ffe990',1.6,-20,-4,-6,-1,20,-5);
    }
    for(const [k,x,y,w,color] of plots){
      const lv=owned(k);
      if(!lv){
        oval(x,y-2,w*.42,5,'#6c9b54');oval(x,y-3,w*.37,4,'#acd168');
        for(const d of [-1,1]){
          rect(x+d*w*.32,y-9,2,8,'#a57249',wood);
          line('#e4aa64',2,x+d*w*.32,y-5,x+d*w*.16,y-4);
        }
        continue;
      }
      const tile=sheet(54*S,56*S);setup(tile.getContext('2d'));c.translate(27,52);
      house(k,color,Math.min(3,1+Math.floor((lv-1)/6)));
      sites.push({k,x,y,w,tile});
    }
    // Feuillages peints une fois, avec un aplat de lumière sur la gauche.
    const foliage=seasonNames.map((_,i)=>{
      const tile=sheet(480*S,264*S);setup(tile.getContext('2d'));
      const r=rng(784),[shadow,mid,lit]=[
        ['#973c5d','#ec8291','#ffcab5'],['#176558','#58a54d','#c3df59'],
        ['#a33d2b','#e77226','#ffd25c'],['#496789','#a8cbe1','#f5fbff']][i];
      for(const [x,y,h] of [[22,125,34],[154,108,24],[273,114,27],[393,120,31],[460,110,34],[49,231,32],[254,266,21],[397,184,15],[453,252,31],[12,263,38],[90,268,22],[207,274,24]]){
        local(x,y,h/32,()=>{
          oval(0,0,12,3,'#23484455');shape([-4,1,-1,-9,-3,-23,1,-25,2,-14,9,-21,3,-10,3,1],wood,ink);
          path('M-14 -12Q-22 -15 -15 -25Q-16 -32 -8 -33Q0 -45 8 -34Q17 -34 15 -26Q23 -17 14 -14Q11 -8 3 -12Q-7 -7 -14 -12Z',shadow,ink,1.15);
          path('M-14 -16Q-20 -17 -14 -25Q-15 -32 -7 -32Q0 -43 8 -33Q16 -33 14 -25L10 -26Q6 -16 1 -21Q-4 -13 -10 -18Z',mid);
          path('M-15 -22Q-16 -32 -7 -32Q0 -43 8 -33L2 -33L1 -29L-3 -30L-7 -26L-11 -27Z',lit);
          for(let j=0;j<15;j++){
            const u=r()*24-12,z=-28+r()*11;
            shape([u,z,u+2,z-1,u+4,z,u+1,z+1],j%4?mid:lit);
          }
        });
      }
      for(let j=0;j<120;j++){
        const x=r()*460+10,y=r()*48+216;if(x>90&&x<235||x>273&&x<440)continue;
        oval(x,y,1.2,.9,j%2?lit:mid);
      }
      return tile;
    });
    setup(screen);
    function person(x,y,d,stride,tint,role,action=0,opacity=1){
      const hero=['ash','watch','iron'].includes(role);
      local(x,y,hero?1.13:.92,()=>{
        c.globalAlpha*=opacity;c.scale(d,1);
        oval(0,0,5,1.45,'#2e313f66');
        for(const side of [-1,1])line(ink,2,side,-5,side*(1.7+stride*1.35),-.8+Math.min(0,side*stride));
        c.translate(0,-Math.abs(stride)*.75);
        if(hero)shape([-3,-11,-10,-1,-1,-3,3,-9],'#b93741',ink);
        shape([-3,-10,3,-10,4,-3,-4,-3],tint,ink);
        shape([-3,-8,0,-5,4,-5,4,-3,-4,-3],'#15274366');
        line(wood,1.2,-3,-5,3,-5);
        oval(0,-12,4,4,'#faaf77',ink);oval(2,-11.6,.64,1,ink);
        const guard=hero||['guard','sword','spear'].includes(role);
        path('M-5 -12Q-5 -18 0 -17Q4 -17 5 -13H-1L-3 -10Z',guard?'#839cb6':role==='baker'?cream:'#8b4d38',ink);
        if(guard){
          line('#fff0bc',.85,-3,-15,0,-16,2,-15);line(tint,1.8,0,-17,-3,-19,-5,-18);
          if(role!=='sword'){line(wood,1.1,5,0,5,-17);shape([3,-16,5,-21,7,-16],cream,ink,.6)}
          if(hero){shape([-6,-9,-1,-9,0,-5,-4,-2,-7,-6],tint,cream,.7);oval(-4,-6,1,1,cream)}
        }
        if(role==='baker')oval(0,-17,5,2.5,cream,ink);
        if(role==='fisher')oval(0,-14,6,1.7,'#e9ad45',wood);
        if(role==='mage')shape([-6,-13,0,-22,5,-13],'#9c7ce1',ink);
        if(role==='load'){rect(2,-10,7,7,'#d7803b',ink);line(cream,1,3,-9,8,-4)}
        if(role==='smith'||role==='sword'){
          c.save();c.translate(3,-7);c.rotate(-.16+1.6*action);
          line(role==='smith'?wood:'#e4f8ff',1.7,0,0,0,-10);
          if(role==='smith')rect(-3,-11,7,4,'#899fae',ink);else line(wood,1.5,-2,-3,2,-3);
          c.restore();
        }
        if(role==='fan'||role==='juggler'){
          for(const d of [-1,1]){
            const h=-8-(role==='fan'?5:d*2)*action;
            line(tint,2.2,d*2,-8,d*6,h);oval(d*6,h,1.3,1.3,'#fcbd81',wood,.45);
          }
          return;
        }
        if(role==='drummer'){
          rect(0,-8,8,6,'#de5445',ink);oval(4,-8,4,1.5,cream,ink);
          for(const d of [-1,1])line(wood,1,1,-10,4+d*2,-10+d*action*2);
        }
        oval(3,-7+stride,1.4,1.4,'#fcbd81',wood,.45);
      });
    }
    function works(x,y,w,age){
      const h=w*.9,l=x-w*.45,r=x+w*.45;
      for(const post of [l,r])line(wood,2.1,post,y,post,y-h);
      for(let j=1;j<=3;j++){
        const py=y-h*j/4;
        line(wood,3,l-2,py,r+2,py);line(cream,.8,l-2,py-1,r+2,py-1);
      }
      line(wood,2,r-15,y-h,r+1,y-h);
      const lift=(1-cos(age*2))*.41*h;
      line(cream,.9,r-10,y-h,r-10,y-lift-6);
      rect(r-16,y-lift-7,13,6,'#df9f51',wood);
      person(l+5,y-h/4,1,0,'#e69035','smith',Math.max(0,cos(age*6))**4);
    }
    // Le public rejoint la place, réagit au spectacle puis se disperse.
    function square(kind,p,people){
      const x=squareX(kind),y=x===215?166:232;
      const arrive=clamp(Math.min(p,16-p)/3,0,1),u=clamp(p-3,0,10);
      const live=clamp(Math.min(u,10-u)*2,0,1);
      const opacity=clamp(arrive*3,0,1);
      const beat=sin(u*PI*2);
      function actor(dx,dy,dir,color,role,action=0,move=0){
        const side=dx<0?-1:1;
        people.push([x+dx+side*(1-arrive)*19,y+dy+(1-arrive)*4,
          arrive<1?(p<8?-side:side):dir,arrive<1?sin(p*11):move,color,role,action,opacity]);
      }
      for(const d of [-1,1]){
        const cheer=live*Math.max(0,cos(u*PI*2+d*.3))**4;
        actor(d*(kind===6?37:kind===7?30:24),4-cheer*3,-d,d===1?'#36bda1':'#ffb34e','fan',cheer);
      }
      const red='#e55452',blue='#429ad7';
      if(kind===2){
        // Trois lancers croisés, avec une main à chaque extrémité de la parabole.
        actor(0,0,1,'#9757c8','juggler',beat*live);
        if(live)for(let i=0;i<3;i++){
          const q=(u*1.35+2*i/3)%2,h=q%1;
          const bx=x+(q<1?1:-1)*(h*14-7),by=y-8-4*h*(1-h)*(22+2*i);
          oval(bx,by,2.4*live,2.4*live,[red,'#ffde42','#48e1fe'][i],ink,.6);
          oval(bx-.6,by-.8,.75*live,.65*live,cream);
        }
      }else if(kind===3){
        const clash=live*Math.max(0,cos(u*PI*2))**4;
        for(const d of [-1,1])actor(d*(12-3*clash),0,-d,d===1?blue:red,'sword',.3+.39*clash,beat);
        if(clash>.6)for(const d of [-1,1])line('#ffdf53',1.5,x-3*d,y-15,x+3*d,y-9);
      }else if(kind===4){
        for(const d of [-1,1])actor(d*17,-2,-d,d===1?red:blue,'player',0,live*beat);
        if(live){
          const h=u%1,bx=x+(Math.floor(u)%2?1:-1)*(14-28*h);
          oval(bx,y,3*live,1,'#2c274755');
          oval(bx,y-5-4*h*(1-h)*16,3*live,3*live,cream,ink);
          oval(bx+sin(u*10),y-5-4*h*(1-h)*16,1.3*live,1.3*live,red);
        }
      }else if(kind===6){
        // Les équipes tirent à tour de rôle. Le fanion suit la corde.
        const pull=live*(3*sin(u*PI)+4*clamp(u-7,0,1));
        for(const d of [-1,1]){
          actor(d*13+pull,0,-d,d===1?red:blue,'player',0,beat);
          actor(d*21+pull,-3,-d,d===1?red:blue,'player',0,beat);
        }
        if(live){
          c.save();c.globalAlpha=live;
          line(wood,2,x-21+pull,y-9,x+pull,y-6,x+21+pull,y-9);
          line(cream,.9,x-21+pull,y-10,x+pull,y-7,x+21+pull,y-10);
          shape([x+pull-2,y-7,x+pull+2,y-7,x+pull,y-2],'#ffbc27',ink,.5);
          c.restore();
        }
      }else if(kind===7){
        const turn=cos(tau*u),jump=live*6*Math.max(0,turn);
        for(const d of [-1,1])actor(d*17,0,-d,d===1?blue:red,'player',0,beat);
        actor(0,-jump,1,'#52b780','fan',jump/6);
        if(live){
          c.save();c.globalAlpha=live;
          c.beginPath();c.moveTo(x-14,y-7);
          c.quadraticCurveTo(x,y-11+20*turn,x+14,y-7);
          finish(null,wood,1.9);finish(null,'#ffe885',.9);
          c.restore();
        }
      }else if(kind===8){
        actor(0,0,1,'#9256bc','mage',0,beat);
        if(live)for(let i=0;i<7;i++){
          const a=tau*i/7+u*1.6,r=live*(13+5*sin(u*2+i));
          const bx=x+4+r*cos(a),by=y-8-live*18+r*.55*sin(a);
          line(ink,.65*live,bx,by-1.6*live,bx,by+2*live);
          const wing=live*(1.3+.9*sin(u*18+i)),color=['#69fff6','#ffca53','#ff92dc'][i%3];
          light(bx,by,6*live,color+'88');
          for(const d of [-1,1])oval(bx+d*wing,by,wing,2*live,color,ink,.45);
        }
      }else{
        const a=u*PI*.6;
        for(const d of [-1,1])actor(d*13*cos(a),d*7*sin(a)-Math.abs(beat)*2,-d*Math.sign(cos(a)||1),d===1?red:blue,'fan',live,beat);
        actor(0,-10,1,'#e69039','drummer',live*beat);
      }
    }
    function celebration(t,night,people){
      const p=t%20,kind=festival(Math.floor(t/20));
      if(p>=16)return '';
      if(kind>=2){square(kind,p,people);return festivities[kind]}
      const boats=kind===0;
      c.save();c.globalAlpha=clamp(Math.min(p,16-p),0,1);
      if(boats){
        for(let i=0;i<3;i++){
          const travel=p-i*2.5;
          if(travel<=0||travel>=11)continue;
          c.globalAlpha=clamp(Math.min(travel,11-travel),0,1);
          const x=350+sin(t*.46+i)*8,y=95+travel*4.25;
          line('#e1fbff',.85,x-6,y-2,x,y-7,x+6,y-2);
          shape([x-9,y,x+8,y,x+4,y+3,x-5,y+3],wood,ink);
          shape([x-6,y-2,x,y-14,x,y-2],cream,ink,.65);
          shape([x+1,y-11,x+6,y-2,x+1,y-2],'#e75b40',wood,.6);
        }
      }else{
        for(let i=0;i<3;i++){
          const x=balloonX(p,i),y=23+i*11+sin(t+i)*4;
          oval(x,y,8,10,i===1?'#3981a9':'#d35352',ink);
          oval(x,y,3,10,'#ffcf71');line(ink,.7,x-3,y+9,x-2,y+14,x+2,y+14,x+3,y+9);
          rect(x-3,y+13,6,4,wood,ink);
          if(night)light(x,y+10,9,'#ffd77c99');
        }
      }
      c.restore();return festivities[kind];
    }
    return (t,event=null,quiet=false)=>{
      const phase=t*tau/120,night=clamp((sin(phase)-.06)*1.6,0,1);
      const season=Math.floor(t/120)%4,blend=clamp((t%120-114)/6,0,1);
      const age=event?.age||0,rest=clamp((sin(phase)-.42)*3,0,1);
      const returning=event?.kind==='win'||event?.kind==='loss';
      wash(0,105,'#4195ce','#ffebb3');
      c.globalAlpha=clamp(1-Math.abs(sin(phase))*1.6,0,1);
      wash(0,105,'#7b84c7','#ffbb77');
      c.globalAlpha=night;wash(0,105,'#131d42','#6e82bc');
      for(let j=0;j<60;j++)oval((j*47.6)%480,(j*33.8)%78,.65,.65,cream);
      c.globalAlpha=1;
      const sx=330+cos(phase)*25,sy=28+16*sin(phase);
      light(sx,sy,45,'#ffddb2bb');oval(sx,sy,16,16,night>.7?'#fffdf1':'#fff4ba');
      for(let i=0;i<6;i++){
        const x=(t*(2+i%3)+i*101)%615-105,y=9+i*9;
        local(x,y,.6+i*.09,()=>path('M0 5Q2 -2 14 0Q28 -17 41 -3Q55 -7 61 2L83 5Z','#fffbe1ad'));
      }
      c.drawImage(background,0,0,W,H);
      // Ailes du moulin et drapeaux continus.
      local(74,86,1,()=>{
        c.rotate(t*.48);
        for(let i=0;i<4;i++){
          line(wood,1.8,0,0,0,-23);shape([0,-22,5,-23,4,-7,0,-6],cream,wood,.75);
          line('#bd8051',.6,0,-15,4,-15);c.rotate(PI/2);
        }
        oval(0,0,2.5,2.5,'#d3a45f',ink);
      });
      for(const [x,y] of [[210,11],[174,61],[249,61]]){
        line(ink,1,x,y,x,y+14);
        const h=sin(t*3+x)*2;
        shape([x,y,x+8,y+1,x+18,y+h,x+13,y+4,x+18,y+8+h,x+8,y+9,x,y+7],'#d74942',ink,.65);
        line('#f8c059',.9,x+2,y+2,x+9,y+3,x+14,y+2+h);
      }
      for(const dest of [-1,1]){
        path('M161 156 Q'+(161+dest*8)+' 152 '+(161+dest*9)+' 170',null,'#99f5f8',1.1);
        const u=(t*1.6+(dest>0?.5:0))%1;
        oval(161+dest*(16*u-7*u*u),156-8*u+22*u*u,1,1,'#ffffff');
      }
      for(const {k,x,y,w,tile} of sites){
        const q=event?.site===k&&event.kind==='build'?clamp(age/5,0,1):1;
        if(q>0)c.drawImage(tile,0,(1-q)*56*S,54*S,q*56*S,x-w*.54,y+w*.04-q*w*1.12,w*1.08,w*1.12*q);
        if(k==='bomb'&&q===1)for(let j=0;j<5;j++){
          const z=(t*.26+j*.2)%1;c.globalAlpha=(1-z)*.5;
          oval(x+14+8*z,y-44-21*z,2+4*z,2+4*z,'#f9efd6');
        }
        c.globalAlpha=1;
      }
      c.globalAlpha=1-blend;c.drawImage(foliage[season],0,0,W,H);
      if(blend){c.globalAlpha=blend;c.drawImage(foliage[(season+1)%4],0,0,W,H)}
      c.globalAlpha=1;
      if(rest>0)rect(247,188,34,rest*12,'#78483a');
      // La neige suit la pente des toits, sans dépasser les parcelles.
      const snow=season===3?1-blend:season===2?blend:0;
      if(snow){
        c.globalAlpha=snow;
        for(const {k,x,y,w} of sites){
          if(event?.site===k&&age<5)continue;
          local(x,y,w/50,()=>{
            if(k==='ward')line('#effaff',2.2,-21,-40,20,-40);
            else if(k==='gesture')path('M-21 -23 Q-5 -32 -2 -45',null,'#f3fcff',2.2);
            else line('#effaff',2.5,-23,-22,-11,-40,10,-42,17,-34);
          });
        }
        for(const [x,y,w] of [[210,55,17],[190,67,13],[229,71,13],[174,94,14],[249,94,14]])line('#eaf9ff',2,x-w,y-1,x+w,y-1);
        c.globalAlpha=1;
      }
      if(night){
        c.globalAlpha=night*.55;rect(0,0,W,H,'#17265a');c.globalAlpha=night;
        for(const {k,x,y,w} of sites){
          if(event?.site===k&&event.kind==='build'&&age<5)continue;
          for(const j of [1,13]){
            const u=x+w*j/50,z=y-w*.21;
            light(u,z,12,'#ffad49d0');rect(u-2,z-3,4,6,'#ffe692');
          }
        }
        for(const [x,y] of lamps){
          light(x,y-14,15,'#ffb342dc');rect(x-1.5,y-15.5,3,4,'#fff2a1');
        }
        for(const x of [174,249])for(const offset of [-5.5,4]){
          light(x+offset,105,7,'#ffc451b0');arch(x+offset,108,2.4,6,'#ffd77e','#e68a48');
        }
        c.globalAlpha=1;
      }
      const people=[];
      function route(path,time,color,role){
        const [x,y,d,moving]=paths[path](time);
        people.push([x,y,d,moving?sin(time*10):0,color,role]);
      }
      const parcels=[];
      function deliver(path,time,color,role,dx,dy,opacity=1){
        const {x,y,d,moving,fade,cargoX,cargoY}=delivery(paths[path],time,dx,dy);
        people.push([x,y,d,moving?sin(time*10):0,color,role,0,opacity]);
        parcels.push([cargoX,cargoY,role,fade*opacity]);
      }
      // Aucune reconstruction de trajectoire pendant les travaux ou les défilés.
      deliver('supplies',t+4,'#db6a3b','porter',10,-3);route('bridge',t+3,'#3777b4','guard');
      // L'aller-retour est terminé à la porte du moulin avant la fermeture.
      const shift=(t+60)%120;
      const endShift=paths.bread.period*2;
      if(shift<endShift){
        deliver('bread',shift,'#f4dbab','baker',13,-16,clamp(Math.min(shift,endShift-shift),0,1));
      }
      const hero=village?.equippedHero;
      if(hero&&Siege.access(village,2)&&village.collection?.heroes?.[hero])
        route('hero',t+5,{watch:'#4586d5',iron:'#2eae8d',ash:'#ea4933'}[hero],hero);
      if(owned('pike'))for(let j=0;j<2;j++)route('bridge',t+8+j*1.15,'#ed795b','spear');
      if(owned('ward'))route('watch',t+2,'#9475bf','guard');
      if(owned('vault'))deliver('gold',t+5,'#e5af39','porter',10,-3);
      const strike=Math.max(0,cos(t*4))**5;
      line(wood,2,121,217,121,204);line(wood,2,115,208,127,208);
      oval(121+strike,205,4,5,'#c89436',wood);
      people.push([108,218,1,0,'#52b2ce','sword',strike]);
      if(owned('bomb')){
        people.push([220,242,1,0,'#ed8e44','smith',strike]);
        rect(227,235,11,4,'#718196',ink);rect(230,239,5,4,ink);
        const u=t*4/tau%1;
        if(u<.36)for(let i=0;i<6;i++)oval(231+sin(i*8)*u*30,235-u*(32+i*5)+u*u*90,.8,.8,'#ffdd52');
      }
      if(owned('bow')){
        people.push([67,190,-1,0,'#87c454','archer']);
        oval(32,183,6,6,cream,ink);oval(32,183,4,4,'#ad3b34');oval(32,183,2,2,cream);
        path('M61 176Q54 181 61 188Z',null,wood,1);
        const x=56-24*clamp((t%3-1)*1.5,0,1);line(ink,1,x,183,x+7,183);
      }
      if(owned('gesture')){
        people.push([281,146,1,0,'#ae74db','mage']);
        for(let i=0;i<3;i++){
          const x=302+sin(t*2+i*tau/3)*14,y=93+cos(t*2+i*tau/3)*5;
          light(x,y,8,'#c891ff');oval(x,y,2,2,'#d9ffff',ink,.5);
        }
      }
      const {x:cx,y:cy,d:cd,running:run,pull,fishX,fishY,opacity,steal}=fishing(t);
      people.push([306,215,1,0,'#34aba7','fisher']);
      line(wood,1.4,309,207,323-pull*6,194-7*pull);
      line('#f5eac5',.7,323-pull*6,194-7*pull,327-pull*7,226-pull*25);
      oval(327-pull*7,226-pull*25,1.7,1.7,'#ef5945');
      rect(292,211,8,5,'#bc7338',wood);
      line(cream,.8,292,213,300,213);
      if(t%10>=7&&t%10<7.7){
        const ripple=(t%10-7)/.7;
        c.globalAlpha=1-ripple;
        oval(327,226,2+8*ripple,1+3*ripple,null,'#d7ffff');
        c.globalAlpha=1;
      }
      if(returning){
        for(let i=0;i<5;i++){
          const u=(age-i*.76)/7;if(u<0||u>1)continue;
          const x=296-85*Math.min(1,u*1.4),y=162-31*clamp((u-.71)/.29,0,1);
          people.push([x,y,-1,sin(age*11+i),event.kind==='win'?'#f4af40':'#8195bb',i===0&&event.kind==='loss'?'load':'guard',0,clamp(Math.min(u,1-u)*14,0,1)]);
          if(!i&&event.kind==='win'){
            line(wood,1,x-5,y-30,x-5,y);
            shape([x-5,y-31,x+12,y-27,x-5,y-22],'#db433b',ink);
          }
        }
        if(event.kind==='loss')works(211,132,34,age);
        else for(let j=0;j<60;j++){
          const q=(age-j*.085)/3;if(q<0||q>1)continue;
          oval(211+sin(j*68)*(22+64*q),128-244*q*(1-q)+34*q,1,1.8,['#fc4e53','#ffd844','#70fff1'][j%3]);
        }
      }
      for(const {k,x,y,w} of sites)if(event?.site===k&&age<6){
        c.globalAlpha=clamp((6-age)*2,0,1);works(x,y,w,age);c.globalAlpha=1;
      }
      const happening=quiet?'':celebration(t,night,people);
      // Les spectateurs du quai masquent le chat quand il passe derrière eux.
      people.push([cx,cy,cd,0,null,'cat']);
      people.sort((x,y)=>x[1]-y[1]);for(const p of people){
        if(p[5]==='cat'){
          local(cx,cy,1,()=>{
            c.scale(cd,1);path('M-3 -3 Q-9 -4 -7 '+(-10+sin(t*3)*2),null,'#a04724',2);
            for(const d of [-1,1])line(ink,1,d*2,-3,d*(2+(run?sin(t*13):0)),0);
            oval(0,-4,5,3,'#ef853d',wood);shape([1,-4,1,-11,4,-9,7,-11,7,-5,4,-4],'#ff9340',wood);
            oval(5,-7,.6,.7,ink);
          });
          if(opacity)local(fishX,fishY,steal?.8:1,()=>{
            c.globalAlpha=opacity;
            c.rotate(steal?0:clamp((8.85-t%10)*2,0,1)*PI/2);
            shape([2,0,5,-2,5,2],'#39a1cd',ink,.55);
            oval(0,0,3.2,1.9,'#8de6ff',ink,.6);
            oval(-1.6,-.4,.55,.55,ink);
          });
          continue;
        }
        person(...p);
        if(night&&p[5]==='guard'){
          c.globalAlpha=night*(p[7]??1);
          const x=p[0]+5*p[2],y=p[1]-6;
          light(x,y,11,'#ffcb56fc');rect(x-1,y-1,2,3,'#ffef87');c.globalAlpha=1;
        }
      }
      for(const [x,y,role,alpha] of parcels)local(x,y,1,()=>{
        c.globalAlpha=alpha;
        if(role==='baker'){
          oval(0,0,5,2.4,'#ed9848',wood);
          for(const d of [-2,1])line(cream,1,d,-1.5,d+1,.3);
        }else{
          rect(-3.5,-3.5,7,7,'#d7803b',ink);line(cream,1,-2,-2,2,2);
        }
      });
      for(let j=0;j<3;j++){
        const [x,y,d]=paths.hens(t+j*1.36);
        const hx=x+(79+j*8-x)*rest,hy=y+(230-y)*rest;
        const alarm=clamp(1-Math.hypot(cx-hx,cy-hy)/22,0,1);
        local(hx+alarm*(hx-cx)*.6,hy+alarm*(8+j*2),1,()=>{
          if(alarm)oval(0,-3,4,alarm*(3+2*sin(t*24)),cream,wood,.5);
          c.scale(d,1);oval(0,0,4,3,j?'#f3bf67':cream,wood);
          const z=-3+(1+sin(t*6))*1.5;oval(3,z,2,2,cream,wood,.5);oval(3,z-2,.9,1,'#be3c38');
        });
      }

      for(let i=0;i<6;i++){
        const x=505-(t*13+i*11)%600,y=34+sin(t+i)*3+i*2,z=sin(t*6+i)*2;
        line(ink,.85,x-3,y-z,x,y,x+3,y-z);
      }
      for(let j=0;j<42;j++){
        const x=328+sin(j*39)*18+cos(j+t)*3,y=190+j*13%65;
        line('#ccffffa0',.8,x,y,x+3+sin(t*2+j)*2,y);
      }
      for(const [idx,alpha] of [[season,1-blend],[(season+1)%4,blend]]){
        if(!alpha)continue;c.globalAlpha=alpha;
        if(idx===1)for(let j=0;j<8;j++){
          const x=46+j*35+sin(t+j)*8,y=219+sin(t*1.7+j)*16,r=1.5+sin(t*13+j);
          for(const d of [-1,1])oval(x+d*r,y,r,1.8,j%2?'#ffcd32':'#94fbff');
        }else for(let j=0;j<(idx===3?93:28);j++){
          const y=(j*79+t*(10+j%10))%272-4,x=(j*137+y*.35+sin(t+j)*7)%480;
          oval(x,y,1,.75,idx===3?'#fffdf6de':idx?'#ef842e':'#ffb3cb');
        }
      }
      c.globalAlpha=1;
      if(night)for(let j=0;j<15;j++){
        c.globalAlpha=night*(.5+.5*sin(t*2+j));oval(86+j*22+sin(t+j)*6,174+j*19%74,1,1,'#f9ff88');
      }
      c.globalAlpha=1;
      return seasonNames[season]+(happening&&!event?' · '+happening:'');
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
    if(b.s.hordeMode){
      const y=GATE-Siege.gateZone;
      for(const {l,h} of rows[y]){
        for(let x=l;x<h;x+=12){
          box(x,y-1,Math.min(7,h-x),4,'#291c30');
          box(x,y,Math.min(7,h-x),2,'#ffca78');
        }
        for(const x of [l,h]){
          box(x-3,y-5,6,10,'#452235');box(x-2,y-3,4,6,'#ffd48b');
        }
      }
    }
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
  return {panorama,festival,festivalPosition,festivities,delivery,fishing,paths,plots,plotPosition,battlefield,sprite,qualityController,cameraFrame,visibleRange};
})();
if(typeof module!=='undefined')module.exports=World;
