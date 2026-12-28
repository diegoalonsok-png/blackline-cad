/* Styles-only north and sun orientation. World CAD axes x east-screen-right,
   y up; north is clockwise from the drawing's +Y. Sun azimuth is clockwise
   from that chosen north, not from a geographic date/latitude. */
const R=Math.PI/180,finite=Number.isFinite;
export const degrees=n=>((n%360)+360)%360;
export const northVector=turn=>{const a=(finite(turn)?degrees(turn):0)*R;return [Math.sin(a),Math.cos(a)]};
export function solarDirection(north,azimuth){
 if(!finite(azimuth))return null;
 const angle=degrees((finite(north)?north:0)+azimuth),source=northVector(angle);
 return {angle,source,ray:source.map(v=>-v),nativeAz:degrees(180-angle)};
}
export function nativeSunAzimuth(north,azimuth){return solarDirection(north,azimuth)?.nativeAz??null}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1],unit=p=>{const n=Math.hypot(...p);return n>1e-8?p.map(v=>v/n):null};
export function apertureBeam(q,direction){
 const n=unit(q.n||[]),u=unit(q.u||[]),ray=direction?unit(direction.ray||[]):n;
 if(!n||!u||!ray)return null;
 // The sun must be on the exterior side of the real opening. A grazing ray
 // has zero useful normal penetration and cannot illuminate this room.
 const normal=dot(ray,n);if(normal<=1e-5)return null;
 return {ray,normal,tangent:dot(ray,u)};
}
/* Light coordinates: a,t are aperture coordinates, d is inward normal depth.
   Unlike the old per-window frontal rays, oblique rays move sideways as they
   drop. Each forward/inverse map uses one shared global sun direction. */
export function apertureSpace(q,{local,rot,slope,direction}){
 const hit=apertureBeam(q,direction);if(!hit||!(slope>0))return null;
 const origin=local([q.x,q.y,0]),u=rot(...q.u),n=rot(...q.n),ray=rot(...hit.ray),normal=dot(ray,n),tangent=dot(ray,u);
 if(!(normal>1e-5))return null;
 const across=tangent/normal,vertical=1/(slope*normal),beam=[ray[0]*slope,ray[1]*slope,-1];
 return {origin,u,n,ray,beam,to:p=>{const dx=p[0]-origin[0],dy=p[1]-origin[1],d=dx*n[0]+dy*n[1];return [dx*u[0]+dy*u[1]-d*across,p[2]+d*vertical,d]},
  from:([a,t,d])=>[origin[0]+u[0]*(a+d*across)+n[0]*d,origin[1]+u[1]*(a+d*across)+n[1]*d,t-d*vertical]};
}
export function apertureFloorPatch(q,{local,rot,slope,height,direction,inset=0}){
 const s=apertureSpace(q,{local,rot,slope,direction});if(!s)return [];
 const low=Math.max(0,q.z),high=Math.min(height,q.z+q.h);if(!(high>low&&q.w>0))return [];
 const lo=low*slope,hi=high*slope,margin=(hi-lo)*inset,w=q.w*(1-inset*2)/2;
 return [[-w,lo+margin],[w,lo+margin],[w,hi-margin],[-w,hi-margin]].map(([a,t])=>[s.origin[0]+s.u[0]*a+s.ray[0]*t,s.origin[1]+s.u[1]*a+s.ray[1]*t,0]);
}
export function projectedNorthAngle(a,b,fallback=0){
 if(!Array.isArray(a)||!Array.isArray(b)||a.length<2||b.length<2||![a[0],a[1],b[0],b[1]].every(finite)||Math.hypot(b[0]-a[0],b[1]-a[1])<1e-5)return {angle:degrees(fallback),basis:'plan-reference'};
 return {angle:degrees(Math.atan2(b[0]-a[0],a[1]-b[1])/R),basis:'projected'};
}
// Detection is deliberately conservative: a block/layer specifically named
// NORTH/NORTE (or compass) plus one actual N label and an explicit ring centre.
// Rotation property alone is insufficient because block definitions vary.
const flat=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const northName=s=>/(^|[^a-z0-9])(north|norte|compass|northarrow|northmark|rose of winds|rosa de los vientos)([^a-z0-9]|$)/.test(flat(s));
const same=(a,b)=>Math.abs(((a-b+540)%360)-180)<4;
function findArrow(entities){
 const N=entities.filter(e=>e.type==='text'&&/^\s*(n|norte|north)\s*\.?\s*$/i.test(String(e.text||''))&&finite(e.p?.x)&&finite(e.p?.y));
 if(N.length!==1)return null;
 const circles=entities.filter(e=>e.type==='circle'&&finite(e.c?.x)&&finite(e.c?.y)&&finite(e.r)&&e.r>0);
 if(!circles.length)return null;const C=circles.sort((a,b)=>b.r-a.r)[0];
 if(circles.some(q=>Math.hypot(q.c.x-C.c.x,q.c.y-C.c.y)>C.r*.12))return null;
 const p=N[0].p,dx=p.x-C.c.x,dy=p.y-C.c.y,d=Math.hypot(dx,dy);
 if(d<C.r*.55||d>C.r*3.5)return null;
 return degrees(Math.atan2(dx,dy)/R);
}
export function detectNorth(d){
 const ins=d?.inserts||[],entities=d?.entities||[],layers=new Map((d?.layers||[]).map(l=>[l.name,l])),found=[];
 // A nested N text can occur inside a named parent arrow. Walk only tagged
 // ancestor ids, bounded and cycle safe. Do not use unrelated labels.
 const candidates=new Map();for(let i=0;i<ins.length;i++)if(northName(ins[i].name)||northName(ins[i].layer))candidates.set(i,[]);
 const loose=new Map();for(const e of entities){const ly=layers.get(e.layer);if(ly&&(ly.visible===false||ly.frozen))continue;let i=e.src,hit=false;
  for(let j=0;j<16&&Number.isInteger(i)&&i>=0&&i<ins.length;j++){if(candidates.has(i)){candidates.get(i).push(e);hit=true}const parent=ins[i].parent;if(parent===i)break;i=parent}
  if(!hit&&northName(e.layer)){if(!loose.has(e.layer))loose.set(e.layer,[]);loose.get(e.layer).push(e)}
 }
 for(const E of [...candidates.values(),...loose.values()]){const turn=findArrow(E);if(finite(turn))found.push(turn)}
 if(!found.length||found.some(t=>!same(t,found[0])))return null;
 return {turn:degrees(Math.round(found[0])),basis:'dxf-label'};
}

// Automatic illustration uses one oblique ray across all windows. The sign
// favours a side-lit back wall in the current cut. The returned ray is in CAD
// axes so plan, section, photo and the north-based override agree.
export function automaticSun(windows,rot=(x,y)=>[x,y]){
 const source=windows.reduce((a,b)=>!a||a.w*a.h<b.w*b.h?b:a,null);
 if(!source)return null;
 const [x,y]=source.n,[lateral]=rot(x,y);
 const a=(lateral<-.01?-1:1)*(Math.abs(lateral)>.5?33:42)*R,c=Math.cos(a),s=Math.sin(a);
 return {ray:[x*c-y*s,y*c+x*s]};
}
