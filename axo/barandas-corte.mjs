/* Axo · pasamanos de escalera en los cortes. Medidas del modelo en metros; dibujo en mm de papel.
 * El corte saca lo que está delante del plano: la baranda del ojo de ese lado no se ve. Lo que
 * corresponde dibujar es el pasamanos amurado, si detrás del tramo cortado hay un muro. Las
 * barandas que quedan detrás del plano ya salen en la vista, con su espesor. */
const N=v=>+v.toFixed(3);
export const HANDRAIL={h:.90,d:.042,ext:.25,step:.95};
/* Escalera editable: el cuerpo inclinado se lee por su caja; los revestimientos no cuentan como escalón. */
const asBox=p=>{if(p.k!=='stair'||p.fin||p.tread||p.post)return p.k==='stair'&&(p.fin||p.tread||p.post)?{...p,t:'skip'}:p;if(p.t==='mesh'&&p.rect){const V=p.polys.flat(),m=i=>V.map(v=>v[i]),lo=[0,1,2].map(i=>Math.min(...m(i))),hi=[0,1,2].map(i=>Math.max(...m(i)));return {...p,t:'box',x:(lo[0]+hi[0])/2,y:(lo[1]+hi[1])/2,z:lo[2],w:hi[0]-lo[0],d:hi[1]-lo[1],h:hi[2]-lo[2]+(p.tt||0),rot:0}}return p.tt&&p.t==='box'?{...p,h:p.h+p.tt}:p};
const span=(p,px,far)=>{const a=((p.rot||0)+(p.along==='y'?90:0))*Math.PI/180,w=(p.len??p.w)/2,d=(p.th??p.d)/2,c=Math.cos(a),s=Math.sin(a),Q=[[1,1],[1,-1],[-1,1],[-1,-1]].map(([i,j])=>[p.x+i*w*c-j*d*s,p.y+i*w*s+j*d*c]),X=Q.map(px),F=Q.map(far);return {a:Math.min(...X),b:Math.max(...X),near:Math.min(...F),far:Math.max(...F),z0:p.z,z1:p.z+p.h}};
/* Corridas de huellas consecutivas que suben parejo. */
const flights=(L,u)=>{const S=L.filter(q=>q.b-q.a<.5*u).sort((p,q)=>p.a-q.a);if(S.length<3)return [];let run=[S[0]];const runs=[];
 for(const q of S.slice(1)){const l=run.at(-1),dz=q.z1-l.z1,sg=run.length>1?Math.sign(l.z1-run.at(-2).z1):Math.sign(dz);if(Math.abs(q.a-l.b)<.06*u&&Math.abs(dz)>.1&&Math.abs(dz)<.24&&Math.sign(dz)===sg)run.push(q);else{runs.push(run);run=[q]}}runs.push(run);return runs.filter(r=>r.length>2)};
/** Tramos de la misma escalera que quedaron delante del corte: [{top:[[x,z]…],low:[[x,z],[x,z]]}]. */
export function hiddenFlights(parts,{px,far,cutAt,u}){
 if(cutAt==null)return [];const by=new Map(),out=[];
 for(const p of parts.map(asBox)){if(p.k!=='stair'||p.t!=='box'||Math.abs(Math.sin((p.rot||0)*Math.PI/90))>.001)continue;const q=span(p,px,far),k=p.own||0;if(!by.has(k))by.set(k,{cut:[],front:[]});const g=by.get(k);if(q.far<cutAt-.001)g.front.push(q);else if(q.near<=cutAt+.001)g.cut.push(q)}
 for(const {cut,front} of by.values()){if(!cut.length)continue;
  for(const r of flights(front,u)){const up=r.at(-1).z1>r[0].z1,top=[];for(const q of r)top.push([q.a,q.z1],[q.b,q.z1]);
   const f=up?r[0]:r.at(-1),l=up?r.at(-1):r[0],rise=Math.abs(r[1].z1-r[0].z1),t=.15*Math.hypot(1,rise/((r[0].b-r[0].a)/u)),foot=Math.max(f.z1-rise,Math.min(...r.map(q=>q.z0)));
   /* Fondo de losa paralelo a la pendiente, recortado en el arranque. */
   const x0=up?f.a:f.b,x1=up?l.b:l.a,z0=f.z1-rise-t,z1=l.z1-t,k=(z1-z0)/(x1-x0),xs=z0<foot?x0+(foot-z0)/k:x0;
   out.push({top:up?[[x0,foot],...top]:[...top,[x0,foot]],low:[[xs,Math.max(z0,foot)],[x1,z1]]})}}
 return out;
}
/** Tramos cortados de través (31 dic 2026): el plano cruza los escalones. De cada tramo, el escalón cortado con su losa,
 * los que bajan detrás del corte y los que quedan delante, para que se lean los dos tramos enteros. */
export function crossFlights(parts,{px,far,cutAt,u}){
 if(cutAt==null)return [];const by=new Map(),out=[];
 for(const p of parts.map(asBox)){if(p.k!=='stair'||p.t!=='box'||p.sup||Math.abs(Math.sin((p.rot||0)*Math.PI/90))>.001)continue;const k=p.own||0;if(!by.has(k))by.set(k,[]);by.get(k).push(span(p,px,far))}
 for(const [own,L] of by){const C=new Map();for(const q of L){const k=Math.round(q.a/u*20)+'|'+Math.round(q.b/u*20);if(!C.has(k))C.set(k,[]);C.get(k).push(q)}
  const cols=[...C.values()].map(Q=>{const Z=[...new Set(Q.map(q=>+q.z1.toFixed(3)))].sort((a,b)=>a-b),r=Z.length>1?(Z.at(-1)-Z[0])/(Z.length-1):0;return Z.length<3||r<.1||r>.24?null:{a:Q[0].a,b:Q[0].b,Q,Z,r}}).filter(Boolean),cut=cols.map(c=>c.Q.filter(q=>q.near<=cutAt+.001&&q.far>=cutAt-.001).sort((a,b)=>b.z1-a.z1)[0]);
  if(!cut.some(Boolean))continue;
  const flights=cols.map((c,i)=>{const s=cut[i],top=s?s.z1:null,front=c.Q.filter(q=>q.far<cutAt-.001).map(q=>q.z1),back=s?c.Q.filter(q=>q.near>cutAt+.001&&q.z1<top-.01):[];
   return {a:c.a,b:c.b,r:c.r,cut:top,under:s?Math.max(s.z0,top-c.r-.15):null,front,back:back.map(q=>q.z1),foot:back.length?Math.min(...back.map(q=>Math.max(q.z0,q.z1-c.r-.15))):null}});
  const wide=L.filter(q=>!cols.some(c=>c.Q.includes(q))&&q.far<cutAt-.001&&cols.some(c=>c.a>=q.a-.05*u&&c.b<=q.b+.05*u)),max=Math.max(...cut.map(q=>q?q.z1:-1/0)),rails=[];
  for(const p of parts)if(p.k==='railing'&&p.t==='bar'&&p.vg==null&&(p.own||0)===own){const n=[far(p.a),far(p.b)];if(n.some(q=>q>=cutAt-.001)){/* Detrás: sólo la del tramo que baja, tapada por el corte. */if(n.some(q=>q<=cutAt+.001))continue;const x=(px(p.a)+px(p.b))/2,f=flights.find(f=>f.foot!=null&&x>f.a-.12*u&&x<f.b+.12*u);if(!f||Math.max(p.a[2],p.b[2])>f.cut+1)continue}const A=[px(p.a),p.a[2]],B=[px(p.b),p.b[2]];if(Math.hypot(A[0]-B[0],(A[1]-B[1])*u)>.05*u)rails.push([A,B])}
  out.push({own,flights,landing:wide.map(({a,b,z0,z1})=>({a,b,z0,z1})),rails})}
 return out;
}
/** Dónde termina por abajo el escalón cortado: la garganta de la losa, no el piso. */
export const crossTrim=(X,steps,{pz,u})=>{for(const Q of steps){const x=Q.map(q=>q[0]),a=Math.min(...x),b=Math.max(...x);for(const c of X)for(const f of c.flights)if(f.cut!=null&&Math.abs(f.a-a)<.03*u&&Math.abs(f.b-b)<.03*u)for(const q of Q)q[1]=Math.min(q[1],pz(f.under))}return steps};
export function crossInk(X,{pz,T0=1}){let o='';
 for(const {flights,landing,rails} of X){let mask='',d='',e='';
  for(const f of flights){if(f.foot!=null&&f.under>f.foot){mask+=`M${N(f.a)} ${N(pz(f.under))}H${N(f.b)}V${N(pz(f.foot))}H${N(f.a)}Z`;e+=`M${N(f.a)} ${N(pz(f.under))}V${N(pz(f.foot))}H${N(f.b)}V${N(pz(f.under))}`}
   const Z=[...new Set([...f.back.filter(z=>z<f.under),...f.front].map(z=>+z.toFixed(3)))];for(const z of Z)d+=`M${N(f.a)} ${N(pz(z))}H${N(f.b)}`;
   if(f.front.length){const lo=Math.min(...f.front)-f.r,hi=Math.max(...f.front);e+=`M${N(f.a)} ${N(pz(lo))}V${N(pz(hi))}M${N(f.b)} ${N(pz(lo))}V${N(pz(hi))}`}}
  for(const q of landing)e+=`M${N(q.a)} ${N(pz(q.z0))}H${N(q.b)}V${N(pz(q.z1))}H${N(q.a)}Z`;
  const g=[...new Set(rails.map(([a,b])=>`M${N(a[0])} ${N(pz(a[1]))}L${N(b[0])} ${N(pz(b[1]))}`))].join('');
  o+=`<g data-section-flight="cross" fill="none" stroke-linejoin="round">${mask?`<path d="${mask}" fill="#fff"/>`:''}<path d="${d}" stroke="#9aa1a7" stroke-width="${N(.08*T0)}"/><path d="${e}" stroke="#7d858c" stroke-width="${N(.1*T0)}"/>${g?`<path data-section-railing="cross" d="${g}" stroke="#5d656c" stroke-width="${N(.11*T0)}"/>`:''}</g>`}
 return o}
/** Escalera cortada por el descanso: los tramos de adelante, vistos de frente. [{a,b,steps:[z…],z0}] y sus barandas [[x,z],[x,z]]. */
export function frontFlights(parts,{px,far,cutAt,u}){
 if(cutAt==null)return {flights:[],rails:[]};const by=new Map(),flights=[],rails=[],cross=new Set(crossFlights(parts,{px,far,cutAt,u}).map(q=>q.own));
 for(const p of parts.map(asBox)){if(p.k!=='stair'||p.t!=='box'||Math.abs(Math.sin((p.rot||0)*Math.PI/90))>.001)continue;const q=span(p,px,far),k=p.own||0;if(!by.has(k))by.set(k,{cut:0,front:[]});const g=by.get(k);if(q.far<cutAt-.001)g.front.push(q);else if(q.near<=cutAt+.001)g.cut++}
 for(const [own,{cut,front}] of by){if(!cut||cross.has(own))continue;const F=new Map();for(const q of front){const k=Math.round(q.a/u*20)+'|'+Math.round(q.b/u*20);if(!F.has(k))F.set(k,[]);F.get(k).push(q)}let any=false;
  for(const L of F.values()){const Z=[...new Set(L.map(q=>+q.z1.toFixed(3)))].sort((a,b)=>a-b),r=Z.length>1?(Z.at(-1)-Z[0])/(Z.length-1):0;if(Z.length<3||r<.1||r>.24)continue;any=true;flights.push({a:L[0].a,b:L[0].b,steps:Z,z0:Z[0]-r})}
  if(any)for(const p of parts)if(p.k==='railing'&&p.t==='bar'&&p.vg==null&&(p.own||0)===own){const n=[p.a,p.b];if(n.some(q=>far(q)>cutAt+.001))continue;const A=[px(p.a),p.a[2]],B=[px(p.b),p.b[2]];if(Math.hypot(A[0]-B[0],(A[1]-B[1])*u)>.05*u)rails.push([A,B])}}
 return {flights,rails};
}
/** De frente: cada escalón con su línea y los bordes del tramo. Trazo fino, porque está delante del plano; la baranda, apenas más marcada. */
export function frontInk(parts,{px,pz,far,cutAt,u,T0=1}){const {flights,rails}=frontFlights(parts,{px,far,cutAt,u});if(!flights.length)return '';let d='',e='';
 for(const f of flights){const top=f.steps.at(-1);for(const z of f.steps)d+=`M${N(f.a)} ${N(pz(z))}H${N(f.b)}`;e+=`M${N(f.a)} ${N(pz(f.z0))}V${N(pz(top))}M${N(f.b)} ${N(pz(f.z0))}V${N(pz(top))}M${N(f.a)} ${N(pz(f.z0))}H${N(f.b)}`}
 const g=[...new Set(rails.map(([a,b])=>`M${N(a[0])} ${N(pz(a[1]))}L${N(b[0])} ${N(pz(b[1]))}`))].join('');
 return `<g data-section-flight="frontal" fill="none" stroke-linejoin="round"><path d="${d}" stroke="#9aa1a7" stroke-width="${N(.09*T0)}"/><path d="${e}" stroke="#6f777e" stroke-width="${N(.12*T0)}"/>${g?`<path data-section-railing="front" d="${g}" stroke="#4d555c" stroke-width="${N(.13*T0)}"/>`:''}</g>`}
/** Silueta fina de trazos: la convención para lo que está delante del plano de corte. */
export function flightInk(parts,{px,pz,far,cutAt,u,T0=1}){const L=hiddenFlights(parts,{px,far,cutAt,u});if(!L.length)return '';const d=L.map(f=>[f.top,f.low].map(q=>'M'+q.map(([x,z])=>N(x)+' '+N(pz(z))).join('L')).join('')).join('');return `<path data-section-flight="front" d="${d}" fill="none" stroke="#858d94" stroke-width="${N(.1*T0)}" stroke-dasharray="${N(1.1*T0)} ${N(.6*T0)}" stroke-linejoin="round"/>`}
/** Tramos cortados con muro detrás: [{line:[[x,z]…]}], x en papel y z en metros. */
export function wallRails(parts,{px,far,cutAt,u}){
 if(cutAt==null)return [];
 const W=parts.filter(p=>p.t==='wall').map(p=>span(p,px,far)),by=new Map(),out=[];
 for(const p of parts.map(asBox)){if(p.k!=='stair'||p.t!=='box'||Math.abs(Math.sin((p.rot||0)*Math.PI/90))>.001)continue;const q=span(p,px,far);if(q.near>cutAt+.001||q.far<cutAt-.001)continue;const k=p.own||0;if(!by.has(k))by.set(k,[]);by.get(k).push(q)}
 for(const L of by.values()){
  /* Sólo las huellas: el descanso y su apoyo son más largos o no escalonan. */const runs=flights(L,u);
  for(const r of runs){
   const up=r.at(-1).z1>r[0].z1,back=Math.max(...r.map(q=>q.far)),a=r[0].a,b=r.at(-1).b,nose=q=>[up?q.a:q.b,q.z1+HANDRAIL.h],p=nose(r[0]),q=nose(r.at(-1)),e=HANDRAIL.ext*u;
   const wall=W.filter(w=>w.near>back-.08&&w.near<back+.22&&w.z0<r[0].z1+HANDRAIL.h&&w.z1>Math.min(p[1],q[1])).reduce((I,w)=>[Math.min(I[0],w.a),Math.max(I[1],w.b)],[1/0,-1/0]);
   if(!(Math.min(wall[1],b)-Math.max(wall[0],a)>(b-a)*.7))continue;
   const x0=Math.max(p[0]-e,wall[0]+.05*u),x1=Math.min(q[0]+e,wall[1]-.05*u),line=[];if(x0<p[0]-.02*u)line.push([x0,p[1]]);line.push(p,q);if(x1>q[0]+.02*u)line.push([x1,q[1]]);out.push({line})}
 }
 return out;
}
export function railInk(parts,{px,pz,far,cutAt,u,T0=1}){
 const R=wallRails(parts,{px,far,cutAt,u});if(!R.length)return '';
 let o='';const w=HANDRAIL.d*u/2,pen=N(.07*T0);
 for(const {line} of R){
  const P=line.map(([x,z])=>[x,pz(z)]),n=P.slice(1).map((b,i)=>{const a=P[i],L=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [-(b[1]-a[1])/L,(b[0]-a[0])/L]});
  /* Bordes paralelos con inglete en los quiebres. */
  const side=s=>P.map((p,i)=>{const a=n[Math.max(0,i-1)],b=n[Math.min(n.length-1,i)],m=[a[0]+b[0],a[1]+b[1]],k=2/(m[0]*m[0]+m[1]*m[1]||1);return N(p[0]+s*w*m[0]*k)+' '+N(p[1]+s*w*m[1]*k)});
  /* Soportes al muro: van detrás del tubo y asoman por debajo. */
  let d='';for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],L=Math.hypot(b[0]-a[0],b[1]-a[1])/u;if(L<.6)continue;const c=Math.max(2,Math.round(L/HANDRAIL.step)+1);for(let j=0;j<c;j++){const t=.08+.84*j/(c-1),x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t;d+=`M${N(x)} ${N(y+w*.6)}V${N(y+.07*u)}m${N(-.018*u)} 0h${N(.036*u)}`}}
  o+=`<path d="${d}" fill="none" stroke="#555" stroke-width="${pen}"/><path d="M${[...side(1),...side(-1).reverse()].join('L')}Z" fill="#fff" stroke="#444" stroke-width="${pen}" stroke-linejoin="round"/>`;
 }
 return `<g data-section-railing="wall">${o}</g>`;
}
