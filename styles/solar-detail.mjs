/* Directional daylight on modeled receiving faces. The sun direction at each
   recognized aperture is the same illustrative inward direction as the floor
   patch, not a geolocated photometric calculation.
   In light-space [u,t,d], u and t stay constant along a ray; d increases
   toward the room. Clip convex silhouettes there, then map back to the actual
   receiver plane. A blocker must be closer to the aperture than the receiver. */
const EPS=1e-7;
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const area=P=>P.reduce((s,p,i)=>{const q=P[(i+1)%P.length];return s+p[0]*q[1]-p[1]*q[0]},0)/2;
const valid=P=>P.length>=3&&Math.abs(area(P))>EPS;
function clip(P,f){
 const A=[];
 for(let i=0;i<P.length;i++){
  const p=P[i],q=P[(i+1)%P.length],a=f(p),b=f(q),inside=a>=-EPS;
  if(inside)A.push(p);
  if(inside!==(b>=-EPS)){const k=a/(a-b);A.push(p.map((v,j)=>v+k*(q[j]-v)))}
 }
 return A;
}
function intersect(P,Q){
 const sign=Math.sign(area(Q));
 for(let i=0;i<Q.length&&P.length>=3;i++){const a=Q[i],b=Q[(i+1)%Q.length];P=clip(P,p=>sign*cross(a,b,p))}
 return P;
}
function plane(P){
 const a=P[0];
 for(let i=1;i<P.length-1;i++)for(let j=i+1;j<P.length;j++){
  const b=sub(P[i],a),c=sub(P[j],a),det=b[0]*c[1]-b[1]*c[0];
  if(Math.abs(det)>EPS){
   const x=(b[2]*c[1]-b[1]*c[2])/det,y=(b[0]*c[2]-b[2]*c[0])/det;
   return p=>a[2]+x*(p[0]-a[0])+y*(p[1]-a[1]);
  }
 }
 return null;
}
const uvBounds=P=>[Math.min(...P.map(p=>p[0])),Math.max(...P.map(p=>p[0])),Math.min(...P.map(p=>p[1])),Math.max(...P.map(p=>p[1]))];
const overlap=(a,b)=>a[0]<b[1]+EPS&&a[1]>b[0]-EPS&&a[2]<b[3]+EPS&&a[3]>b[2]-EPS;
const bounds3=P=>[Math.min(...P.map(p=>p[0])),Math.max(...P.map(p=>p[0])),Math.min(...P.map(p=>p[1])),Math.max(...P.map(p=>p[1]))];
function cropRoom(P,b,pad=0){
 for(const [i,n,s] of [[0,b[0]-pad,1],[0,b[1]+pad,-1],[1,b[2]-pad,1],[1,b[3]+pad,-1]]){
  P=clip(P,p=>(p[i]-n)*s);if(P.length<3)return [];
 }return P;
}
const format=p=>p.map(n=>+n.toFixed(3)).join(',');
/** Does not mutate solids, apertures or the receiver. Geometry is model metres. */
export function solarProjector(windows,parts,{local,rot,faces,slope,height}){
 if(!(slope>0&&height>0))return ()=>[];
 const surfaces=[];
 // Capture the actual polygonal model once; use the same solids as the renderer,
 // including chair legs, tables, window mullions, doors and opaque walls.
 for(const part of parts){
  if(part.c===6)continue;
  faces(part,(P,N)=>{
   const V=P.map(local),normal=[...rot(N[0],N[1]),N[2]],bounds=bounds3(V);
   if(V.length>=3&&V.every(p=>p.every(Number.isFinite)))surfaces.push({part,V,normal,bounds});
  });
 }
 const lights=windows.flatMap(q=>{
  const origin=local([q.x,q.y,0]),u=rot(...q.u),n=rot(...q.n),low=Math.max(0,q.z),high=Math.min(height,q.z+q.h),w=q.w/2;
  if(!(high>low&&w>.1))return [];
  const spans=(q.room?.spans||[]).map(s=>bounds3([[s.x0,s.y0,0],[s.x1,s.y0,0],[s.x1,s.y1,0],[s.x0,s.y1,0]].map(local)));
  if(!spans.length)return [];
  const bound=[Math.min(...spans.map(b=>b[0])),Math.max(...spans.map(b=>b[1])),Math.min(...spans.map(b=>b[2])),Math.max(...spans.map(b=>b[3]))];
  const beam=[n[0]*slope,n[1]*slope,-1],to=p=>{const dx=p[0]-origin[0],dy=p[1]-origin[1],d=dx*n[0]+dy*n[1];return [dx*u[0]+dy*u[1],p[2]+d/slope,d]};
  const from=([a,t,d])=>[origin[0]+u[0]*a+n[0]*d,origin[1]+u[1]*a+n[1]*d,t-d/slope];
  const rect=[[-w,low],[w,low],[w,high],[-w,high]];
  let blockers=null;
  function occluders(){
   if(blockers)return blockers;
   blockers=[];
   for(const f of surfaces){
    // Only the face facing the source can cast a front silhouette. Include
    // nearby wall jambs/mullions, but never cast using the transparent glass.
    if(dot(f.normal,beam)>=-EPS||!overlap(f.bounds,[bound[0]-.25,bound[1]+.25,bound[2]-.25,bound[3]+.25]))continue;
    let P=f.V.map(to);
    if(!valid(P))continue;
    const depth=plane(P);if(!depth)continue;
    P=clip(intersect(P,rect),p=>p[2]+.015);
    if(!valid(P))continue;
    blockers.push({part:f.part,P,depth,bounds:uvBounds(P)});
   }return blockers;
  }
  return [{q,spans,bound,beam,to,from,rect,occluders}];
 });
 return (P,normal,owner=null,withShadows=true,pad=.06)=>{
  if(P.length<3)return [];
  const bound=bounds3(P),out=[];
  for(const l of lights){
   if(dot(normal,l.beam)>=-EPS||!overlap(bound,[l.bound[0]-pad,l.bound[1]+pad,l.bound[2]-pad,l.bound[3]+pad]))continue;
   const R=P.map(l.to),depth=plane(R);if(!depth||!valid(R))continue;
   // Each measured span carries the same receiver plane. Everything is
   // clipped in model coordinates before projection to the sheet.
   for(const b of l.spans){
    const V=cropRoom(P,b,pad);if(V.length<3)continue;
    let patch=intersect(V.map(l.to),l.rect);patch=clip(patch,p=>p[2]);
    if(!valid(patch))continue;
    const B=uvBounds(patch),shadows=[];
    if(withShadows)for(const f of l.occluders()){
     if(f.part===owner||!overlap(B,f.bounds))continue;
     let shadow=intersect(f.P,patch);
     // Project the front silhouette only if it intervenes in the light ray.
     shadow=clip(shadow,p=>depth(p)-f.depth(p)-.003);
     if(valid(shadow))shadows.push(shadow.map(p=>l.from([p[0],p[1],depth(p)])));
    }
    out.push({window:l.q,light:patch.map(l.from),shadows});
   }
  }return out;
 };
}
/* A drawing-tone ambient term, not a scene-wide overlay: the caller shades only
   modeled opaque receiver surfaces and floor material, never paper or linework.
   Relative neutral prevents lightening already-dark styles. No sun/aperture means
   exactly the original inks. Room lights soften the ambient contrast. */
export function solarAmbient(base,power,{roomLights=false,clearGlass=false}={}){
 if(!/^#[0-9a-f]{6}$/i.test(base)||!(power>0))return base;
 const rgb=[1,3,5].map(i=>parseInt(base.slice(i,i+2),16)),lum=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2],grey=Math.min(110,lum*.62),amount=Math.min(.60,power*.85)*(roomLights?.86:1)*(clearGlass?1:.72);
 const factor=lum>0?1-amount*(1-grey/lum):1;
 return '#'+rgb.map(v=>Math.round(v*factor).toString(16).padStart(2,'0')).join('');
}
/** A single-opacity group avoids repeated darkening where solid components overlap. */
export function solarDetailSVG(patches,project,{lightInk,shadowInk,power,strength,clearGlass=false,shadowOnly=false,detailed=false}={}){
 const alpha=Math.min(.94,Math.max(0,power*(clearGlass?(detailed?.94:.88):(detailed?.69:.62)))),shade=Math.min(detailed?.65:.58,Math.max(0,strength*(detailed?.56+.24*power:.50+.18*power))),mode=detailed?'refined':'basic';
 const poly=(P,ink,attr='')=>'<polygon points="'+P.map(project).map(format).join(' ')+'" fill="'+ink+'" stroke="none" '+attr+'/>';
 let out='';
 for(const p of patches){
  if(!shadowOnly&&p.light.length>=3&&alpha>0)out+='<g data-solar-receiver="true" data-solar-detail="'+mode+'" opacity="'+(+alpha.toFixed(3))+'">'+poly(p.light,lightInk,'data-solar-face-light="true"')+'</g>';
  if(shade>0&&p.shadows.length)out+='<g data-solar-occlusion="true" data-solar-detail="'+mode+'" opacity="'+(+shade.toFixed(3))+'">'+p.shadows.map(V=>poly(V,shadowInk,'data-solar-shadow-face="true"')).join('')+'</g>';
 }
 return out;
}
