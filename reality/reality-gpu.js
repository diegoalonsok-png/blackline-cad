(function(root){
'use strict';
function create(canvas){
 let gl=null,program=null,buffer=null,loc=null,count=0,cache=null,lost=false;
 function init(){
  gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,preserveDrawingBuffer:false});
  if(!gl)throw Error('WebGL2 no disponible');
  function shader(kind,src){const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const msg=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(msg);}return s;}
  const vs=shader(gl.VERTEX_SHADER,'#version 300 es\nprecision highp float;\nin vec4 aPoint; in vec3 aRGB; uniform vec4 uAngles; uniform vec2 uScale; uniform vec2 uPan; uniform float uSize; out float vColor; out vec3 vRGB; void main(){float u=uAngles.x*aPoint.x-uAngles.y*aPoint.y; float v=uAngles.y*aPoint.x+uAngles.x*aPoint.y; float y=aPoint.z*uAngles.z+v*uAngles.w; float depth=v*uAngles.z-aPoint.z*uAngles.w; gl_Position=vec4(vec2(u,y)*uScale+uPan,depth*.3,1.); gl_PointSize=uSize; vColor=aPoint.w; vRGB=aRGB;}');
  const fs=shader(gl.FRAGMENT_SHADER,'#version 300 es\nprecision mediump float;\nin float vColor; in vec3 vRGB; out vec4 color; void main(){vec2 p=gl_PointCoord*2.-1.; if(dot(p,p)>1.)discard;vec3 low=vec3(.145,.18,.22);vec3 mid=vec3(.42,.56,.64);vec3 high=vec3(.95,.89,.72); color=vec4(vRGB.r>=0.?vRGB:(vColor<.5?mix(low,mid,vColor*2.):mix(mid,high,(vColor-.5)*2.)),1.);}');
  program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  buffer=gl.createBuffer();loc={point:gl.getAttribLocation(program,'aPoint'),rgb:gl.getAttribLocation(program,'aRGB')};for(const k of ['Angles','Scale','Pan','Size'])loc[k]=gl.getUniformLocation(program,'u'+k);cache=null;count=0;lost=false;
 }
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;canvas.style.visibility='hidden';});
 canvas.addEventListener('webglcontextrestored',()=>{try{init();}catch(e){lost=true;}canvas.dispatchEvent(new Event('reality-gpu-ready'));});
 try{init();}catch(e){return null;}
 function draw(points,center,radius,b,view){
  if(lost||gl.isContextLost())return false;
  if(!cache||cache.points!==points||cache.center!==center||cache.radius!==radius){
   const data=new Float32Array(points.length*7),span=b?b.hi[2]-b.lo[2]||1:1;
   for(let i=0;i<points.length;i++){const q=points[i],j=i*7;data[j]=(q[0]-center[0])/radius;data[j+1]=(q[1]-center[1])/radius;data[j+2]=(q[2]-center[2])/radius;data[j+3]=Math.max(0,Math.min(1,(q[2]-b.lo[2])/span));const rgb=root.BlacklineRealityCore.color(q);for(let k=0;k<3;k++)data[j+4+k]=rgb?rgb[k]/255:-1;}
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);if(gl.getError()!==gl.NO_ERROR)return false;count=points.length;cache={points,center,radius};
  }
  const {w,h,az,el,zoom,pan,d}=view,s=Math.min(w,h)*.7*zoom;
  gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(116/255,118/255,120/255,1);gl.clearDepth(1);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(loc.point);gl.vertexAttribPointer(loc.point,4,gl.FLOAT,false,28,0);gl.enableVertexAttribArray(loc.rgb);gl.vertexAttribPointer(loc.rgb,3,gl.FLOAT,false,28,16);
  gl.uniform4f(loc.Angles,Math.cos(az),Math.sin(az),Math.cos(el),Math.sin(el));gl.uniform2f(loc.Scale,2*s/w,2*s/h);gl.uniform2f(loc.Pan,2*pan[0]/w,-2*pan[1]/h);gl.uniform1f(loc.Size,Math.max(1,3*d));gl.drawArrays(gl.POINTS,0,count);
  return gl.getError()===gl.NO_ERROR;
 }
 return {draw};
}
root.BlacklineRealityGPU={create};
})(globalThis);