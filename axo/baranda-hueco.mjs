/* Axo · baranda del borde del hueco de escalera, en la planta de llegada (31 dic 2026).
 * Se recalcula con la escalera y la losa en cada armado: no se guarda como pieza.
 * Va donde hay losa para pararse y no hay muro, otra baranda ni otra escalera. La llegada queda libre. */
import {stairSteps} from './escalones.mjs';
const STEP=.05,OFF=.05,MIN=.35,R=Math.PI/180;
export const GUARD={h:1};
const box=(p,wall)=>{const a=((p.rot||0)+(wall&&p.along==='y'?90:0))*R;return {x:p.x,y:p.y,c:Math.cos(a),s:Math.sin(a),w:(wall?p.len:p.w)/2,d:(wall?p.th:p.d)/2}};
const inBox=(q,x,y,m=0)=>{const X=x-q.x,Y=y-q.y;return Math.abs(X*q.c+Y*q.s)<=q.w+m&&Math.abs(-X*q.s+Y*q.c)<=q.d+m};
const inPoly=(P,x,y)=>{let k=false;for(let i=0,j=P.length-1;i<P.length;j=i++)if((P[i][1]>y)!==(P[j][1]>y)&&x<(P[j][0]-P[i][0])*(y-P[i][1])/(P[j][1]-P[i][1])+P[i][0])k=!k;return k};
const toSeg=(x,y,a,b)=>{const X=b[0]-a[0],Y=b[1]-a[1],l=X*X+Y*Y,t=l?Math.max(0,Math.min(1,((x-a[0])*X+(y-a[1])*Y)/l)):0;return Math.hypot(x-a[0]-X*t,y-a[1]-Y*t)};
/** [{a:[x,y],b:[x,y]}] en metros, ya corridos hacia la losa. parts: después de abrir los huecos. */
export function voidEdges(parts,op,own){
 const z=op.target,H=op.polygons,near=v=>Math.abs(v-z)<.06,wet=(x,y)=>H.some(P=>inPoly(P,x,y));
 const slabs=[];for(const p of parts){if(!['slab','roof'].includes(p.k)||p.room)continue;if(p.t==='box'&&near(p.z+p.h)){const q=box(p);slabs.push((x,y)=>inBox(q,x,y,.001))}else if(p.t==='mesh')for(const f of p.polys||[])if(f.length>2&&f.every(v=>near(v[2])))slabs.push((x,y)=>inPoly(f,x,y))}
 if(!slabs.length)return [];
 const solid=(x,y)=>slabs.some(f=>f(x,y)),walls=parts.filter(p=>p.t==='wall'&&p.z<z+.4&&p.z+p.h>z+.6).map(p=>box(p,true));
 const rails=parts.filter(p=>p.k==='railing'&&p.t==='bar'&&!p.vg&&Math.abs(p.a[2]-p.b[2])<.02&&p.a[2]>z+.6&&p.a[2]<z+1.5);
 const over=parts.filter(p=>p.k==='stair'&&p.t==='box'&&p.own!==own&&p.z<z+1&&p.z+p.h>z+.05).map(p=>box(p));
 const S=stairSteps(parts.filter(p=>p.k==='stair'&&p.own===own)).filter(q=>Math.abs(q.base-op.base)<.4),gates=S.map(q=>{const t=q.steps.at(-1),b=q.steps.at(-2);let nx=-t.dy,ny=t.dx;if(nx*(t.x-b.x)+ny*(t.y-b.y)<0){nx=-nx;ny=-ny}return {x:t.x,y:t.y,nx,ny,dx:t.dx,dy:t.dy,w:t.w/2,run:t.run}});
 const E=[];
 for(const P of H){let A=0;P.forEach((p,i)=>{const q=P[(i+1)%P.length];A+=p[0]*q[1]-q[0]*p[1]});
  P.forEach((p,i)=>{const q=P[(i+1)%P.length],L=Math.hypot(q[0]-p[0],q[1]-p[1]);if(L<.02)return;const ux=(q[0]-p[0])/L,uy=(q[1]-p[1])/L,s=A>0?1:-1,nx=uy*s,ny=-ux*s,n=Math.max(1,Math.round(L/STEP));let from=null;
   const ok=t=>{const x=p[0]+ux*t,y=p[1]+uy*t,o=k=>[x+nx*k,y+ny*k];if(wet(...o(.02))||!solid(...o(.06))||!solid(...o(.3)))return false;
    for(const k of [0,.1,.2,.3,.4])if(walls.some(w=>inBox(w,...o(k),.03)))return false;
    if(over.some(w=>inBox(w,...o(.06))))return false;if(rails.some(r=>toSeg(x,y,r.a,r.b)<.3))return false;
    return !gates.some(g=>{const X=x-g.x,Y=y-g.y;return nx*g.nx+ny*g.ny>.7&&Math.abs(X*g.dx+Y*g.dy)<g.w+.02&&Math.abs(X*g.nx+Y*g.ny)<g.run/2+.4})};
   for(let j=0;j<=n;j++){const good=j<n&&ok((j+.5)*L/n);if(good&&from===null)from=j;if(!good&&from!==null){const a=from*L/n,b=j*L/n;E.push({a:[p[0]+ux*a,p[1]+uy*a],b:[p[0]+ux*b,p[1]+uy*b],u:[ux,uy],n:[nx,ny]});from=null}}})}
 /* Los bordes de cada huella, unidos en una sola línea por lado. */
 for(let go=true;go;){go=false;out:for(let i=0;i<E.length;i++)for(let j=i+1;j<E.length;j++){const a=E[i],b=E[j];if(a.n[0]*b.n[0]+a.n[1]*b.n[1]<.999||Math.abs((b.a[0]-a.a[0])*a.n[0]+(b.a[1]-a.a[1])*a.n[1])>.03)continue;const f=q=>(q[0]-a.a[0])*a.u[0]+(q[1]-a.a[1])*a.u[1],l=f(a.b),m=Math.min(f(b.a),f(b.b)),M=Math.max(f(b.a),f(b.b));if(m>l+.08||M<-.08)continue;const lo=Math.min(0,m),hi=Math.max(l,M),o=a.a;E[i]={...a,a:[o[0]+a.u[0]*lo,o[1]+a.u[1]*lo],b:[o[0]+a.u[0]*hi,o[1]+a.u[1]*hi]};E.splice(j,1);go=true;break out}}
 const len=e=>Math.hypot(e.b[0]-e.a[0],e.b[1]-e.a[1]),F=E.filter(e=>len(e)>=.15).map(e=>({...e,a:[e.a[0]+e.n[0]*OFF,e.a[1]+e.n[1]*OFF],b:[e.b[0]+e.n[0]*OFF,e.b[1]+e.n[1]*OFF]}));
 /* Esquinas: los dos tramos llegan al mismo punto. */
 const joined=new Set();for(let i=0;i<F.length;i++)for(let j=i+1;j<F.length;j++){const a=F[i],b=F[j],D=a.u[0]*b.u[1]-a.u[1]*b.u[0];if(Math.abs(D)<.2)continue;for(const s of ['a','b'])for(const t of ['a','b'])if(Math.hypot(a[s][0]-b[t][0],a[s][1]-b[t][1])<.16){const k=((b.a[0]-a.a[0])*b.u[1]-(b.a[1]-a.a[1])*b.u[0])/D,q=[a.a[0]+a.u[0]*k,a.a[1]+a.u[1]*k];a[s]=q;b[t]=q.slice();joined.add(a).add(b)}}
 return F.filter(e=>len(e)>=(joined.has(e)?.15:MIN)).map(({a,b})=>({a,b}));
}
/** Piezas de baranda para agregar al modelo. make(a,b,h,estilo) devuelve las barras del tramo. */
export function voidRails(parts,openings,spec,make){
 const out=[];for(const op of openings){const own=+(/^o(\d+):/.exec(op.source)||[])[1],e=spec.extra?.[own-1];if(!own||!e||e.p?.rail==='none'||e.p?.rail===false||e.p?.guard===false)continue;
  const style=['wires','bars','glass','metal','wood'].includes(e.p?.rail)?e.p.rail:'wires';
  for(const {a,b} of voidEdges(parts,op,own))for(const p of make([...a,op.target],[...b,op.target],GUARD.h,style))out.push({...p,own,g:'void-rail-'+own,vg:op.target})}
 return out;
}
