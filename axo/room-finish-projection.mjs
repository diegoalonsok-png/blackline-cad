/* Orthogonal section projection of actual interior trim faces. A viewer-facing
 * planar strip behind the cut is visible only where no model solid is closer.
 * Generate vector masks in paper space using the same cut half-space and
 * polygon faces as the model renderer. No inferred lines or room outlines. */
const EPS=1e-5, area=q=>Math.abs(q.reduce((s,p,i)=>{const b=q[(i+1)%q.length];return s+p[0]*b[1]-b[0]*p[1]},0))/2;
function clipped(poly,axis,limit,sense){const Q=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],fa=(a[axis]-limit)*sense,fb=(b[axis]-limit)*sense;if(fa>=0)Q.push(a);if((fa>=0)!==(fb>=0)){const t=fa/(fa-fb);Q.push(a.map((v,j)=>v+t*(b[j]-v)))}}return Q}
const bbox=q=>[0,1,2].map(i=>[Math.min(...q.map(p=>p[i])),Math.max(...q.map(p=>p[i]))]),over=(a,b)=>a[0][1]>b[0][0]+EPS&&a[0][0]<b[0][1]-EPS&&a[1][1]>b[1][0]+EPS&&a[1][0]<b[1][1]-EPS;
const F=v=>Number(v.toFixed(3)),path=q=>'M'+q.map(p=>F(p[0])+' '+F(p[1])).join('L')+'Z';
export function projectedRoomTrim(parts,{solids,faces,loops,px,pz,far,side,cutAt,u,id,ink,colour}){
 if(!Number.isFinite(cutAt)||!Number.isFinite(u)||u<=0||!parts.some(p=>p.roomFinish==='base'||p.roomFinish==='upper'))return '';
 const to=p=>[px(p),pz(p[2]),far(p)],out=[],all=[],targets=[];
 for(const p of solids(parts)){let list=[];faces(p,v=>{if(v.length>=3){const Q=v.map(to);for(let j=1;j<Q.length-1;j++)list.push([Q[0],Q[j],Q[j+1]]);if((p.roomFinish==='base'||p.roomFinish==='upper')&&Q.length===4){const B=bbox(Q);if(B[2][1]-B[2][0]<EPS&&B[0][1]-B[0][0]>.08*u&&B[1][1]-B[1][0]>.01*u&&B[2][0]>cutAt+.001&&area(Q)>EPS)targets.push({p,Q,B,d:B[2][0]})}}});if(!list.length)continue;
  const B=bbox(list.flat());if(B[2][1]<cutAt-EPS)continue;
  // Cut caps are real intersections; they also obscure projected finish faces.
  if(B[2][0]<cutAt-EPS&&B[2][1]>cutAt+EPS)for(const l of loops(p,side.slice(0,3),side[3]-.0008)){const Q=l.map(to).map(q=>[q[0],q[1],cutAt]);for(let j=1;j<Q.length-1;j++)list.push([Q[0],Q[j],Q[j+1]])}
  all.push({p,B,list});
 }
 // Each strip produces at most one front-facing longest rectangle. Depth masks
 // may be expensive in enormous models; those keep the existing depth-rendered
 // raster and true cut profiles instead of speculative unoccluded overlays.
 if(targets.length>1200||all.length>14000)return '';
 const front=targets.filter(({p,d})=>Math.abs(d-all.find(q=>q.p===p)?.B[2][0])<EPS);
 for(const {p,Q,B,d} of front){const masks=[];for(const it of all){if(it.p===p||it.B[2][0]>=d-EPS||!over(it.B,B))continue;for(const a of it.list){let b=bbox(a);if(b[2][0]>=d-EPS||b[2][1]<cutAt-EPS||!over(b,B))continue;let q=clipped(a,2,cutAt-EPS,1);q=clipped(q,2,d-EPS,-1);for(const i of [0,1]){q=clipped(q,i,B[i][0]-.13,1);q=clipped(q,i,B[i][1]+.13,-1)}if(q.length>=3&&area(q)>EPS)masks.push(path(q))}if(masks.length>2000)break}
  if(masks.length>2000)continue;
  const key='rfproj-'+id.replace(/[^a-z0-9_-]/gi,'-')+'-'+out.length,w=B[0][1]-B[0][0],h=B[1][1]-B[1][0],fill=ink==='line'?(p.roomFinish==='base'?'#b8b8b8':'#d7d7d7'):colour(p),stroke=ink==='line'?'#666666':'#555555',mask=masks.length?`<defs><mask id="${key}" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" style="mask-type:luminance" x="${F(B[0][0]-.2)}" y="${F(B[1][0]-.2)}" width="${F(w+.4)}" height="${F(h+.4)}"><rect x="${F(B[0][0]-.2)}" y="${F(B[1][0]-.2)}" width="${F(w+.4)}" height="${F(h+.4)}" fill="white"/>${masks.map(m=>`<path d="${m}" fill="black"/>`).join('')}</mask></defs>`:'';
  out.push(mask+`<path data-room-finish-projection="${p.roomFinish}" d="${path(Q)}" fill="${fill}" stroke="${stroke}" stroke-width=".13" stroke-linejoin="round"${masks.length?` mask="url(#${key})"`:''}/>`);
 }
 return out.join('');
}
