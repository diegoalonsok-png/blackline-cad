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
root.BlacklinePlanOpenings={detect,DOOR};
if(typeof module!=='undefined')module.exports=root.BlacklinePlanOpenings;
})(globalThis);
