/* CAD2D3D · proyección de lo que queda arriba del corte (24 dic 2026): aleros, techos, galerías, voladizos y vacíos de losa.
   En una planta van en línea de trazos, por encima del plano de corte. Lo usan el CAD3D y Blackline Axo. */
(function(global){
'use strict';
const EPS=.012,area=p=>{let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q[0]*r[1]-r[0]*q[1]}return a/2};
const ready=list=>list.map(p=>p.map(q=>[+q[0],+q[1]])).filter(p=>p.length>2&&p.every(q=>q.every(Number.isFinite))).map(p=>area(p)<0?p.reverse():p).filter(p=>area(p)>1e-5).map(p=>({p,x0:Math.min(...p.map(q=>q[0])),x1:Math.max(...p.map(q=>q[0])),y0:Math.min(...p.map(q=>q[1])),y1:Math.max(...p.map(q=>q[1]))}));
/* Tramo [t0,t1] de a→b tapado por el polígono convexo Q. pad: cuánto se agranda Q. same: -1 si comparte borde en contra, 1 si va igual. */
function covered(a,b,Q,pad){const len=Math.hypot(b[0]-a[0],b[1]-a[1]);let t0=0,t1=1,same=0;
 for(let i=0;i<Q.p.length;i++){const q=Q.p[i],r=Q.p[(i+1)%Q.p.length],l=Math.hypot(r[0]-q[0],r[1]-q[1]);if(l<1e-9)continue;const nx=-(r[1]-q[1])/l,ny=(r[0]-q[0])/l,d0=(a[0]-q[0])*nx+(a[1]-q[1])*ny,d1=(b[0]-q[0])*nx+(b[1]-q[1])*ny;
  if(!pad&&Math.abs(d0)<EPS&&Math.abs(d1)<EPS&&Math.abs(d0-d1)<len*.02){same=((b[0]-a[0])*(r[0]-q[0])+(b[1]-a[1])*(r[1]-q[1]))>0?1:-1;continue}
  const e0=d0+pad,e1=d1+pad;if(e0<=1e-9&&e1<=1e-9)return null;if(e0<0)t0=Math.max(t0,e0/(e0-e1));else if(e1<0)t1=Math.min(t1,e0/(e0-e1));if(t1<=t0)return null}
 return {t0,t1,same}}
/** Contorno de la unión de polígonos convexos en planta, en tramos [[x,y],[x,y]]. minus: lo que ya está dibujado cortado (muros). */
function outline(polys,minus=[]){const P=ready(polys).slice(0,6000),M=ready(minus),out=[];
 P.forEach((A,i)=>{for(let e=0;e<A.p.length;e++){const a=A.p[e],b=A.p[(e+1)%A.p.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<1e-6)continue;const x0=Math.min(a[0],b[0])-.05,x1=Math.max(a[0],b[0])+.05,y0=Math.min(a[1],b[1])-.05,y1=Math.max(a[1],b[1])+.05,near=Q=>Q.x1>=x0&&Q.x0<=x1&&Q.y1>=y0&&Q.y0<=y1,off=[];
  for(let j=0;j<P.length;j++){if(j===i||!near(P[j]))continue;const c=covered(a,b,P[j],0);if(c&&(c.same!==1||j<i))off.push([c.t0,c.t1])}
  for(const Q of M)if(near(Q)){const c=covered(a,b,Q,.03);if(c)off.push([c.t0,c.t1])}
  off.sort((p,q)=>p[0]-q[0]);let t=0;const put=(u,v)=>{if((v-u)*len>.03)out.push([[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u],[a[0]+(b[0]-a[0])*v,a[1]+(b[1]-a[1])*v]])};for(const [u,v] of off){if(u>t)put(t,u);t=Math.max(t,v)}if(t<1)put(t,1)}});
 return join(out)}
/* Une tramos seguidos y alineados: la línea de trazos no vuelve a empezar en cada losa. */
function join(S){const L=S.slice();for(let again=true;again;){again=false;for(let i=0;i<L.length;i++)for(let j=0;j<L.length;j++){if(i===j)continue;const [a,b]=L[i],[c,d]=L[j];if(Math.hypot(b[0]-c[0],b[1]-c[1])>.025)continue;const u=[b[0]-a[0],b[1]-a[1]],v=[d[0]-c[0],d[1]-c[1]],n=Math.hypot(...u)*Math.hypot(...v);if(u[0]*v[0]+u[1]*v[1]<n*.9995)continue;L[i]=[a,d];L.splice(j,1);again=true;j=-1;if(i>=L.length)break}}return L}
/** Elementos que cubren un nivel cortado en z: los que empiezan por encima del corte, hasta 1,2 m sobre el más bajo. Cada uno: {z, polys}. */
function above(items,cut){const up=items.filter(q=>q.z>cut+.25&&q.polys.length);if(!up.length)return [];const low=Math.min(...up.map(q=>q.z));return up.filter(q=>q.z<low+1.2)}
const rect=(x,y,w,d,deg)=>{const a=(deg||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return [[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(([u,v])=>[x+u*c-v*s,y+u*s+v*c])};
const api=Object.freeze({outline,above,rect,project:(items,cut,minus)=>outline(above(items,cut).flatMap(q=>q.polys),minus)});
global.BlacklineOverhead=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis==='object'?globalThis:window);
