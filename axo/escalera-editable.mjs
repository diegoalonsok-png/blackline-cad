/* Axo · escalera paramétrica (31 dic 2026): una sola pieza para todas las formas.
 * Recta, en L, en U, caracol, curva y ovalada; con rellano o compensada; huellas, nariz, contrahuella,
 * fondo, zócalo, zancas, eje, barandas y material de cada parte. Metros; el arranque sube hacia +y. */
import {BLACK,A,GLASS} from './colors.mjs';
const R=Math.PI/180,near=(a,b,e=1e-6)=>Math.abs(a-b)<e,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const EDITABLE='stair-editable';
export const isEditable=o=>o===EDITABLE;
export const SHAPES=[['straight','Straight','Recta'],['l','L-shaped','En L'],['u','U-shaped','En U'],['spiral','Spiral','Caracol'],['curved','Curved','Curva'],['oval','Oval','Ovalada']];
export const UNDER=[['solid','Solid to the floor','Maciza hasta el piso'],['slab','Smooth sloping slab','Losa inclinada lisa'],['stepped','Folded slab','Losa plegada'],['stringers','Side stringers','Zancas laterales'],['beam','Central beam','Viga central'],['none','Treads only','Sólo huellas']];
const STUFF=[['concrete','Exposed concrete','Hormigón visto'],['wood','Wood','Madera'],['bim_oak','Oak','Roble'],['bim_walnut','Walnut','Nogal'],['bim_teak','Teak','Teca'],['metal','Metal','Metal'],['bim_black','Black steel','Acero negro'],['stone','Stone','Piedra'],['tile','Ceramic','Cerámica'],['brick','Brick','Ladrillo'],['plaster','Plaster','Revoque'],['glass','Glass','Vidrio']];
export const stairParams=({P,S,O})=>[
 O('shape','Shape','Forma',SHAPES,'u'),P('h','Total height','Altura total',.3,12,.01,'m',2.9),P('n','Risers','Cantidad de alzadas',2,60,1,'',18),P('w','Stair width','Ancho de escalera',.5,6,.01,'m',1.1),P('d','Tread depth','Huella',.2,.6,.005,'m',.28),
 S('land','Landing','Con rellano',true),P('ld','Landing depth (0 = stair width)','Fondo de rellano (0 = ancho)',0,5,.01,'m',0),P('n1','Risers in the first flight (0 = half)','Alzadas del primer tramo (0 = mitad)',0,40,1,'',0),P('nw','Winder treads','Escalones compensados',2,12,1,'',6),P('gap','Gap between flights','Ojo entre tramos',0,2,.01,'m',.1),S('left','Turns left','Gira a la izquierda',false),
 P('ri','Inner radius','Radio interior',.05,20,.01,'m',.1),P('turn','Turn','Giro',30,1080,5,'°',360),P('ov','Oval ratio','Proporción del óvalo',.4,2.5,.05,'',1.5),S('post','Central post','Eje central',true),
 P('tt','Tread thickness','Espesor de huella',.01,.2,.005,'m',.03),P('nose','Nosing','Nariz del escalón',0,.06,.005,'m',.02),S('riser','Riser board','Contrahuella (cubrepié)',true),S('skirt','Skirting on the sides','Zócalo lateral',false),
 O('under','Underside','Fondo de escalera',UNDER,'slab'),P('wt','Slab or stringer depth','Espesor de losa o zanca',.05,.5,.005,'m',.15),
 O('mTread','Tread material','Material de huella',STUFF,'wood'),O('mRiser','Riser material','Material de contrahuella',STUFF,'plaster'),O('mBody','Structure material','Material de estructura',STUFF,'concrete'),
 O('rail','Inner railing','Baranda interior',[['none','None','Sin baranda'],['wires','Cables','Cables'],['bars','Bars','Barrotes'],['glass','Glass','Vidrio'],['metal','Metal','Metal'],['wood','Wood','Madera']],'wires'),O('outer','Outer side','Lado exterior',[['none','None','Nada'],['hand','Wall handrail','Pasamanos en la pared'],['rail','Same railing','La misma baranda']],'hand'),P('rh','Railing height','Altura de baranda',.6,1.4,.01,'m',.95)];
/** Parámetros que valen para cada forma: el resto no se muestra. */
export const usesParam=(p,k)=>{const flat=['straight','l','u'].includes(p.shape),round=!flat;
 return ({d:flat,ld:p.land&&(p.shape==='straight'||p.shape==='u'),n1:flat&&(p.land||p.shape!=='straight'),nw:(p.shape==='l'||p.shape==='u')&&!p.land,gap:p.shape==='u',left:p.shape!=='straight',ri:round,turn:round,ov:p.shape==='oval',post:p.shape==='spiral',wt:!['solid','none'].includes(p.under),mRiser:p.riser,rh:p.rail!=='none'||p.outer!=='none'})[k]??true};
/* Recorte de un polígono convexo por el semiplano a la izquierda de a→b. */
const half=(P,a,b)=>{const o=[],s=q=>(b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0]);P.forEach((p,i)=>{const q=P[(i+1)%P.length],d=s(p),e=s(q);if(d>=-1e-9)o.push(p);if(d>1e-9&&e<-1e-9||d<-1e-9&&e>1e-9){const t=d/(d-e);o.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t])}});return o.filter((p,i)=>{const q=o[(i+1)%o.length];return Math.hypot(p[0]-q[0],p[1]-q[1])>1e-6})};
const rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
/** Escalones en planta, de abajo hacia arriba. {steps:[{P,front,back,dir,land,box}],inner,outer,r,n,going}.
 * El último nivel es la losa de llegada, así que hay n-1 huellas. inner y outer: recorrido de cada borde [x,y,escalón]. */
export function stairPlan(p){
 const n=Math.max(2,Math.round(p.n)),N=n-1,r=p.h/n,w=p.w,d=p.d,S=[],inner=[],outer=[],copy=L=>L.map(q=>q.slice()),add=(P,front,back,o={})=>S.push({P:copy(P),front:copy(front),back:copy(back),...o});
 const run=(k,at)=>{for(let i=0;i<k;i++)at(i)};
 if(p.shape==='straight'){
  const has=p.land&&N>=3,a=has?clamp(p.n1?p.n1-1:Math.floor(N/2),1,N-2):N,ld=has?Math.max(d,p.ld||w):0,L=(has?N-1:N)*d+ld;let y=-L/2;
  for(let i=0;i<N;i++){const D=has&&i===a?ld:d;add(rect(-w/2,y,w/2,y+D),[[-w/2,y],[w/2,y]],[[-w/2,y+D],[w/2,y+D]],{box:1,land:has&&i===a});for(const [E,x] of [[inner,-w/2],[outer,w/2]]){if(has&&i===a)E.push([x,y,i],[x,y+D,i]);else E.push([x,y+D/2,i])}y+=D}
  return done();
 }
 if(p.shape==='l'||p.shape==='u'){
  const U=p.shape==='u',K=p.land?1:Math.min(Math.max(2,Math.round(p.nw)),Math.max(2,N-2)),rest=Math.max(0,N-K),a=clamp(p.n1?p.n1-1:U&&p.land?Math.floor(n/2)-1:Math.floor(rest/2),0,rest),b=rest-a,g=U?p.gap/2:0,ld=U?Math.max(w*.6,p.ld||w):w;
  /* En U, el conjunto queda centrado como la escalera con descanso de siempre. */
  const long=Math.max(a,b)*d,L1=U?long-(long+ld)/2:a*d,x0=U?-g-w:-w/2,y0=L1-a*d;
  run(a,i=>{const y=y0+i*d;add(rect(x0,y,x0+w,y+d),[[x0,y],[x0+w,y]],[[x0,y+d],[x0+w,y+d]],{box:1});outer.push([x0,y+d/2,i]);inner.push([x0+w,y+d/2,i])});
  const C=U?rect(-g-w,L1,g+w,L1+ld):rect(-w/2,L1,w/2,L1+w),pv=U?[0,L1]:[w/2,L1],from=180,to=U?0:90,xe=x0+w;
  if(p.land){add(C,[[x0,L1],[xe,L1]],U?[[g,L1],[g+w,L1]]:[[w/2,L1],[w/2,L1+w]],{box:1,land:true});
   if(U){outer.push([-g-w,L1,a],[-g-w,L1+ld,a],[g+w,L1+ld,a],[g+w,L1,a]);inner.push([-g,L1,a],[g,L1,a])}else{outer.push([-w/2,L1,a],[-w/2,L1+w,a],[w/2,L1+w,a]);inner.push([w/2,L1,a])}}
  else for(let i=0;i<K;i++){const t0=(from+(to-from)*i/K)*R,t1=(from+(to-from)*(i+1)/K)*R,D=t=>[pv[0]+Math.cos(t)*20,pv[1]+Math.sin(t)*20];const Q=half(half(C,D(t0),pv),pv,D(t1));
   const hit=t=>{let best=0;C.forEach((p_,j)=>{const q=C[(j+1)%4],ex=q[0]-p_[0],ey=q[1]-p_[1],cx=Math.cos(t),cy=Math.sin(t),D_=cx*ey-cy*ex;if(Math.abs(D_)<1e-9)return;const s=((p_[0]-pv[0])*ey-(p_[1]-pv[1])*ex)/D_,v=((p_[0]-pv[0])*cy-(p_[1]-pv[1])*cx)/D_;if(v>=-1e-6&&v<=1+1e-6&&s>best)best=s});return [pv[0]+Math.cos(t)*best,pv[1]+Math.sin(t)*best]};
   const f=hit(t0),e=hit(t1),m=hit((t0+t1)/2);add(Q,[f,pv.slice()],[e,pv.slice()],{turn:1});outer.push([...m,a+i]);inner.push([pv[0]+Math.cos((t0+t1)/2)*Math.max(.02,g),pv[1]+Math.sin((t0+t1)/2)*Math.max(.02,g),a+i])}
  run(b,i=>{const s=a+K+i;if(U){const y=L1-i*d;add(rect(g,y-d,g+w,y),[[g+w,y],[g,y]],[[g+w,y-d],[g,y-d]],{box:1});outer.push([g+w,y-d/2,s]);inner.push([g,y-d/2,s])}else{const x=w/2+i*d;add(rect(x,L1,x+d,L1+w),[[x,L1+w],[x,L1]],[[x+d,L1+w],[x+d,L1]],{box:1});outer.push([x+d/2,L1+w,s]);inner.push([x+d/2,L1,s])}});
  if(!U){/* Centrar la L en su caja. */const X=S.flatMap(s=>s.P.map(q=>q[0])),Y=S.flatMap(s=>s.P.map(q=>q[1])),mx=(Math.min(...X)+Math.max(...X))/2,my=(Math.min(...Y)+Math.max(...Y))/2,mv=q=>{q[0]-=mx;q[1]-=my};S.forEach(s=>{s.P.forEach(mv);s.front.forEach(mv);s.back.forEach(mv)});inner.forEach(mv);outer.forEach(mv)}
  if(p.left)flip();return done();
 }
 /* Circulares y ovaladas: huellas de igual desarrollo en la línea de marcha. */
 const e=p.shape==='oval'?p.ov:1,ri=p.ri,ro=ri+w,rm=ri+Math.min(w*.62,Math.max(w/2,w-.6)),T=p.turn*R,at=(q,t)=>[(p.shape==='oval'?q+(e-1)*(ri+w/2):q)*Math.cos(t),q*Math.sin(t)],M=720,acc=[0];
 for(let i=1;i<=M;i++){const a=at(rm,T*(i-1)/M),b=at(rm,T*i/M);acc.push(acc[i-1]+Math.hypot(a[0]-b[0],a[1]-b[1]))}
 const ang=s=>{let i=1;while(i<M&&acc[i]<s)i++;const k=(s-acc[i-1])/(acc[i]-acc[i-1]||1);return T*(i-1+clamp(k,0,1))/M};
 const mid=p.land&&N>=5?Math.floor(N/2):-1,big=mid<0?1:Math.max(2,Math.min(4,(p.ld||w)/(acc[M]/(N+3)))),one=acc[M]/(N-1+big);let s=0;
 for(let i=0;i<N;i++){const D=i===mid?one*big:one,t0=ang(s),t1=ang(s+D);s+=D;const m=Math.max(1,Math.ceil((t1-t0)/.12)),I=[],O=[];for(let j=0;j<=m;j++){const t=t0+(t1-t0)*j/m;I.push(at(ri,t));O.push(at(ro,t))}
  add([...O,...I.reverse()],[at(ro,t0),at(ri,t0)],[at(ro,t1),at(ri,t1)],{turn:1,land:i===mid,arc:m});const ks=i===mid?[.02,.35,.65,.98]:[.5];for(const k of ks){outer.push([...at(ro,t0+(t1-t0)*k),i]);inner.push([...at(ri,t0+(t1-t0)*k),i])}}
 if(!p.left)flip();return done(one);
 function flip(){const f=q=>{q[0]=-q[0]};S.forEach(s=>{s.P.forEach(f);s.P.reverse();s.front.forEach(f);s.back.forEach(f)});inner.forEach(f);outer.forEach(f)}
 function done(going=d){return {steps:S,inner,outer,r,n,going}}
}
/** Datos para mostrar y para el intercambio BIM. rule = 2 contrahuellas + 1 huella. */
export function stairFacts(p){const q=stairPlan(p),X=q.steps.flatMap(s=>s.P.map(v=>v[0])),Y=q.steps.flatMap(s=>s.P.map(v=>v[1]));return {risers:q.n,treads:q.steps.length,riser:q.r,going:q.going,rule:2*q.r+q.going,w:Math.max(...X)-Math.min(...X),d:Math.max(...Y)-Math.min(...Y)}}
/** Avisos de comodidad y norma de vivienda, por región. No certifica. */
export function stairNotes(p,region='ar'){const f=stairFacts(p),o=[],L={ar:{r:.18,g:.26,w:.8},eu:{r:.185,g:.28,w:.8},us:{r:.196,g:.254,w:.914}}[region]||{r:.18,g:.26,w:.8},cm=v=>(v*100).toFixed(1).replace(/\.0$/,'');
 if(f.riser>L.r+.0005)o.push([`Riser ${cm(f.riser)} cm: more than ${cm(L.r)}. Add risers.`,`Alzada de ${cm(f.riser)} cm: más de ${cm(L.r)}. Sumá escalones.`]);if(f.going<L.g-.0005)o.push([`Tread ${cm(f.going)} cm: less than ${cm(L.g)}.`,`Huella de ${cm(f.going)} cm: menos de ${cm(L.g)}.`]);if(p.w<L.w-.0005)o.push([`Width ${cm(p.w)} cm: less than ${cm(L.w)}.`,`Ancho de ${cm(p.w)} cm: menos de ${cm(L.w)}.`]);if(f.rule<.6||f.rule>.66)o.push([`Two risers plus one tread: ${cm(f.rule)} cm (comfortable: 60 to 65).`,`Dos alzadas más una huella: ${cm(f.rule)} cm (cómodo: 60 a 65).`]);return o}
const area=P=>P.reduce((s,p,i)=>{const q=P[(i+1)%P.length];return s+p[0]*q[1]-q[0]*p[1]},0)/2;
/* Prisma con techo y piso por vértice. */
function prism(k,P,lo,hi,c,o,ears){if(area(P)<0)P=P.slice().reverse();const f=(v,q)=>typeof v==='function'?v(q):v,B=P.map(q=>[...q,f(lo,q)]),T=P.map(q=>[...q,f(hi,q)]);if(!T.some((q,i)=>q[2]-B[i][2]>1e-4))return;const polys=[];for(const t of ears(P.map((q,i)=>Object.assign(q.slice(),{i})))){polys.push(t.map(q=>T[q.i]),t.map(q=>B[q.i]).reverse())}P.forEach((_,i)=>{const j=(i+1)%P.length;polys.push([B[i],B[j],T[j],T[i]])});k.add({t:'mesh',polys,c,...o})}
export function buildEditable(k,p,c,{rail,ears}){
 const Q=stairPlan(p),{steps,r}=Q,N=steps.length,tt=Math.min(p.tt,r*.8),stuff=(m,o)=>({k:'stair',m,...o}),pitch=Math.hypot(1,r/Q.going),v=p.wt*pitch,solid=p.under==='solid',body=['solid','slab','stepped'].includes(p.under);
 const box=(P,z,h,o)=>{const X=P.map(q=>q[0]),Y=P.map(q=>q[1]),x0=Math.min(...X),x1=Math.max(...X),y0=Math.min(...Y),y1=Math.max(...Y);k.box((x0+x1)/2,(y0+y1)/2,z,x1-x0,y1-y0,h,c,o)};
 /* Cuánto avanza un punto dentro del escalón: 0 en la contrahuella, 1 en el fondo. */
 const go=s=>{const m=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2],d=(q,[a,b])=>{const L=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return Math.abs((b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0]))/L};return q=>{const x=d(q,s.front),y=d(q,s.back);return x+y<1e-9?0:x/(x+y)}};
 steps.forEach((s,i)=>{const z=(i+1)*r,top=z-tt,wide=s.land,tag={step:i+1,...(wide?{landing:1}:{})};
  /* Estructura. */
  if(body){const o=stuff(p.mBody,{...tag,body:1,tt});if(solid)s.box?box(s.P,0,top,o):prism(k,s.P,0,top,c,o,ears);
   else if(wide){const lo=Math.max(0,z-Math.max(v,tt+.05));s.box?box(s.P,lo,top-lo,o):prism(k,s.P,lo,top,c,o,ears);if(p.under==='slab'&&i>0){/* La losa del tramo muere en el rellano. */}}
   else{const f=go(s),lo=p.under==='slab'?q=>Math.max(0,z-r-v+f(q)*r):Math.max(0,z-r-v);if(p.under==='stepped'&&s.box)box(s.P,lo,top-lo,o);else prism(k,s.P,lo,top,c,{...o,...(s.box?{rect:1}:{})},ears)}}
  /* Huella con nariz: avanza sobre la contrahuella de abajo. */
  let P=s.P;if(p.nose>0){const [a,b]=s.front,L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,cx=s.P.reduce((n,q)=>n+q[0],0)/s.P.length,cy=s.P.reduce((n,q)=>n+q[1],0)/s.P.length;let nx=-(b[1]-a[1])/L,ny=(b[0]-a[0])/L;if((cx-a[0])*nx+(cy-a[1])*ny>0){nx=-nx;ny=-ny}
   P=s.P.map(q=>{const on=Math.abs((q[0]-a[0])*nx+(q[1]-a[1])*ny)<1e-5&&(Math.hypot(q[0]-a[0],q[1]-a[1])<=L+1e-5&&Math.hypot(q[0]-b[0],q[1]-b[1])<=L+1e-5);return on?[q[0]+nx*p.nose,q[1]+ny*p.nose]:q});s.nose=[nx,ny]}
  if(s.land&&P!==s.P&&s.box){/* El rellano en U sólo tiene nariz frente al primer tramo. */const [a,b]=s.front,[nx,ny]=s.nose||[0,0];box(s.P,top,tt,stuff(p.mTread,{...tag,tread:1}));const F=[a,b,[b[0]+nx*p.nose,b[1]+ny*p.nose],[a[0]+nx*p.nose,a[1]+ny*p.nose]];box(F,top,tt,stuff(p.mTread,{...tag,fin:1}))}
  else s.box?box(P,top,tt,stuff(p.mTread,{...tag,tread:1})):prism(k,P,top,z,c,stuff(p.mTread,{...tag,tread:1}),ears);
  /* Contrahuella. Con estructura maciza es un revestimiento de 12 mm. */
  if(p.riser){const [a,b]=s.front,L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L>.05){let [nx,ny]=s.nose||[0,0];if(!s.nose){nx=-(b[1]-a[1])/L;ny=(b[0]-a[0])/L;const cx=s.P.reduce((n,q)=>n+q[0],0)/s.P.length,cy=s.P.reduce((n,q)=>n+q[1],0)/s.P.length;if((cx-a[0])*nx+(cy-a[1])*ny>0){nx=-nx;ny=-ny}}const e=body?.012:-.018,F=[a,b,[b[0]+nx*e,b[1]+ny*e],[a[0]+nx*e,a[1]+ny*e]];prism(k,F,z-r,top,c,stuff(p.mRiser,{...tag,fin:1}),ears)}}
 });
 /* Zócalo, zancas o viga, siguiendo cada borde. */
 const lift=(E,off,dz)=>E.map(([x,y,i],j)=>{const a=E[Math.max(0,j-1)],b=E[Math.min(E.length-1,j+1)],L=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [x-(b[1]-a[1])/L*off,y+(b[0]-a[0])/L*off,(i+1)*r+dz]});
 /* El borde interior queda del lado hacia el que gira. */
 const turnRound=!['straight','l','u'].includes(p.shape),[inOff,outOff]=p.shape==='straight'||p.left?[-1,1]:[1,-1];
 const line=(E,s,m,o)=>{for(let i=1;i<E.length;i++)if(Math.hypot(E[i][0]-E[i-1][0],E[i][1]-E[i-1][1])>.01)k.bar(E[i-1],E[i],s,c,stuff(m,o))};
 const wayIn=(E,s,dz)=>lift(E,s,dz),A_=E=>E.length>1;
 if(p.under==='stringers')for(const [E,o] of [[Q.inner,inOff],[Q.outer,outOff]])if(A_(E)&&!(p.shape==='spiral'&&p.post&&E===Q.inner)){const l=wayIn(E,o*Math.min(.05,p.w*.1),-tt-p.wt/2);const a=l[0],z0=Math.max(p.wt/2,a[2]);l[0]=[a[0],a[1],z0];line(l,p.wt*.62,p.mBody,{strut:1})}
 if(p.under==='beam'){const l=Q.inner.map((q,j)=>[(q[0]+Q.outer[Math.min(j,Q.outer.length-1)][0])/2,(q[1]+Q.outer[Math.min(j,Q.outer.length-1)][1])/2,(q[2]+1)*r-tt-p.wt/2]);if(Q.inner.length===Q.outer.length)line(l.map((q,i)=>i?q:[q[0],q[1],Math.max(p.wt/2,q[2])]),p.wt,p.mBody,{strut:1});else for(const s of steps){const m=e=>[(e[0][0]+e[1][0])/2,(e[0][1]+e[1][1])/2],i=steps.indexOf(s),a=m(s.front),b=m(s.back);k.bar([...a,Math.max(p.wt/2,(i+(s.land?1:.5))*r-tt-p.wt/2)],[...b,Math.max(p.wt/2,(i+(s.land?1:1.5))*r-tt-p.wt/2)],p.wt,c,stuff(p.mBody,{strut:1}))}}
 if(p.under==='stringers'||p.under==='beam'){/* Rellano portante. */steps.forEach((s,i)=>{if(!s.land)return;const h=Math.max(.06,p.wt*.6),z=(i+1)*r-tt-h;s.box?box(s.P,z,h,stuff(p.mBody,{landing:1,body:1,tt})):prism(k,s.P,z,z+h,c,stuff(p.mBody,{landing:1,body:1,tt}),ears)})}
 if(p.skirt)for(const [E,o] of [[Q.inner,inOff],[Q.outer,outOff]])if(A_(E)&&!(p.shape==='spiral'&&p.post&&E===Q.inner))line(wayIn(E,o*.008,.06),.03,p.mTread,{fin:1});
 if(p.shape==='spiral'&&p.post)k.cyl(0,0,0,Math.max(.03,p.ri),p.h+(p.rail==='none'?0:p.rh),c,stuff(p.mBody,{post:1}));
 /* Barandas: los puntos en una misma línea forman un solo paño. */
 const panes=(E,fn)=>{let i=0;while(i<E.length-1){let j=i+1;const col=(a,b,q)=>{const L=Math.hypot(b[0]-a[0],b[1]-a[1]),t=L?((q[0]-a[0])*(b[0]-a[0])+(q[1]-a[1])*(b[1]-a[1]))/L/L:0;return Math.hypot(q[0]-a[0]-(b[0]-a[0])*t,q[1]-a[1]-(b[1]-a[1])*t)<.006&&Math.abs(a[2]+(b[2]-a[2])*t-q[2])<.012};while(j+1<E.length&&E.slice(i+1,j+1).every(q=>col(E[i],E[j+1],q)))j++;if(Math.hypot(E[j][0]-E[i][0],E[j][1]-E[i][1])>.03)fn(E[i],E[j]);i=j}};
 const guard=(E,off)=>panes(wayIn(E,off,0),(a,b)=>rail(k,a,b,p.rh,p.rail,p.rail==='wood'?A:c,1.2)),hand=(E,off)=>panes(wayIn(E,off,0),(a,b)=>{const o={k:'railing',wr:1},h=.9;k.bar([a[0],a[1],a[2]+h],[b[0],b[1],b[2]+h],.042,A,o)});
 const post=p.shape==='spiral'&&p.post;if(p.rail!=='none'&&Q.inner.length>1&&!post&&!(turnRound&&p.ri<.15))guard(Q.inner,inOff*(p.shape==='u'?.04:.05));
 if(Q.outer.length>1){if(p.outer==='rail'&&p.rail!=='none'||p.outer==='rail'&&p.rail==='none'){const s=p.rail;if(s!=='none')guard(Q.outer,outOff*.05)}else if(p.outer==='hand')hand(Q.outer,outOff*.07)}
 k.riser=r;
}
/** Pasa cualquier escalera a la editable, con la misma altura, cantidad de alzadas, ancho y lugar. fp(pieza) = caja en planta de sus escalones. */
export function toEditable(e,{clean,fp,defaults}){
 if(isEditable(e.o))return e;const p=e.p,o=e.o,base={...defaults,h:p.h},put=(q,r=e.r||0)=>{const {typeId,mt,tint,m,rep,...keep}=e,s=e.s||1;const n=clean({...keep,o:EDITABLE,r,p:{...base,...q}});if(!n)return null;/* Recta y en U comparten el origen; las demás se ubican por su caja. */const A=o!=='stair'&&o!=='ustair'&&fp(e),B=A&&fp(n);if(A&&B){n.x+=A[0]-B[0];n.y+=A[1]-B[1]}return clean({...n,...(m?{p:{...n.p,left:!n.p.left}}:{}),...(rep?{rep}:{}),...(s!==1?{s}:{})})};
 const rails=['wires','bars','glass'].includes(p.rail)?p.rail:p.rail==='none'?'none':'wires';
 if(o==='stair')return put({shape:'straight',land:false,n:Math.max(2,Math.ceil(p.h/p.r-1e-6)),w:p.w,d:p.d,under:p.open?'stringers':'slab',riser:!p.open,rail:rails,outer:rails==='none'?'none':'rail'});
 if(o==='ustair')return put({shape:'u',land:true,n:Math.max(4,Math.ceil(p.h/p.r-1e-6)),w:p.w,d:p.d,gap:p.gap,rail:rails,outer:rails==='none'||p.wallrail===false?'none':'hand'});
 const round=/spiral|curved|semicircle/.test(o),open=/open|steel|wood/.test(o);
 if(round){const D=p.diameter||0,ri=p.innerRadius??.1,w=D?D/2-ri:p.d||(p.w-ri);return put({shape:/spiral/.test(o)?'spiral':'curved',land:false,n:p.n||16,w:Math.max(.5,w),ri:Math.max(.05,ri),turn:p.turnAngle||p.a||360,left:!(p.clockwise||/clockwise/.test(o)),post:/spiral/.test(o)&&p.centerPost!==false,under:/concrete/.test(o)?'slab':'none',riser:false,tt:p.treadThickness||.05,mTread:/wood/.test(o)?'wood':/concrete/.test(o)?'concrete':'metal',mBody:/concrete/.test(o)?'concrete':'metal',rail:'metal',outer:'rail'})}
 if(p.n&&p.w&&p.d){const shape=/-l\b|-l-/.test(o)?'l':/-u\b|-u-/.test(o)?'u':'straight',land=shape!=='straight'||/landing/.test(o);return put({shape,land,n:p.n,w:p.d,d:clamp(p.w/p.n,.2,.6),gap:p.stairGap||0,ld:p.landingDepth||0,left:shape==='l',under:/open|steel|l-|u-w/.test(o)&&open?'stringers':'slab',riser:!open,mTread:/wood/.test(o)?'wood':/steel/.test(o)?'metal':'concrete',mBody:/wood/.test(o)?'wood':/steel/.test(o)?'metal':'concrete',rail:/glass/.test(o)?'glass':'metal',outer:'rail'},(e.r||0)+270)}
 return null;
}
