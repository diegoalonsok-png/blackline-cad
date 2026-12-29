/* Dimensioned rectangular roof family and quantities use the existing exact
 * roofSkin faces; these routines do not alter the generated building. */
import {convexOutline,area2} from './roof-geometry.mjs?v=2';
const rad=Math.PI/180,unit=v=>((v%360)+360)%360;
export function roofRectFrame(points){
 const p=convexOutline(points);if(!p||p.length!==4)return null;
 const u=p.map((q,i)=>p[(i+1)%4].map((v,k)=>v-q[k])),l=u.map(q=>Math.hypot(...q));
 if(l.some(v=>v<.05)||Math.abs(l[0]-l[2])>1e-5||Math.abs(l[1]-l[3])>1e-5||u.some((q,i)=>Math.abs(q[0]*u[(i+1)%4][0]+q[1]*u[(i+1)%4][1])>1e-7*l[i]*l[(i+1)%4]))return null;
 return {w:l[0],d:l[1],angle:unit(Math.atan2(u[0][1],u[0][0])/rad),center:p.reduce((a,q)=>a.map((v,k)=>v+q[k]/4),[0,0])}
}
export function roofRectPoints({w,d,angle=0,center=[0,0]}={}){
 if(![w,d,angle,...center].every(Number.isFinite)||w<.1||d<.1||w>120||d>120||center.length!==2||center.some(v=>Math.abs(v)>10000))return null;
 const c=Math.cos(angle*rad),s=Math.sin(angle*rad);
 return [[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(([x,y])=>[center[0]+x*c-y*s,center[1]+x*s+y*c])
}
export function acrossRoof(frame){return frame?unit(frame.angle+(frame.w>=frame.d?90:0)):null}
export function roofQuantities(result,thickness){
 if(!result||result.error||!Number.isFinite(thickness)||thickness<=0)return null;
 const surface=result.cells.reduce((n,c)=>n+Math.abs(area2(c.xy))*Math.hypot(1,...c.f.n),0);
 return {projection:result.area,surface,volume:result.area*thickness,rise:result.zMax-result.zMin-thickness}
}
