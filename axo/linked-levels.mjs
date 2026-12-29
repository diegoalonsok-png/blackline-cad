/* Explicit vertical change of a native, editable AXO storey.
 * Coordinates X/Y, rotations and opening dimensions are never reconstructed.
 * Refuse linked changes when geometry does not provide a safe relationship. */
import {cleanPiece} from './pieces.mjs';
import {build} from './model.mjs';
const near=(a,b,t=.04)=>Math.abs(a-b)<=t,round=v=>+v.toFixed(4);
const stair=e=>e&&/^(?:stair|ustair|spiral|stair-[\w-]+)$/.test(e.o);
const roof=e=>['flatroof','slab'].includes(e.o);
const tall=e=>['wall','arcwall','curtain','column','screen'].includes(e.o);
const sheet=e=>/^(?:Sheet|Lámina) (?:DIN|ANSI|ARCH|IRAM)\b/.test(e.l||'');
const err=(en,es)=>({ok:false,en,es});
function stairsTo(e,h){
 const p={...e.p},old=p.h,s=e.s||1;
 if(!near(s,1,1e-6)||e.rep||e.rx||e.ry)return null;
 p.h=h;
 if(['stair','ustair','spiral'].includes(e.o)){
  const min=e.o==='stair'?2:e.o==='ustair'?4:4,n=a=>Math.max(min,Math.ceil(a/p.r-1e-6)),a=n(old),b=n(h);
  if(e.o==='stair')p.d=p.d*(a-1)/(b-1);
  if(e.o==='ustair')p.d=p.d*(Math.max(Math.floor(a/2),Math.ceil(a/2))-1)/(Math.max(Math.floor(b/2),Math.ceil(b/2))-1);
 }else{
  const n=p.n,nn=Math.max(6,Math.round(n*h/old));
  if(nn>48)return null;p.n=nn;
  // Preserve the horizontal geometry; firstRun snaps to the equal going.
 }
 const c=cleanPiece({...e,p});
 if(!c||!near(c.p.h,h,.001)||('d' in p&&!near(c.p.d,p.d,.001)))return null;
 return c;
}
function hosted(m){
 const out=new Map();
 for(const p of m.parts)if(p.t==='wall')for(const o of p.openings||[])if(o.own)out.set(o.own,{wall:p.own,w:o.w,h:o.h,sill:o.sill,at:o.at});
 return out;
}
export function linkedLevelChange(spec,levels,index,newZ){
 if(spec.type!=='blank'||!spec.extra?.length)return err('Separate or raise an editable model first.','Separá o levantá un modelo editable primero.');
 if(index<1||index>=levels.length)return err('Choose a floor above the base.','Elegí un nivel por encima de la base.');
 const old=levels[index].z,lower=levels[index-1].z,delta=round(newZ-old),height=round(newZ-lower);
 if(!Number.isFinite(newZ)||height<2||height>12)return err('Floor-to-floor height must stay between 2 and 12 m. Check the project clearances.','La altura entre niveles debe quedar entre 2 y 12 m. Revisá las alturas libres del proyecto.');
 if(!delta)return {ok:true,spec,changed:0,stairs:0,sheets:0};
 // Require an actual lower/upper wall set and a physical floor panel at the
 // named elevation. A working-plane marker alone cannot change a building.
 const E=spec.extra,below=E.filter(e=>tall(e)&&near(e.z,lower,.06)),above=E.filter(e=>tall(e)&&near(e.z,old,.06)),slabs=E.filter(e=>roof(e)&&near(e.z+e.p.h,old,.06));
 if(!below.length||!above.length||!slabs.length)return err('This level has no verified upper/lower geometry and floor slab.','No se identificaron muros de ambos niveles y una losa física en esta cota.');
 const oldModel=build(spec),shiftZ=z=>round(z+delta),levelsOut=levels.map((l,i)=>i<index?{...l}:{...l,z:shiftZ(l.z)});
 let changed=0,stairs=0,sheets=0,problem=null;
 const extra=E.map((e,i)=>{
  if(sheet(e)){sheets++;return e}
  let c=e,p=e.p;
  // Floors and terraces that terminate at the level follow its elevation.
  const attachedSlab=roof(e)&&near(e.z+p.h,old,.06);
  if(e.z>=old-.035||attachedSlab){
   if(e.rep&&e.rep.z!==0){problem='Repeated vertical component';return e}
   c={...e,z:shiftZ(e.z),...(Number.isFinite(e.drainageNpt)?{drainageNpt:shiftZ(e.drainageNpt)}:{})};
  }else if(stair(e)&&near(e.z,lower,.06)&&near(e.z+p.h,old,.09)){
   c=stairsTo(e,round(height-(e.z-lower)));if(!c){problem='Stair dimensions';return e}stairs++;
  }else if(tall(e)&&near(e.z,lower,.06)&&(near(e.z+p.h,old,.07)||slabs.some(q=>near(e.z+p.h,q.z,.08)))){
   const h=round(p.h+delta);
   if(e.rep||e.s||e.rx||e.ry||h<1.8||e.op?.some(o=>o.sill+o.h>h-.035)){problem='Wall/opening dimensions';return e}
   c=cleanPiece({...e,p:{...p,h}});if(!c||!near(c.p.h,h,.001)){problem='Wall dimensions';return e}
  }else if(e.z<old-.035&&Number.isFinite(p.h)&&e.z+p.h>old+.08&&!roof(e)){
   // A tall unsupported or non-connected element crosses the edited plane.
   // Do not guess its support or stretch it.
   problem='Unlinked crossing element';
  }
  if(c!==e)changed++;return c;
 });
 if(problem)return err('Linked change stopped: '+problem+'. Edit or separate that component first.','Cambio vinculado detenido: '+({'Repeated vertical component':'componente repetido en vertical','Stair dimensions':'medidas de escalera','Wall/opening dimensions':'medidas de muro o abertura','Wall dimensions':'medidas de muro','Unlinked crossing element':'elemento sin vínculo que cruza el nivel'}[problem]||problem)+'. Editá o separá esa pieza primero.');
 // User-edited names and source labels must remain associated with their floor.
 const lift=rows=>rows?.map(q=>q.z>=old-.035?{...q,z:shiftZ(q.z)}:q);
 const candidate={...spec,levels:levelsOut,extra,roomLabels:lift(spec.roomLabels),roomOverrides:lift(spec.roomOverrides),roomFinishes:lift(spec.roomFinishes),checks:lift(spec.checks)};
 const result=build(candidate),before=hosted(oldModel),after=hosted(result);
 for(const [id,o] of before){
  const q=after.get(id);if(!q||q.wall!==o.wall||!near(q.w,o.w,.001)||!near(q.h,o.h,.001)||!near(q.sill,o.sill,.001)||!near(q.at,o.at,.001))return err('An opening would lose its host or be clipped. No changes applied.','Una abertura perdería su muro o quedaría recortada. No se aplicaron cambios.');
 }
 const oldHoles=oldModel.stairOpenings.filter(q=>near(q.target,old,.06)).length,newHoles=result.stairOpenings.filter(q=>near(q.target,newZ,.06)).length;
 if(oldHoles>newHoles)return err('A stairwell would lose its floor opening. No changes applied.','Una escalera perdería el hueco de la losa. No se aplicaron cambios.');
 return {ok:true,spec:result.spec,changed,stairs,sheets,warning:stairs===0?'no-linked-stair':null};
}
