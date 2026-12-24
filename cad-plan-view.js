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
 const n=Math.max(1,Math.min(6,o.leaves||1)),J=Math.min(.05,o.w*.08),f=Math.min(t,.05),in0=u0+J,in1=u1-J,W0=in1-in0,g=o.swing==='out'?-1:1,op=o.operation||'fixed';
 const slide=()=>{const m=Math.max(2,n),k=W0/m;for(let i=0;i<m;i++){const y=(m>=4&&i>=m/2?m-1-i:i)%2?.004:-.036;box(in0+k*i-(i?.025:0),y,in0+k*(i+1)+(i<m-1?.025:0),y+.032)}};
 if(o.kind==='door'){box(u0,-t,in0,t);box(in1,-t,u1,t);
  if(op==='sliding'){if(n>1)slide();else{const right=o.hinge==='right',d=W0*.55*(right?1:-1);box(in0+d,g*(t+.015),in1+d,g*(t+.055));line([in0,g*(t+.035)],[in1,g*(t+.035)],{dash:1})}}
  else if(op==='sectional'){line([in0,-t],[in1,-t]);line([in0,t],[in1,t],{dash:1})}
  else if(op==='fixed'){line([in0,-.012],[in1,-.012]);line([in0,.012],[in1,.012])}
  else if(op==='folding'){const m=Math.max(2,n+n%2),k=W0/m,h=Math.sqrt(Math.max(.0001,k*k-(k*.55)**2)),p=[[in0,g*t]];for(let i=1;i<=m;i++)p.push([in0+k*.55*i,g*(t+(i%2?h:0))]);out.push({pts:p.map(q=>at(...q))});line([in0,g*t],[in1,g*t],{dash:1})}
  else{const k=W0/n;for(let i=0;i<n;i++){let right=o.hinge==='right';if(n>1)right=i%2===0?right:!right;const x=right?in0+k*(i+1):in0+k*i,d=right?-1:1;for(const e of op==='double-acting'?[1,-1]:[g]){box(x,e*t,x+d*.04,e*(t+k));const p=[];for(let q=0;q<=14;q++){const b=Math.PI/2*q/14;p.push(at(x+d*k*Math.sin(b),e*(t+k*Math.cos(b))))}out.push({pts:p})}}}}
 else{line([u0,-t],[u1,-t]);line([u0,t],[u1,t]);box(u0,-f,in0,f);box(in1,-f,u1,f);if(op==='sliding')slide();else{line([in0,-.01],[in1,-.01]);line([in0,.01],[in1,.01]);const k=W0/n;for(let i=1;i<n;i++)box(in0+k*i-.02,-.03,in0+k*i+.02,.03)}}
 return out}
/** Lugar para un texto de w×h dentro de un rectángulo, pisando lo menos posible. boxes: [x0,y0,x1,y1] de lo dibujado. Devuelve el centro. */
function place(q,w,h,boxes){const cx=(q.x0+q.x1)/2,cy=(q.y0+q.y1)/2,X=Math.max(0,(q.x1-q.x0-w)/2),Y=Math.max(0,(q.y1-q.y0-h)/2);let best=[cx,cy],cost=1/0;for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){const x=cx+X*i/6*.96,y=cy+Y*j/6*.96;let c=(Math.abs(i)+Math.abs(j))*.004*w*h;for(const b of boxes){const u=Math.min(b[2],x+w/2)-Math.max(b[0],x-w/2),v=Math.min(b[3],y+h/2)-Math.max(b[1],y-h/2);if(u>0&&v>0)c+=u*v}if(c<cost-1e-9){cost=c;best=[x,y]}}return best}
/** Triángulos del lado que se ve de un plano de corte, pasados a la vista: x hacia la derecha, y hacia arriba, z hacia quien mira. t: 9 por triángulo; right, up, n: ejes; c: n·p del plano. */
function beyond(t,right,up,n,c){const out=[],dot=(a,k)=>a[0]*t[k]+a[1]*t[k+1]+a[2]*t[k+2];for(let k=0;k<t.length;k+=9){let P=[0,3,6].map(i=>[dot(right,k+i),dot(up,k+i),c-dot(n,k+i)]);if(P.every(p=>p[2]>0))continue;if(P.some(p=>p[2]>0)){const Q=[];for(let i=0;i<3;i++){const a=P[i],b=P[(i+1)%3];if(a[2]<=0)Q.push(a);if(a[2]<=0!==b[2]<=0){const u=a[2]/(a[2]-b[2]);Q.push(a.map((v,j)=>j===2?0:v+(b[j]-v)*u))}}P=Q}for(let i=1;i+1<P.length;i++)out.push(...P[0],...P[i],...P[i+1])}return Float64Array.from(out)}
const api=Object.freeze({grid,beyond,place,toilet,isToilet:n=>/inodoro|\bwc\b|toilet|water ?closet/i.test(n||''),top,tidy,opening,W,isBath:n=>BATH.test(n||''),kindOf:n=>BATH.test(n||'')?'bath':KITCHEN.test(n||'')?'kitchen':CAR.test(n||'')?'vehicle':'furniture',isColumn:n=>COLUMN.test(n||'')});global.BlacklinePlanView=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis==='object'?globalThis:window);
