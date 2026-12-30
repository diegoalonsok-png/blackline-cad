/* Artistic, wall-only projection from actual opening polygon. No lamp geometry,
 * radiometry, or energy simulation; visible wall mask only. */
import {solarProjector} from './solar-detail.mjs?v=9';
const R=Math.PI/180,F=n=>+n.toFixed(3),xy=p=>p.map(F).join(','),safe=(v,min,max,fallback)=>Math.max(min,Math.min(max,Number.isFinite(+v)?+v:fallback));
export function wallLightDirection(q,angle=45){
 const a=safe(angle,-75,75,45)*R,n=q.n||[],u=q.u||[];
 if(n.length!==2||u.length!==2||![...n,...u].every(Number.isFinite))return null;
 return {ray:[n[0]*Math.cos(a)+u[0]*Math.sin(a),n[1]*Math.cos(a)+u[1]*Math.sin(a)],horizontal:true};
}
export function makeWindowWallLight(windows,parts,options,{angle=45,power=.85,ink='#fffdf3'}={}){
 const alpha=safe(power,0,1,.85);if(!alpha||!windows.length)return ()=>'';if(!/^#[0-9a-f]{6}$/i.test(ink))ink='#fffdf3';
 const project=solarProjector(windows,parts,{...options,slope:1,direction:q=>wallLightDirection(q,angle)});let seq=0;
 return (P,N,p,screen)=>{
  // Horizontal wall faces receive nothing; only modeled actual vertical walls.
  if(p?.k!=='wall'||Math.abs(N[2])>.1)return '';
  const patches=project(P,N,p,true,.01);let out='';
  for(const patch of patches){
   const V=patch.light.map(screen);if(V.length<3||V.some(q=>q.some(x=>!Number.isFinite(x))))continue;
   const Q=V.map(xy).join(' '),x=Math.min(...V.map(q=>q[0]))-1,y=Math.min(...V.map(q=>q[1]))-1,w=Math.max(...V.map(q=>q[0]))-x+1,h=Math.max(...V.map(q=>q[1]))-y+1,id='window-wall-light-'+(++seq);
   const blockers=(patch.shadows||[]).map(v=>v.map(screen)).filter(v=>v.length>=3&&v.every(q=>q.every(Number.isFinite)));
   // A black mask removes the patch where solid geometry blocks its ray,
   // leaving the original wall artwork visible, never a dark fake overlay.
   const masks=blockers.map(v=>'<polygon data-window-wall-occluder="true" points="'+v.map(xy).join(' ')+'" fill="#000" stroke="none"/>').join('');
   out+='<g data-window-wall-light="true" data-wall-light-angle="'+F(safe(angle,-75,75,45))+'" data-wall-light-opacity="'+F(alpha)+'"><defs><mask id="'+id+'" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x="'+F(x)+'" y="'+F(y)+'" width="'+F(w)+'" height="'+F(h)+'"><rect x="'+F(x)+'" y="'+F(y)+'" width="'+F(w)+'" height="'+F(h)+'" fill="#000"/><polygon points="'+Q+'" fill="#fff" stroke="none"/>'+masks+'</mask></defs><polygon data-window-wall-light-face="true" points="'+Q+'" fill="'+ink+'" fill-opacity="'+F(alpha)+'" mask="url(#'+id+')" stroke="none"/></g>';
  }
  return out;
 };
}
