/* Styles: retain the DXF's detected levels and real floor outline. No synthetic
   connecting floor between separate drawings; unknown levels remain unknown. */
const finite=b=>Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&b[2]>b[0]&&b[3]>b[1];
const overlap=(a,b)=>Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
const area=b=>(b[2]-b[0])*(b[3]-b[1]);
const inside=(x,y,b,e=.05)=>x>=b[0]-e&&x<=b[2]+e&&y>=b[1]-e&&y<=b[3]+e;
export const levelName=(l,es)=>l.rank===0?(es?'Planta baja':'Ground floor'):l.rank===-1?(es?'Subsuelo':'Basement'):l.rank===1?(es?'Planta alta':'Upper floor'):(l.name||(es?'Nivel ':'Level ')+l.rank);
export function drawingLevels(levels,groups,rooms=[]){
 if(!Array.isArray(levels)||levels.length<2||levels.some(l=>!finite(l.sourceBox)||!Number.isFinite(l.z)))return [];
 const out=[],used=new Set();
 for(const l of levels){
  const ranked=(groups||[]).filter(finite).map((b,i)=>({b,i,q:overlap(b,l.sourceBox)/Math.max(area(b),area(l.sourceBox))})).sort((a,b)=>b.q-a.q);
  const q=ranked[0];if(!q||q.q<.65||used.has(q.i))return [];
  used.add(q.i);let b=q.b.slice();
  const attached=rooms.filter(r=>r.spans?.some(s=>inside((s.x0+s.x1)/2,(s.y0+s.y1)/2,q.b,.3)));
  for(const r of attached)for(const s of r.spans||[]){if(!inside((s.x0+s.x1)/2,(s.y0+s.y1)/2,q.b,.3))continue;b=[Math.min(b[0],s.x0),Math.min(b[1],s.y0),Math.max(b[2],s.x1),Math.max(b[3],s.y1)]}
  out.push({name:l.name,rank:l.rank,z:l.z,box:b,offset:l.sourceOffset||[0,0],assumed:!!levels.assumed});
 }
 return out;
}
export function scopeScene(S,index){
 const level=S?.levels?.[index];if(!level)return S;
 const b=level.box,rooms=S.rooms.filter(r=>inside(r.x??r.spans?.[0]?.x0,r.y??r.spans?.[0]?.y0,b,.06));
 const all=S.raised,at=p=>Array.isArray(p)?p.slice(0,2):[p?.x,p?.y],on=p=>{const [x,y]=at(p);return Number.isFinite(x)&&Number.isFinite(y)&&inside(x,y,b,.35)},raised=all?{...all}:all;
 if(raised)for(const key of ['walls','openings','glass','cols','things','flights','steps'])if(Array.isArray(all[key]))raised[key]=all[key].filter(on);
 return {...S,box:b.slice(),rooms,raised,activeLevel:level};
}
export function sourceRoomsAtLevel(S,index){const scoped=scopeScene(S,index),offset=scoped?.activeLevel?.offset;if(!offset)return scoped?.rooms||[];const [x,y]=offset;return scoped.rooms.map(r=>({...r,x:r.x-x,y:r.y-y,spans:r.spans.map(s=>({...s,x0:s.x0-x,x1:s.x1-x,y0:s.y0-y,y1:s.y1-y}))}))}
/* Real outlines come from the source plan's flood/footprint contours; if those
   are unavailable, use only verified room spans. Explicitly named outdoor
   voids subtract from the footprint. Terraces are not voids. */
export function floorContours(S,{preferRooms=false}={}){
 const valid=L=>Array.isArray(L)&&L.length>=3&&L.every(p=>Array.isArray(p)&&p.length>=2&&Number.isFinite(p[0])&&Number.isFinite(p[1]));
 const box=s=>[[s.x0,s.y0],[s.x1,s.y0],[s.x1,s.y1],[s.x0,s.y1]],roomName=r=>((r.name?.en||'')+' '+(r.name?.es||'')).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const isVoid=r=>/\b(patio|courtyard|void|vacio|hueco|jardin|garden|lightwell|shaft)\b/.test(roomName(r));
 let loops=(S.floor||[]).filter(valid),union=false;const voids=(S.rooms||[]).filter(isVoid).flatMap(r=>(r.spans||[]).map(box)).filter(valid);
 const measured=(S.rooms||[]).filter(r=>!isVoid(r)).flatMap(r=>(r.spans||[]).map(box)).filter(valid);
 if((preferRooms||!loops.length)&&measured.length){loops=measured;union=true}
 return {loops,voids,union};
}
export function cutIntervals(loops,voids,y,w,union=false){
 const x=[0,w],intersects=(p,q)=>((p[1]>y)!==(q[1]>y));
 for(const L of [...loops,...voids])for(let i=0;i<L.length;i++){const a=L[i],b=L[(i+1)%L.length];if(intersects(a,b)){const t=a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]);if(t>0&&t<w)x.push(t)}}
 x.sort((a,b)=>a-b);const hit=(L,p)=>{let n=0;for(let i=0;i<L.length;i++){const a=L[i],b=L[(i+1)%L.length];if(intersects(a,b)&&p<a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]))n++}return n%2===1};
 const result=[];for(let i=0;i<x.length-1;i++){const a=x[i],b=x[i+1],m=(a+b)/2;if(b-a>.002&&(union?loops.some(L=>hit(L,m)):loops.reduce((n,L)=>n+Number(hit(L,m)),0)%2)&&!voids.some(L=>hit(L,m)))result.push([a,b])}return result;
}
/* A floor selected by actual AXO wall datum: keep only that level's solids
   and support slab, never overlay the next floor. */
export function modelAtLevel(model,z,nextZ,rooms){
 if(!Number.isFinite(z))return {model,rooms};
 const walls=model.parts.filter(p=>p.t==='wall'&&Math.abs(p.z-z)<.14);
 if(!walls.length)throw Error('Selected floor has no matching raised walls');
 const top=Number.isFinite(nextZ)?nextZ:Math.max(...walls.map(p=>p.z+p.h))+.2;
 const datum=p=>Number.isFinite(p.z)?p.z:p.polys?.length?Math.min(...p.polys.flatMap(f=>f.map(v=>v[2]))):NaN;
 const parts=model.parts.filter(p=>{const q=datum(p);if(!Number.isFinite(q))return false;if(p.t==='wall')return Math.abs(q-z)<.14;if(p.k==='roof'||p.lay==='roofs'||p.l==='roofs')return false;if(p.k==='slab')return q>=z-.28&&q<=z+.08;return q>=z-.08&&q<top-.06});
 return {model:{...model,parts,base:null},rooms:(rooms||[]).filter(r=>Math.abs(r.z-z)<.14)};
}
