/* Editable single-floor camera itinerary. Coordinates in model metres.
   The existing walking grid checks modeled obstacles; wall openings get an
   additional geometric check, independent of the grid's doorway clearance. */
export function checkPath(points,R,walls,height=1.6){
 if(!R?.free||!Array.isArray(points)||points.length<2||points.length>150||!Number.isFinite(height)||height<1.2||height>1.75)return {ok:false,length:0};
 let length=0;
 const clear=(x,y)=>R.free(x,y)&&!walls.some(w=>{
  const a=((w.rot||0)+(w.along==='y'?90:0))*Math.PI/180,c=Math.cos(a),s=Math.sin(a),u=(x-w.x)*c+(y-w.y)*s,v=-(x-w.x)*s+(y-w.y)*c,z=R.z-w.z;
  if(z+height<0||z>w.h||Math.abs(u)>w.len/2+.07||Math.abs(v)>w.th/2+.07)return false;
  return !(w.openings||[]).some(o=>(o.door||o.void)&&Math.abs(u-o.at)<o.w/2-.08&&(o.sill||0)<=z+.10&&(o.sill||0)+o.h>=z+height+.05);
 });
 for(let i=0;i<points.length;i++){
  const p=points[i];if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)||!clear(...p))return {ok:false,length,segment:i};
  if(!i)continue;const q=points[i-1],d=Math.hypot(p[0]-q[0],p[1]-q[1]);length+=d;if(length>400)return {ok:false,length,segment:i};
  const n=Math.max(1,Math.ceil(d/.04));for(let j=1;j<n;j++)if(!clear(q[0]+(p[0]-q[0])*j/n,q[1]+(p[1]-q[1])*j/n))return {ok:false,length,segment:i};
 }
 return {ok:length>.1,length};
}
export function pathEye(points,d,height,z){
 const at=s=>{s=Math.max(0,s);for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!L)continue;if(s<=L||i===points.length-1){const u=Math.min(1,s/L);return [a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u]}s-=L}return points.at(-1)};
 const p=at(d),a=at(d-.35),b=at(d+.35);return {x:p[0],y:p[1],z:z+height,yaw:Math.atan2(b[0]-a[0],b[1]-a[1]),pitch:0};
}
