/* Tramos dibujados en planta. Las tramas de pisos, accesos y carpinterías
   no representan huellas. Sólo usar geometría de escalera identificada. */
import {flights,stairOf} from './niveles.mjs';
const stair=/escaler|stair|pelda[nñ]|escal[oó]n|huella.?esc/i;
const rad=Math.PI/180;
export function stairData(d,p){
 const S=[],groups=new Map(),spirals=[];
 for(const e of d.entities){
  const layer=(e.layer||'')+' '+(d.inserts?.[e.src]?.name||'');
  const named=stair.test(layer)&&!/hatch|sombr|rellen|deck|pavim|madera|solado|barand|rail/i.test(layer);
  if(!named)continue;
  const ref=e.src>=0?d.inserts?.[e.src]:null;
  if(ref&&stair.test(ref.name)){
   if(!groups.has(ref))groups.set(ref,[]);
   groups.get(ref).push(e);continue;
  }
  if(/caracol|spiral/i.test(layer)&&!ref){spirals.push(e);continue}
  if(!['line','polyline'].includes(e.type))continue;
  const {c,k}=p.at,P=(e.pts||[e.a,e.b]).filter(Boolean).map(q=>[(q.x-c[0])*k,(q.y-c[1])*k]);
  for(let i=1;P.length>1&&i<P.length+Number(!!e.closed);i++)S.push([...P[i-1],...P[i%P.length],'stairs']);
 }
 /* Cada tramo puede venir en su propio bloque: los que están uno al lado del otro son una misma escalera, y se leen juntos con su descanso. */
 {const k=p.at.k,box=E=>{const Q=E.flatMap(e=>e.pts||[e.a,e.b]).filter(Boolean);return [Math.min(...Q.map(q=>q.x))*k,Math.min(...Q.map(q=>q.y))*k,Math.max(...Q.map(q=>q.x))*k,Math.max(...Q.map(q=>q.y))*k]},G=[...groups].filter(([ref,E])=>!/caracol|spiral/i.test(ref.name)&&E.every(e=>['line','polyline'].includes(e.type))).map(([ref,E])=>({ref,E,b:box(E)})),near=(a,b)=>Math.hypot(Math.max(0,a[0]-b[2],b[0]-a[2]),Math.max(0,a[1]-b[3],b[1]-a[3]))<.45;
 for(const g of G)if(G.some(q=>q!==g&&near(q.b,g.b))){groups.delete(g.ref);for(const e of g.E){const {c}=p.at,P=(e.pts||[e.a,e.b]).filter(Boolean).map(q=>[(q.x-c[0])*k,(q.y-c[1])*k]);for(let i=1;P.length>1&&i<P.length+Number(!!e.closed);i++)S.push([...P[i-1],...P[i%P.length],'stairs'])}}}
 const round=[];
 for(const circle of spirals.filter(e=>e.type==='circle'&&e.r*p.at.k>.58)){
  const {c,r}=circle,k=p.at.k,dist=q=>Math.hypot(q.x-c.x,q.y-c.y);
  const spokes=spirals.filter(e=>e.type==='line'&&[e.a,e.b].some(q=>Math.abs(dist(q)-r)*k<.02)&&Math.min(dist(e.a),dist(e.b))<r*.42);
  if(spokes.length<6)continue;
  const hub=spirals.find(e=>e.type==='circle'&&e.r<r*.42&&dist(e.c)*k<.02);
  const innerRadius=hub?hub.r*k:.1;
  round.push({o:'stair-spiral',x:(c.x-p.at.c[0])*k,y:(c.y-p.at.c[1])*k,r:0,p:{n:spokes.length,d:r*k-innerRadius,innerRadius,h:2.8,turnAngle:360}});
 }
 return [...round,...flightsOf(S),...[...groups].flatMap(([b,es])=>blockFlight(b,es,p.at))];
}
// Los bloques de la herramienta Escalera se dibujan en su eje local.
// Separarlos por inserción evita juntar tramos de dos escaleras vecinas.
function blockFlight(ref,E,{c,k}){
 const a=ref.rot||0,u=Math.cos(a),v=Math.sin(a),r=a/rad,S=[],X=[],Y=[];
 const xy=q=>{const x=(q.x-c[0])*k,y=(q.y-c[1])*k;return [x*u+y*v,y*u-x*v]};
 const at=(x,y)=>({x:x*u-y*v,y:y*u+x*v,r});
 for(const e of E){
  if(!['line','polyline','rect'].includes(e.type))continue;
  const pts=(e.pts||[e.a,e.b]).filter(Boolean).map(xy);
  if(e.type==='rect'&&pts.length===2){const [q,w]=pts;pts.splice(1,1,[w[0],q[1]],w,[q[0],w[1]])}
  for(const [x,y] of pts){X.push(x);Y.push(y)}
  for(let i=1;i<pts.length+Number(!!e.closed||e.type==='rect');i++)S.push([...pts[i-1],...pts[i%pts.length],'stairs']);
 }
 const name=ref.name,rows=flights(S,true),x=Math.min(...X),y=Math.min(...Y),W=Math.max(...X)-x,D=Math.max(...Y)-y;
 if(/caracol|spiral|curva|curved/i.test(name)){
  const arc=E.filter(e=>['arc','circle'].includes(e.type)&&e.r*k>.58).sort((a,b)=>b.r-a.r)[0];
  if(arc&&S.length>=6){
   const spiral=/caracol|spiral/i.test(name),R=arc.r*k,inner=spiral?.1:R*.4;
   return [{o:spiral?/inversa|clockwise/i.test(name)?'stair-spiral-clockwise':'stair-spiral':'stair-semicircle',...at(...xy(arc.c)),p:{h:2.8,d:R-inner,innerRadius:inner,n:spiral?14:12,turnAngle:spiral?300:180}}];
  }
 }
 if(!rows.length)return [];
 const f=rows.find(q=>q.r===0);
 if(f&&/en [lL]\b|l stair/i.test(name)&&W>f.w+.5&&D>f.w+.5){
  const left=f.x>x+W/2,len=D-f.w,second=W-f.w,n1=f.n-1,n2=Math.max(3,Math.round(second/.28));
  const t=at(f.x,y+(len+second)/2);
  return [{o:'stair-l',...t,r:r+(left?90:270),...(!left?{m:1}:{}),p:{w:len+second,d:f.w,n:n1+n2,h:Math.min(2.9,(n1+n2)*.19),firstRun:len}}];
 }
 if(f&&rows.length===2&&/recta con descanso|straight.*landing/i.test(name)){
  const run=D-f.w;
  return [{o:'stair-landing',...at(f.x,y+run/2),r:r+90,p:{w:run,d:f.w,h:2.8,n:rows.reduce((s,b)=>s+b.n-1,0)}}];
 }
 if(f&&/en u|u stair/i.test(name)&&rows.length>=2&&W>=2*f.w-.01&&W<=2*f.w+2){
  return [{o:'ustair',...at(x+W/2,y+D/2),p:{w:f.w,d:f.d,gap:W-2*f.w,h:2.9,r:2.9/(f.n*2)+.0005}}];
 }
 return flightsOf(S).map(q=>({...q,...at(q.x,q.y),r:q.r+r}));
}
export function flightsOf(S){
 // En capas o bloques inequívocos conservar el paso medido, también para
 // escalinatas de acceso cortas, anchas o dibujadas a otra orientación.
 const rows=flights(S,true).filter(f=>f.n<=28&&f.w>=.58&&(f.n>=5||f.w>=.9));
 const stairs=rows.map(f=>({o:'stair',x:f.x,y:f.y,r:f.r,p:{w:f.w,h:f.n*.17,d:f.d,r:.17,rail:'wires',measured:true}}));
 if(rows.length===2&&Math.abs(rows[0].r-rows[1].r)<2&&Math.abs(rows[0].n-rows[1].n)<3){
  const [a,b]=rows,u=Math.cos(a.r*rad),v=Math.sin(a.r*rad),dx=a.x-b.x,dy=a.y-b.y;
  if(Math.abs(dx*v-dy*u)<.25&&Math.abs(Math.abs(dx*u+dy*v)-(a.w+b.w)/2)<.34){
   const q=stairOf({segs:S},{segs:[]},.17*(a.n+b.n));if(q?.piece.o==='ustair'){
    q.piece.p.gap=+Math.max(0,Math.abs(dx*u+dy*v)-(a.w+b.w)/2).toFixed(3);
    return [q.piece];
   }
  }
 }
 return stairs;
}
