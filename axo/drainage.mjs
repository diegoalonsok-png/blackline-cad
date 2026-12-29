/* Project presentation rule: 1 cm/m (1%) down towards the explicitly
 known exterior or drainage edge. Not a code-compliance/drainage guarantee.
 Only an existing rectangular slab marked as an outdoor finish/planter,
 or on an explicitly named planter/balcony/terrace layer, is eligible.
 Its declared thickness and high-edge level are retained; roof/interior
 geometry is never inferred from appearance. Local +X/-X/+Y/-Y are editable. */
export const FALL=0.01;
const R=Math.PI/180,eps=1e-8,flat=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const EXTERIOR=/(?:^|[^a-z0-9])(?:maceteros?|jardineras?|planters?|balcon(?:es)?|balcon(?:y|ies)|terrazas?|terraces?|(?:losas?|slabs?|pisos?|solados?|floors?|paving)[\s_-]+(?:exterior(?:es)?|outdoor)|(?:exterior(?:es)?|outdoor)[\s_-]+(?:losas?|slabs?|pisos?|solados?|floors?|paving))(?:$|[^a-z0-9])/;
const GROUND=/(?:^|[^a-z0-9])(?:(?:solados?|pisos?|floors?|paving)[\s_-]+(?:exterior(?:es)?|outdoor)|(?:exterior(?:es)?|outdoor)[\s_-]+(?:solados?|pisos?|floors?|paving))(?:$|[^a-z0-9])/;
const BALCONY=/(?:^|[^a-z0-9])(?:balcon(?:es)?|balcon(?:y|ies)|terrazas?|terraces?|maceteros?|jardineras?|planters?)(?:$|[^a-z0-9])/;
export const groundPaving=e=>e?.p?.drainageUse==='paving'||(e?.p?.drainageUse!=='planter'&&!BALCONY.test(flat(e?.l))&&GROUND.test(flat(e?.l)));
const EXCLUDE=/(?:^|[^a-z0-9])(?:roof|cubiertas?|techos?|interior|intern[oa]s?)(?:$|[^a-z0-9])/;
const vec={'x+':[1,0],'x-':[-1,0],'y+':[0,1],'y-':[0,-1]};
const signed=(x,y)=>x>0?'x+':x<0?'x-':y>0?'y+':'y-';
export function eligible(e){
 if(e?.o!=='slab'||!e.p||e.p.drainageUse==='off')return false;
 const layer=flat(e.l);
 if(EXCLUDE.test(layer))return false;
 return ['planter','outdoor','paving'].includes(e.p.drainageUse)||EXTERIOR.test(layer);
}
const valid=e=>[e.x,e.y,e.z,e.p.w,e.p.d,e.p.h].every(Number.isFinite)&&e.p.w>0&&e.p.d>0&&e.p.h>0;
// An explicitly exterior rectangle can drain away from a UNIQUE contacting
// wall face. The wall must overlap most of the relevant edge, meet the
// declared level, and be parallel. No nearest-wall guessing at corners,
// disconnected rectangles, repeated instances or on another floor.
function fromWall(e,extra){
 if(!valid(e)||e.rep?.n>1)return null;
 const a=(e.r||0)*R,c=Math.cos(a),s=Math.sin(a),scale=e.s||1,hw=e.p.w*scale/2,hd=e.p.d*scale/2,top=e.z+e.p.h*scale,C=new Map();
 const add=(d,a,b,length)=>{if(b-a<=.04)return;const q=C.get(d)||{intervals:[],length};q.intervals.push([a,b]);C.set(d,q)};
 for(const w of extra||[]){
  if(w===e||w.o!=='wall'||w.rep?.n>1||![w.x,w.y,w.z,w.p?.w,w.p?.t,w.p?.h].every(Number.isFinite)||w.p.w<=0||w.p.t<=0||w.p.h<=0)continue;
  if(top<w.z-.12||top>w.z+w.p.h+.12)continue;
  const dx=w.x-e.x,dy=w.y-e.y,x=dx*c+dy*s,y=-dx*s+dy*c,r=((w.r||0)-(e.r||0))*R,co=Math.abs(Math.cos(r)),si=Math.abs(Math.sin(r)),l=w.p.w*(w.s||1)/2,t=w.p.t*(w.s||1)/2;
  if(co>.9995){
   if(Math.abs(Math.abs(y)-t-hd)<=.08&&Math.abs(y)>=hd+t-.08)add(signed(0,-Math.sign(y)),Math.max(-hw,x-l),Math.min(hw,x+l),2*hw);
  }else if(si>.9995){
   if(Math.abs(Math.abs(x)-t-hw)<=.08&&Math.abs(x)>=hw+t-.08)add(signed(-Math.sign(x)*(e.m?-1:1),0),Math.max(-hd,y-l),Math.min(hd,y+l),2*hd);
  }
 }
 const candidates=[];for(const [d,q] of C){let coverage=0,end=-Infinity;for(const [a,b] of q.intervals.sort((x,y)=>x[0]-y[0])){coverage+=Math.max(0,b-Math.max(a,end));end=Math.max(end,b)}if(coverage>=Math.max(.12,q.length*.25))candidates.push({d,coverage,length:q.length})}
 return candidates.length===1&&candidates[0].coverage>=candidates[0].length*.6?candidates[0].d:null;
}
export function drainageOf(e,extra=[]){
 if(e?.o==='slab'&&['planter','outdoor','paving'].includes(e.p?.drainageUse)&&EXCLUDE.test(flat(e.l)))return {active:false,eligible:true,reason:'excluded'};
 if(!eligible(e))return {active:false,eligible:false};
 if(!valid(e))return {active:false,eligible:true,reason:'dimensions'};
 const request=e.p.fallDirection||'auto',manual=Object.hasOwn(vec,request),contact=fromWall(e,extra),paving=groundPaving(e),target=e.p.fallDestination;
 if(paving&&!['drain','street-approved'].includes(target))return {active:false,eligible:true,reason:'destination'};
 const direction=manual?request:request==='auto'&&!paving?contact:null;
 if(manual&&contact&&request!==contact)return {active:false,eligible:true,reason:'conflict'};
 if(!direction)return {active:false,eligible:true,reason:'direction'};
 return {active:true,eligible:true,direction,vector:vec[direction].slice(),source:manual?'explicit':'contact',...(paving?{destination:target}:{}),slope:FALL};
}
export function withDrainage(e,extra){
 const q=drainageOf(e,extra);
 if(q.reason==='conflict')return {...e,p:{...e.p,fallDirection:'unset'}};
 return q.active&&!Object.hasOwn(vec,e.p.fallDirection)?{...e,p:{...e.p,fallDirection:q.direction}}:e;
}
// Closed prismatic finish/slab: preserve XY footprint, exact vertical
// thickness, and high edge z+h. The low edge is 0.01*run below that high
// edge; all points on each surface are coplanar. No assumed extra layer.
export function drainageFaces(p,direction){
 const v=vec[direction];if(!v||![p.w,p.d,p.h].every(Number.isFinite)||Math.min(p.w,p.d,p.h)<=0)return null;
 const loop=[[-p.w/2,-p.d/2],[p.w/2,-p.d/2],[p.w/2,p.d/2],[-p.w/2,p.d/2]],at=loop.map(([x,y])=>x*v[0]+y*v[1]),lo=Math.min(...at);
 const bottom=loop.map(([x,y],i)=>[x,y,-FALL*(at[i]-lo)]),top=bottom.map(([x,y,z])=>[x,y,z+p.h]);
 return [bottom.slice().reverse(),top,...bottom.map((q,i)=>[q,bottom[(i+1)%4],top[(i+1)%4],top[i]])];
}
export function drainageAudit(extra=[]){
 const out=[];
 for(const [i,e] of extra.entries()){
  if(e?.drainageReview==='terrace-label-no-access'){out.push({level:'warn',code:'drainage-source-review',drainage:true,piece:i+1,en:'A terrace label was found, but its access could not be verified. The roof/slab remains as drawn; identify the exterior surface and direction.',es:'Se encontró el rótulo terraza, pero no se pudo verificar su acceso. La cubierta/losa sigue como estaba; identificá superficie exterior y dirección.'});continue}
  const q=drainageOf(e,extra);if(!q.eligible)continue;
  if(Number.isFinite(e.drainageNpt)&&e.drainageSource&&q.active){const high=e.z+e.p.h*(e.s||1),deltaM=high-e.drainageNpt;if(deltaM>.005){const cm=(deltaM*100).toFixed(1).replace(/\.0$/,'');out.push({level:'warn',code:'drainage-threshold',drainage:true,piece:i+1,deltaM,en:`Exterior terrace modeled high edge is ${cm} cm above the annotated floor level (${e.drainageNpt.toFixed(2)} m). Verify the threshold; no floor level or thickness was changed.`,es:`El borde alto modelado de la terraza está ${cm.replace('.',',')} cm por encima del nivel de piso anotado (${e.drainageNpt.toFixed(2).replace('.',',')} m). Revisá el umbral; no se alteró ninguna cota de piso ni espesor.`})}}
  if(q.reason==='excluded')out.push({level:'warn',code:'drainage-excluded',drainage:true,piece:i+1,en:'Conflicting interior or roof layer: exterior fall was not applied.',es:'Capa interior o de cubierta contradictoria: no se aplicó pendiente exterior.'});
  else if(q.reason==='conflict')out.push({level:'warn',code:'drainage-conflict',drainage:true,piece:i+1,en:'Selected fall conflicts with the unique contacting exterior wall; confirm a direction away from it.',es:'La pendiente elegida contradice el único muro en contacto; confirmá una dirección que se aleje de él.'});
  else if(q.reason==='destination')out.push({level:'warn',code:'drainage-destination',drainage:true,piece:i+1,en:'Exterior paving: select a verified drain or street edge where discharge is permitted, then select the downhill direction. No fall was assumed.',es:'Solado exterior: indicá un desagüe verificado o borde a la calle con descarga permitida, luego elegí el sentido de bajada. No se supuso pendiente.'});
  else if(!q.active)out.push({level:'warn',code:'drainage-direction',drainage:true,piece:i+1,en:'Exterior slab / planter: 1% fall not applied; select the outward edge or verified drain direction.',es:'Losa exterior / macetero: pendiente del 1% no aplicada; elegí el borde exterior o la dirección de desagüe verificada.'});
  else if(Math.abs(e.rx||0)>eps||Math.abs(e.ry||0)>eps)out.push({level:'warn',code:'drainage-legacy-tilt',drainage:true,piece:i+1,en:'Exterior slab / planter has an old tilt; its model uses the verified 1% fall instead.',es:'Losa exterior / macetero tiene inclinación anterior; el modelo usa la pendiente verificada del 1% en su lugar.'});
 }
 return out;
}
export function repairDrainage(extra=[]){
 let fixed=0;const result=extra.map(e=>{const d=drainageOf(e,extra);if(!d.active||!(Math.abs(e.rx||0)>eps||Math.abs(e.ry||0)>eps))return e;const {rx,ry,...rest}=e;fixed++;return rest});
 return {extra:fixed?result:extra,fixed};
}

const terraceLabel=s=>/^(?:terraza(?: exterior)?|balcon(?: exterior)?|terrace(?: exterior)?|balcony)$/i.test(flat(s).trim());
const contains=(r,q)=>q.x>r[0]+.01&&q.x<r[2]-.01&&q.y>r[1]+.01&&q.y<r[3]-.01;
const touching=(r,s)=>[0,1].every(i=>Math.min(r[i+2],s[i+2])-Math.max(r[i],s[i])>-.005)&&[0,1].some(i=>Math.min(r[i+2],s[i+2])-Math.max(r[i],s[i])>.2);
const access=(r,d)=>{
 if(d.o!=='door'&&d.o!=='glassdoor')return false;
 const i=Math.abs(Math.sin((d.r||0)*R))>.7?1:0,j=1-i,p=[d.x,d.y];
 return p[i]>r[i]+.05&&p[i]<r[i+2]-.05&&Math.min(Math.abs(p[j]-r[j]),Math.abs(p[j]-r[j+2]))<.26;
};
/* Existing deck rectangle only: named terrace + actual access. If it
 touches another assumed roof/deck rectangle, manual direction is required
 rather than create independently tilted adjoining plates. No new area,
 level, thickness, layer of finish, stair hole or roof is fabricated. */
export function terraceDeck(r,decks,plan,doors){
 const labels=(plan.labels||[]).filter(q=>terraceLabel(q.s)&&contains(r,q));
 if(labels.length!==1||decks.filter(s=>contains(s,labels[0])).length!==1)return null;
 const label=String(labels[0].s).slice(0,40);
 if(!(doors||[]).some(d=>access(r,d)))return {review:'terrace-label-no-access',label};
 return {outdoor:true,label,fallDirection:decks.some(s=>s!==r&&touching(r,s))?'unset':'auto'};
}
