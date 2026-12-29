/* Conservative swing-door candidates from aligned wall jambs and a connected leaf + 90° arc. */
(function(root){
'use strict';
const DOOR='A-DOOR-CANDIDATE';
function detect(mask,wall,w,h,k,rects){
 if(!(k>0&&k<=.02))return [];
 const groups=[new Map(),new Map()],out=[],claimed=new Uint8Array(w*h),visited=new Uint8Array(w*h);
 let frameProbes=0;const FRAME_BUDGET=120000;
 for(const r of rects)for(let a=0;a<2;a++){
  const cross=a?[r[0],r[2]]:[r[1],r[3]],span=a?[r[1],r[3]]:[r[0],r[2]];
  const th=cross[1]-cross[0];if(th*k<.073||th*k>.425)continue;
  const key=cross.join(':');if(!groups[a].has(key))groups[a].set(key,{cross,spans:[]});groups[a].get(key).spans.push(span);
 }
 const pixel=(x,y)=>{const a=Math.floor(x),b=Math.floor(y);return a>=0&&a<w&&b>=0&&b<h?b*w+a:-1};
 const ink=i=>i>=0&&mask[i]&&!wall[i]&&!claimed[i],tol=2.3;
 function measure(c,r,u,v,frame=null){
  const xy=(a,b)=>[c[0]+u[0]*a+v[0]*b,c[1]+u[1]*a+v[1]*b];
  const near=(x,y,connected=false)=>{for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const i=pixel(x+dx,y+dy);if(ink(i)&&(!connected||visited[i]))return true}return false};
  let foundArc=0,foundLeaf=0,total=0,seed=-1;
  for(let i=1;i<36;i++){const t=i/36*Math.PI/2;const [x,y]=xy(r*Math.cos(t),r*Math.sin(t));if(near(x,y))foundArc++;
   const [lx,ly]=xy(0,r*i/36);if(near(lx,ly)){foundLeaf++;if(seed<0)for(let dy=-2;dy<=2&&seed<0;dy++)for(let dx=-2;dx<=2&&seed<0;dx++){const p=pixel(lx+dx,ly+dy);if(ink(p))seed=p}}
   total++;
  }
  if(foundArc<total*.92||foundLeaf<total*.92||seed<0)return null;
  // Entire connected symbol must fit; never erase an attached ambiguous object.
  const q=[seed],glyph=[];visited[seed]=1;let bad=false,cost=0;
  for(let n=0;n<q.length;n++){
   const p=q[n],x=p%w+.5-c[0],y=Math.floor(p/w)+.5-c[1],a=x*u[0]+y*u[1],b=x*v[0]+y*v[1];
   const onArc=a>=-tol&&b>=-tol&&Math.abs(Math.hypot(a,b)-r)<=tol;
   const onLeaf=Math.abs(a)<=tol&&b>=-tol&&b<=r+tol;
   if(!onArc&&!onLeaf&&!frame?.(p%w+.5,Math.floor(p/w)+.5)){bad=true;break}
   if(onArc||onLeaf){glyph.push(p);cost+=Math.min(onArc?Math.abs(Math.hypot(a,b)-r):Infinity,onLeaf?Math.abs(a):Infinity)**2}
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    if(!dx&&!dy)continue;const j=pixel(p%w+dx,Math.floor(p/w)+dy);
    if(ink(j)&&!visited[j]){visited[j]=1;q.push(j)}
   }
   if(q.length>Math.ceil(r*14)){bad=true;break}
  }
  if(!bad){
   let ar=0,lf=0;
   for(let i=1;i<36;i++){const t=i/36*Math.PI/2;ar+=near(...xy(r*Math.cos(t),r*Math.sin(t)),true);lf+=near(...xy(0,r*i/36),true)}
   bad=ar<33||lf<33;
  }
  for(const p of q)visited[p]=0;
  if(bad||glyph.length<r*1.6)return null;
  return {center:c,radius:r,closed:xy(r,0),open:xy(0,r),pixels:glyph,fit:cost/glyph.length};
 }
 for(let a=0;a<2;a++)for(const {cross,spans} of groups[a].values()){
  spans.sort((x,y)=>x[0]-y[0]);const joined=[];
  for(const span of spans){const last=joined.at(-1);if(last&&span[0]<=last[1])last[1]=Math.max(last[1],span[1]);else joined.push(span.slice())}
  for(let i=1;i<joined.length;i++){
   const left=joined[i-1],right=joined[i],lo=left[1],hi=right[0],r=hi-lo,th=cross[1]-cross[0];
   // At least one genuine long wall; a short opposing jamb may be a
   // partition fragment, but must meet another supported wall at its back.
   const long=q=>q[1]-q[0]>=4*th,anchor=(q,side)=>{const z=side<0?q[0]-1:q[1],c=(cross[0]+cross[1])/2;return q[1]-q[0]>=Math.max(2,.25*th)&&wall[pixel(a?c:z,a?z:c)]};
   if(!(long(left)&&(long(right)||anchor(right,1))||long(right)&&anchor(left,-1)))continue;
   if(r<30||r*k<.55||r*k>1.25)continue;
   let blocked=false;
   const trim=Math.min(3,Math.floor(.025/k));for(let t=lo+trim;t<hi-trim&&!blocked;t++)for(let s=cross[0];s<cross[1];s++)if(wall[a?t*w+s:s*w+t]){blocked=true;break}
   if(blocked)continue;
   const candidates=[];
   const tryHinge=(end,face,sign)=>{
    const c=a?[face,end]:[end,face],u=a?[0,end===lo?1:-1]:[end===lo?1:-1,0],v=a?[sign,0]:[0,sign];
    const d=measure(c,r,u,v);if(d)candidates.push(d);
   };
   for(const end of [lo,hi])for(const face of cross)tryHinge(end,face,face===cross[0]?-1:1);
   // A conventional 2D symbol may pivot at the middle of the jamb, not
   // at either visible wall face. Use the same observed gap and exact
   // support/connected-component tests; do not displace accepted face hinges.
   if(!candidates.length)for(const end of [lo,hi])for(const sign of [-1,1])tryHinge(end,(cross[0]+cross[1])/2,sign);
   if(!candidates.length&&frameProbes<FRAME_BUDGET){
    // Real symbols with framed jambs can have a leaf slightly narrower than
    // the clear masonry gap. Test a bounded 0–6 cm inset from each observed
    // jamb. The closed leaf endpoint must still be near the opposite jamb.
    // Do not allow extra connected ink except inside a tiny jamb/frame zone.
    const inset=Math.min(12,Math.floor(.06/k)),faces=[cross[0],cross[1],(cross[0]+cross[1])/2];
    const frame=(x,y)=>{const along=a?y:x,across=a?x:y;return across>=cross[0]-tol&&across<=cross[1]+tol&&(Math.abs(along-lo)<=inset+tol||Math.abs(along-hi)<=inset+tol)};
    for(const end of [lo,hi])for(const face of faces)for(const sign of face===faces[2]?[-1,1]:[face===faces[0]?-1:1]){
     const u=a?[0,end===lo?1:-1]:[end===lo?1:-1,0],v=a?[sign,0]:[0,sign],dir=end===lo?1:-1;
     for(let near=0;near<=inset&&frameProbes<FRAME_BUDGET;near++)for(let far=0;far<=inset&&frameProbes<FRAME_BUDGET;far++){
      frameProbes++;const radius=r-near-far;if(radius*k<.55||radius*k>1.25||radius<30)continue;
      const at=end+dir*near,c=a?[face,at]:[at,face];
      // Cheap exact-source neighborhood check before full 35+35 samples. The bounded global probe budget avoids expensive work on pathological drawings.
      const sample=(x,y)=>{for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(ink(pixel(x+dx,y+dy)))return true;return false};
      let ok=true;for(const z of [.25,.5,.75]){const t=z*Math.PI/2;if(!sample(c[0]+u[0]*radius*Math.cos(t)+v[0]*radius*Math.sin(t),c[1]+u[1]*radius*Math.cos(t)+v[1]*radius*Math.sin(t))||!sample(c[0]+v[0]*radius*z,c[1]+v[1]*radius*z)){ok=false;break}}
      if(!ok)continue;const d=measure(c,radius,u,v,frame);if(d)candidates.push(d);
     }
    }
    if(frameProbes>=FRAME_BUDGET)candidates.length=0; // incomplete search cannot certify a unique glyph
    if(candidates.length>1){
     candidates.sort((a,b)=>a.fit-b.fit);
     const best=candidates[0],distance=(q,p)=>Math.hypot(q[0]-p[0],q[1]-p[1]);
     // Quantization variants of the same physical symbol are not two doors.
     // Distinct hinge/swing geometries are ambiguous and stay in REVIEW.
     if(candidates.every(d=>distance(d.center,best.center)<=3&&Math.abs(d.radius-best.radius)<=3&&distance(d.open,best.open)<=4&&distance(d.closed,best.closed)<=4))candidates.splice(1);
    }
   }
   if(candidates.length!==1)continue;
   const {pixels,fit,...d}=candidates[0];for(const p of pixels)claimed[p]=1;
   out.push({...d,pixels});if(out.length>500)throw Error('complex');
  }
 }
 return out;
}
/* Glazing candidates: an actual interruption between measured wall jambs,
   two distinct narrow internal rails and at least one observed outer rail.
   Never fill a gap, alter a wall, or claim a leaf or isolated furniture symbol.
   Only original residual-ink pixels along accepted rails are removed from REVIEW. */
const WINDOW='A-WINDOW-CANDIDATE';
function detectWindows(mask,wall,w,h,k,rects,doors=[],weakMask=mask){
 if(!(k>0&&k<=.018)||mask.length!==w*h||wall.length!==mask.length||weakMask.length!==mask.length)return [];
 const claimedDoor=new Uint8Array(mask.length);for(const d of doors)for(const p of d.pixels||[])if(p>=0&&p<claimedDoor.length)claimedDoor[p]=1;
 const candidates=[],bins=[new Map(),new Map()],cell=Math.max(2,Math.ceil(.025/k)),minGap=Math.max(20,Math.ceil(.38/k)),maxGap=Math.floor(3.8/k),limit=100000;let probes=0;
 for(const r of rects)for(let a=0;a<2;a++){
  const lo=a?r[1]:r[0],hi=a?r[3]:r[2],c0=a?r[0]:r[1],c1=a?r[2]:r[3],t=c1-c0;
  if(t*k<.073||t*k>.425||(hi-lo)*k<.17||hi-lo<Math.max(3,t*.55))continue;
  const key=Math.floor((c0+c1)/2/cell),q={lo,hi,c0,c1,t};if(!bins[a].has(key))bins[a].set(key,[]);bins[a].get(key).push(q);
 }
 const point=(axis,u,v)=>axis?[v,u]:[u,v],at=(axis,u,v)=>{const [x,y]=point(axis,u,v),X=Math.floor(x),Y=Math.floor(y);return X>=0&&Y>=0&&X<w&&Y<h?Y*w+X:-1},
  observed=(a,u,v)=>{const i=at(a,u,v);return i>=0&&weakMask[i]&&!wall[i]&&!claimedDoor[i]},
  overlap=(a,b,c,d)=>Math.max(0,Math.min(b,d)-Math.max(a,c));
 const metric=(a,b)=>Math.abs(a-b)*k;
 const nearbyDoor=(axis,l,r,c0,c1)=>doors.some(d=>{const p=d.center,q=d.closed;if(!p||!q)return false;const along=axis?1:0,cross=1-along;
  const a=Math.min(p[along],q[along]),b=Math.max(p[along],q[along]),v=(p[cross]+q[cross])/2;
  return Math.abs(p[cross]-q[cross])<Math.max(3,.03/k)&&v>=c0-3&&v<=c1+3&&overlap(l,r,a,b)>.45*Math.min(r-l,b-a)});
 function inspect(axis,L,R){
  const lo=L.hi,hi=R.lo,len=hi-lo,c0=Math.max(L.c0,R.c0),c1=Math.min(L.c1,R.c1),t=c1-c0,mid=(c0+c1)/2;
  if(len<minGap||len>maxGap||t<Math.min(L.t,R.t)*.78||Math.abs((L.c0+L.c1-R.c0-R.c1)/2)>Math.max(2,.025/k)||Math.abs(L.t-R.t)>Math.max(3,.035/k))return null;
  if(Math.max(L.hi-L.lo,R.hi-R.lo)*k<.45||nearbyDoor(axis,lo,hi,c0,c1))return null;
  const trim=Math.max(2,Math.min(5,Math.ceil(.022/k))),first=lo+trim,last=hi-trim,span=last-first;
  if(span<minGap*.65)return null;
  // No proposed wall may occupy the opening, including a recovered strip.
  for(let u=first;u<last;u++)for(let v=c0;v<c1;v++){const p=at(axis,u,v);if(p<0||wall[p])return null}
  // Cheap mid-gap requirement before scanning all rails: at least two distinct source lines.
  let quick=0,old=false;const sampleU=Math.floor((first+last)/2);
  for(let v=c0;v<c1;v++){const hit=observed(axis,sampleU,v)||observed(axis,sampleU-1,v)||observed(axis,sampleU+1,v);if(hit&&!old)quick++;old=hit}
  if(quick<2)return null;
  const rows=[];
  for(let v=c0-1;v<=c1;v++){
   let count=0,near=0,a=Infinity,b=-Infinity,early=0,late=0;
   for(let u=first;u<last;u++){
    const exact=observed(axis,u,v);if(exact){count++;a=Math.min(a,u);b=Math.max(b,u)}
    if(exact||observed(axis,u,v-1)||observed(axis,u,v+1))near++;
   }
   for(let u=lo;u<first+2;u++)if(observed(axis,u,v)||observed(axis,u,v-1)||observed(axis,u,v+1))early++;
   for(let u=last-2;u<hi;u++)if(observed(axis,u,v)||observed(axis,u,v-1)||observed(axis,u,v+1))late++;
   if(count>=span*.60&&near>=span*.90&&early>=Math.max(1,trim*.5)&&late>=Math.max(1,trim*.5))rows.push({v,score:count/span,near:near/span,a,b});
  }
  const clusters=[];for(const r of rows){const q=clusters.at(-1);if(q&&r.v===q.at(-1).v+1)q.push(r);else clusters.push([r])}
  if(clusters.some(q=>q.length>Math.max(2,Math.floor(.043/k))))return null; // filled strip is not glazing
  const rails=clusters.map(q=>q.slice().sort((a,b)=>b.score-a.score||b.near-a.near)[0]);
  if(rails.length<3||rails.length>5)return null;
  const inner=rails.filter(r=>r.v>c0+Math.max(1.5,.025/k)&&r.v<c1-Math.max(1.5,.025/k));
  const pairs=[];
  for(let i=0;i<inner.length;i++)for(let j=i+1;j<inner.length;j++){
   const dist=(inner[j].v-inner[i].v)*k,off=Math.abs((inner[j].v+inner[i].v)/2-mid)*k;
   if(dist>=Math.max(.014,k*1.5)&&dist<=.12&&off<=Math.max(.035,k*2)&&Math.abs(inner[i].v-mid)<=t*.36&&Math.abs(inner[j].v-mid)<=t*.36)pairs.push([inner[i],inner[j]]);
  }
  // A single central pair plus at least one separate wall-face rail distinguishes
  // the observed sash symbol from a plain two-line wall, closed door or single line.
  if(pairs.length!==1||!rails.some(r=>Math.min(Math.abs(r.v-c0),Math.abs(r.v-(c1-1)))<=Math.max(2,.025/k)))return null;
  const accepted=rails.filter(r=>pairs[0].includes(r)||Math.min(Math.abs(r.v-c0),Math.abs(r.v-(c1-1)))<=Math.max(2,.025/k));
  if(accepted.length<3)return null;
  const pixels=new Set(),segments=[];
  for(const r of accepted){let start=Infinity,end=-Infinity;
   for(let u=lo;u<hi;u++)for(let v=r.v-1;v<=r.v+1;v++)if(observed(axis,u,v)){start=Math.min(start,u);end=Math.max(end,u);const p=at(axis,u,v);if(mask[p]&&!wall[p]&&!claimedDoor[p])pixels.add(p)}
   if(start>first||end<last-1||end-start<len*.87)return null;
   segments.push({a:point(axis,start+.5,r.v+.5),b:point(axis,end+.5,r.v+.5)});
  }
  if(pixels.size<accepted.length*span*.35)return null;
  return {axis,lo,hi,cross:[c0,c1],center:point(axis,(lo+hi)/2,mid),width:len,rails:segments,pixels:[...pixels],fit:accepted.reduce((s,r)=>s+r.near,0)/accepted.length};
 }
 for(let axis=0;axis<2;axis++){
  for(const arr of bins[axis].values())arr.sort((a,b)=>a.lo-b.lo);
  for(const [key,list] of bins[axis])for(const L of list)for(let key2=key-1;key2<=key+1;key2++){
   const rows=bins[axis].get(key2);if(!rows)continue;
   let i=0,j=rows.length;while(i<j){const m=(i+j)>>1;if(rows[m].lo<L.hi+minGap)i=m+1;else j=m}
   for(;i<rows.length&&rows[i].lo-L.hi<=maxGap;i++){
    if(++probes>limit)return [];const p=inspect(axis,L,rows[i]);if(p){candidates.push(p);if(candidates.length>1000)return []}
   }
  }
 }
 // Multiple near-identical jamb raster variants are one candidate; genuinely
 // conflicting gaps are ambiguous and all stay in REVIEW.
 const accepted=[],used=new Uint8Array(candidates.length);
 for(let i=0;i<candidates.length;i++){if(used[i])continue;const group=[candidates[i]];used[i]=1;for(let j=i+1;j<candidates.length;j++){
  const a=candidates[i],b=candidates[j];if(used[j]||a.axis!==b.axis||Math.abs((a.cross[0]+a.cross[1]-b.cross[0]-b.cross[1])/2)>Math.max(3,.035/k)||overlap(a.lo,a.hi,b.lo,b.hi)<.6*Math.min(a.width,b.width))continue;used[j]=1;group.push(b);
 }
  if(group.some(q=>metric(q.lo,group[0].lo)>.045||metric(q.hi,group[0].hi)>.045))continue;
  group.sort((a,b)=>b.rails.length-a.rails.length||b.fit-a.fit);accepted.push(group[0]);
 }
 return accepted.map(({fit,...q})=>q);
}
root.BlacklinePlanOpenings={detect,detectWindows,DOOR,WINDOW};
if(typeof module!=='undefined')module.exports=root.BlacklinePlanOpenings;
})(globalThis);
