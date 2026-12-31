/* Revisión final sobre el modelo de AXO ya construido. El levantamiento
   verifica. Sólo una orden de corrección o de lámina permite mover piezas. */
import {scene} from './mesa-axo.mjs';
import {changes,correct,look,weight} from './obra.mjs';
import {settle} from './sheets.mjs';
import {unresolved} from './revision.mjs';
import {drainageAudit,repairDrainage} from './drainage.mjs';
import {sanitaryOrientation} from './sanitary-orientation.mjs';
import {roomRules} from './reglas-ambiente.mjs';
import {planRules} from './reglas-planta.mjs';
import {gradeAudit} from './access-grade.mjs';

const review=({levels,extra,model})=>{const rows=levels.flatMap((L,i)=>look(L).map(e=>({...e,floor:i}))),seen=new Set(rows.filter(e=>e.drainage).map(e=>e.code+'|'+e.piece));return [...rows,...drainageAudit(extra).filter(e=>!seen.has(e.code+'|'+e.piece)),...(!levels.length?gradeAudit(model.spec,model):[]),...sanitaryOrientation({levels,extra,model}).issues,...planRules({levels,extra}).issues,...roomRules({levels,extra,model}).issues.filter(e=>!(e.gap!==undefined&&rows.some(q=>q.floor===e.floor&&/pared/.test(q.es)&&q.es.startsWith(e.es.split(':')[0]))))]};
function safer(before,after,a,b){
 if(before.levels.length!==after.levels.length||before.extra.length!==after.extra.length||
    before.made.length!==after.made.length||unresolved({openings:before.made},after.made).length)return false;
 if(weight(b)>=weight(a))return false;
 // No compensar un nuevo error en una planta con mejoras en otra.
 return before.levels.every((L,i)=>{
  const was=a.filter(e=>e.floor===i),now=b.filter(e=>e.floor===i);
  return Math.abs(L.z-after.levels[i].z)<.01&&weight(now)<=weight(was)&&
    now.filter(e=>e.level==='error').every(e=>was.some(p=>p.level==='error'&&p.en===e.en));
 });
}

export function review3D(model,{repair=false}={}){
 let cur=scene(model.spec,[],model),left=review(cur),fixed=0,passes=0;
 const initial=left;
 /* Reglas de planta: esquinas de muros, camas, lavatorios y mesadas. No puede cambiar la cantidad de ambientes. */
 if(repair)for(let i=0;i<3;i++){const f=planRules(cur,{repair:true});if(!f.fixed)break;const next=scene({...cur.model.spec,extra:f.extra});if(next.levels.length!==cur.levels.length||next.levels.some((L,j)=>L.rooms.length<cur.levels[j].rooms.length))break;cur=next;left=review(cur);fixed+=f.fixed}
 if(repair){const f=sanitaryOrientation(cur,{repair:true});if(f.fixed){cur=scene({...cur.model.spec,extra:f.extra});left=review(cur);fixed+=f.fixed}}
 /* Reglas de ambiente: se corrigen siempre, al construir y al armar láminas. */
 const rules=()=>{for(let i=0;i<3;i++){const f=roomRules(cur,{repair:true});if(!f.fixed)return;const next=scene({...cur.model.spec,extra:f.extra});if(next.levels.length!==cur.levels.length)return;cur=next;left=review(cur);fixed+=f.fixed}};if(repair)rules();
 if(repair){const d=repairDrainage(cur.extra);if(d.fixed){cur=scene({...cur.model.spec,extra:d.extra});left=review(cur);fixed+=d.fixed}}
 while(repair&&passes<4&&left.some(e=>e.moves?.length||e.doors?.length)){
  const edits=cur.levels.map(L=>{
   const {moves,doors}=changes(L,correct(L,4).L);
   // Redistribuir un ambiente requiere la vista previa de Capataz.
   const small=moves.every(m=>Math.hypot(m.to[0]-m.from[0],m.to[1]-m.from[1])<=.45);
   return {L,moves:small?moves:[],doors};
  });
  const n=edits.reduce((a,b)=>a+b.moves.length+b.doors.length,0);
  if(!n)break;
  const next=scene({...cur.model.spec,extra:settle(cur.extra,edits)}),after=review(next);
  passes++;
  if(!safer(cur,next,left,after))break;
  cur=next;left=after;fixed+=n;
 }
 if(repair)rules();
 return {model:cur.model,levels:cur.levels.length,initial,left,fixed,passes};
}

// Las diferencias con la fuente ya tienen aviso en el parte de conversión.
// No contarlas dos veces como problemas de distribución.
export function postReport(R,model,t){
 const {levels,left}=review3D(model);
 const n=left.filter(e=>!e.missingWindow&&(!e.check||e.check.k==='stair')).length;
 R.review.postCount=levels?n:1;
 if(!levels)return t(' Not enough walls for a room review.',' Faltan muros para revisar los ambientes.');
 return n?t(' Open Foreman to review the 3D model ('+n+').',' Abrí Capataz para revisar el 3D ('+n+').'):'';
}
