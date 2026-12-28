/* Blackline Axo · dibujo sin WebGL (23 dic 2026). El mismo método que draw.js hecho en el procesador: un buffer de profundidad,
   otro que guarda a qué plano pertenece cada punto, y línea negra donde el plano cambia. Para equipos sin placa gráfica o con
   el 3D bloqueado. Mientras se mueve dibuja a tamaño simple; al quedarse quieto, al doble y suavizado. */
import {solids,faces} from './model.mjs';import {caps} from './caps.mjs';
import {LOOKS} from './looks.js?v=4';import {MATS} from './colors.mjs';
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),pack=(r,g,b)=>255<<24|b<<16|g<<8|r;
const shadeOf=n=>n[2]>.6?1:n[2]<-.6?.72:Math.abs(n[0])>Math.abs(n[1])?(n[0]>0?.9:.86):(n[1]<0?.965:.84);
function hash(...a){let h=2166136261;for(const v of a){h^=v|0;h=Math.imul(h,16777619)}h^=h>>>13;h=Math.imul(h,1540483477);h^=h>>>15;return h||1}
export class FlatStage{
 constructor(canvas){this.canvas=canvas;this.x=canvas.getContext('2d');this.az=35;this.el=30;this.zoom=1;this.pan=[0,0];this.pad=[0,0,0,0];this.dots=true;this.size=[1,1];this.ratio=1;this.look='plugin';const v=n=>({value:n});this.flat=true;this.plain=null;const S={x:1,y:0,z:0,w:1e9,set(x,y,z,w){Object.assign(S,{x,y,z,w})},toArray:()=>[S.x,S.y,S.z,S.w]};this.u={grow:v(1),lift:v(0),cut:v(1e9),side:v(S)}}
 load(model,look=this.look){
  this.look=look;this.model=model;this.levels=Math.max(0,...model.parts.map(p=>p.f||0));const L=LOOKS[look],inks=L.inks.map(rgb),top=Math.max(1,model.bounds.max[2]);
  const P=[],C=[],I=[],N=[],O=[],F=[],W=[],Q=[];let n=0;const push=(v,c,id,nn,o,f,w,g)=>{const k=shadeOf(nn),q=pack(...c.map(u=>Math.round(u*k)));for(let i=1;i<v.length-1;i++){P.push(...v[0],...v[i],...v[i+1]);C.push(q);I.push(id);N.push(...nn);O.push(o);F.push(f);W.push(w,w,w);Q.push(g)}};
  for(const p of solids(model.parts)){n++;let z=1e9;faces(p,v=>{for(const q of v)z=Math.min(z,q[2])});const o=Math.max(0,Math.min(1,z/top));faces(p,(v,nn,curve)=>{const off=Math.round((v[0][0]*nn[0]+v[0][1]*nn[1]+v[0][2]*nn[2])*400);push(v,MATS[p.m]&&!p.tint?rgb(MATS[p.m][3]):inks[p.c]||inks[0],curve?hash(n,77,p.c):hash(...nn.map(u=>Math.round(u*200)),off,p.c,p.f,p.k==='wall'?0:p.own||0),nn,o,p.f||0,p.own||0,p.g)})}
  this.t={P:new Float32Array(P),C:new Int32Array(C),I:new Int32Array(I),N:new Float32Array(N),O:new Float32Array(O),F:new Float32Array(F),n:C.length,W,Q};this.T=null;if(this.marked)this.select(this.marked);
  this.g=[];if(model.base){const [w,d]=model.base,x=w/2,y=d/2,t=Math.max(.05,Math.max(w,d)*.022),q=[[-x,-y],[x,-y],[x,y],[-x,y]],top=rgb(L.ground),side=rgb(L.edge);
   if(model.spec.ground==='hills'){const n=34,W=w*1.9,D=d*1.9,hill=(x,y)=>{const u=Math.max(0,Math.abs(x)/(w/2)-.92),v=Math.max(0,Math.abs(y)/(d/2)-.92),e=Math.min(1,Math.hypot(u,v)*1.5);return e*Math.min(w,d)*.1*(Math.sin(x/w*7+1.3)+Math.cos(y/d*6-.6)+.55*Math.sin((x/w+y/d)*11))},H=(i,j)=>{const x=(i/n-.5)*W,y=(j/n-.5)*D;return [x,y,hill(x,y)-.004]};for(let i=0;i<n;i++)for(let j=0;j<n;j++){const v=[H(i,j),H(i+1,j),H(i+1,j+1),H(i,j+1)];this.g.push({v,c:pack(...top),id:v.every(p=>Math.abs(p[2]+.004)<1e-6)?901:hash(i,j,5)})}}
   else{this.g.push({v:q.map(p=>[...p,-.004]),c:pack(...top),id:901});for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4];this.g.push({v:[[...a,-t],[...b,-t],[...b,-.004],[...a,-.004]],c:pack(...side),id:902+i})}}}
  const b=model.bounds,m=model.base,k=model.spec.ground==='hills'?1.35:1;this.box={min:b.min.slice(),max:b.max.slice()};if(m)for(const i of [0,1]){this.box.min[i]=Math.min(this.box.min[i],-m[i]/2*k);this.box.max[i]=Math.max(this.box.max[i],m[i]/2*k)}
 }
 /** Tapa del corte vertical: lo que sostiene la casa en gris oscuro; muebles y aberturas, en gris claro. */
 lid(){const S=this.u.side.value;if(S.w>1e8)return [];const k=[S.x,S.y,S.z,S.w].join();if(this.lidK!==k||this.lidM!==this.model){this.lidK=k;this.lidM=this.model;try{this.lidT=caps(this.model.parts,[S.x,S.y,S.z],S.w-.0008,c=>c.slice(2).map((_,i)=>[0,i+1,i+2])).map(t=>({v:t.tri,s:/^(?:wall|slab|column|beam|roof|stair|footing|ground)$/.test(t.k),c:/^(?:slab|roof|beam|footing)$/.test(t.k)}))}catch(e){this.lidT=[]}}return this.lidT}
 /* Mismas consultas que la versión con placa: elegir, ubicar puntos y marcar. */
 select(l){this.marked=l;this.on=new Set(l)}
 triangles(){if(!this.T){const L=new Float32Array(this.t.n*3);for(let i=0;i<this.t.n;i++)L.fill(this.t.F[i],i*3,i*3+3);this.T={P:this.t.P,L,own:this.t.W,grp:this.t.Q}}return this.T}
 screen(x,y,z){const v=this.v;return [(v.ox+(x*v.ca+y*v.sa)*v.k)/v.S,(v.oy-(-x*v.sa*v.se+y*v.ca*v.se+z*v.ce)*v.k)/v.S]}
 ray(x,y){const v=this.v,R=(x*v.S-v.ox)/v.k,U=(v.oy-y*v.S)/v.k,t=[v.sa*v.ce,-v.ca*v.ce,v.se],o=[0,1,2].map(i=>R*[v.ca,v.sa,0][i]+U*[-v.sa*v.se,v.ca*v.se,v.ce][i]+t[i]*4000);return {o,d:t.map(q=>-q)}}
 resize(w,h,ratio=1){this.size=[w,h];this.ratio=Math.min(ratio,1.5);this.canvas.width=Math.round(w*this.ratio);this.canvas.height=Math.round(h*this.ratio)}
 render(){clearTimeout(this.later);if(!this.model)return;this.paint(1);this.later=setTimeout(()=>this.paint(2),140)}
 paint(ss){
  const [W,H]=this.size,S=this.ratio*ss,w=this.canvas.width*ss,h=this.canvas.height*ss,L=LOOKS[this.look],a=this.az*Math.PI/180,e=this.el*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),ce=Math.cos(e),se=Math.sin(e),lift=this.u.lift.value,cut=this.u.cut.value,grow=this.u.grow.value,top=Math.max(1,this.model.bounds.max[2]);
  const U=p=>-p[0]*sa*se+p[1]*ca*se+p[2]*ce,R=p=>p[0]*ca+p[1]*sa,{min,max}=(this.fb?.box||this.box),b=this.fb?.b||this.model.bounds;let r0=1e9,r1=-1e9,u0=1e9,u1=-1e9;const pv=this.pivot;const hit=p=>{r0=Math.min(r0,R(p));r1=Math.max(r1,R(p));u0=Math.min(u0,U(p));u1=Math.max(u1,U(p))};
  for(const X of [min[0],max[0]])for(const Y of [min[1],max[1]])hit([X,Y,min[2]]);const q=this.model.base?.72:1;for(const X of [b.min[0],b.max[0]])for(const Y of [b.min[1],b.max[1]])hit([X*q,Y*q,b.max[2]+lift*this.levels]);
  const [pt,pr,pb,pl]=this.pad,k=Math.min(Math.max(60,W-pl-pr)/(r1-r0),Math.max(60,H-pt-pb)/(u1-u0))/1.04*this.zoom*S,ox=(pl+(W-pl-pr)/2-this.pan[0])*S-(pv?R(pv):(r0+r1)/2)*k,oy=(pt+(H-pt-pb)/2+this.pan[1])*S+(pv?U(pv):(u0+u1)/2)*k;if(ss===1||!this.v)this.v={ca,sa,ce,se,ox,oy,k,S};
  if(this.w!==w||this.h!==h){this.w=w;this.h=h;this.zb=new Float32Array(w*h);this.ib=new Int32Array(w*h);this.im=new ImageData(w,h);this.cb=new Int32Array(this.im.data.buffer)}
  const {zb,ib,cb}=this,paper=pack(...rgb(L.paper)),line=pack(...rgb(L.line)),shade=pack(...rgb(L.shade)),mark=pack(...rgb(this.look==='cobalt'?'#ffc21a':'#2b62e3'));zb.fill(-1e9);ib.fill(0);cb.fill(paper);
  // Triángulo con profundidad: mode 1 sólo tiñe la sombra donde ya está el terreno plano.
  const tri=(x0,y0,z0,x1,y1,z1,x2,y2,z2,c,id,mode)=>{const A=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);if(Math.abs(A)<1e-6)return;const ya=Math.max(0,Math.ceil(Math.min(y0,y1,y2)-.5)),yb=Math.min(h-1,Math.floor(Math.max(y0,y1,y2)-.5)),zx=((z1-z0)*(y2-y0)-(z2-z0)*(y1-y0))/A,zy=((x1-x0)*(z2-z0)-(x2-x0)*(z1-z0))/A;
   for(let y=ya;y<=yb;y++){const Y=y+.5;let l=1e9,r=-1e9;const edge=(ax,ay,bx,by)=>{if((ay<=Y)===(by<=Y))return;const X=ax+(Y-ay)*(bx-ax)/(by-ay);if(X<l)l=X;if(X>r)r=X};edge(x0,y0,x1,y1);edge(x1,y1,x2,y2);edge(x2,y2,x0,y0);if(r<l)continue;const xa=Math.max(0,Math.ceil(l-.5)),xb=Math.min(w-1,Math.floor(r-.5)),o=y*w;let z=z0+(xa+.5-x0)*zx+(Y-y0)*zy;
    if(mode){for(let i=o+xa;i<=o+xb;i++)if(ib[i]===901)cb[i]=c}else for(let i=o+xa;i<=o+xb;i++,z+=zx)if(z>zb[i]){zb[i]=z;ib[i]=id;cb[i]=c}}};
  const X=(x,y)=>ox+(x*ca+y*sa)*k,Yy=(x,y,z)=>oy-(-x*sa*se+y*ca*se+z*ce)*k,Dd=(x,y,z)=>(x*sa*ce-y*ca*ce+z*se)*k;
  const Z=this.plain,white=pack(255,255,255),side=this.u.side.value,on=side.w<1e8,far=p=>p[0]*side.x+p[1]*side.y+p[2]*side.z-side.w,
  /* Lo que queda delante del plano de corte se recorta triángulo por triángulo. */
  put=(V,c,id,mode)=>{let Q=V;if(on){const d=V.map(far);if(d.every(q=>q>0))return;if(d.some(q=>q>0)){Q=[];for(let i=0;i<V.length;i++){const j=(i+1)%V.length;if(d[i]<=0)Q.push(V[i]);if((d[i]<=0)!==(d[j]<=0)){const t=d[i]/(d[i]-d[j]);Q.push(V[i].map((q,m)=>q+(V[j][m]-q)*t))}}}}for(let i=1;i<Q.length-1;i++){const [p,q,r]=[Q[0],Q[i],Q[i+1]];tri(X(p[0],p[1]),Yy(...p),Dd(...p),X(q[0],q[1]),Yy(...q),Dd(...q),X(r[0],r[1]),Yy(...r),Dd(...r),c,id,mode)}};
  if(!Z)for(const g of this.g)for(let i=1;i<g.v.length-1;i++){const [p,q,r]=[g.v[0],g.v[i],g.v[i+1]];put([p,q,r],g.c,g.id,0)}
  const {P,C,I,N,O,F,n}=this.t,v=new Float32Array(9);
  for(const mode of this.g.length&&!Z&&!on?[1,0]:[0])for(let i=0;i<n;i++){
   if(!mode&&N[i*3]*sa*ce-N[i*3+1]*ca*ce+N[i*3+2]*se<=1e-4)continue;const t=Math.max(0,Math.min(1,grow*1.7-O[i]*.7));if(t<=0)continue;const up=F[i]*lift+Math.pow(1-t,3)*top*.55;let over=0;
   for(let j=0;j<3;j++){const x=P[i*9+j*3],y=P[i*9+j*3+1];let z=P[i*9+j*3+2];if(z>cut){z=cut;over++}z+=up;v[j*3]=x;v[j*3+1]=y;v[j*3+2]=z}if(over===3)continue;
   if(mode){for(let j=0;j<3;j++){const z=Math.max(0,v[j*3+2]);v[j*3]+=z*.42;v[j*3+1]+=z*.3;v[j*3+2]=0}}
   put([[v[0],v[1],v[2]],[v[3],v[4],v[5]],[v[6],v[7],v[8]]],Z?white:mode?shade:this.on?.size&&this.on.has(this.t.W[i*3])?mark:C[i],I[i],mode)}
  for(const q of this.lid())put(q.v,q.c?pack(178,180,183):q.s?pack(120,125,130):pack(248,248,248),q.c?773:q.s?771:772,0);
   /* Tapas del corte con su rayado, sobre el papel: el mueble con líneas finas y claras, la losa de hormigón con puntos. */{const st=Math.max(4,Math.round(5*S)),fl=pack(170,170,170),dk=pack(98,100,103);for(let y=0;y<h;y++)for(let x=0,i=y*w;x<w;x++,i++){const id=ib[i];if(id===772){if((x+y)%st===0)cb[i]=fl}else if(id===773){const cx=Math.floor(x/st),cy=Math.floor(y/st),hh=hash(cx,cy,7)>>>0;if(hh%5<2&&x%st===hh%st&&y%st===(hh>>>8)%st)cb[i]=dk}}}
  if(Z?.sun)this.cast(Z.sun,w,h,{ca,sa,ce,se,ox,oy,k});
  /* Optional Styles presentation pass: fine artistic grain on actual rendered
   * faces only, subtle contrast rather than new geometry. Do it only for the
   * final quality pass, not while the model is moving. */
  const enhanced=this.stylesDetail===true&&!Z&&ss>1;
  if(enhanced){for(let y=0;y<h;y++)for(let x=0,i=y*w;x<w;x++,i++){const id=ib[i];if(!id||id===901||id===771||id===772||id===773)continue;const n=(Math.imul((x>>2)+17,73856093)^Math.imul((y>>2)+29,19349663)^id)>>>0,g=((n^(n>>>13))&255)/255-.5,c=cb[i],lum=(c&255)*.3+(c>>>8&255)*.6+(c>>>16&255)*.1,fac=.96+.075*g+.045*(lum/255);cb[i]=pack(Math.min(255,Math.round((c&255)*fac)),Math.min(255,Math.round((c>>>8&255)*fac)),Math.min(255,Math.round((c>>>16&255)*fac)))}}
  const wide=Math.max(1,Math.round(S*.95));for(let y=0;y<h-wide;y++)for(let i=y*w,end=i+w-wide;i<end;i++){const id=ib[i];if(id!==ib[i+1]||id!==ib[i+w]||wide>1&&(id!==ib[i+wide]||id!==ib[i+wide*w])){if(enhanced&&id){const c=cb[i];cb[i]=pack(Math.round((c&255)*.20+(line&255)*.80),Math.round((c>>>8&255)*.20+(line>>>8&255)*.80),Math.round((c>>>16&255)*.20+(line>>>16&255)*.80))}else cb[i]=line}}
  if(ss===1)this.x.putImageData(this.im,0,0);else{const c=this.tmp||=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').putImageData(this.im,0,0);this.x.imageSmoothingEnabled=true;this.x.imageSmoothingQuality='high';this.x.drawImage(c,0,0,this.canvas.width,this.canvas.height)}
 }
 /** Sombras de fachada: se mira la casa desde el sol y se oscurece lo que el sol no ve. */
 cast(s,w,h,{ca,sa,ce,se,ox,oy,k}){const n=1100,b=this.model.bounds,c=b.min.map((v,i)=>(v+b.max[i])/2),R=Math.hypot(...b.min.map((v,i)=>b.max[i]-v))/2+.2,g=n/(2*R),m=Math.hypot(s[0],s[1])||1,u=[-s[1]/m,s[0]/m,0],v=[u[1]*s[2]*-1,u[0]*s[2],s[0]*u[1]-s[1]*u[0]],D=new Float32Array(n*n).fill(-1e9),{P,N}=this.t,at=(x,y,z)=>{x-=c[0];y-=c[1];z-=c[2];return [n/2+(x*u[0]+y*u[1])*g,n/2+(x*v[0]+y*v[1]+z*v[2])*g,x*s[0]+y*s[1]+z*s[2]]};
  const sd=this.u.side.value,cutting=sd.w<1e8,far=p=>p[0]*sd.x+p[1]*sd.y+p[2]*sd.z-sd.w,tris=[];for(let i=0;i<this.t.n;i++){let Q=[0,3,6].map(j=>[P[i*9+j],P[i*9+j+1],P[i*9+j+2]]);if(cutting){const f=Q.map(far);if(f.every(v=>v>0))continue;if(f.some(v=>v>0)){const V=Q;Q=[];for(let a=0;a<3;a++){const b=(a+1)%3;if(f[a]<=0)Q.push(V[a]);if((f[a]<=0)!==(f[b]<=0)){const t=f[a]/(f[a]-f[b]);Q.push(V[a].map((q,m)=>q+(V[b][m]-q)*t))}}}}for(let a=1;a<Q.length-1;a++)tris.push([Q[0],Q[a],Q[a+1]])}
  for(const V of tris){const [a,d,e]=V.map(p=>at(...p)),A=(d[0]-a[0])*(e[1]-a[1])-(e[0]-a[0])*(d[1]-a[1]);if(Math.abs(A)<1e-6)continue;const zx=((d[2]-a[2])*(e[1]-a[1])-(e[2]-a[2])*(d[1]-a[1]))/A,zy=((d[0]-a[0])*(e[2]-a[2])-(e[0]-a[0])*(d[2]-a[2]))/A,y0=Math.max(0,Math.ceil(Math.min(a[1],d[1],e[1])-.5)),y1=Math.min(n-1,Math.floor(Math.max(a[1],d[1],e[1])-.5));for(let y=y0;y<=y1;y++){const Y=y+.5;let l=1e9,r=-1e9;for(const [p,q] of [[a,d],[d,e],[e,a]]){if((p[1]<=Y)===(q[1]<=Y))continue;const X=p[0]+(Y-p[1])*(q[0]-p[0])/(q[1]-p[1]);l=Math.min(l,X);r=Math.max(r,X)}for(let x=Math.max(0,Math.ceil(l-.5));x<=Math.min(n-1,Math.floor(r-.5));x++){const z=a[2]+(x+.5-a[0])*zx+(Y-a[1])*zy,o=y*n+x;if(z>D[o])D[o]=z}}}
  const {zb,ib,cb}=this,dark=cutting?pack(224,224,224):pack(204,204,204),T=this.tone;/* tone: sombra a medida (Styles), multiplica el color de cada punto. */for(let y=0;y<h;y++)for(let x=0;x<w;x++){const o=y*w+x;if(!ib[o]||zb[o]<-1e8||ib[o]===771||ib[o]===772)continue;const r=(x+.5-ox)/k,U=(oy-y-.5)/k,d=zb[o]/k,q=at(r*ca-U*sa*se+d*sa*ce,r*sa+U*ca*se-d*ca*ce,U*ce+d*se),i=q[0]|0,j=q[1]|0;if(i>=0&&j>=0&&i<n&&j<n&&D[j*n+i]>q[2]+.03)cb[o]=T?pack(...[0,8,16].map((b,m)=>Math.round((cb[o]>>>b&255)*T[m]))):dark}}
 image(w,h,type='image/png'){clearTimeout(this.later);const keep=[...this.size,this.ratio],pad=this.pad;this.pad=[h*.06,w*.05,h*.06,w*.05];this.resize(w,h,1);this.paint(2);const u=this.canvas.toDataURL(type,.92);this.pad=pad;this.resize(...keep);this.render();return u}
}
