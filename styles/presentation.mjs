/* Presentation-only geometry and lights derived from the model, never saved to the DXF.
   No fictional apertures or fixtures: only recognized windows and lamps. */
const R=Math.PI/180;
const roomAt=(rooms,x,y,z)=>(rooms||[]).find(r=>Math.abs((r.z||0)-z)<.4&&r.spans?.some(s=>x>s.x0-.02&&x<s.x1+.02&&y>s.y0-.02&&y<s.y1+.02));
function roomBounds(r){
 const s=r.spans;
 return [Math.min(...s.map(x=>x.x0)),Math.min(...s.map(x=>x.y0)),Math.max(...s.map(x=>x.x1)),Math.max(...s.map(x=>x.y1))];
}
export function windowOpenings(model,rooms){
 const out=[];
 for(const wall of model.parts||[]){
  if(wall.t!=='wall'||!Number.isFinite(wall.len)||wall.len<=.15)continue;
  const rot=(wall.rot||0)+(wall.along==='y'?90:0),a=rot*R,u=[Math.cos(a),Math.sin(a)],n=[-u[1],u[0]],th=wall.th||.15;
  for(const o of wall.openings||[]){
   const sill=Number(o.sill)||0,top=Math.min(wall.h,sill+o.h);
   if(o.door||o.void||!Number.isFinite(o.w)||o.w<.25||!Number.isFinite(o.at)||!(top>sill+.1))continue;
   const x=wall.x+u[0]*o.at,y=wall.y+u[1]*o.at;
   const sample=s=>roomAt(rooms,x+n[0]*s*(th/2+.18),y+n[1]*s*(th/2+.18),wall.z);
   const a=sample(1),b=sample(-1);
   // If the side cannot be determined from an actual room, do not invent a curtain.
   if(!!a===!!b)continue;
   const sign=a?1:-1,room=a||b;
   out.push({wall,x,y,z:wall.z+sill,h:top-sill,w:o.w,rot,u,n:n.map(t=>t*sign),th,room});
  }
 }
 // Standalone floor-to-ceiling glazing is an explicit curtain-wall piece
 // (not a fabric curtain). Require modeled glass and an unambiguous room side.
 for(const [i,e] of (model.spec?.extra||[]).entries()){
  if(e.o!=='curtain'||!Number.isFinite(e.x)||!Number.isFinite(e.y)||!(e.p?.w>.25&&e.p?.h>.2))continue;
  if(!(model.parts||[]).some(p=>p.own===i+1&&p.k==='window'&&p.c===6))continue;
  const z=e.z||0,h=e.p.h,w=e.p.w,rot=e.r||0,a=rot*R,u=[Math.cos(a),Math.sin(a)],n=[-u[1],u[0]],th=.14;
  const sample=s=>roomAt(rooms,e.x+n[0]*s*(th/2+.18),e.y+n[1]*s*(th/2+.18),z),A=sample(1),B=sample(-1);
  if(!!A===!!B||out.some(q=>Math.hypot(q.x-e.x,q.y-e.y)<.18&&Math.abs(q.w-w)<.2))continue;
  out.push({wall:{z,h,f:e.f||0},x:e.x,y:e.y,z:z+.03,h:h-.06,w,rot,u,n:n.map(v=>v*(A?1:-1)),th,room:A||B,curtainWall:true});
 }
 return out;
}
export function curtainParts(model,rooms){
 const out=[];
 for(const q of windowOpenings(model,rooms)){
  const base=Math.max(q.wall.z+.03,q.z-.1),top=Math.min(q.wall.z+q.wall.h-.03,q.z+q.h+.1),height=top-base;
  if(height<.15)continue;
  const count=Math.max(4,Math.min(30,Math.ceil(q.w/.11))),w=q.w/count;
  for(let i=0;i<count;i++){
   const off=(i+.5)*w-q.w/2,depth=.032+.016*(i%2),face=q.th/2+.035+depth/2;
   out.push({t:'box',x:q.x+q.u[0]*off+q.n[0]*face,y:q.y+q.u[1]*off+q.n[1]*face,z:base,w:w+.002,d:depth,h:height,rot:q.rot,c:i%2?4:1,k:'furniture',f:q.wall.f||0,stylesCurtain:true});
  }
 }
 return out;
}
export function withCurtains(model,rooms,enabled){
 if(!enabled)return model;
 const curtains=curtainParts(model,rooms);
 return curtains.length?{...model,parts:[...model.parts,...curtains]}:model;
}
export function objectLamps(model,rooms){
 const lights=[];
 for(const e of (model.spec?.extra||[])){
  if(e.o!=='lamp'&&!/^casa-(?:lampara|luminaria)[-a-z]*$/i.test(e.kit||e.id||''))continue;
  const z=e.z||0,r=roomAt(rooms,e.x,e.y,z);
  if(!r)continue;
  const h=Math.min(r.h||2.7,Number(e.p?.h)||1.7),b=roomBounds(r);
  lights.push({x:e.x,y:e.y,z:z+Math.max(.25,h-.16),p:1.2,b});
 }
 return lights.slice(0,16);
}
export const mergeLamps=(object,ambient)=>[...(object||[]),...(ambient||[])].slice(0,16);

// Horizontal slats are solids in metres. The fabric curtain can close in
// front of them. This geometry is also used by the shadow pass.
export function blindParts(windows,percent){
 const fraction=Math.max(0,Math.min(100,+percent||0))/100,parts=[];
 if(!fraction)return parts;
 for(const q of windows){
  const offset=q.th/2+.025,x=q.x+q.n[0]*offset,y=q.y+q.n[1]*offset;
  const n=Math.max(1,Math.ceil(q.h*fraction/.059)),pitch=q.h*fraction/n;
  for(let i=0;i<n;i++){
   const slat={t:'box',x,y,z:q.z+q.h-(i+1)*pitch,w:q.w,d:.042,h:Math.min(pitch*.42,i===n-1?.015:.006),rot:q.rot,c:5,k:'furniture',stylesBlind:true,f:q.wall.f||0};
   parts.push(slat);
  }
 }
 return parts;
}
