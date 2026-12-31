/* Axo · pasamanos de escalera en los cortes. Medidas del modelo en metros; dibujo en mm de papel.
 * El corte saca lo que está delante del plano: la baranda del ojo de ese lado no se ve. Lo que
 * corresponde dibujar es el pasamanos amurado, si detrás del tramo cortado hay un muro. Las
 * barandas que quedan detrás del plano ya salen en la vista, con su espesor. */
const N=v=>+v.toFixed(3);
export const HANDRAIL={h:.90,d:.042,ext:.25,step:.95};
const span=(p,px,far)=>{const a=((p.rot||0)+(p.along==='y'?90:0))*Math.PI/180,w=(p.len??p.w)/2,d=(p.th??p.d)/2,c=Math.cos(a),s=Math.sin(a),Q=[[1,1],[1,-1],[-1,1],[-1,-1]].map(([i,j])=>[p.x+i*w*c-j*d*s,p.y+i*w*s+j*d*c]),X=Q.map(px),F=Q.map(far);return {a:Math.min(...X),b:Math.max(...X),near:Math.min(...F),far:Math.max(...F),z0:p.z,z1:p.z+p.h}};
/* Corridas de huellas consecutivas que suben parejo. */
const flights=(L,u)=>{const S=L.filter(q=>q.b-q.a<.5*u).sort((p,q)=>p.a-q.a);if(S.length<3)return [];let run=[S[0]];const runs=[];
 for(const q of S.slice(1)){const l=run.at(-1),dz=q.z1-l.z1,sg=run.length>1?Math.sign(l.z1-run.at(-2).z1):Math.sign(dz);if(Math.abs(q.a-l.b)<.06*u&&Math.abs(dz)>.1&&Math.abs(dz)<.24&&Math.sign(dz)===sg)run.push(q);else{runs.push(run);run=[q]}}runs.push(run);return runs.filter(r=>r.length>2)};
/** Tramos de la misma escalera que quedaron delante del corte: [{top:[[x,z]…],low:[[x,z],[x,z]]}]. */
export function hiddenFlights(parts,{px,far,cutAt,u}){
 if(cutAt==null)return [];const by=new Map(),out=[];
 for(const p of parts){if(p.k!=='stair'||p.t!=='box'||Math.abs(Math.sin((p.rot||0)*Math.PI/90))>.001)continue;const q=span(p,px,far),k=p.own||0;if(!by.has(k))by.set(k,{cut:[],front:[]});const g=by.get(k);if(q.far<cutAt-.001)g.front.push(q);else if(q.near<=cutAt+.001)g.cut.push(q)}
 for(const {cut,front} of by.values()){if(!cut.length)continue;
  for(const r of flights(front,u)){const up=r.at(-1).z1>r[0].z1,top=[];for(const q of r)top.push([q.a,q.z1],[q.b,q.z1]);
   const f=up?r[0]:r.at(-1),l=up?r.at(-1):r[0],rise=Math.abs(r[1].z1-r[0].z1),t=.15*Math.hypot(1,rise/((r[0].b-r[0].a)/u)),foot=Math.max(f.z1-rise,Math.min(...r.map(q=>q.z0)));
   /* Fondo de losa paralelo a la pendiente, recortado en el arranque. */
   const x0=up?f.a:f.b,x1=up?l.b:l.a,z0=f.z1-rise-t,z1=l.z1-t,k=(z1-z0)/(x1-x0),xs=z0<foot?x0+(foot-z0)/k:x0;
   out.push({top:up?[[x0,foot],...top]:[...top,[x0,foot]],low:[[xs,Math.max(z0,foot)],[x1,z1]]})}}
 return out;
}
/** Silueta fina de trazos: la convención para lo que está delante del plano de corte. */
export function flightInk(parts,{px,pz,far,cutAt,u,T0=1}){const L=hiddenFlights(parts,{px,far,cutAt,u});if(!L.length)return '';const d=L.map(f=>[f.top,f.low].map(q=>'M'+q.map(([x,z])=>N(x)+' '+N(pz(z))).join('L')).join('')).join('');return `<path data-section-flight="front" d="${d}" fill="none" stroke="#5b636a" stroke-width="${N(.13*T0)}" stroke-dasharray="${N(1.1*T0)} ${N(.6*T0)}" stroke-linejoin="round"/>`}
/** Tramos cortados con muro detrás: [{line:[[x,z]…]}], x en papel y z en metros. */
export function wallRails(parts,{px,far,cutAt,u}){
 if(cutAt==null)return [];
 const W=parts.filter(p=>p.t==='wall').map(p=>span(p,px,far)),by=new Map(),out=[];
 for(const p of parts){if(p.k!=='stair'||p.t!=='box'||Math.abs(Math.sin((p.rot||0)*Math.PI/90))>.001)continue;const q=span(p,px,far);if(q.near>cutAt+.001||q.far<cutAt-.001)continue;const k=p.own||0;if(!by.has(k))by.set(k,[]);by.get(k).push(q)}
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
