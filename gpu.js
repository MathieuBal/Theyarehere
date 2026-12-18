/* Rendu instancié WebGL 2 : un atlas, un buffer, un appel pour toutes les unités.
   Aucune logique de combat ni dépendance aux sauvegardes. */
'use strict';
const HordeGPU=(()=>{
  const types=['blade','pike','bomb','bow','ward','hero','mob','imp','brute','boss','herald','rage','aegis','fuse','grave'];
  const typeIndex=Object.fromEntries(types.map((k,i)=>[k,i]));
  const stride=12, tile=40, cols=8, atlasWidth=cols*tile,atlasHeight=types.length*tile;
  const vertex=`#version 300 es
    precision highp float;
    layout(location=0) in vec4 position;
    layout(location=1) in vec4 motion;
    layout(location=2) in vec4 style;
    uniform vec4 viewport;
    uniform vec2 resolution;
    uniform float alpha;
    uniform float time;
    out vec2 uv;
    void main(){
      vec2 corner=vec2(float(gl_VertexID & 1),float(gl_VertexID >> 1));
      vec2 p=mix(position.xy,position.zw,alpha);
      float r=motion.x*(style.w>0.5?1.95:2.15);
      float bob=sin(time*16.0+motion.w*5.0)*min(1.0,(abs(motion.y)+abs(motion.z))/40.0);
      float swing=sin(style.z*17.0)*(style.w>0.5?1.0:-1.0)*2.0;
      vec2 world=p+(corner*2.0-1.0)*r+vec2(0.0,bob*0.87+swing);
      vec2 px=world*viewport.x+viewport.yz;
      gl_Position=vec4(px.x/resolution.x*2.0-1.0,1.0-px.y/resolution.y*2.0,0.0,1.0);
      float variant=style.y*4.0+(bob>0.0?2.0:0.0)+(style.z>0.0?1.0:0.0);
      uv=(vec2(variant,style.x)*40.0+vec2(0.5)+corner*39.0)/vec2(320.0,600.0);
    }`;
  const fragment=`#version 300 es
    precision mediump float;
    uniform sampler2D atlas;
    in vec2 uv;
    out vec4 color;
    void main(){color=texture(atlas,uv);}`;
  function pack(data,i,a){
    const j=i*stride;
    data[j]=a.px;data[j+1]=a.py;data[j+2]=a.x;data[j+3]=a.y;
    data[j+4]=a.r;data[j+5]=a.vx;data[j+6]=a.vy;data[j+7]=a.id;
    data[j+8]=typeIndex[a.k]??typeIndex.mob;data[j+9]=a.flash>0?1:0;data[j+10]=a.swing;data[j+11]=a.foe?1:0;
  }
  function create(canvas,sprite,capacity){
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true,depth:false,stencil:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});
    if(!gl)return null;
    let active=true,disposed=false,program,vao,buffer,texture;
    const onLost=e=>{e.preventDefault();active=false};
    canvas.addEventListener('webglcontextlost',onLost);
    const cleanup=()=>{
      if(disposed)return;disposed=true;active=false;
      canvas.removeEventListener('webglcontextlost',onLost);
      if(program)gl.deleteProgram(program);if(vao)gl.deleteVertexArray(vao);
      if(buffer)gl.deleteBuffer(buffer);if(texture)gl.deleteTexture(texture);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
    try{
      const compile=(kind,source)=>{
        const sh=gl.createShader(kind);gl.shaderSource(sh,source);gl.compileShader(sh);
        if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){const error=gl.getShaderInfoLog(sh);gl.deleteShader(sh);throw Error(error)}
        return sh;
      };
      program=gl.createProgram();
      let vs,fs;
      try{vs=compile(gl.VERTEX_SHADER,vertex);fs=compile(gl.FRAGMENT_SHADER,fragment);
        gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
        if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
      }finally{if(vs)gl.deleteShader(vs);if(fs)gl.deleteShader(fs)}
      vao=gl.createVertexArray();buffer=gl.createBuffer();gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,capacity*stride*4,gl.DYNAMIC_DRAW);
      for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,stride*4,i*16);gl.vertexAttribDivisor(i,1)}
      texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      const atlas=document.createElement('canvas');atlas.width=atlasWidth;atlas.height=atlasHeight;
      const ctx=atlas.getContext('2d');
      for(let y=0;y<types.length;y++)for(let x=0;x<cols;x++)ctx.drawImage(sprite(types[y],!!(x&4),x&2?1:0,!!(x&1)),x*tile,y*tile);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
      gl.useProgram(program);gl.uniform1i(gl.getUniformLocation(program,'atlas'),0);
      const u={vp:gl.getUniformLocation(program,'viewport'),res:gl.getUniformLocation(program,'resolution'),alpha:gl.getUniformLocation(program,'alpha'),time:gl.getUniformLocation(program,'time')};
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.DEPTH_TEST);
      const data=new Float32Array(capacity*stride);
      let count=0,lastDraw=0,source=data,offset=0;
      return {
        get active(){return active&&!gl.isContextLost()},get count(){return lastDraw},
        begin(){count=0;source=data;offset=0},
        usePacked(instances,n,first=0){if(!(instances instanceof Float32Array)||!Number.isInteger(n)||n<0||n>capacity||!Number.isInteger(first)||first<0||instances.length<(first+n)*stride)throw new RangeError('Lot GPU invalide');source=instances;offset=first*stride;count=n},
        add(a){if(count>=capacity)throw new RangeError('Capacité GPU dépassée');pack(data,count++,a)},
        draw(width,height,v,alpha,t){
          if(!this.active)return false;
          if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
          gl.viewport(0,0,width,height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
          gl.useProgram(program);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
          gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
          gl.uniform4f(u.vp,v.scale,v.x,v.y,0);gl.uniform2f(u.res,width,height);gl.uniform1f(u.alpha,alpha);gl.uniform1f(u.time,t);
          if(count){gl.bufferSubData(gl.ARRAY_BUFFER,0,source,offset,count*stride);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count)}
          lastDraw=count;return this.active;
        },
        dispose:cleanup
      };
    }catch(error){cleanup();return null}
  }
  return {create,pack,stride,types};
})();
if(typeof module!=='undefined')module.exports=HordeGPU;
