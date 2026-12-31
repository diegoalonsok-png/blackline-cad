/* CAD2D3D · planta de arquitectura a partir del modelo (24 dic 2026).
   Cada mueble se dibuja entero, visto desde arriba, con lo que lo tapa resuelto; puertas y ventanas van con su símbolo.
   Entra geometría en metros y salen tramos [[x,y],[x,y]] o polilíneas. No depende del navegador. */
(function(global){
'use strict';
// Espesores en mm, los mismos que traen los layers del CAD por defecto.
const W={wall:.3,overhead:.2,furniture:.18,kitchen:.18,stairs:.18,bath:.15,floor:.13,vehicle:.13,door:.05,window:.05};
const BATH=/inodoro|\bwc\b|toilet|bidet|lavatorio|lavabo|vanitory|vanity|\bbasin|ba[ñn]era|\bbath|tub\b|ducha|shower|receptáculo|mingitorio|urinal/i,KITCHEN=/cocina|kitchen|mesada|heladera|fridge|\bstove\b|anafe|\bhorno|\boven|\bisla\b|\bisland\b|despensa|\bbarra\b|worktop|countertop/i,CAR=/\bautos?\b|\bcars?\b|\bcoches?\b|\bvehic|\bveh[ií]c|\bmotos?\b|motorcycle|\btrucks?\b|camion|\bvans?\b/i,COLUMN=/\bcolumnas?\b|\bcolumns?\b|\bpilar(?:es)?\b|\bpillars?\b/i;
/** Mapa de alturas de toda la escena, una sola vez. lists: triángulos de cada objeto. */
function grid(lists,most=120){let x0=1/0,x1=-1/0,y0=1/0,y1=-1/0;for(const t of lists)for(let i=0;i<t.length;i+=3){x0=Math.min(x0,t[i]);x1=Math.max(x1,t[i]);y0=Math.min(y0,t[i+1]);y1=Math.max(y1,t[i+1])}if(!(x1>=x0))return null;
 const res=Math.min(most,Math.sqrt(14e6/Math.max(.01,(x1-x0+.1)*(y1-y0+.1)))),X=x0-3/res,Y=y0-3/res,nx=Math.ceil((x1-X)*res)+4,ny=Math.ceil((y1-Y)*res)+4,Z=new Float32Array(nx*ny).fill(-1/0);
 for(const t of lists)for(let k=0;k<t.length;k+=9){const ax=(t[k]-X)*res,ay=(t[k+1]-Y)*res,az=t[k+2],bx=(t[k+3]-X)*res,by=(t[k+4]-Y)*res,bz=t[k+5],cx=(t[k+6]-X)*res,cy=(t[k+7]-Y)*res,cz=t[k+8],D=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(Math.abs(D)<1e-9)continue;
  const i0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),i1=Math.min(nx-1,Math.floor(Math.max(ax,bx,cx)-.5)),j0=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),j1=Math.min(ny-1,Math.floor(Math.max(ay,by,cy)-.5));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const px=i+.5,py=j+.5,v=((px-ax)*(cy-ay)-(py-ay)*(cx-ax))/D,w=((bx-ax)*(py-ay)-(by-ay)*(px-ax))/D;if(v<-1e-6||w<-1e-6||v+w>1+1e-6)continue;const z=az+(bz-az)*v+(cz-az)*w,c=j*nx+i;if(z>Z[c])Z[c]=z}}
 return {Z,X,Y,nx,ny,res}}
/** Dibujo de un objeto visto desde arriba. tris: Float64Array de 9 por triángulo. others: lo que puede taparlo; o.grid: el mapa de la escena, si ya está. */
function top(tris,others=[],o={}){
 if(!tris.length)return [];const S=o.grid||grid([tris,...others],150);if(!S)return [];const {Z,X,Y,nx,ny,res}=S;
 // Aristas propias: bordes sueltos, quiebres y siluetas.
 const E=new Map(),V=new Map(),id=(a)=>{const k=Math.round(tris[a]*2e3)+','+Math.round(tris[a+1]*2e3)+','+Math.round(tris[a+2]*2e3);let v=V.get(k);if(v===undefined){v=V.size;V.set(k,v)}return v};
 for(let k=0;k<tris.length;k+=9){const p=[k,k+3,k+6],q=p.map(id),u=[0,1,2].map(i=>tris[k+3+i]-tris[k+i]),v=[0,1,2].map(i=>tris[k+6+i]-tris[k+i]),m=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...m);if(l<1e-10)continue;m[0]/=l;m[1]/=l;m[2]/=l;
  for(let i=0;i<3;i++){const j=(i+1)%3,a=q[i],b=q[j];if(a===b)continue;const key=a<b?a+'_'+b:b+'_'+a;let e=E.get(key);if(!e){e={a:p[i],b:p[j],m:[]};E.set(key,e)}e.m.push(m)}}
 const crease=Math.cos((o.angle||32)*Math.PI/180);let L=[];
 for(const e of E.values()){const A=[tris[e.a],tris[e.a+1],tris[e.a+2]],B=[tris[e.b],tris[e.b+1],tris[e.b+2]],len=Math.hypot(B[0]-A[0],B[1]-A[1]);if(len<.004)continue;const M=e.m;let rank=0;if(M.length===1)rank=2;else for(let i=0;i<M.length&&rank<2;i++)for(let j=i+1;j<M.length;j++){const d=M[i][0]*M[j][0]+M[i][1]*M[j][1]+M[i][2]*M[j][2];if(M[i][2]>.03!==M[j][2]>.03&&(M[i][2]>.03||M[j][2]>.03))rank=Math.max(rank,2);else if(d<crease)rank=Math.max(rank,1)}
  if(!rank||M.every(m=>m[2]<=.001)&&M.length>1)continue;
  const steps=Math.max(2,Math.min(3000,Math.ceil(len*res)));let run=null,end=null;const put=()=>{if(run!==null&&(end-run)*len>.012)L.push({a:[A[0]+(B[0]-A[0])*run,A[1]+(B[1]-A[1])*run],b:[A[0]+(B[0]-A[0])*end,A[1]+(B[1]-A[1])*end],r:rank,l:(end-run)*len});run=null};
  for(let s=0;s<=steps;s++){const t=s/steps,i=Math.floor((A[0]+(B[0]-A[0])*t-X)*res),j=Math.floor((A[1]+(B[1]-A[1])*t-Y)*res),z=A[2]+(B[2]-A[2])*t;let low=1/0;for(let v=-1;v<=1;v++)for(let u=-1;u<=1;u++){const c=(j+v)*nx+i+u,q=i+u<0||j+v<0||i+u>=nx||j+v>=ny?-1/0:Z[c];if(q<low)low=q}let on=z>=low-.012;/* Junta entre dos losas a la misma altura: no es un borde. */if(on&&o.seams===false){const q=len?[-(B[1]-A[1])/len*2.6,(B[0]-A[0])/len*2.6]:[0,0],at=g=>{const u=Math.round(i+q[0]*g),v=Math.round(j+q[1]*g);return u<0||v<0||u>=nx||v>=ny?-1/0:Z[v*nx+u]},h=at(1),k=at(-1);if(Math.abs(h-k)<.012)on=false}if(on){if(run===null)run=t;end=t}else put()}put()}
 return tidy(L,o.gap??.018,o.max||420)}
/* Un dibujante no repite dos líneas a un centímetro: queda la más larga y se va la que la acompaña. */
function tidy(L,gap,max){L=merge(L);L.sort((p,q)=>q.r-p.r||q.l-p.l);const kept=[],C=.25,G=new Map(),cells=(s,f)=>{const n=Math.ceil(s.l/C)+1;let last='';for(let i=0;i<=n;i++){const k=Math.floor((s.a[0]+(s.b[0]-s.a[0])*i/n)/C)+','+Math.floor((s.a[1]+(s.b[1]-s.a[1])*i/n)/C);if(k!==last){f(k);last=k}}};
 for(const s of L){const ux=(s.b[0]-s.a[0])/s.l,uy=(s.b[1]-s.a[1])/s.l,near=new Set(),off=[];cells(s,k=>{const [i,j]=k.split(',').map(Number);for(let v=-1;v<=1;v++)for(let u=-1;u<=1;u++)for(const q of G.get((i+u)+','+(j+v))||[])near.add(q)});
  for(const q of near){const d0=(q.a[0]-s.a[0])*-uy+(q.a[1]-s.a[1])*ux,d1=(q.b[0]-s.a[0])*-uy+(q.b[1]-s.a[1])*ux;if(Math.abs(d0)>gap||Math.abs(d1)>gap)continue;const t0=(q.a[0]-s.a[0])*ux+(q.a[1]-s.a[1])*uy,t1=(q.b[0]-s.a[0])*ux+(q.b[1]-s.a[1])*uy;off.push([Math.min(t0,t1)-gap,Math.max(t0,t1)+gap])}
  off.sort((p,q)=>p[0]-q[0]);let t=0;const add=(u,v)=>{if(v-u<(s.r>1?.012:.03))return;const w={a:[s.a[0]+ux*u,s.a[1]+uy*u],b:[s.a[0]+ux*v,s.a[1]+uy*v],r:s.r,l:v-u};kept.push(w);cells(w,k=>{let g=G.get(k);if(!g)G.set(k,g=[]);g.push(w)})};for(const [u,v] of off){if(u>t)add(t,Math.min(u,s.l));t=Math.max(t,v);if(t>=s.l)break}if(t<s.l)add(t,s.l)}
 // Modelos muy detallados: queda la silueta y los quiebres más largos.
 if(kept.length>max){const s=kept.filter(q=>q.r>1),c=kept.filter(q=>q.r<2).sort((p,q)=>q.l-p.l);return [...s,...c.slice(0,Math.max(60,max-s.length))].map(q=>[q.a,q.b])}
 return kept.map(q=>[q.a,q.b])}
/* Une tramos alineados que se tocan: las caras trianguladas parten cada lado. */
function merge(L){const groups=new Map();for(const s of L){let a=Math.atan2(s.b[1]-s.a[1],s.b[0]-s.a[0]);if(a<0)a+=Math.PI;if(a>Math.PI-.0015)a=0;const u=[Math.cos(a),Math.sin(a)],d=-s.a[0]*u[1]+s.a[1]*u[0],k=Math.round(a*300)+'|'+Math.round(d*300);let g=groups.get(k);if(!g)groups.set(k,g={u,d,l:[]});const t=[s.a[0]*g.u[0]+s.a[1]*g.u[1],s.b[0]*g.u[0]+s.b[1]*g.u[1]].sort((p,q)=>p-q);g.l.push([t[0],t[1],s.r])}
 const out=[];for(const g of groups.values()){g.l.sort((p,q)=>p[0]-q[0]);let c=null;const put=()=>{if(c)out.push({a:[c[0]*g.u[0]-g.d*g.u[1],c[0]*g.u[1]+g.d*g.u[0]],b:[c[1]*g.u[0]-g.d*g.u[1],c[1]*g.u[1]+g.d*g.u[0]],r:c[2],l:c[1]-c[0]})};for(const q of g.l){if(c&&q[0]<=c[1]+.006){c[1]=Math.max(c[1],q[1]);c[2]=Math.max(c[2],q[2])}else{put();c=q.slice()}}put()}return out.filter(q=>q.l>.004)}
/** Inodoro visto de arriba. q: {x,y,r°,w,d}, back: lado del depósito (+1 en +y local, −1 en −y). */
function toilet(q,back=1){const a=(q.r||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),at=(u,v)=>[q.x+u*c-v*s,q.y+u*s+v*c],w=q.w/2,d=q.d/2,t=q.d*.26,y=v=>back*v,e=(rx,ry,v0)=>Array.from({length:28},(_,i)=>{const b=i/28*Math.PI*2;return at(rx*Math.cos(b),y(v0+ry*Math.sin(b)))}),v0=-(d-(q.d-t)/2);return [{pts:[at(-w,y(d-t)),at(w,y(d-t)),at(w,y(d)),at(-w,y(d))],closed:true},{pts:e(w*.86,(q.d-t)/2,v0),closed:true},{pts:e(w*.6,(q.d-t)/2*.68,v0-.0),closed:true}]}
/** Símbolo de una puerta o ventana. w: muro {x,y,r°,t}; o: {kind,offset,w,operation,leaves,hinge,swing}. Devuelve polilíneas {pts,closed,dash}. */
function opening(w,o){const a=(w.r||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),at=(u,v)=>[w.x+u*c-v*s,w.y+u*s+v*c],u0=(+o.offset||0)-o.w/2,u1=u0+ +o.w,t=w.t/2,out=[],line=(p,q,x={})=>out.push({pts:[at(...p),at(...q)],...x}),box=(a0,b0,a1,b1)=>out.push({pts:[at(a0,b0),at(a1,b0),at(a1,b1),at(a0,b1)],closed:true});
 const n=Math.max(1,Math.min(6,o.leaves||1)),win=o.kind!=='door',J=Math.min(win?.075:.05,o.w*.08),f=Math.min(t,.05),in0=u0+J,in1=u1-J,W0=in1-in0,g=o.swing==='out'?-1:1,op=o.operation||'fixed';
 const slide=()=>{const m=Math.max(2,n),k=W0/m;for(let i=0;i<m;i++){const y=(m>=4&&i>=m/2?m-1-i:i)%2?.004:-.036;box(in0+k*i-(i?.025:0),y,in0+k*(i+1)+(i<m-1?.025:0),y+.032);if(win){const a=in0+k*i-(i?.025:0),b=in0+k*(i+1)+(i<m-1?.025:0),z=Math.min(.05,k*.1);line([a+z,y],[a+z,y+.032],{thin:1});line([b-z,y],[b-z,y+.032],{thin:1});line([a+z,y+.016],[b-z,y+.016],{thin:1})}}};
 if(o.kind==='door'){box(u0,-t,in0,t);box(in1,-t,u1,t);
  if(op==='pocket'){const a=n>1?W0/2:W0,side=o.hinge==='right'?1:-1;line([in0,0],[in1,0]);for(const d of n>1?[-1,1]:[side]){const x=d<0?in0:in1;line([x,-.025],[x+d*a,-.025],{dash:1});line([x,.025],[x+d*a,.025],{dash:1});line([x+d*a,-.025],[x+d*a,.025],{dash:1})}}
  else if(op==='sliding'){if(n>1)slide();else{const right=o.hinge==='right',d=W0*.55*(right?1:-1);box(in0+d,g*(t+.015),in1+d,g*(t+.055));line([in0,g*(t+.035)],[in1,g*(t+.035)],{dash:1})}}
  else if(op==='pivot'){const pivot=in0+W0*(o.hinge==='right'?.68:.32);line([in0,0],[in1,0]);box(pivot-.028,-.028,pivot+.028,.028);const q=[];for(let i=0;i<=16;i++){const a=Math.PI/2*i/16;q.push(at(pivot+(in1-pivot)*Math.cos(a),g*(in1-pivot)*Math.sin(a)))}out.push({pts:q,dash:1});line([pivot,g*(in0-pivot)],[pivot,g*(in1-pivot)])}
  else if(op==='sectional'){line([in0,-t],[in1,-t]);line([in0,t],[in1,t],{dash:1})}
  else if(op==='fixed'){line([in0,-.012],[in1,-.012]);line([in0,.012],[in1,.012])}
  else if(op==='folding'){const m=Math.max(2,Math.min(12,o.leaves||2)),k=W0/m,h=Math.sqrt(Math.max(.0001,k*k-(k*.55)**2)),p=[[in0,g*t]];for(let i=1;i<=m;i++)p.push([in0+k*.55*i,g*(t+(i%2?h:0))]);out.push({pts:p.map(q=>at(...q))});line([in0,g*t],[in1,g*t],{dash:1})}
  else{const k=W0/n;for(let i=0;i<n;i++){let right=o.hinge==='right';if(n>1)right=i%2===0?right:!right;const x=right?in0+k*(i+1):in0+k*i,d=right?-1:1;for(const e of op==='double-acting'?[1,-1]:[g]){box(x,e*t,x+d*.04,e*(t+k));const p=[];for(let q=0;q<=14;q++){const b=Math.PI/2*q/14;p.push(at(x+d*k*Math.sin(b),e*(t+k*Math.cos(b))))}out.push({pts:p})}}}}
 else{line([u0,-t],[u1,-t]);line([u0,t],[u1,t]);/* Contramarco al ancho del muro, marco y hoja: tres piezas que se leen. */const C=Math.min(.03,J*.4),g_=Math.min(t,.07);box(u0,-g_,u0+C,g_);box(u1-C,-g_,u1,g_);box(u0+C,-f,in0,f);box(in1,-f,u1-C,f);if(op==='sliding')slide();else if(op==='casement'||op==='tilt-turn'||op==='fixed-casement'){const k=W0/n;for(let i=0;i<n;i++){const a=in0+k*i,b=in0+k*(i+1),left=i%2===0,z=Math.min(.05,k*.12);box(a,-.022,b,.022);line([a+z,-.022],[a+z,.022],{thin:1});line([b-z,-.022],[b-z,.022],{thin:1});line([a+z,0],[b-z,0],{thin:1});if(op==='fixed-casement'&&i===0)continue;const x=left?a:b,g0=left?1:-1;out.push({pts:[at(x,0),at(x+g0*.035,0),at(x+g0*.035,g*k*.6),at(x,g*k*.6)],closed:true,thin:1});const P=[];for(let j=0;j<=12;j++){const u=Math.PI/2*j/12;P.push(at(x+g0*k*.6*Math.cos(u),g*k*.6*Math.sin(u)))}out.push({pts:P,thin:1})}}
 else if(op==='pivot'){line([in0,0],[in1,0]);const x=(in0+in1)/2;box(x-.02,-.02,x+.02,.02);line([x,-W0*.4],[x,W0*.4],{thin:1})}
 else if(op==='sash'||op==='fixed-awning'){line([in0,-.025],[in1,-.025]);line([in0,.025],[in1,.025]);if(op==='sash')line([in0,0],[in1,0],{dash:1});else line([(in0+in1)/2,-.06],[(in0+in1)/2,.06],{dash:1})}
 else{line([in0,-.01],[in1,-.01]);line([in0,.01],[in1,.01]);const k=W0/n;for(let i=1;i<n;i++)box(in0+k*i-.02,-.03,in0+k*i+.02,.03)}}
 return out}
/** Árbol en planta: copa irregular y ramas desde el centro. Siempre igual para el mismo lugar. */
function tree(x,y,r){let q=Math.abs(Math.round(x*73.1+y*191.7+r*57))%9973+1;const rnd=()=>(q=q*16807%2147483647)/2147483647,out=[],n=Math.max(16,Math.min(44,Math.round(r*18))),P=[];for(let i=0;i<n;i++){const a=i/n*Math.PI*2,k=(i%2?.9:1)*(.95+rnd()*.07);P.push([x+Math.cos(a)*r*k,y+Math.sin(a)*r*k])}out.push({pts:P,closed:true});const b=Math.max(5,Math.min(9,Math.round(4+r*2)));for(let i=0;i<b;i++){const a=(i+rnd()*.5)/b*Math.PI*2,l=r*(.62+rnd()*.2),m=[x+Math.cos(a)*l*.5,y+Math.sin(a)*l*.5],e=t=>[x+Math.cos(a+t)*l,y+Math.sin(a+t)*l];out.push({pts:[[x,y],m,e(0)]},{pts:[m,e(.24)]},{pts:[m,e(-.24)]})}return out}
/** Lugar para un texto de w×h dentro de un rectángulo, pisando lo menos posible. boxes: [x0,y0,x1,y1] de lo dibujado. Devuelve el centro. */
function place(q,w,h,boxes){const cx=(q.x0+q.x1)/2,cy=(q.y0+q.y1)/2,X=Math.max(0,(q.x1-q.x0-w)/2),Y=Math.max(0,(q.y1-q.y0-h)/2);let best=[cx,cy],cost=1/0;for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){const x=cx+X*i/6*.96,y=cy+Y*j/6*.96;let c=(Math.abs(i)+Math.abs(j))*.004*w*h;for(const b of boxes){const u=Math.min(b[2],x+w/2)-Math.max(b[0],x-w/2),v=Math.min(b[3],y+h/2)-Math.max(b[1],y-h/2);if(u>0&&v>0)c+=u*v}if(c<cost-1e-9){cost=c;best=[x,y]}}return best}
/** Triángulos del lado que se ve de un plano de corte, pasados a la vista: x hacia la derecha, y hacia arriba, z hacia quien mira. t: 9 por triángulo; right, up, n: ejes; c: n·p del plano. */
function beyond(t,right,up,n,c){const out=[],dot=(a,k)=>a[0]*t[k]+a[1]*t[k+1]+a[2]*t[k+2];for(let k=0;k<t.length;k+=9){let P=[0,3,6].map(i=>[dot(right,k+i),dot(up,k+i),c-dot(n,k+i)]);if(P.every(p=>p[2]>0))continue;if(P.some(p=>p[2]>0)){const Q=[];for(let i=0;i<3;i++){const a=P[i],b=P[(i+1)%3];if(a[2]<=0)Q.push(a);if(a[2]<=0!==b[2]<=0){const u=a[2]/(a[2]-b[2]);Q.push(a.map((v,j)=>j===2?0:v+(b[j]-v)*u))}}P=Q}for(let i=1;i+1<P.length;i++)out.push(...P[0],...P[i],...P[i+1])}return Float64Array.from(out)}
/* ---------- Grafismo de planta de muebles y artefactos (26 dic 2026) ----------
   Cada pieza se dibuja como en un plano de arquitecto, no como la sombra de su 3D: el inodoro con su mochila,
   el bidé sin mochila y con su grifería y desagüe en medio, la cama con almohadas y el embozo doblado, el placard
   con su barral y sus perchas. Ejes propios de la pieza: centro en (0,0), ancho W en u, fondo D en v, la pared
   (el respaldo, la cabecera, la mochila) en +v y el frente en -v. Todo en metros; salen polilíneas {pts,closed}. */
const SYM=(()=>{const T=Math.PI*2,S=[];
 const ring=(cx,cy,rx,ry,n=40,a0=0,a1=T)=>{const p=[],full=Math.abs(a1-a0-T)<1e-9,m=full?n:n+1;for(let i=0;i<m;i++){const a=a0+(a1-a0)*i/n;p.push([cx+rx*Math.cos(a),cy+ry*Math.sin(a)])}return p};
 const C=(cx,cy,r,n)=>({pts:ring(cx,cy,r,r,n||Math.max(16,Math.min(48,Math.round(r*260)))),closed:true});
 const E=(cx,cy,rx,ry,n=44)=>({pts:ring(cx,cy,rx,ry,n),closed:true});
 const L=(...pts)=>({pts});
 /** Rectángulo de esquinas redondeadas; r puede ser un número o [r de abajo a la izq., abajo der., arriba der., arriba izq.]. */
 const R=(x0,y0,x1,y1,r=0)=>{const q=Array.isArray(r)?r:[r,r,r,r],m=Math.min(x1-x0,y1-y0)/2,k=q.map(v=>Math.max(0,Math.min(v,m))),p=[],arc=(cx,cy,rr,a)=>{if(!rr){p.push([cx,cy]);return}const n=Math.max(3,Math.min(10,Math.round(rr*60)));for(let i=0;i<=n;i++){const b=a+Math.PI/2*i/n;p.push([cx+rr*Math.cos(b),cy+rr*Math.sin(b)])}};
  arc(x1-k[1],y0+k[1],k[1],-Math.PI/2);arc(x1-k[2],y1-k[2],k[2],0);arc(x0+k[3],y1-k[3],k[3],Math.PI/2);arc(x0+k[0],y0+k[0],k[0],Math.PI);return {pts:p,closed:true}};
 /** Huevo: ovalado, más ancho del lado de la pared (+v). Para la taza del inodoro y la del bidé. */
 const egg=(cx,cy,rx,ry,e=.14,n=48)=>{const p=[];for(let i=0;i<n;i++){const a=i/n*T,s=Math.sin(a);p.push([cx+rx*Math.cos(a)*(1+e*s),cy+ry*s])}return {pts:p,closed:true}};
 /** Grifería monocomando vista de arriba: el cuerpo y el pico hacia el frente. */
 const tap=(x,y,len=.08,r=.022)=>[C(x,y,r,18),R(x-.008,y-len,x+.008,y-r*.6,.008)];
 const out={
  wc(W,D){const t=Math.min(.2,D*.29),y1=D/2,yt=y1-t,bw=Math.min(W*.46,.19),f=-D/2,ry=(yt-f)/2+.012,cy=f+ry;
   return [R(-W/2+.005,yt,W/2-.005,y1,.03),R(-W/2+.025,yt+.022,W/2-.025,y1-.02,.018),R(-.032,yt+t*.42,.032,yt+t*.42+.024,.012),
    egg(0,cy,bw,ry,.16),egg(0,cy-.012,bw*.7,ry*.74,.2),E(0,cy-ry*.18,bw*.34,ry*.36,30),L([-bw*.72,yt-.006],[bw*.72,yt-.006])]},
  bidet(W,D){const y1=D/2,p=Math.min(.06,D*.1),f=-D/2,bw=Math.min(W*.46,.18),ry=(y1-p-f)/2+.008,cy=f+ry,by=cy-ry*.12;
   return [R(-W*.46,y1-p,W*.46,y1,.02),egg(0,cy,bw,ry,.1),egg(0,by,bw*.62,ry*.6,.06),C(0,by,.014,14),...tap(0,cy+ry*.66,ry*.3,.021),C(-bw*.5,cy+ry*.62,.011,12),C(bw*.5,cy+ry*.62,.011,12)]},
  basin(W,D){const n=W>=1.25?2:1,o=[R(-W/2,-D/2,W/2,D/2,.012),L([-W/2+.008,-D/2+.025],[W/2-.008,-D/2+.025])],cell=W/n;
   for(let i=0;i<n;i++){const cx=-W/2+cell*(i+.5),bw=Math.min(.27,cell/2-.07),bd=Math.min(.19,D*.36),cy=-D/2+.04+bd+.01;o.push(R(cx-bw,cy-bd,cx+bw,cy+bd,Math.min(bw,bd)*.85),R(cx-bw+.022,cy-bd+.022,cx+bw-.022,cy+bd-.022,Math.min(bw,bd)*.72),C(cx,cy,.017,14),...tap(cx,Math.min(D/2-.045,cy+bd+.045),.06))}
   return o},
  /* Auto moderno visto desde arriba, con la trompa hacia +x: carrocería de líneas curvas, parabrisas, techo panorámico, luneta, espejos, nervios del capó y ópticas finas. */
  car(W,D){const L_=Math.max(W,D),B=Math.min(W,D),k=L_/4.6,b=B/2.02,
    /* Curva suave que pasa por los puntos dados. */
    soft=(q,closed)=>{const n=q.length,at=i=>closed?q[(i+n)%n]:q[Math.max(0,Math.min(n-1,i))],out=[];for(let i=0;i<(closed?n:n-1);i++){const [p0,p1,p2,p3]=[at(i-1),at(i),at(i+1),at(i+2)];for(let j=0;j<5;j++){const t=j/5,h=v=>.5*(2*p1[v]+(p2[v]-p0[v])*t+(2*p0[v]-5*p1[v]+4*p2[v]-p3[v])*t*t+(3*p1[v]-p0[v]-3*p2[v]+p3[v])*t*t*t);out.push([h(0),h(1)])}}if(!closed)out.push(q[n-1]);return {pts:out.map(([x,y])=>[Math.max(-L_/2,Math.min(L_/2,x*k)),y*b]),closed:!!closed}},
    both=(q,closed)=>[soft(q,closed),soft(q.map(([x,y])=>[x,-y]),closed)],mirror=q=>[...q,...q.slice().reverse().map(([x,y])=>[x,-y])];
   const o=[soft(mirror([[2.3,.24],[2.24,.56],[2.02,.79],[1.5,.90],[.6,.885],[-.4,.89],[-1.35,.915],[-1.95,.85],[-2.22,.64],[-2.3,.28]]),true),
    soft(mirror([[1.30,.24],[1.20,.56],[1.02,.70],[.52,.60],[.62,.22]]),true),
    soft(mirror([[.44,.20],[.36,.55],[-.40,.585],[-1.02,.555],[-1.10,.20]]),true),
    soft(mirror([[-1.20,.20],[-1.12,.555],[-1.72,.66],[-1.92,.50],[-1.96,.18]]),true)];
   o.push(...both([[.90,.755],[.40,.675],[-.40,.69],[-1.25,.665],[-1.62,.72]]),...both([[2.12,.40],[1.75,.46],[1.32,.60]]),...both([[2.235,.30],[2.17,.55],[1.99,.755]]),...both([[2.19,.29],[2.11,.53],[1.95,.71]]),...both([[-2.25,.30],[-2.17,.58],[-2.0,.755]]),
    ...both([[.98,.90],[.93,1.0],[.80,1.01],[.76,.90]]),...both([[-.32,.89],[-.34,.69]]));
   return W>=D?o:o.map(q=>({...q,pts:q.pts.map(([u,v])=>[v,-u])}))},
  tub(W,D){const L_=Math.max(W,D),S_=Math.min(W,D),o=[R(-L_/2,-S_/2,L_/2,S_/2,.02)],a=.065,head=Math.min(.32,S_*.42);o.push(R(-L_/2+a,-S_/2+a,L_/2-a,S_/2-a,[head,.1,.1,head]),C(L_/2-a-.13,0,.026,16),C(L_/2-a-.13,0,.012,10),...tap(L_/2-.035,0,.0,.022).slice(0,1),R(L_/2-a-.004,-.05,L_/2-a+.012,.05,.006));
   return W>=D?o:o.map(q=>({...q,pts:q.pts.map(([u,v])=>[v,-u])}))},
  shower(W,D){const a=.04,o=[R(-W/2,-D/2,W/2,D/2,.01),R(-W/2+a,-D/2+a,W/2-a,D/2-a,.03)];for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]])o.push(L([x*(W/2-a-.03),y*(D/2-a-.03)],[x*.06,y*.06]));
   o.push(C(0,0,.05,20),C(0,0,.022,12),C(W/2-.2,D/2-.09,.075,24),L([W/2-.2,D/2-.016],[W/2-.2,D/2-.09+.075]),L([-W/2,-D/2-.012],[W/2,-D/2-.012]),L([-W/2,-D/2-.024],[W/2,-D/2-.024]));return o},
  bed(W,D,p={}){const mw=Math.min(W,Math.max(.8,(p.w||W))),side=(W-mw)/2>.3,o=[],y1=D/2,hb=.07,f=-D/2,x=mw/2;
   o.push(R(-x-.04,y1-hb,x+.04,y1,.01),R(-x,f,x,y1-hb,[.03,.03,0,0]));const n=mw>1.2?2:1,pw=(mw-.1-(n-1)*.06)/n,py1=y1-hb-.06,py0=py1-.36;
   for(let i=0;i<n;i++){const cx=-mw/2+.05+pw*(i+.5)+.06*i;o.push(R(cx-pw/2,py0,cx+pw/2,py1,.07),R(cx-pw/2+.03,py0+.03,cx+pw/2-.03,py1-.03,.05))}
   const top=py0-.09,fold=top-.3;o.push(R(-x+.012,f+.012,x-.012,top,[.03,.03,.02,.02]),L([-x+.012,fold],[x-.012,fold]),L([x-.4,fold],[x-.012,fold-.4]));
   if(side)for(const s of [-1,1]){const cx=s*(x+.06+Math.min(.22,(W-mw)/2-.1)),h=Math.min(.21,(W-mw)/2-.1),y=y1-.04-h;o.push(R(cx-h,y-h+.02,cx+h,y+h,.02),C(cx,y+.01,h*.5,26),C(cx,y+.01,h*.14,12))}
   return o},
  sofa(W,D,p={}){const n=Math.max(1,Math.round(p.seats||Math.round((W-.4)/.7)||1)),arm=Math.min(.2,W*.14),back=Math.min(.2,D*.24),o=[R(-W/2,-D/2,W/2,D/2,.06)];
   for(const s of [-1,1])o.push(R(s<0?-W/2:W/2-arm,-D/2,s<0?-W/2+arm:W/2,D/2-back+.02,[.05,.05,.02,.02]));o.push(L([-W/2+arm,D/2-back],[W/2-arm,D/2-back]));
   const cw=(W-2*arm)/n;for(let i=0;i<n;i++){const x0=-W/2+arm+cw*i+.008,x1=x0+cw-.016;o.push(R(x0,-D/2+.03,x1,D/2-back-.015,.05),R(x0+.02,D/2-back+.02,x1-.02,D/2-.035,.04))}return o},
  armchair(W,D){return out.sofa(W,D,{seats:1})},
  chair(W,D){const o=[R(-W/2+.02,-D/2,W/2-.02,D/2-.06,.05)];o.push({pts:ring(0,D/2-.2,W/2,.2,24,Math.PI*.18,Math.PI*.82).map(([u,v])=>[u,Math.min(D/2,v)]),closed:false},{pts:ring(0,D/2-.24,W/2-.03,.2,24,Math.PI*.2,Math.PI*.8),closed:false});return o},
  table(W,D){return [R(-W/2,-D/2,W/2,D/2,.015),R(-W/2+.035,-D/2+.035,W/2-.035,D/2-.035,.01)]},
  dining(W,D,p={}){if(p.loose)return out.table(W,D);const n=Math.max(1,Math.round((p.seats||6)/2)),tw=Math.min(W,n*.65+.25),td=Math.min(.95,D*.52),o=[R(-tw/2,-td/2,tw/2,td/2,.02),R(-tw/2+.035,-td/2+.035,tw/2-.035,td/2-.035,.01)],cw=.44,cd=Math.min(.48,(D-td)/2+.12);
   const chair=(cx,s)=>{const y0=s*(td/2-.1),y1=s*(td/2-.1+cd);const lo=Math.min(y0,y1),hi=Math.max(y0,y1);o.push(R(cx-cw/2,lo,cx+cw/2,hi,.05),s>0?R(cx-cw/2+.03,hi-.06,cx+cw/2-.03,hi,.03):R(cx-cw/2+.03,lo,cx+cw/2-.03,lo+.06,.03))};
   for(let i=0;i<n;i++)for(const s of [-1,1])chair((i-(n-1)/2)*.65*Math.min(1,tw/(n*.65+.25)),s);return o},
  coffee(W,D){const r=Math.min(W,D)/2;return Math.abs(W-D)<.08?[C(0,0,r),C(0,0,r-.035)]:[R(-W/2,-D/2,W/2,D/2,Math.min(W,D)*.3),R(-W/2+.035,-D/2+.035,W/2-.035,D/2-.035,Math.min(W,D)*.26)]},
  desk(W,D){const td=Math.min(D,.75),y0=D/2-td,o=[R(-W/2,y0,W/2,D/2,.012),R(-.36,D/2-.2,.36,D/2-.17,.008),R(-.22,D/2-.42,.22,D/2-.28,.012)];
   if(D-td>.25)o.push(...out.chair(.5,.5).map(q=>({...q,pts:q.pts.map(([u,v])=>[u,-v+y0-.25+.1])})));return o},
  wardrobe(W,D){const o=[R(-W/2,-D/2,W/2,D/2,.008),L([-W/2,-D/2+.025],[W/2,-D/2+.025]),L([-W/2+.02,.02],[W/2-.02,.02])],n=Math.max(2,Math.round((W-.1)/.15));
   for(let i=0;i<n;i++){const x=-W/2+.08+(W-.16)*i/(n-1),dx=.05;o.push(L([x-dx,.02-D*.32],[x+dx,.02+D*.32]))}o.push(L([0,-D/2+.025],[0,-D/2]));return o},
  shelf(W,D){const o=[R(-W/2,-D/2,W/2,D/2,.006),R(-W/2+.02,-D/2+.02,W/2-.02,D/2-.02,.004)],n=Math.max(1,Math.round(W/.6));for(let i=1;i<n;i++)o.push(L([-W/2+W*i/n,-D/2],[-W/2+W*i/n,D/2]));return o},
  tv(W,D){return [R(-W/2,-D/2,W/2,D/2,.02),R(-W/2+.2,D/2-.09,W/2-.2,D/2-.04,.01),L([-.12,D/2-.04],[-.12,D/2-.01]),L([.12,D/2-.04],[.12,D/2-.01])]},
  kitchen(W,D,p={}){const o=[R(-W/2,-D/2,W/2,D/2,.006),L([-W/2,-D/2+.03],[W/2,-D/2+.03])],sx=p.sink==null?-W*.22:p.sink,hx=p.hob==null?W*.24:p.hob;
   if(p.sink!=='none'){const sw=Math.min(.7,W-.06),two=sw>=.62&&W>=2.2,bw=two?(sw-.05)/2:sw*.6,cy=-.02;for(let i=0;i<(two?2:1);i++){const cx=two?sx-sw/2+bw/2+i*(bw+.05):sx-sw/2+bw/2;o.push(R(cx-bw/2,cy-.18,cx+bw/2,cy+.18,.05),C(cx,cy,.022,14))}
    if(!two){const x0=sx-sw/2+bw+.04,x1=sx+sw/2;for(let x=x0+.03;x<x1-.02;x+=.04)o.push(L([x,cy-.15],[x,cy+.15]))}o.push(...tap(two?sx:sx-sw/2+bw/2,D/2-.06,.1))}
   if(p.hob!=='none'){const hw=Math.min(.58,W-.04);o.push(R(hx-hw/2,-.23,hx+hw/2,.23,.02));for(const [u,v,r] of [[-1,-1,.085],[1,-1,.06],[-1,1,.06],[1,1,.085]]){o.push(C(hx+u*hw*.24,v*.11,r),C(hx+u*hw*.24,v*.11,r*.45))}}return o},
  island(W,D){const td=Math.min(D,.95),o=[R(-W/2,D/2-td,W/2,D/2,.012),L([-W/2,D/2-td+.03],[W/2,D/2-td+.03])],n=Math.max(1,Math.floor(W/.62));if(D-td>.2)for(let i=0;i<n;i++){const x=(i-(n-1)/2)*.6;o.push(C(x,D/2-td-.18,.17),C(x,D/2-td-.18,.13))}return o},
  fridge(W,D){return [R(-W/2,-D/2,W/2,D/2,.02),R(-W/2+.025,-D/2+.06,W/2-.025,D/2-.025,.012),L([-W/2,-D/2+.04],[W/2,-D/2+.04]),R(-W/2+.06,-D/2,-W/2+.09,-D/2+.04,.006)]},
  washer(W,D,p={}){const r=Math.min(W,D)*.38;/* Secarropas: el tambor con las ondas de aire. */if(p.use==='dryer')return [R(-W/2,-D/2,W/2,D/2,.025),L([-W/2,D/2-.09],[W/2,D/2-.09]),C(0,-.03,r),...[-.4,0,.4].map(v=>L([-r*.5,-.03+v*r],[-r*.17,-.03+v*r+.02],[r*.17,-.03+v*r-.02],[r*.5,-.03+v*r])),C(W/2-.1,D/2-.045,.022,12)];return [R(-W/2,-D/2,W/2,D/2,.025),L([-W/2,D/2-.09],[W/2,D/2-.09]),C(0,-.03,r),C(0,-.03,r*.74),C(W/2-.1,D/2-.045,.022,12),R(-W/2+.06,D/2-.065,-W/2+.24,D/2-.03,.01)]},
  rug(W,D){const o=[R(-W/2,-D/2,W/2,D/2,.01),R(-W/2+.12,-D/2+.12,W/2-.12,D/2-.12,.005)];for(const s of [-1,1])for(let y=-D/2+.06;y<=D/2-.06;y+=.06)o.push(L([s*W/2,y],[s*(W/2+.04),y]));return o},
  lamp(W){const r=Math.min(.22,W/2);return [C(0,0,r),C(0,0,r*.3),L([-r*.55,0],[r*.55,0]),L([0,-r*.55],[0,r*.55])]},
 };
 return out})();
/** Qué pieza es, por su nombre en castellano o inglés. */
const KIND_OF=[['bidet',/\bbid[eé]t?\b|bidé/i],['wc',/inodor|\bwc\b|toilet|water ?closet|retrete/i],['tub',/ba[ñn]era|bathtub|\btub\b|hidromasaje|jacuzzi/i],['shower',/ducha|shower|receptác/i],['basin',/lavator|lavab|lavamanos|vanitor|vanity|\bbasin\b|washbasin/i],['bed',/\bcamas?\b|\bbeds?\b|sommier|matrimonial|cucheta/i],['armchair',/sill[oó]n(?! de \d)|armchair|butaca|bergère|orejero/i],['sofa',/sof[aá]|couch|divan/i],['dining',/comedor|dining|mesa (?:con |y )?sillas|mesa (?:de )?[4-9]|mesa-(?:seis|ocho|puesta)/i],['coffee',/ratona|coffee|mesa baja|auxiliar/i],['desk',/escritorio|\bdesk\b/i],['wardrobe',/placard|ropero|armario|wardrobe|closet|vestidor/i],['shelf',/bibliotec|estanter|shelf|bookcase/i],['tv',/\btv\b|telev|mueble-tv/i],['fridge',/helader|fridge|refrig/i],['washer',/lavarrop|washing|washer|lavadora/i],['island',/\bisla\b|island/i],['kitchen',/mesada|cocina|kitchen|anafe|\bhob\b/i],['chair',/\bsillas?\b|\bchairs?\b|taburete|\bstool/i],['table',/\bmesas?\b|\btables?\b/i]];
function kindOfPiece(n){n=String(n||'');for(const [k,re] of KIND_OF)if(re.test(n))return k;return ''}
/** La pieza de tipo k, de W×D, puesta en q={x,y,r°,m (espejo)} con su centro local en (cu,cv). */
function symbol(k,W,D,q={},o={}){const f=SYM[k];if(!f||!(W>.05&&D>.05))return null;let L;try{L=f(W,D,o)}catch(e){return null}const a=(q.r||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),cu=q.cu||0,cv=q.cv||0,g=q.m?-1:1;
 return L.filter(l=>l&&l.pts&&l.pts.length>1&&l.pts.every(p=>Number.isFinite(p[0])&&Number.isFinite(p[1]))).map(l=>({pts:l.pts.map(([u,v])=>{u=u*g+cu;v+=cv;return [q.x+u*c-v*s,q.y+u*s+v*c]}),closed:!!l.closed}))}
const api=Object.freeze({symbol,kindOfPiece,hasSymbol:k=>!!SYM[k],tree,grid,beyond,place,toilet,isToilet:n=>/inodoro|\bwc\b|\btoilet\b|water ?closet/i.test(n||''),top,tidy,opening,W,isBath:n=>BATH.test(n||''),kindOf:n=>BATH.test(n||'')?'bath':KITCHEN.test(n||'')?'kitchen':CAR.test(n||'')?'vehicle':'furniture',isColumn:n=>COLUMN.test(n||'')});global.BlacklinePlanView=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis==='object'?globalThis:window);
