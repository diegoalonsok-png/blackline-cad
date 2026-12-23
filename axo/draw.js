/* Blackline Axo · dibujo. Axonometría con tinta plana: una pasada guarda a qué plano pertenece cada punto y otra
   traza la línea negra donde el plano cambia. Las caras coplanares no llevan junta y las curvas sólo llevan contorno. */
import * as T from '/assets/three-cad3d-r160.module.js';
import {solids,faces} from './model.mjs?v=1';
export const LOOKS={
 plugin:{paper:'#e9eceb',line:'#15181b',inks:['#fbfcfb','#ffc21a','#2b62e3','#f0492f','#d9dfdd','#22262a','#c6dbef','#7bb274'],ground:'#d6e0dc',edge:'#b9c8c2',shade:'#bccdc6'},
 cobalt:{paper:'#eceef4',line:'#10162b',inks:['#fbfcff','#2f57e8','#93a8f5','#2f57e8','#d9e0f7','#141a33','#ccd6fa','#93a8f5'],ground:'#d5ddf8',edge:'#aebdf2','shade':'#b9c6f5'},
 signal:{paper:'#efebea',line:'#1b1212',inks:['#fffcfb','#f24a3a','#f6aaa1','#f24a3a','#f7dcd8','#241616','#fbd3cd','#f6aaa1'],ground:'#f8dfdb',edge:'#efb6ae',shade:'#f2c6c0'},
 leaf:{paper:'#ebeeea',line:'#111b15',inks:['#fbfdfa','#2c9159','#a4d2ad','#f1c232','#d8e6d9','#16241b','#cfe8d5','#5bab77'],ground:'#d3e4d5',edge:'#a9c9ae',shade:'#b9d3bd'},
 ink:{paper:'#efefee',line:'#111111',inks:['#ffffff','#54595e','#a7adb2','#1f2225','#dfe2e4','#1f2225','#d3d8dc','#8d9499'],ground:'#dcdfe0',edge:'#b9bec1',shade:'#c4c9cc'}};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
// Sombreado por orientación: arriba pleno, un costado apenas más oscuro, el otro un poco más. Nada de degradés.
const tone=(c,n)=>{const f=n[2]>.6?1:n[2]<-.6?.72:Math.abs(n[0])>Math.abs(n[1])?(n[0]>0?.9:.86):(n[1]<0?.965:.84);return c.map(v=>v*f)};
const lin=v=>v; // los colores se escriben tal cual en pantalla: es tinta, no luz
function hash(...a){let h=2166136261;for(const v of a){h^=v|0;h=Math.imul(h,16777619)}h^=h>>>13;h=Math.imul(h,1540483477);h^=h>>>15;return h>>>0}
export function mesh(model,look){
 const pos=[],col=[],ids=[],ord=[],lvl=[],L=LOOKS[look],inks=L.inks.map(rgb),top=Math.max(1,model.bounds.max[2]);let n=0;
 const push=(v,c,id,o,f)=>{const r=(id&255)/255,g=(id>>>8&255)/255,b=(id>>>16&255)/255;for(let i=1;i<v.length-1;i++)for(const q of [v[0],v[i],v[i+1]]){pos.push(q[0],q[1],q[2]);col.push(c[0],c[1],c[2]);ids.push(r,g,b);ord.push(o);lvl.push(f)}};
 for(const p of solids(model.parts)){n++;const base=inks[p.c]||inks[0];let z=1e9;faces(p,v=>{for(const q of v)z=Math.min(z,q[2])});const o=Math.max(0,Math.min(1,z/top));
  faces(p,(v,nn,curve)=>{const nq=nn.map(x=>Math.round(x*200)),off=Math.round((v[0][0]*nn[0]+v[0][1]*nn[1]+v[0][2]*nn[2])*400);push(v,tone(base,nn),curve?hash(n,77,p.c):hash(...nq,off,p.c,p.f),o,p.f)})}
 const G=new T.BufferGeometry(),A=(a,s)=>new T.BufferAttribute(new Float32Array(a),s);G.setAttribute('position',A(pos,3));G.setAttribute('ink',A(col,3));G.setAttribute('pid',A(ids,3));G.setAttribute('ord',A(ord,1));G.setAttribute('lvl',A(lvl,1));return G;
}
function ground(model,look){
 const L=LOOKS[look],pos=[],col=[],ids=[],sh=[],put=(v,c,id,s=0)=>{for(let i=1;i<v.length-1;i++)for(const q of [v[0],v[i],v[i+1]]){pos.push(...q);col.push(...c);ids.push((id&255)/255,(id>>>8&255)/255,(id>>>16&255)/255);sh.push(s)}};
 if(!model.base)return null;const [w,d]=model.base,t=Math.max(.05,Math.max(w,d)*.022),z=-.004,top=rgb(L.ground),side=rgb(L.edge);
 if(model.spec.ground==='hills'){const n=34,W=w*1.9,D=d*1.9,hill=(x,y)=>{const u=Math.max(0,Math.abs(x)/(w/2)-.92),v=Math.max(0,Math.abs(y)/(d/2)-.92),e=Math.min(1,Math.hypot(u,v)*1.5);return z+e*Math.min(w,d)*.1*(Math.sin(x/w*7+1.3)+Math.cos(y/d*6-.6)+.55*Math.sin((x/w+y/d)*11))},P=(i,j)=>{const x=(i/n-.5)*W,y=(j/n-.5)*D;return [x,y,hill(x,y)]};
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){const a=P(i,j),b=P(i+1,j),c=P(i+1,j+1),e=P(i,j+1),flat=[a,b,c,e].every(q=>Math.abs(q[2]-z)<1e-6);put([a,b,c],top,flat?901:hash(i,j,5),1);put([a,c,e],top,flat?901:hash(i,j,5),1)}}
 else{const x=w/2,y=d/2,q=[[-x,-y],[x,-y],[x,y],[-x,y]];put(q.map(v=>[...v,z]),top,901,1);for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4];put([[...a,z-t],[...b,z-t],[...b,z],[...a,z]],side,902+i)}}
 const G=new T.BufferGeometry(),A=(a,s)=>new T.BufferAttribute(new Float32Array(a),s);G.setAttribute('position',A(pos,3));G.setAttribute('ink',A(col,3));G.setAttribute('pid',A(ids,3));G.setAttribute('ord',A(sh.map(()=>0),1));G.setAttribute('lvl',A(sh.map(()=>0),1));return G;
}
const VERT=`attribute vec3 ink,pid;attribute float ord,lvl;varying vec3 vInk,vId;varying float vZ;varying vec2 vP;uniform float grow,lift,flat_,top;uniform vec3 sun;
void main(){vec3 p=position;float t=clamp(grow*1.7-ord*.7,0.,1.);float e=1.-pow(1.-t,3.);p.z+=(1.-e)*top*.55;p.z+=lvl*lift;vZ=position.z+lvl*lift*0.;
 if(flat_>.5){p.xy+=sun.xy*max(0.,p.z);p.z=0.004;}
 vP=p.xy;vInk=ink;vId=pid;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);if(t<=0.)gl_Position=vec4(2.,2.,2.,1.);}`;
const FRAG=`precision highp float;varying vec3 vInk,vId;varying float vZ;varying vec2 vP;uniform vec2 plate;uniform float ids,cut,flat_;uniform vec3 shade,shadeId;
void main(){if(vZ>cut||flat_>.5&&(abs(vP.x)>plate.x||abs(vP.y)>plate.y))discard;gl_FragColor=flat_>.5?vec4(ids>.5?shadeId:shade,1.):vec4(ids>.5?vId:vInk,1.);}`;
export class Stage{
 constructor(canvas){
  this.canvas=canvas;this.r=new T.WebGLRenderer({canvas,antialias:false,alpha:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});this.r.outputColorSpace=T.LinearSRGBColorSpace;this.r.autoClear=false;
  this.scene=new T.Scene();this.cam=new T.OrthographicCamera(-1,1,1,-1,-5000,5000);this.cam.up.set(0,0,1);
  this.u={grow:{value:1},lift:{value:0},top:{value:10},cut:{value:1e9},plate:{value:new T.Vector2(1,1)},ids:{value:0},flat_:{value:0},sun:{value:new T.Vector3(.42,.3,0)},shade:{value:new T.Vector3()},shadeId:{value:new T.Vector3(...[901&255,901>>>8&255,0].map(v=>v/255))}};
  const m=(o={},over={})=>new T.ShaderMaterial({vertexShader:VERT,fragmentShader:FRAG,uniforms:{...this.u,...over},side:T.DoubleSide,...o});
  this.mat=m();this.gmat=m({},{grow:{value:1},cut:{value:1e9},lift:{value:0},flat_:{value:0}});this.smat=m({depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1},{flat_:{value:1}});
  this.quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{ink:{value:null},pid:{value:null},px:{value:new T.Vector2()},line:{value:new T.Vector3()},paper:{value:new T.Vector3()},wide:{value:1},dots:{value:0},grid:{value:new T.Vector3()}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`precision highp float;varying vec2 v;uniform sampler2D ink,pid;uniform vec2 px;uniform vec3 line,paper,grid;uniform float wide,dots;
   vec4 I(vec2 o){return texture2D(pid,v+o*px);}float D(vec4 a,vec4 b){return step(.0015,max(max(abs(a.r-b.r),abs(a.g-b.g)),max(abs(a.b-b.b),abs(a.a-b.a))));}
   void main(){vec4 c=texture2D(ink,v);vec4 a=I(vec2(0.));float e=0.;
    for(int i=0;i<3;i++){float w=float(i);if(w>=wide)break;e=max(e,max(D(a,I(vec2(w+1.,0.))),D(a,I(vec2(0.,w+1.)))));if(wide>1.5)e=max(e,D(a,I(vec2(w+1.)*.7071)));}
    vec3 bg=paper;if(dots>.5){vec2 q=(v/px-grid.xy)/grid.z;vec2 g=abs(fract(q)-.5)*grid.z;bg=mix(paper,paper*.86,step(max(.5-g.x+0.,0.)+max(.5-g.y,0.),-1.)+step(grid.z*.5-g.x,1.2)*step(grid.z*.5-g.y,1.2));}
    vec3 o=mix(bg,c.rgb,c.a);gl_FragColor=vec4(mix(o,line,e),1.);}`}));
  this.qscene=new T.Scene();this.qscene.add(this.quad);this.qcam=new T.OrthographicCamera(-1,1,1,-1,0,1);this.quad.frustumCulled=false;
  this.az=35;this.el=30;this.zoom=1;this.pan=[0,0];this.pad=[0,0,0,0];this.look='plugin';this.dots=true;this.size=[1,1];this.ss=1;
 }
 load(model,look=this.look){
  for(const k of ['m','g','s'])if(this[k]){this.scene.remove(this[k]);if(k!=='s')this[k].geometry.dispose();this[k]=null}
  this.look=look;this.model=model;this.levels=Math.max(0,...model.parts.map(p=>p.f||0));const geo=mesh(model,look);this.m=new T.Mesh(geo,this.mat);this.m.frustumCulled=false;this.m.renderOrder=3;this.scene.add(this.m);
  const gg=ground(model,look);if(gg){this.g=new T.Mesh(gg,this.gmat);this.g.frustumCulled=false;this.g.renderOrder=1;this.scene.add(this.g);this.s=new T.Mesh(geo,this.smat);this.s.frustumCulled=false;this.s.renderOrder=2;this.scene.add(this.s)}
  this.u.shade.value.set(...rgb(LOOKS[look].shade));this.u.top.value=Math.max(1,model.bounds.max[2]);
  if(model.base)this.u.plate.value.set(model.base[0]/2,model.base[1]/2);const b=model.bounds,q=model.base,min=b.min.slice(),max=b.max.slice();if(q){const s=model.spec.ground==='hills'?1.35:1;min[0]=Math.min(min[0],-q[0]/2*s);min[1]=Math.min(min[1],-q[1]/2*s);max[0]=Math.max(max[0],q[0]/2*s);max[1]=Math.max(max[1],q[1]/2*s)}this.box={min,max};
 }
 resize(w,h,ratio=1){this.size=[w,h];this.ratio=ratio;const W=Math.round(w*ratio),H=Math.round(h*ratio);this.r.setPixelRatio(1);this.r.setSize(W,H,false);const max=this.r.capabilities.maxTextureSize,s=Math.min(ratio>=1.8?1.5:2,max/Math.max(W,H));this.ss=s;
  for(const k of ['a','b'])this[k]?.dispose();const o={minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,type:T.UnsignedByteType,colorSpace:T.NoColorSpace,depthBuffer:true};this.a=new T.WebGLRenderTarget(W*s,H*s,o);this.b=new T.WebGLRenderTarget(W*s,H*s,{...o,minFilter:T.NearestFilter,magFilter:T.NearestFilter});this.c?.dispose();this.c=new T.WebGLRenderTarget(W*s,H*s,{...o,depthBuffer:false})}
 /** Encuadre: proyecta la caja del modelo y la ajusta al área libre de paneles (pad: arriba, derecha, abajo, izquierda). */
 frame(){const a=this.az*Math.PI/180,e=this.el*Math.PI/180,dir=[Math.sin(a)*Math.cos(e),-Math.cos(a)*Math.cos(e),Math.sin(e)],{min,max}=this.box,c=min.map((v,i)=>(v+max[i])/2),lift=this.u.lift.value*this.levels;
  const right=[Math.cos(a),Math.sin(a),0],up=[-Math.sin(a)*Math.sin(e),Math.cos(a)*Math.sin(e),Math.cos(e)];let R=0,U0=1/0,U1=-1/0;for(const x of [min[0],max[0]])for(const y of [min[1],max[1]])for(const z of [min[2],max[2]+lift]){const p=[x-c[0],y-c[1],z-c[2]],r=p[0]*right[0]+p[1]*right[1],u=p[0]*up[0]+p[1]*up[1]+p[2]*up[2];
    const corner=z>min[2]+.01&&this.model.base?1:1;R=Math.max(R,Math.abs(r)*corner);U0=Math.min(U0,u);U1=Math.max(U1,u)}
  // La caja sobra en las esquinas altas: el alto real se toma de la base y del volumen construido.
  const b=this.model.bounds;let u1=-1/0,u0=1/0;const test=(x,y,z)=>{const u=(x-c[0])*up[0]+(y-c[1])*up[1]+(z-c[2])*up[2];u0=Math.min(u0,u);u1=Math.max(u1,u)};for(const x of [b.min[0],b.max[0]])for(const y of [b.min[1],b.max[1]]){const s=this.model.base?.72:1;test(x*s,y*s,b.max[2]+lift);test(x,y,b.min[2])}for(const x of [min[0],max[0]])for(const y of [min[1],max[1]])test(x,y,min[2]);U0=u0;U1=u1;
  const [w,h]=this.size,[pt,pr,pb,pl]=this.pad,fw=Math.max(60,w-pl-pr),fh=Math.max(60,h-pt-pb),k=Math.max(R*2/fw,(U1-U0)/fh)*1.04/this.zoom;this.scale=k;const mu=(U0+U1)/2,ox=-(pl-pr)/2*k+this.pan[0]*k,oy=(pt-pb)/2*k+this.pan[1]*k+mu;
  this.cam.left=-w/2*k+ox;this.cam.right=w/2*k+ox;this.cam.top=h/2*k+oy;this.cam.bottom=-h/2*k+oy;const far=Math.hypot(...max.map((v,i)=>v-min[i]))*3+50+lift;this.cam.near=-far;this.cam.far=far;this.cam.position.set(...c);if(this.el>89.5)this.cam.up.set(-Math.sin(a),Math.cos(a),0);else this.cam.up.set(0,0,1);this.cam.lookAt(c[0]-dir[0],c[1]-dir[1],c[2]-dir[2]);this.cam.updateProjectionMatrix()}
 render(){if(!this.m||!this.a)return;this.frame();const L=LOOKS[this.look],r=this.r,q=this.quad.material.uniforms;
  for(const [t,ids] of [[this.a,0],[this.b,1]]){this.u.ids.value=ids;r.setRenderTarget(t);r.setClearColor(0,0);r.clear();r.render(this.scene,this.cam)}
  q.ink.value=this.a.texture;q.pid.value=this.b.texture;q.px.value.set(1/this.b.width,1/this.b.height);q.line.value.set(...rgb(L.line));q.paper.value.set(...rgb(L.paper));q.wide.value=Math.max(1,Math.min(3,Math.round(this.ratio*this.ss*(this.weight||.95))));
  const g=22*this.ratio*this.ss;q.dots.value=this.dots?1:0;q.grid.value.set((this.size[0]/2-this.pan[0]*0)*this.ratio*this.ss%g,this.size[1]/2*this.ratio*this.ss%g,g);
  r.setRenderTarget(this.c);r.render(this.qscene,this.qcam);r.setRenderTarget(null);if(!this.copy){this.copy=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{t:{value:null},px:{value:new T.Vector2()}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'precision highp float;varying vec2 v;uniform sampler2D t;uniform vec2 px;void main(){vec2 o=px*.5;gl_FragColor=(texture2D(t,v+o)+texture2D(t,v-o)+texture2D(t,v+vec2(o.x,-o.y))+texture2D(t,v+vec2(-o.x,o.y)))*.25;}'}));this.copy.frustumCulled=false;this.cscene=new T.Scene();this.cscene.add(this.copy)}
  this.copy.material.uniforms.t.value=this.c.texture;this.copy.material.uniforms.px.value.set(1/this.c.width,1/this.c.height);r.render(this.cscene,this.qcam)}
 image(w,h,type='image/png'){const keep=[...this.size,this.ratio],pad=this.pad,dots=this.dots;this.pad=[h*.06,w*.05,h*.06,w*.05];this.dots=false;this.resize(w,h,1);this.render();const url=this.canvas.toDataURL(type,.92);this.pad=pad;this.dots=dots;this.resize(...keep);this.render();return url}
}
