/* Native project family → type → instance relationships, not proprietary
 * Revit code. Persist definitions and link ids in the AXO model. */
import {PIECES,cleanPiece} from './pieces.mjs';
import {build,solids,faces} from './model.mjs';
import {preservesOpeningHosts,isOpening} from './opening-host.mjs';
const cleanName=s=>String(s??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,60);
const validId=s=>typeof s==='string'&&/^ft-[a-z0-9-]{1,40}$/.test(s);
const stair=o=>/^(?:stair|ustair|spiral|stair-[\w-]+)$/.test(o);
const rail=o=>/^(?:railing|rail-[\w-]+)$/.test(o);
/* Muros, losas y techos: el tipo fija el espesor (y el parapeto); el largo, el alto y el contorno son de cada uno. */
const HOST={wall:['t'],slab:['h'],flatroof:['h','b']},host=o=>Object.hasOwn(HOST,o);
export const supportsType=o=>host(o)||['door','window','glassdoor','wc','bidet','basin','tub','shower'].includes(o)||stair(o)||rail(o);
export function typeKeys(o){
 if(!supportsType(o)||!PIECES[o])return [];
 if(host(o))return PIECES[o].params.map(q=>q.key).filter(k=>HOST[o].includes(k));
 const independent=isOpening({o})?['sill','hg','sg']:stair(o)?['h','n','roofAccess','treadThickness',...(['stair','ustair'].includes(o)?['d']:[])]:rail(o)?['w','railRise']:[];
 return PIECES[o].params.map(q=>q.key).filter(k=>!independent.includes(k));
}
export const typeParameter=(o,k)=>typeKeys(o).includes(k);
function parameters(o,p){const c=cleanPiece({o,p:p||{}}),keys=typeKeys(o);return Object.fromEntries(Object.entries(c?.p||{}).filter(([k])=>keys.includes(k)))}
export function cleanFamilyTypes(input){
 const seen=new Set(),out=[];
 for(const q of Array.isArray(input)?input.slice(0,128):[]){
  if(!q||!validId(q.id)||seen.has(q.id)||!supportsType(q.o)||!PIECES[q.o]||!cleanName(q.name))continue;
  seen.add(q.id);out.push({id:q.id,name:cleanName(q.name),o:q.o,p:parameters(q.o,q.p),...(['window','glassdoor'].includes(q.o)&&Number.isInteger(q.leaves)&&q.leaves>=2&&q.leaves<=12?{leaves:q.leaves}:{})})
 }
 return out;
}
export function typedInstances(E,T,strict=false){
 const by=new Map(T.map(q=>[q.id,q]));
 return E.map(e=>{
  if(!e.typeId)return e;
  const q=by.get(e.typeId);
  if(!q||q.o!==e.o){const r={...e};delete r.typeId;return r}
  const p=Object.fromEntries(Object.entries(e.p||{}).filter(([k])=>!typeParameter(e.o,k)));
  const next=cleanPiece({...e,p:{...p,...q.p},...(['window','glassdoor'].includes(e.o)?{leaves:q.leaves}:{}),typeId:q.id});if(next||strict)return next;const original={...e};delete original.typeId;return original
 })
}
export function compatibleTypes(spec,e){return supportsType(e?.o)?cleanFamilyTypes(spec.familyTypes).filter(q=>q.o===e.o):[]}
export const typeMembers=(spec,id)=>(spec.extra||[]).flatMap((e,i)=>e.typeId===id?[i+1]:[]);
const fail=(en,es)=>({ok:false,en,es});
const uniq=(T,o,name,except)=>!T.some(q=>q.o===o&&q.id!==except&&q.name.toLocaleLowerCase()===name.toLocaleLowerCase());
const nextId=T=>{let i=1;while(T.some(q=>q.id==='ft-'+i))i++;return 'ft-'+i};
const obstacle=p=>p.own&& !['slab','roof','ground','line','dim','text'].includes(p.k);
function boxes(m){
 const map=new Map();
 for(const p of solids(m.parts))if(obstacle(p)){
  let b=map.get(p.own);if(!b)map.set(p.own,b={lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]});
  faces(p,V=>{for(const v of V)for(let i=0;i<3;i++){b.lo[i]=Math.min(b.lo[i],v[i]);b.hi[i]=Math.max(b.hi[i],v[i])}})
 }return map;
}
const overlap=(a,b)=>!a||!b?0:a.lo.reduce((v,x,i)=>v*Math.max(0,Math.min(a.hi[i],b.hi[i])-Math.max(x,b.lo[i])),1);
function noNewCollisions(old,next,ids){
 const B=boxes(old),C=boxes(next);
 for(const id of ids)for(const [j,b] of C)if(j!==id){
  const x=next.spec.extra[id-1],y=next.spec.extra[j-1];
  // The guardrails of successive stairs intentionally meet above the shared
  // landing. The real hole test below still checks each connected floor.
  if(stair(x?.o)&&stair(y?.o)&&(Math.abs(x.z+x.p.h-y.z)<.09||Math.abs(y.z+y.p.h-x.z)<.09))continue;
  const a=C.get(id),after=overlap(a,b),before=overlap(B.get(id),B.get(j));if(after>Math.max(.004,before+.003))return false
 }return true;
}
function validate(spec,T,E,ids){
 const current=build(spec),candidate=typedInstances(E,T,true);if(candidate.some(e=>!e))return fail('Invalid linked family dimensions. No changes applied.','Dimensiones de familia vinculada no válidas. No se aplicaron cambios.');const m=build({...spec,familyTypes:T,extra:candidate});
 if(!preservesOpeningHosts(spec,current,candidate,ids,T))return fail('A linked opening would move, lose its wall or be clipped. No changes applied.','Un vano vinculado se desplazaría, perdería su muro o quedaría recortado. No se aplicaron cambios.');
 const others=ids.filter(i=>!isOpening(candidate[i-1])&&!host(candidate[i-1]?.o));/* Un muro más grueso siempre toca a sus vecinos: eso no es un choque. */
 // Conservatively compare owned geometry bounding boxes. Existing contacts
 // remain allowed, but a new substantial overlap is never forced.
 if(others.length&&!noNewCollisions(current,m,others))return fail('The type would create a new geometric overlap. No changes applied.','El tipo produciría una nueva superposición geométrica. No se aplicaron cambios.');
 for(const id of others.filter(i=>stair(candidate[i-1]?.o))){
  const before=current.stairOpenings.filter(q=>q.source.startsWith('o'+id+':')),after=m.stairOpenings.filter(q=>q.source.startsWith('o'+id+':'));
  if(before.some(q=>!after.some(v=>Math.abs(v.target-q.target)<.025)))return fail('A linked stair would lose its floor opening. No changes applied.','Una escalera vinculada perdería el hueco de losa. No se aplicaron cambios.');
 }
 return {ok:true,spec:m.spec,changed:ids.length};
}
export function createFamilyType(spec,id,name){
 const T=cleanFamilyTypes(spec.familyTypes),e=spec.extra?.[id-1],n=cleanName(name);
 if(!e||!supportsType(e.o)||!n||!uniq(T,e.o,n)||T.length>=128)return fail('Choose a unique type name for this family.','Elegí un nombre de tipo único para esta familia.');
 const q={id:nextId(T),name:n,o:e.o,p:parameters(e.o,e.p),...(e.leaves?{leaves:e.leaves}:{})},E=spec.extra.map((v,i)=>i===id-1?{...v,typeId:q.id}:v);
 return validate(spec,[...T,q],E,[id]);
}
export function assignFamilyType(spec,ids,typeId){
 const T=cleanFamilyTypes(spec.familyTypes),q=T.find(t=>t.id===typeId),L=[...new Set(ids)],E=spec.extra||[];
 if(!L.length||L.some(i=>!E[i-1]||!supportsType(E[i-1].o)||typeId&&(!q||q.o!==E[i-1].o)))return fail('Choose a compatible native type.','Elegí un tipo nativo compatible.');
 const next=E.map((e,i)=>{if(!L.includes(i+1))return e;const r={...e};if(q)r.typeId=q.id;else delete r.typeId;return r});
 return validate(spec,T,next,L);
}
export function renameFamilyType(spec,id,name){
 const T=cleanFamilyTypes(spec.familyTypes),q=T.find(t=>t.id===id),n=cleanName(name);
 if(!q||!n||!uniq(T,q.o,n,q.id))return fail('Choose a unique type name for this family.','Elegí un nombre de tipo único para esta familia.');
 return {ok:true,spec:{...spec,familyTypes:T.map(t=>t.id===id?{...t,name:n}:t)},changed:0};
}
export function editFamilyType(spec,id,patch){
 const T=cleanFamilyTypes(spec.familyTypes),q=T.find(t=>t.id===id),keys=Object.keys(patch||{}),ids=typeMembers(spec,id);
 if(!q||!keys.length||keys.some(k=>!typeParameter(q.o,k)))return fail('This is an instance parameter, not a type parameter.','Ese parámetro pertenece a la instancia, no al tipo.');
 const next={...q,p:parameters(q.o,{...q.p,...patch})};if(Object.hasOwn(patch,'st'))delete next.leaves;
 return validate(spec,T.map(t=>t.id===id?next:t),spec.extra||[],ids);
}
