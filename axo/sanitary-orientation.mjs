/* Native sanitary families have rear tank/faucet toward local +Y.
 * Only a single solid host face, aligned with the fixture, establishes a turn.
 * A 180° correction retains the same footprint, Z, family and plumbing point. */
const D=Math.PI/180, dot=(a,b)=>a[0]*b[0]+a[1]*b[1],near=(a,b)=>Math.abs(a-b)<.06;
const names={wc:['Toilet','Inodoro'],bidet:['Bidet','Bidé']};
function hostSides(e,L,w,d){
 const a=(e.r||0)*D,rear=[-Math.sin(a),Math.cos(a)],tangent=[Math.cos(a),Math.sin(a)],sides=[];
 for(const wall of L.walls||[]){
  if(wall.glass||!(wall.t>0&&wall.w>0))continue;
  const q=wall.r*D,u=[Math.cos(q),Math.sin(q)],n=[-u[1],u[0]];
  if(Math.abs(dot(u,tangent))<Math.cos(8*D))continue;
  const delta=[wall.x-e.x,wall.y-e.y],side=dot(delta,rear)>0?1:-1,along=dot(delta,u),dist=Math.abs(dot(delta,n))-wall.t/2;
  // The face is at the end of the measured footprint, not its side, and a
  // solid stretch of wall accommodates the entire fixture. No open doorway.
  if(dist<d/2-.06||dist>d/2+.24||Math.abs(along)+w/2+.025>wall.w/2)continue;
  if((wall.op||[]).some(o=>Math.abs(along+o.offset)<(o.w+w)/2+.05))continue;
  sides.push({side,wall,dist});
 }
 return {rear,sides};
}
function inside(r,p,L){const q=L.rooms?.at?.(p[0],p[1]);return q&&(q===r||q.id!==undefined&&q.id===r.id)}
function locked(spec,e,item){return !!(item?.locked||[e.l,'bath','fixtures','furniture'].filter(Boolean).some(k=>spec.lock?.includes(k)||spec.hide?.includes(k)))}
export function sanitaryOrientation({extra=[],levels=[],model},{repair=false}={}){
 const out=extra.slice(),issues=[],turns=[];
 for(let i=0;i<extra.length;i++){
  const e=extra[i];if(!names[e.o])continue;
  const L=levels.find(l=>near(l.z,e.z||0)),item=L?.items?.find(q=>q.id==='o'+(i+1)),r=L?.rooms?.at?.(e.x,e.y);
  const N=names[e.o],issue=(en,es,code)=>issues.push({level:'hint',en:N[0]+': '+en,es:N[1]+': '+es,code:'sanitary-orientation-'+code,piece:i+1,spot:[e.x,e.y],floor:L?levels.indexOf(L):-1,sanitary:true});
  if(!L||!r||!item){issue('check orientation; no enclosed host room.','revisá orientación; no hay ambiente cerrado confirmado.','unconfirmed');continue}
  if(e.kit||e.rep||e.m||e.rx||e.ry||e.s&&e.s!==1){issue('check orientation of transformed or custom fixture.','revisá orientación del artefacto transformado o personalizado.','transformed');continue}
  const w=e.p?.w??(e.o==='wc'?.38:.35),d=e.p?.d??(e.o==='wc'?(e.p?.wcType==='wallhung'?.55:.65):.58),{rear,sides}=hostSides(e,L,w,d);
  // Multiple wall fragments, opposite walls or missing host are uncertain.
  if(sides.length!==1){issue('check orientation; a unique solid rear wall was not established.','revisá orientación; no se confirmó un único muro posterior macizo.','ambiguous');continue}
  const side=sides[0].side;if(side===1)continue;
  const front=[e.x+rear[0]*(d/2+.22),e.y+rear[1]*(d/2+.22)];
  if(!inside(r,front,L)){issue('check orientation; proposed front does not open into the same room.','revisá orientación; el frente propuesto no da al mismo ambiente.','room');continue}
  if((L.items||[]).some(q=>q.id!==item.id&&Math.hypot(q.x-front[0],q.y-front[1])<Math.min(q.w||.3,q.d||.3)/2+.12)){issue('check orientation; front clearance is uncertain.','revisá orientación; el espacio libre de frente no está confirmado.','clearance');continue}
  if(locked(model.spec,e,item)){issue('rear faces away from host wall; fixture is locked or hidden.','respaldo alejado del muro; artefacto bloqueado u oculto.','locked');continue}
  if(repair){out[i]={...e,r:((e.r||0)+180)%360};turns.push({piece:i+1,from:e.r||0,to:out[i].r})}
  else issue('rear faces away from the confirmed wall. Rotate 180°.','respaldo alejado del muro confirmado. Girar 180°.','reversed');
 }
 return {extra:out,issues,turns,fixed:turns.length};
}
