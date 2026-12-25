/* Blackline Axo · dibujo. Axonometría con tinta plana: una pasada guarda a qué plano pertenece cada punto y otra
   traza la línea negra donde el plano cambia. Las caras coplanares no llevan junta y las curvas sólo llevan contorno. */
import * as T from '/assets/three-cad3d-r160.module.js';
import {solids,faces} from './model.mjs';import {caps} from './caps.mjs';
import {LOOKS} from './looks.js?v=1';import {MATS} from './colors.mjs';
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
// Sombreado por orientación: arriba pleno, un costado apenas más oscuro, el otro un poco más. Nada de degradés.
const tone=(c,n)=>{const f=n[2]>.6?1:n[2]<-.6?.72:Math.abs(n[0])>Math.abs(n[1])?(n[0]>0?.9:.86):(n[1]<0?.965:.84);return c.map(v=>v*f)};
const lin=v=>v; // los colores se escriben tal cual en pantalla: es tinta, no luz
function hash(...a){let h=2166136261;for(const v of a){h^=v|0;h=Math.imul(h,16777619)}h^=h>>>13;h=Math.imul(h,1540483477);h^=h>>>15;return h>>>0}
const SKIN={wall:1,window:1,door:1,roof:2};
export function mesh(model,look){
 const pos=[],col=[],ids=[],ord=[],lvl=[],nrm=[],own=[],grp=[],skin=[],mat=[],L=LOOKS[look],inks=L.inks.map(rgb),top=Math.max(1,model.bounds.max[2]);let n=0;
 const push=(v,c,id,o,f,nn,w,g,kk,mm)=>{const r=(id&255)/255,gg=(id>>>8&255)/255,b=(id>>>16&255)/255;for(let i=1;i<v.length-1;i++)for(const q of [v[0],v[i],v[i+1]]){pos.push(q[0],q[1],q[2]);col.push(c[0],c[1],c[2]);ids.push(r,gg,b);ord.push(o);lvl.push(f);nrm.push(nn[0],nn[1],nn[2]);own.push(w);skin.push(SKIN[kk]||0);mat.push(mm||(kk==='plant'||kk==='tree'?21:0))}for(let i=1;i<v.length-1;i++)grp.push(g)};
 for(const p of solids(model.parts)){n++;const M=MATS[p.m],base=M&&!p.tint?rgb(M[3]):inks[p.c]||inks[0];let z=1e9;faces(p,v=>{for(const q of v)z=Math.min(z,q[2])});const o=Math.max(0,Math.min(1,z/top));
  faces(p,(v,nn,curve)=>{const nq=nn.map(x=>Math.round(x*200)),off=Math.round((v[0][0]*nn[0]+v[0][1]*nn[1]+v[0][2]*nn[2])*400);const who=p.k==='person';push(v,who?base:tone(base,nn),curve?hash(n,77,p.c):hash(...nq,off,p.c,p.f,p.k==='wall'?0:p.own||0),o,p.f||0,who?[0,0,0]:nn,p.own||0,p.g,p.k,who?22:M?M[2]:0)})}
 const G=new T.BufferGeometry(),A=(a,s)=>new T.BufferAttribute(new Float32Array(a),s);G.setAttribute('position',A(pos,3));G.setAttribute('ink',A(col,3));G.setAttribute('pid',A(ids,3));G.setAttribute('ord',A(ord,1));G.setAttribute('lvl',A(lvl,1));G.setAttribute('nrm',A(nrm,3));G.setAttribute('own',A(own.map(()=>0),1));G.setAttribute('skin',A(skin,1));G.setAttribute('mat',A(mat,1));G.userData={own,grp};return G;
}
function ground(model,look){
 const L=LOOKS[look],pos=[],col=[],ids=[],sh=[],nrm=[],put=(v,c,id,s=0)=>{for(let i=1;i<v.length-1;i++)for(const q of [v[0],v[i],v[i+1]]){pos.push(...q);col.push(...c);ids.push((id&255)/255,(id>>>8&255)/255,(id>>>16&255)/255);sh.push(s);nrm.push(0,0,s?1:0)}};
 if(!model.base)return null;const [w,d]=model.base,t=Math.max(.05,Math.max(w,d)*.022),z=-.004,top=rgb(L.ground),side=rgb(L.edge);
 if(model.spec.ground==='hills'){const n=34,W=w*1.9,D=d*1.9,hill=(x,y)=>{const u=Math.max(0,Math.abs(x)/(w/2)-.92),v=Math.max(0,Math.abs(y)/(d/2)-.92),e=Math.min(1,Math.hypot(u,v)*1.5);return z+e*Math.min(w,d)*.1*(Math.sin(x/w*7+1.3)+Math.cos(y/d*6-.6)+.55*Math.sin((x/w+y/d)*11))},P=(i,j)=>{const x=(i/n-.5)*W,y=(j/n-.5)*D;return [x,y,hill(x,y)]};
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){const a=P(i,j),b=P(i+1,j),c=P(i+1,j+1),e=P(i,j+1),flat=[a,b,c,e].every(q=>Math.abs(q[2]-z)<1e-6);put([a,b,c],top,flat?901:hash(i,j,5),1);put([a,c,e],top,flat?901:hash(i,j,5),1)}}
 else{const x=w/2,y=d/2,q=[[-x,-y],[x,-y],[x,y],[-x,y]];put(q.map(v=>[...v,z]),top,901,1);for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4];put([[...a,z-t],[...b,z-t],[...b,z],[...a,z]],side,902+i)}}
 const G=new T.BufferGeometry(),A=(a,s)=>new T.BufferAttribute(new Float32Array(a),s);G.setAttribute('position',A(pos,3));G.setAttribute('ink',A(col,3));G.setAttribute('pid',A(ids,3));G.setAttribute('ord',A(sh.map(()=>0),1));G.setAttribute('lvl',A(sh.map(()=>0),1));G.setAttribute('nrm',A(nrm,3));G.setAttribute('own',A(sh.map(()=>0),1));G.setAttribute('skin',A(sh.map(()=>0),1));G.setAttribute('mat',A(sh.map(v=>v?20:0),1));return G;
}
const VERT=`attribute vec3 ink,pid,nrm;attribute float ord,lvl,own,skin,mat;varying float vMat;varying vec3 vInk,vId,vN,vL,vP;varying float vOwn,vSkin;uniform float grow,lift,top;uniform mat4 sunM;uniform vec3 sun;
void main(){vec3 p=position;float t=clamp(grow*1.7-ord*.7,0.,1.);float e=1.-pow(1.-t,3.);p.z+=(1.-e)*top*.55;p.z+=lvl*lift;vP=position;vN=nrm;vOwn=own;vSkin=skin;vMat=mat;
 vec4 l=sunM*vec4(p+(mat>21.5?sun*1.1:nrm*.02),1.);vL=l.xyz/l.w*.5+.5;vInk=ink;vId=pid;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);if(t<=0.)gl_Position=vec4(2.,2.,2.,1.);}`;
/* La sombra es una tinta más: borde nítido, sin degradé. Se compara con lo que ve el sol y se promedian nueve puntos sólo para suavizar el filo. */
const CLIP=`uniform float cut,style,pass;uniform vec4 side;bool gone(){return vP.z>cut||dot(vP,side.xyz)>side.w;}`;
const FRAG=`precision highp float;varying vec3 vInk,vId,vN,vL,vP;varying float vOwn,vSkin,vMat;uniform float ids,sunOn,soft,hollow;uniform vec3 sun,dark,mark,view,black,paper;uniform sampler2D map;uniform float texel;${CLIP}
float lit(){if(sunOn<.5)return 1.;float n=length(vN)>.5?dot(vN,sun):1.;if(n<=.02)return 0.;if(vL.x<0.||vL.x>1.||vL.y<0.||vL.y>1.)return 1.;float s=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=step(vL.z-.0006,texture2D(map,vL.xy+vec2(float(i),float(j))*texel*soft).r);return s/9.;}
/* Tramas en metros reales, de un píxel de ancho; se apagan solas cuando de lejos serían un gris sucio. */
float H(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float L1(float x,float s){float q=x/s,w=fwidth(q);return (1.-smoothstep(.5,1.4,min(fract(q),1.-fract(q))/max(w,1e-5)))*(1.-smoothstep(.12,.3,w));}
float J(float x,float s,float w){float q=x/s;return (1.-smoothstep(.5,1.4,min(fract(q),1.-fract(q))/max(w/s,1e-5)))*(1.-smoothstep(.12,.3,w/s));}
uniform float grid;float weave(int m,vec2 u){float wx=fwidth(u.x),r;if(m==20)return grid*max(max(L1(u.x,1.),L1(u.y,1.))*.28,max(L1(u.x,5.),L1(u.y,5.))*.6);if(m==1||m==2){float h=m==1?.075:.2,l=m==1?.25:.4;r=floor(u.y/h);return max(L1(u.y,h),J(u.x+mod(r,2.)*l*.5,l,wx));}
 if(m==3){vec2 c=vec2(1.25,2.5),q=abs(fract(u/c)-.5)*c;float d=length(q-vec2(.36,.72))/max(wx,1e-5),o=.028/max(wx,1e-5);return max(max(L1(u.x,c.x),L1(u.y,c.y)),(1.-smoothstep(o,o+1.,d))*step(1.2,o));}
 if(m==4){r=floor(u.y/.28);float s=.45+.5*H(vec2(r,3.));return max(L1(u.y,.28),J(u.x+H(vec2(r,7.))*s,s,wx));}
 if(m==5){r=floor(u.y/.14);return max(L1(u.y,.14),J(u.x+H(vec2(r,1.))*2.4,2.4,wx));}
 if(m==6)return L1(u.x,.12);if(m==7)return max(L1(u.x,.3),L1(u.y,.3));if(m==8){r=floor(u.y/.3);float a=fract((u.x+mod(r,2.)*.11)/.22)-.5,w=fwidth(u.y);return max((1.-smoothstep(.5,1.4,abs(fract(u.y/.3)-.32+a*a*1.2)*.3/max(w,1e-5)))*(1.-smoothstep(.03,.08,w)),J(u.x+mod(r,2.)*.11,.22,wx)*step(.32,fract(u.y/.3)));}
 if(m==9)return L1(u.x,.45);if(m==10||m==12){float s=m==10?.42:.3;vec2 c=floor(u/s),q=(fract(u/s)-.5-.55*(vec2(H(c),H(c+9.))-.5))*s;float d=m==10?max(abs(q.x)-wx*.5,abs(q.y)-.06):abs(length(q)-.03-.03*H(c+3.))-wx*.4;return (1.-smoothstep(0.,wx,d))*(1.-smoothstep(.02,.06,wx));}
 if(m==11){float y=u.y+.05*sin(u.x*4.+floor(u.y/.35)*1.7);return L1(y,.35)*step(.35,H(vec2(floor(u.x/.7+H(vec2(floor(y/.35),2.))*3.),floor(y/.35))));}return 0.;}
vec2 flatten_(vec3 n){return abs(n.z)>.7?vP.xy:vec2(dot(vP.xy,normalize(vec2(-n.y,n.x)+1e-6)),vP.z/max(.35,sqrt(1.-n.z*n.z)));}
void main(){if(gone())discard;bool xr=style>2.5&&style<3.5,shell=vSkin>.5;if(xr&&(ids>.5||pass<.5)&&shell)discard;if(xr&&pass>.5&&!shell)discard;
 // Adentro de una pieza cortada sólo se ve su cara interior: ese es el negro del corte.
 bool in_=length(vN)>.5&&dot(vN,isOrthographic?view:cameraPosition-vP)<-.0005;if(in_&&hollow>.5)discard;gl_FragDepth=gl_FragCoord.z+(in_?5e-6:0.);if(ids>.5){gl_FragColor=in_?vec4(.02,.98,.5,1.):vec4(vId,1.);return;}
 vec3 c=vInk;if(style>.5&&style<1.5){float l=.86+.14*dot(vInk,vec3(.3,.6,.1));c=vec3(.985,.98,.97)*(vN.z>.6?1.:abs(vN.x)>abs(vN.y)?.93:.965)*mix(.94,1.,step(.12,l-.86));}else if(style>1.5&&style<2.5)c=paper;
 if(style>1.5&&style<2.5&&sunOn>.5&&!in_&&vMat<22.5)c*=mix(vec3(side.w<1e8?.88:.80),vec3(1.),dot(vN,sun)<=.02&&length(vN)>.5?1.:lit());if(style<1.5||style>2.5)c*=mix(style>.5&&style<1.5?vec3(.72,.75,.80):dark,vec3(1.),lit());if(vMat>.5&&!in_)c=mix(c,c*vec3(.60,.58,.60),weave(int(vMat+.5),flatten_(vN))*(style>1.5&&style<2.5?1.:.75));if(in_&&vMat<20.5)c=black;if(vMat>22.5)c=mix(vec3(.40,.42,.44),vec3(.86),L1((abs(vN.z)>.7?vP.x+vP.y:abs(vN.x)>abs(vN.y)?vP.y+vP.z:vP.x+vP.z)*.7071,.12));/* Muebles, puertas y equipos cortados: gris claro rayado, para que no se confundan con lo que sostiene la casa. */if(vMat>23.5)c=vec3(.9);
 if(vOwn>.5)c=mix(c,mark,step(5.,mod(gl_FragCoord.x+gl_FragCoord.y,10.))*.85);gl_FragColor=vec4(c,xr&&pass>.5?.2:1.);}`;
const DEPTH=`varying vec3 vP;${CLIP}void main(){if(gone())discard;gl_FragColor=vec4(1.);}`;
export class Stage{
 constructor(canvas){
  this.canvas=canvas;this.r=new T.WebGLRenderer({canvas,antialias:false,alpha:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});this.r.outputColorSpace=T.LinearSRGBColorSpace;this.r.autoClear=false;
  this.scene=new T.Scene();this.cam=new T.OrthographicCamera(-1,1,1,-1,-5000,5000);this.cam.up.set(0,0,1);
  this.u={grow:{value:1},lift:{value:0},top:{value:10},cut:{value:1e9},ids:{value:0},sun:{value:new T.Vector3(-.5,-.4,.77)},sunOn:{value:1},sunM:{value:new T.Matrix4()},map:{value:null},texel:{value:1/2048},soft:{value:.6},grid:{value:1},hollow:{value:0},dark:{value:new T.Vector3(.7,.73,.8)},mark:{value:new T.Vector3()},side:{value:new T.Vector4(1,0,0,1e9)},style:{value:0},pass:{value:0},view:{value:new T.Vector3(0,0,1)},black:{value:new T.Vector3()},paper:{value:new T.Vector3(1,1,1)}};
  const m=(o={},over={})=>new T.ShaderMaterial({vertexShader:VERT,fragmentShader:FRAG,uniforms:{...this.u,...over},side:T.DoubleSide,...o});
  this.mat=m();this.xmat=m({transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneFactor},{pass:{value:1}});this.gmat=m({},{grow:{value:1},cut:{value:1e9},lift:{value:0}});this.dmat=new T.ShaderMaterial({vertexShader:VERT,fragmentShader:DEPTH,uniforms:this.u,side:T.DoubleSide,colorWrite:false});
  const n=Math.min(4096,this.r.capabilities.maxTextureSize);this.sunT=new T.WebGLRenderTarget(n,n,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:true});this.sunT.depthTexture=new T.DepthTexture(n,n,T.UnsignedIntType);this.sunT.depthTexture.minFilter=this.sunT.depthTexture.magFilter=T.NearestFilter;this.u.map.value=this.sunT.depthTexture;this.u.texel.value=1/n;this.sunC=new T.OrthographicCamera(-1,1,1,-1,.1,10);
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
  for(const k of ['m','g'])if(this[k]){this.scene.remove(this[k]);this[k].geometry.dispose();this[k]=null}
  this.look=look;this.model=model;this.levels=Math.max(0,...model.parts.map(p=>p.f||0));const geo=mesh(model,look);this.m=new T.Mesh(geo,this.mat);this.m.frustumCulled=false;this.m.renderOrder=3;this.scene.add(this.m);
  const gg=ground(model,look);if(gg){this.g=new T.Mesh(gg,this.gmat);this.g.frustumCulled=false;this.g.renderOrder=1;this.scene.add(this.g)}
  const g0=rgb(LOOKS[look].ground),s0=rgb(LOOKS[look].shade);this.dark0=g0.map((v,i)=>Math.max(.5,Math.min(.95,s0[i]/v*.86)));this.shade(this.force||1);this.u.mark.value.set(...rgb(look==='cobalt'?'#ffc21a':'#2b62e3'));this.u.top.value=Math.max(1,model.bounds.max[2]);this.u.black.value.set(...rgb(LOOKS[look].line).map(v=>v+(1-v)*.3));this.u.paper.value.set(...rgb(LOOKS[look].paper));this.sunK='';if(this.marked)this.select(this.marked);
  const b=model.bounds,q=model.base,min=b.min.slice(),max=b.max.slice();if(q){const s=model.spec.ground==='hills'?1.35:1;min[0]=Math.min(min[0],-q[0]/2*s);min[1]=Math.min(min[1],-q[1]/2*s);max[0]=Math.max(max[0],q[0]/2*s);max[1]=Math.max(max[1],q[1]/2*s)}this.box={min,max};
 }
 /** Fuerza de la sombra: 1 es la tinta de sombra del estilo. Nunca baja de un gris medio: ninguna vista queda negra. */
 shade(f){this.force=f;const d=this.dark0;if(d)this.u.dark.value.set(...d.map(v=>Math.max(.55,1-(1-v)*f)))}
 /** Marca con un rayado las piezas elegidas. */
 select(list){this.marked=list;const G=this.m?.geometry;if(!G)return;const a=G.attributes.own,o=G.userData.own,on=new Set(list);for(let i=0;i<o.length;i++)a.array[i]=o[i]&&on.has(o[i])?1:0;a.needsUpdate=true}
 resize(w,h,ratio=1){this.size=[w,h];this.ratio=ratio;const W=Math.round(w*ratio),H=Math.round(h*ratio);this.r.setPixelRatio(1);this.r.setSize(W,H,false);const max=this.r.capabilities.maxTextureSize,s=Math.min(ratio>=1.8?1.5:2,max/Math.max(W,H));this.ss=s;
  for(const k of ['a','b'])this[k]?.dispose();const o={minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,type:T.UnsignedByteType,colorSpace:T.NoColorSpace,depthBuffer:true};this.a=new T.WebGLRenderTarget(W*s,H*s,o);this.b=new T.WebGLRenderTarget(W*s,H*s,{...o,minFilter:T.NearestFilter,magFilter:T.NearestFilter});this.c?.dispose();this.c=new T.WebGLRenderTarget(W*s,H*s,{...o,depthBuffer:false})}
 /** Encuadre: proyecta la caja del modelo y la ajusta al área libre de paneles (pad: arriba, derecha, abajo, izquierda). */
 frame(){if(this.eye){const e=this.eye,C=this.pcam||=new T.PerspectiveCamera(68,1,.08,900),q=e.pitch;C.aspect=this.size[0]/this.size[1];C.fov=this.size[0]<this.size[1]?84:68;C.up.set(0,0,1);C.position.set(e.x,e.y,e.z);C.lookAt(e.x+Math.sin(e.yaw)*Math.cos(q),e.y+Math.cos(e.yaw)*Math.cos(q),e.z+Math.sin(q));C.updateProjectionMatrix();C.updateMatrixWorld(true);return}
  const a=this.az*Math.PI/180,e=this.el*Math.PI/180,dir=[Math.sin(a)*Math.cos(e),-Math.cos(a)*Math.cos(e),Math.sin(e)],{min,max}=(this.fb?.box||this.box),c=min.map((v,i)=>(v+max[i])/2),lift=this.u.lift.value*this.levels;
  const right=[Math.cos(a),Math.sin(a),0],up=[-Math.sin(a)*Math.sin(e),Math.cos(a)*Math.sin(e),Math.cos(e)];let R=0,U0=1/0,U1=-1/0;for(const x of [min[0],max[0]])for(const y of [min[1],max[1]])for(const z of [min[2],max[2]+lift]){const p=[x-c[0],y-c[1],z-c[2]],r=p[0]*right[0]+p[1]*right[1],u=p[0]*up[0]+p[1]*up[1]+p[2]*up[2];
    const corner=z>min[2]+.01&&this.model.base?1:1;R=Math.max(R,Math.abs(r)*corner);U0=Math.min(U0,u);U1=Math.max(U1,u)}
  // La caja sobra en las esquinas altas: el alto real se toma de la base y del volumen construido.
  const b=this.fb?.b||this.model.bounds,based=this.fb?this.fb.base:this.model.base;let u1=-1/0,u0=1/0;const test=(x,y,z)=>{const u=(x-c[0])*up[0]+(y-c[1])*up[1]+(z-c[2])*up[2];u0=Math.min(u0,u);u1=Math.max(u1,u)};for(const x of [b.min[0],b.max[0]])for(const y of [b.min[1],b.max[1]]){const s=based?.72:1;test(x*s,y*s,b.max[2]+lift);test(x,y,b.min[2])}for(const x of [min[0],max[0]])for(const y of [min[1],max[1]])test(x,y,min[2]);U0=u0;U1=u1;
  const [w,h]=this.size,[pt,pr,pb,pl]=this.pad,fw=Math.max(60,w-pl-pr),fh=Math.max(60,h-pt-pb),k=Math.max(R*2/fw,(U1-U0)/fh)*1.04/this.zoom;this.scale=k;const pv=this.pivot,mu=pv?0:(U0+U1)/2;if(pv)c.splice(0,3,...pv);const ox=-(pl-pr)/2*k+this.pan[0]*k,oy=(pt-pb)/2*k+this.pan[1]*k+mu;
  this.cam.left=-w/2*k+ox;this.cam.right=w/2*k+ox;this.cam.top=h/2*k+oy;this.cam.bottom=-h/2*k+oy;const far=Math.hypot(...max.map((v,i)=>v-min[i]))*3+50+lift;this.cam.near=-far;this.cam.far=far;this.cam.position.set(...c);if(this.el>89.5)this.cam.up.set(-Math.sin(a),Math.cos(a),0);else this.cam.up.set(0,0,1);this.cam.lookAt(c[0]-dir[0],c[1]-dir[1],c[2]-dir[2]);this.cam.updateProjectionMatrix();if(this.shear){const p=this.cam.projectionMatrix.elements;p[8]+=p[0]*this.shear[0];p[9]+=p[5]*this.shear[1]}this.cam.updateMatrixWorld(true);this.cam.matrixWorldInverse.copy(this.cam.matrixWorld).invert();
  // Perspectiva: mismo punto de mira y mismo tamaño a esa distancia, así cambiar de una a otra no mueve el modelo.
  if(this.persp){const P=this.vcam||=new T.PerspectiveCamera(),A=this.cam,D=this.dist||h/2*k/Math.tan(19*Math.PI/180),up1=this.rise||0,n=Math.max(.05,D*.02),f=D+far*2+200,q=n/D;P.position.set(c[0]+dir[0]*D,c[1]+dir[1]*D,c[2]+dir[2]*D+up1);P.quaternion.copy(A.quaternion);P.updateMatrixWorld(true);P.matrixWorldInverse.copy(P.matrixWorld).invert();P.projectionMatrix.makePerspective(A.left*q,A.right*q,(A.top-up1)*q,(A.bottom-up1)*q,n,f);P.projectionMatrixInverse.copy(P.projectionMatrix).invert()}}
 get now(){return this.eye?this.pcam:this.persp?this.vcam:this.cam}
 /** Tapa de los cortes: se arma de nuevo sólo cuando cambia el modelo o el plano. */
 lid(){const u=this.u,s=u.side.value,z=u.cut.value,key=[this.m.geometry.id,z,s.x,s.y,s.z,s.w].join();if(key===this.lidK)return;this.lidK=key;if(this.lm){this.scene.remove(this.lm);this.lm.geometry.dispose();this.lm=null}
  const e=.0008,shape=(c,h)=>T.ShapeUtils.triangulateShape(c.map(q=>new T.Vector2(...q)),h.map(l=>l.map(q=>new T.Vector2(...q)))),L=[];try{if(z<this.model.bounds.max[2])L.push(...caps(this.model.parts,[0,0,1],z-e,shape).map(t=>({...t,n:[0,0,1]})));if(s.w<1e8)L.push(...caps(this.model.parts,[s.x,s.y,s.z],s.w-e,shape).map(t=>({...t,n:[s.x,s.y,s.z]})))}catch(x){console.warn('CORTE',x)}
  if(!L.length)return;const n=L.length*3,G=new T.BufferGeometry(),A=(k,f,g)=>{const a=new Float32Array(n*k);for(let i=0;i<n;i++)for(let j=0;j<k;j++)a[i*k+j]=g(L[i/3|0],i%3,j);G.setAttribute(f,new T.BufferAttribute(a,k))},id=hash(771,3),id2=hash(772,3),solid=t=>/^(?:wall|slab|column|beam|roof|stair|footing|ground)$/.test(t.k);A(3,'position',(t,i,j)=>t.tri[i][j]);A(3,'nrm',(t,i,j)=>t.n[j]);A(3,'pid',(t,i,j)=>((solid(t)?id:id2)>>>j*8&255)/255);A(3,'ink',()=>0);A(1,'lvl',t=>t.f);A(1,'mat',t=>solid(t)?23:24);for(const k of ['ord','own','skin'])A(1,k,()=>0);
  this.lm=new T.Mesh(G,this.mat);this.lm.frustumCulled=false;this.lm.renderOrder=5;this.scene.add(this.lm)}
 /** Pasada del sol: qué ve la luz desde su lugar. Se repite sólo cuando cambia el modelo, el sol, la altura de corte o la separación. */
 light(){const u=this.u;if(u.sunOn.value<.5)return;const key=[this.m.geometry.id,...u.sun.value.toArray(),u.cut.value,...u.side.value.toArray(),u.lift.value,u.grow.value].join();if(key===this.sunK)return;this.sunK=key;const {min,max}=this.box,l=u.lift.value*this.levels+(u.grow.value<1?u.top.value*.6:0),c=min.map((v,i)=>(v+max[i]+(i===2?l:0))/2),R=Math.hypot(...min.map((v,i)=>max[i]-v+(i===2?l:0)))/2+.5,d=u.sun.value,C=this.sunC;
  C.left=C.bottom=-R;C.right=C.top=R;C.near=.1;C.far=R*2+.2;C.position.set(c[0]+d.x*(R+.1),c[1]+d.y*(R+.1),c[2]+d.z*(R+.1));C.up.set(0,Math.abs(d.z)>.98?1:0,Math.abs(d.z)>.98?0:1);C.lookAt(...c);C.updateMatrixWorld(true);C.matrixWorldInverse.copy(C.matrixWorld).invert();C.updateProjectionMatrix();u.sunM.value.multiplyMatrices(C.projectionMatrix,C.matrixWorldInverse);
  const r=this.r,keep=u.map.value,g=this.g;u.map.value=null;this.m.material=this.dmat;const gh=this.gh;if(gh)gh.visible=false;if(g)g.visible=false;r.setRenderTarget(this.sunT);r.clear();r.render(this.scene,C);r.setRenderTarget(null);this.m.material=this.mat;if(gh)gh.visible=true;if(g)g.visible=true;u.map.value=keep}
 /** Vista previa de lo que se está por colocar: mismo dibujo, rayado como lo elegido. */
 ghost(model){if(this.gh){this.scene.remove(this.gh);this.gh.geometry.dispose();this.gh=null;this.sunK=''}if(!model||!model.parts.length)return;const G=mesh(model,this.look);G.attributes.own.array.fill(1);this.gh=new T.Mesh(G,this.mat);this.gh.frustumCulled=false;this.gh.renderOrder=4;this.scene.add(this.gh)}
 /** Persona que recorre la planta: se redibuja en cada paso, con su sombra. */
 walker(model){if(this.wk){this.scene.remove(this.wk);this.wk.geometry.dispose();this.wk=null;this.sunK=''}if(!model)return;this.wk=new T.Mesh(mesh(model,this.look),this.mat);this.wk.frustumCulled=false;this.scene.add(this.wk);this.sunK=''}
 /** Punto del modelo en píxeles de pantalla. */
 screen(x,y,z){const C=this.now,m=C.matrixWorldInverse.elements,p=C.projectionMatrix.elements,X=m[0]*x+m[4]*y+m[8]*z+m[12],Y=m[1]*x+m[5]*y+m[9]*z+m[13],Z=m[2]*x+m[6]*y+m[10]*z+m[14],W=p[3]*X+p[7]*Y+p[11]*Z+p[15];if(W<=0)return [-1e5,-1e5];return [((p[0]*X+p[4]*Y+p[8]*Z+p[12])/W+1)/2*this.size[0],(1-(p[1]*X+p[5]*Y+p[9]*Z+p[13])/W)/2*this.size[1]]}
 get walk(){return true}
 /** Rayo en metros que pasa por un punto de la pantalla. */
 ray(x,y){const N=this.now;if(N!==this.cam){const [w,h]=this.size,e=N.matrixWorld.elements,p=N.projectionMatrix.elements,X=(x/w*2-1+p[8])/p[0],Y=(1-y/h*2+p[9])/p[5],v=[0,1,2].map(i=>e[i]*X+e[4+i]*Y-e[8+i]),l=Math.hypot(...v);return {o:[e[12],e[13],e[14]],d:v.map(q=>q/l)}}
  const [w,h]=this.size,C=this.cam,e=C.matrixWorld.elements,X=(C.left+(C.right-C.left)*x/w),Y=(C.top+(C.bottom-C.top)*y/h);return {o:[0,1,2].map(i=>e[12+i]+e[i]*X+e[4+i]*Y+e[8+i]*4000),d:[-e[8],-e[9],-e[10]]}}
 triangles(){const G=this.m.geometry;return {P:G.attributes.position.array,L:G.attributes.lvl.array,own:G.userData.own,grp:G.userData.grp}}
 render(){if(!this.m||!this.a)return;this.frame();this.lid();const cam=this.now;{const e=cam.matrixWorld.elements;this.u.view.value.set(e[8],e[9],e[10])}this.light();const L=LOOKS[this.look],r=this.r,q=this.quad.material.uniforms;
  for(const [t,ids] of [[this.a,0],[this.b,1]]){this.u.ids.value=ids;r.setRenderTarget(t);r.setClearColor(0,0);r.clear();r.render(this.scene,cam);if(!ids&&this.u.style.value===3){const g=this.g;this.m.material=this.xmat;if(g)g.visible=false;r.render(this.scene,cam);this.m.material=this.mat;if(g)g.visible=true}}
  q.ink.value=this.a.texture;q.pid.value=this.b.texture;q.px.value.set(1/this.b.width,1/this.b.height);q.line.value.set(...rgb(L.line));q.paper.value.set(...rgb(L.paper));q.wide.value=Math.max(1,Math.min(3,Math.round(this.ratio*this.ss*(this.weight||.95))));
  const g=22*this.ratio*this.ss;q.dots.value=this.dots&&!this.eye?1:0;q.grid.value.set((this.size[0]/2-this.pan[0]*0)*this.ratio*this.ss%g,this.size[1]/2*this.ratio*this.ss%g,g);
  r.setRenderTarget(this.c);r.render(this.qscene,this.qcam);r.setRenderTarget(null);if(!this.copy){this.copy=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{t:{value:null},px:{value:new T.Vector2()}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'precision highp float;varying vec2 v;uniform sampler2D t;uniform vec2 px;void main(){vec2 o=px*.5;gl_FragColor=(texture2D(t,v+o)+texture2D(t,v-o)+texture2D(t,v+vec2(o.x,-o.y))+texture2D(t,v+vec2(-o.x,o.y)))*.25;}'}));this.copy.frustumCulled=false;this.cscene=new T.Scene();this.cscene.add(this.copy)}
  this.copy.material.uniforms.t.value=this.c.texture;this.copy.material.uniforms.px.value.set(1/this.c.width,1/this.c.height);r.render(this.cscene,this.qcam)}
 image(w,h,type='image/png'){const keep=[...this.size,this.ratio],pad=this.pad,dots=this.dots;this.pad=[h*.06,w*.05,h*.06,w*.05];this.dots=false;this.resize(w,h,1);this.render();const url=this.canvas.toDataURL(type,.92);this.pad=pad;this.dots=dots;this.resize(...keep);this.render();return url}
}
