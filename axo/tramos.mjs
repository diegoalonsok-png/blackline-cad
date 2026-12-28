/* Tramos dibujados en planta. Las tramas de pisos, accesos y carpinterías
   no representan huellas. Sólo usar geometría de escalera identificada. */
import {flights,stairOf} from './niveles.mjs';
const stair=/escaler|stair|pelda[nñ]|escal[oó]n|huella.?esc/i;
const rad=Math.PI/180;
export function stairData(d,p){
 const S=[];
 for(const e of d.entities){
  const layer=(e.layer||'')+' '+(d.inserts?.[e.src]?.name||'');
  const named=stair.test(layer)&&!/hatch|sombr|rellen|deck|pavim|madera|solado|barand|rail/i.test(layer);
  if(!named||!['line','polyline'].includes(e.type))continue;
  const {c,k}=p.at,P=(e.pts||[e.a,e.b]).filter(Boolean).map(q=>[(q.x-c[0])*k,(q.y-c[1])*k]);
  for(let i=1;P.length>1&&i<P.length+Number(!!e.closed);i++)S.push([...P[i-1],...P[i%P.length],'stairs']);
 }
 const rows=flights(S).filter(f=>f.d>=.22&&f.d<=.4&&f.n<=28);
 const stairs=rows.map(f=>({o:'stair',x:f.x,y:f.y,r:f.r,p:{w:f.w,h:f.n*.17,d:f.d,r:.17,rail:'none'}}));
 if(rows.length===2&&Math.abs(rows[0].r-rows[1].r)<2&&Math.abs(rows[0].n-rows[1].n)<3){
  const [a,b]=rows,u=Math.cos(a.r*rad),v=Math.sin(a.r*rad),dx=a.x-b.x,dy=a.y-b.y;
  if(Math.abs(dx*v-dy*u)<.25&&Math.abs(Math.abs(dx*u+dy*v)-(a.w+b.w)/2)<.34){
   const q=stairOf({segs:S},{segs:[]},.17*(a.n+b.n));if(q?.piece.o==='ustair')return [q.piece];
  }
 }
 return stairs;
}
