/* Metric, conservative fitted storage: only an actual straight wall face, one
   uninterrupted run, no opening or occupied access strip. Room spans are inner
   rectangles; no imaginary wall is inferred from room bounds. */
const R=Math.PI/180,EPS=.025,DEPTH=.6,FRONT=.65;
const overlap=(a,b)=>a[0]<b[2]-1e-5&&a[2]>b[0]+1e-5&&a[1]<b[3]-1e-5&&a[3]>b[1]+1e-5;
function subtract(runs,lo,hi){
 return runs.flatMap(([a,b])=>hi<=a||lo>=b?[[a,b]]:[[a,Math.min(b,lo)],[Math.max(a,hi),b]].filter(([p,q])=>q-p>.005));
}
function union(runs){const out=[];for(const q of runs.sort((a,b)=>a[0]-b[0])){const last=out.at(-1);if(last&&q[0]<=last[1]+.001)last[1]=Math.max(last[1],q[1]);else out.push([...q])}return out}
function axesBox(a,b,c,d,horizontal){return horizontal?[a,c,b,d]:[c,a,d,b]}
/** Never changes input. Returns the longest safe run, including its reserved front access. */
export function fittedWardrobe(spans,walls,openings,blocked=[]){
 const result=[],avoid=[...blocked];
 // Conservative door sweep both directions where swing is unknown; never
 // rely only on the door's opening gap. Voids preserve a path too.
 for(const o of openings||[]){if(!o.door&&!o.void)continue;
  const a=(o.r||0)*R,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a)),w=o.w/2+.05,d=(o.door?o.w:.65)+(o.t||.2)/2+.05;
  avoid.push([o.x-c*w-s*d,o.y-s*w-c*d,o.x+c*w+s*d,o.y+s*w+c*d]);
 }
 for(const s of spans||[])for(const [nx,ny] of [[0,1],[0,-1],[1,0],[-1,0]]){
  const horizontal=!!ny,g=ny||nx,along=horizontal?[s.x0,s.x1]:[s.y0,s.y1],perp=horizontal?[s.y0,s.y1]:[s.x0,s.x1],edge=g>0?perp[1]:perp[0];
  if(perp[1]-perp[0]<DEPTH+FRONT+EPS||along[1]-along[0]<.95)continue;
  const parallel=w=>horizontal?Math.abs(Math.sin((w.r||0)*R))<.001:Math.abs(Math.cos((w.r||0)*R))<.001;
  const supports=walls.filter(w=>parallel(w)&&Number.isFinite(w.t)&&Math.abs((horizontal?w.y:w.x)-g*w.t/2-edge)<.045);
  if(!supports.length)continue;
  // Face alignment: use actual wall face, but offset inward when the room
  // rectangle is conservative. Do not assume one wall spans an arbitrary gap.
  let runs=union(supports.map(w=>{const m=horizontal?w.x:w.y;return [Math.max(along[0]+EPS,m-w.w/2),Math.min(along[1]-EPS,m+w.w/2)]}).filter(([a,b])=>b>a));
  const inner=Math.min(g*edge,...supports.map(w=>g*(horizontal?w.y:w.x)-w.t/2)),back=g*(inner-.012),front=back-g*DEPTH,access=front-g*FRONT,lo=Math.min(back,access),hi=Math.max(back,access);if(lo<perp[0]-.001||hi>perp[1]+.001)continue;
  // Reject every opening on the host wall, including windows above the floor.
  // Doors' swing boxes additionally arrive in blocked.
  for(const o of openings||[]){if(!parallel(o)||!Number.isFinite(o.w))continue;const c=horizontal?o.y:o.x,t=horizontal?o.x:o.y;if(Math.abs(c-edge)>(o.t||.2)/2+.09)continue;runs=subtract(runs,t-o.w/2-.05,t+o.w/2+.05)}
  for(const b of avoid){const ap=horizontal?[b[1],b[3]]:[b[0],b[2]],a=horizontal?[b[0],b[2]]:[b[1],b[3]];if(ap[0]<hi+.01&&ap[1]>lo-.01)runs=subtract(runs,a[0]-.035,a[1]+.035)}
  for(const [a,b] of runs){const width=Math.floor((b-a)*1000)/1000;if(width<.9)continue;const m=(a+b)/2,h=width/2,c=(back+front)/2,body=axesBox(m-h,m+h,Math.min(back,front),Math.max(back,front),horizontal),f=axesBox(m-h,m+h,lo,hi,horizontal);
   if(avoid.some(q=>overlap(f,q)))continue;
   result.push({x:horizontal?m:c,y:horizontal?c:m,r:(Math.round(Math.atan2(-nx,ny)/R)+360)%360,w:width,d:DEPTH,b:body,f});
  }
 }
 return result.sort((a,b)=>b.w-a.w)[0]||null;
}
const WARD=/\b(?:wardrobe|closet|placard|armario|ropero|vestidor)\b/i,SEAT=/\b(?:sofa|sofá|armchair|sill[oó]n|couch)\b/i,CIRC=/\b(?:hall|pasillo|corredor|corridor|circulation|circulaci[oó]n|living|estar|lounge|dining|comedor)\b/i;
export const isWardrobe=q=>WARD.test((q.name||'')+' '+(q.es||''))&&!/water\s+closet/i.test(q.name||'');
const frame=q=>{const a=(q.r||0)*R;return {x:q.x,y:q.y,u:[Math.cos(a),Math.sin(a)],v:[-Math.sin(a),Math.cos(a)],w:q.w/2,d:q.d/2}};
const intersect=(a,b)=>{const A=frame(a),B=frame(b),dot=(x,y)=>x[0]*y[0]+x[1]*y[1],size=(p,u)=>Math.abs(dot(p.u,u))*p.w+Math.abs(dot(p.v,u))*p.d,delta=[B.x-A.x,B.y-A.y];
 return [A.u,A.v,B.u,B.v].every(u=>Math.abs(dot(delta,u))<size(A,u)+size(B,u)-.01)
};
/** Existing/imported objects are review-only. No proposed geometry changes. */
export function wardrobeReview(L){
 const out=[],rooms=L.rooms,items=L.items||[],say=(level,en,es)=>out.push({level,en,es});
 const room=q=>rooms.at?.(q.x,q.y);
 for(const q of items.filter(q=>isWardrobe(q)&&q.w>0&&q.d>0)){
  const r=room(q),a=(q.r||0)*R,n=[-Math.sin(a),Math.cos(a)],back=[q.x+n[0]*q.d/2,q.y+n[1]*q.d/2];
  // Test actual wall support and host openings in its own local coordinates.
  const u=[Math.cos(a),Math.sin(a)],runs=[],gaps=[];
  for(const w of L.walls||[]){const d=(w.r||0)*R,c=Math.cos(d),s=Math.sin(d);if(Math.abs(n[0]*c+n[1]*s)>.035)continue;
   const dx=back[0]-w.x,dy=back[1]-w.y,k=-dx*s+dy*c,center=(w.x-back[0])*u[0]+(w.y-back[1])*u[1],sign=Math.cos(d-a)>0?1:-1;
   if(Math.abs(Math.abs(k)-w.t/2)>.085||k*(-n[0]*s+n[1]*c)>=0)continue;
   runs.push([center-w.w/2,center+w.w/2]);for(const o of w.op||[]){const t=o.offset??o.at;if(Number.isFinite(t))gaps.push([center+sign*t-o.w/2-.025,center+sign*t+o.w/2+.025])}
  }
  let solid=union(runs);for(const [a,b] of gaps)solid=subtract(solid,a,b);const support=solid.some(([a,b])=>a<=-q.w/2+.035&&b>=q.w/2-.035);
  if(!support)say('warn', 'Wardrobe: check that it backs onto a continuous wall without an opening','Placard: revisar que apoye sobre un muro continuo sin aberturas');
  if(r&&CIRC.test((r.name?.en||'')+' '+(r.name?.es||'')))say('warn','Wardrobe in living or circulation area: verify actual intended use and free passage','Placard en estar o circulación: verificar el uso real y el paso libre');
  const f={...q,x:q.x-n[0]*FRONT/2,y:q.y-n[1]*FRONT/2,d:q.d+FRONT};
  for(const t of items.filter(t=>t!==q&&SEAT.test(t.name+' '+(t.es||''))&&t.w>0&&t.d>0&&(r?room(t)?.id===r.id:true))){if(intersect(q,t))say('error','Wardrobe and sofa/armchair overlap; review furniture placement','Placard y sofá/sillón se superponen; revisar la distribución');else if(intersect(f,t))say('warn','Sofa/armchair blocks access in front of the wardrobe','Sofá/sillón bloquea el acceso al frente del placard')}
 }
 return out;
}
