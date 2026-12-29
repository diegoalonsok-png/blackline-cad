/* Light native sanitary pieces use the same visual vocabulary as the existing
   Blackline casa-inodoro/casa-bide/casa-cocina blocks: rounded ceramic, a
   separate seat/lid, tapered bowl and a recessed sink with visible rim/drain.
   These are presentation solids, not installation geometry. */
import {WHITE,PALE,BLACK} from './colors.mjs';
const N=12,TAU=Math.PI*2;
const oval=(x,y,w,d,z,n=N)=>Array.from({length:n},(_,i)=>{const a=i*TAU/n;return [x+w/2*Math.cos(a),y+d/2*Math.sin(a),z]});
const rect=(x,y,w,d,z)=>{const a=w/2,b=d/2,c=Math.min(.045,a*.22,b*.22);return [[-a+c,-b], [a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]].map(([u,v])=>[x+u,y+v,z])};
// Convex caps and strips; a cavity is an inner ring, not a painted black disc.
const strip=(a,b,curve=false)=>a.map((v,i)=>{const j=(i+1)%a.length;return Object.assign([v,a[j],b[j],b[i]],curve?{curve:1}:{})});
const mesh=(k,polys,c,visualMaterial)=>k.add({t:'mesh',polys,c,k:'furniture',solarCompact:true,...(visualMaterial?{visualMaterial}:{})});
const shell=(k,rings,c,{bottom=true,top=true,curve=true}={})=>{const p=[];if(bottom)p.push(rings[0].slice().reverse());for(let i=1;i<rings.length;i++)p.push(...strip(rings[i-1],rings[i],curve));if(top)p.push(rings.at(-1));mesh(k,p,c)};
const cover=(k,x,y,w,d,z,h,c=WHITE)=>shell(k,[oval(x,y,w,d,z),oval(x,y,w*.965,d*.965,z+h)],c);
const ceramicRim=(k,x,y,w,d,z,insideZ)=>{
 const R=oval(x,y,w,d,z),I=oval(x,y,w*.78,d*.78,z),B=oval(x,y,w*.51,d*.56,insideZ);
 mesh(k,strip(R,I,true),WHITE);mesh(k,[...strip(I,B,true),B],PALE);
};
const faucet=(k,x,y,z,reach=.11,h=.18)=>{
 k.cyl(x,y,z,.024,.01,PALE);k.cyl(x,y,z+.01,.012,h-.01,BLACK);
 k.bar([x,y,z+h],[x,y-reach*.18,z+h+.03],.022,PALE);
 k.bar([x,y-reach*.18,z+h+.03],[x,y-reach,z+h+.03],.022,BLACK);
 k.cyl(x,y-reach,z+h-.012,.012,.043,PALE);
};
/** Native floor WC. Legacy no-dimension footprint is exactly the old 0.42 by
 * 0.59 m bounding rectangle; measured parameters are not substituted. */
export function floorToilet(k,{w,d}={}){
 const legacy=!(w&&d);w=w||.42;d=d||.59;const cy=legacy?.025:0,y=cy-d*.14,D=d*.72,seatZ=.407;
 // Base hidden by taper, preserves physical contact with floor.
 k.box(0,y,0,w*.54,D*.53,.055,WHITE);
 shell(k,[oval(0,y,w*.57,D*.58,.04),oval(0,y,w*.72,D*.72,.17),oval(0,y,w,D,.399)],WHITE);
 // Rear cistern uses beveled footprint like the existing close-coupled block.
 const tankY=cy+d*.38,tankD=d*.24;
 shell(k,[rect(0,tankY,w*.96,tankD,.35),rect(0,tankY,w*.96,tankD,.755)],WHITE,{curve:false});
 shell(k,[rect(0,tankY,w,tankD,.755),rect(0,tankY,w*.98,tankD*.96,.78)],WHITE,{curve:false});
 k.cyl(0,tankY,.78,.022,.006,BLACK);
 cover(k,0,y,w,D,seatZ,.014,PALE);cover(k,0,y,w*.965,D*.965,seatZ+.014,.025,WHITE);
}
export function bidetVisual(k,{w=.35,d=.58}={}){
 const y=-d*.04,D=d*.92;
 k.box(0,y,0,w*.55,D*.59,.045,WHITE);
 shell(k,[oval(0,y,w*.63,D*.59,.04),oval(0,y,w*.78,D*.75,.23),oval(0,y,w,D,.39)],WHITE,{top:false});
 ceramicRim(k,0,y,w,D,.39,.285);
 k.cyl(0,y,.286,.019,.007,BLACK);
 faucet(k,0,d*.32,.39,Math.min(.13,d*.23),.10);
 // Back edge of the ceramic bowl is also the rear boundary of the footprint.
 k.box(0,d*.4,.06,w*.72,d*.20,.31,WHITE);
}
/** Returns null only when a source sink dimension/offset cannot leave a
 * sensible opening. The caller retains the previous symbol in that case. */
export function sinkOpening(w,d,x){
 const sw=Math.min(.7,w-.06,2*(w/2-Math.abs(x))-.025),sd=Math.min(.4,d-.105);
 if(sw<.12||sd<.12)return null;const y=Math.max(-.02,-d/2+sd/2+.016);
 return {x,y,w:sw,d:sd,x0:x-sw/2,x1:x+sw/2,y0:y-sd/2,y1:y+sd/2};
}
// A box with a genuine rectangular void/pocket, represented by one exterior
// surface mesh. Adjacent panels no longer emit coincident internal faces.
const deckRect=(k,x0,x1,y0,y1,z,h,c)=>{if(x1-x0>.001&&y1-y0>.001)k.box((x0+x1)/2,(y0+y1)/2,z,x1-x0,y1-y0,h,c)};
export function sinkDeck(k,x0,x1,y0,y1,z,h,c,S,floorZ=null){
 if(!S){deckRect(k,x0,x1,y0,y1,z,h,c);return}
 const a=Math.max(x0,Math.min(x1,S.x0)),b=Math.max(x0,Math.min(x1,S.x1)),u=Math.max(y0,Math.min(y1,S.y0)),v=Math.max(y0,Math.min(y1,S.y1)),top=z+h,EPS=.001;
 if(b-a<=EPS||v-u<=EPS){deckRect(k,x0,x1,y0,y1,z,h,c);return}
 const F=floorZ==null?z:floorZ,P=[],ring=[[x0,a,y0,y1],[b,x1,y0,y1],[a,b,y0,u],[a,b,v,y1]],quad=(x0,x1,y0,y1,Z)=>[[x0,y0,Z],[x1,y0,Z],[x1,y1,Z],[x0,y1,Z]],H=(x0,x1,y0,y1,Z,up)=>{if(x1-x0>EPS&&y1-y0>EPS){const q=quad(x0,x1,y0,y1,Z);P.push(Object.assign(up?q:q.reverse(),{curve:1}))}};
 for(const r of ring){H(...r,top,true);if(floorZ==null)H(...r,z,false)}
 if(floorZ!=null){H(x0,x1,y0,y1,z,false);H(a,b,u,v,F,true)}
 // Each outer side is either full or has a pocket notch, split without internal walls.
 const vertical=(A,B,Z0,Z1)=>{if(Math.hypot(B[0]-A[0],B[1]-A[1])>EPS&&Z1-Z0>EPS)P.push([[A[0],A[1],Z0],[B[0],B[1],Z0],[B[0],B[1],Z1],[A[0],A[1],Z1]])};
 const side=(A,B,t0,t1,touches)=>{if(!touches){vertical(A,B,z,top);return}const lerp=t=>[A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t],C=lerp(t0),D=lerp(t1);vertical(A,C,z,top);vertical(D,B,z,top);vertical(C,D,z,F)};
 const dx=x1-x0,dy=y1-y0;side([x0,y0],[x1,y0],(a-x0)/dx,(b-x0)/dx,Math.abs(u-y0)<EPS);side([x1,y0],[x1,y1],(u-y0)/dy,(v-y0)/dy,Math.abs(b-x1)<EPS);side([x1,y1],[x0,y1],(x1-b)/dx,(x1-a)/dx,Math.abs(v-y1)<EPS);side([x0,y1],[x0,y0],(y1-v)/dy,(y1-u)/dy,Math.abs(a-x0)<EPS);
 if(u>y0+EPS)vertical([b,u],[a,u],F,top);if(b<x1-EPS)vertical([b,v],[b,u],F,top);if(v<y1-EPS)vertical([a,v],[b,v],F,top);if(a>x0+EPS)vertical([a,u],[a,v],F,top);
 mesh(k,P,c,floorZ==null?'smooth':undefined);
}
export function recessedKitchenSink(k,S,counterD){
 const start=k.parts.length,{x,y,w,d}=S,O=rect(x,y,w,d,.9),I=rect(x,y,w*.88,d*.85,.9),B=rect(x,y,w*.68,d*.62,.756);
 // Fill the corners of the rectangular deck aperture, round the rim inside.
 const Q=[[S.x0,S.y0,.9],[S.x1,S.y0,.9],[S.x1,S.y1,.9],[S.x0,S.y1,.9]];
 const corners=[[Q[0],O[0],O[7]],[Q[1],O[2],O[1]],[Q[2],O[4],O[3]],[Q[3],O[6],O[5]]];
 mesh(k,[...corners,...strip(O,I,true)],PALE);mesh(k,[...strip(I,B),B],PALE);
 k.cyl(x,y,.757,Math.min(.023,w*.13,d*.12),.009,BLACK);k.cyl(x,y,.766,Math.min(.012,w*.075,d*.06),.005,PALE);
 const fy=Math.min(counterD/2-.035,S.y1+.025),reach=Math.min(.17,Math.max(.055,fy-y));k.cyl(x,fy,.9,.013,.21,BLACK);k.bar([x,fy,1.11],[x,fy-reach,1.11],.022,BLACK);k.cyl(x,fy-reach,1.086,.011,.024,PALE);for(const part of k.parts.slice(start)){part.visualMaterial='metal';part.solarCompact=true}
}
// Existing asset `casa-inodoro` has a distinct connected upright lid (288
// triangles). Only implicit rich substitution uses this derived closed pose;
// explicit user-selected kits remain the original asset. Cache immutable result.
const CLOSED=new WeakMap();
export function closedToiletAsset(P){
 if(!Array.isArray(P)||!P.length)return null;if(CLOSED.has(P))return CLOSED.get(P);
 const T=[];for(const p of P)if(p.c===WHITE)for(const triangle of p.polys)T.push(triangle);
 const root=T.map((_,i)=>i),find=i=>{while(root[i]!==i)i=root[i]=root[root[i]];return i},vertices=new Map();
 for(let i=0;i<T.length;i++)for(const v of T[i]){const key=v.map(x=>Math.round(x*2e4)).join(',');if(vertices.has(key))root[find(i)]=find(vertices.get(key));else vertices.set(key,i)}
 const G=new Map();for(let i=0;i<T.length;i++){const r=find(i);if(!G.has(r))G.set(r,[]);G.get(r).push(T[i])}
 const candidates=[...G.values()].filter(l=>{if(l.length!==288)return false;const V=l.flat(),lo=i=>Math.min(...V.map(v=>v[i])),hi=i=>Math.max(...V.map(v=>v[i]));return lo(2)>.39&&lo(2)<.42&&hi(2)>.84&&hi(2)<.89&&lo(1)>.10&&hi(1)<.22&&hi(0)-lo(0)>.35&&hi(0)-lo(0)<.39});
 if(candidates.length!==1){CLOSED.set(P,null);return null}
 const lid=new Set(candidates[0]),V=[...new Map(candidates[0].flat().map(v=>[v.join(','),v])).values()],z0=V.reduce((s,v)=>s+v[2],0)/V.length,y0=V.reduce((s,v)=>s+v[1],0)/V.length;
 const sl=V.reduce((s,v)=>s+(v[2]-z0)*(v[1]-y0),0)/V.reduce((s,v)=>s+(v[2]-z0)**2,0),u=v=>v[2]+sl*(v[1]-y0),w=v=>v[1]-sl*(v[2]-z0),U=V.map(u),W=V.map(w),a=Math.min(...U),b=Math.max(...U),c=Math.min(...W),d=Math.max(...W);
 // Fit the rotated original lid into the same seat rim (asset measured bounds
 // y -0.364..0.172, top 0.424); keep the tank, body and source mesh untouched.
 const move=v=>[v[0],.168-(u(v)-a)/(b-a)*.522,.426+(w(v)-c)/(d-c)*.026];
 const result=P.map(p=>({...p,polys:p.polys.map(t=>lid.has(t)?Object.assign(t.map(move),{...(t.curve?{curve:t.curve}:{})}):t)}));CLOSED.set(P,result);return result;
}
