/* Architecture-oriented candidate layers. Preserve source-supported bands; only evidenced outline interiors and swing-door candidates are reconstructed. */
(function(root){
'use strict';
const MAX_PIXELS=9000000, WALL='A-WALL-CANDIDATE', REVIEW='A-REVIEW', TRACE='RASTER_TRACE';
/* O(n) separable sliding maximum. It estimates local light paper independently of ink.
   Absolute dark-ink floor avoids losing the interior of thick, filled dark walls. */
function maxPass(src,w,h,r,vertical){
 const out=new Uint8Array(src.length),len=vertical?h:w,lines=vertical?w:h,step=vertical?w:1,across=vertical?1:w,q=new Int32Array(len);
 for(let line=0;line<lines;line++){
  let lo=0,hi=0,added=-1,base=line*across;
  for(let i=0;i<len;i++){
   const end=Math.min(len-1,i+r);
   while(added<end){added++;const a=src[base+added*step];while(hi>lo&&src[base+q[hi-1]*step]<=a)hi--;q[hi++]=added}
   while(hi>lo&&q[lo]<i-r)lo++;
   out[base+i*step]=src[base+q[lo]*step];
  }
 }
 return out;
}
function normalize(rgba,w,h,{k,threshold=160,invert=false}={}){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<2||h<2||w*h>MAX_PIXELS||rgba.length!==w*h*4||!(k>0)||!Number.isFinite(k))throw Error('settings');
 const luminance=new Uint8Array(w*h);
 for(let i=0,j=0;i<luminance.length;i++,j+=4){
  const alpha=rgba[j+3]/255,gray=.2126*rgba[j]+.7152*rgba[j+1]+.0722*rgba[j+2];
  luminance[i]=Math.round((invert?255-gray:gray)*alpha+255*(1-alpha));
 }
 // The window spans more than a typical wall and at least ~3% of the page.
 const radius=Math.max(8,Math.min(192,Math.ceil(Math.max(Math.min(w,h)*.03,.4/k))));
 const bg=maxPass(maxPass(luminance,w,h,radius,false),w,h,radius,true);
 const out=new Uint8Array(rgba.length);let lowBackground=0;
 for(let i=0,j=0;i<bg.length;i++,j+=4){
  const a=luminance[i],b=bg[i];
  if(b<70)lowBackground++;
  const v=a<=threshold*.35?a:Math.min(255,Math.round(255*a/Math.max(1,b)));
  out[j]=out[j+1]=out[j+2]=v;out[j+3]=255;
 }
 return {rgba:out,lowBackground:lowBackground/bg.length,radius};
}
/* Collect groups of nearly identical contiguous runs on successive scanlines.
   No interpolation across breaks: common supported interval, with a maximum 1px endpoint jitter.
   Filled strips, not outlines or drawing semantics. */
function strips(mask,w,h,k,vertical,thin=false){
 const len=vertical?h:w,lines=vertical?w:h,step=vertical?w:1,across=vertical?1:w;
 const minRun=Math.max(4,Math.ceil(.9/k)),minT=thin?1:Math.max(2,Math.ceil(.075/k)),maxT=thin?Math.max(1,Math.floor(.045/k)):Math.max(minT,Math.floor(.42/k));
 let active=[],rects=[];
 function finish(g){
  const t=g.last-g.first+1,l=g.end-g.start+1;
  if(t<minT||t>maxT||l<minRun||l<4*t)return;
  rects.push(vertical?[g.first,g.start,g.last+1,g.end+1]:[g.start,g.first,g.end+1,g.last+1]);
 }
 for(let row=0;row<lines;row++){
  const runs=[];let first=-1;
  for(let j=0;j<=len;j++){
   const black=j<len&&mask[row*across+j*step];
   if(black&&first<0)first=j;
   if(!black&&first>=0){if(j-first>=minRun)runs.push([first,j-1]);first=-1}
  }
  const next=[];let i=0;
  for(const [s,e] of runs){
   while(i<active.length&&active[i].start<s-1){finish(active[i++])}
   const old=active[i];
   if(old&&Math.abs(old.start-s)<=1&&Math.abs(old.end-e)<=1){
    old.start=Math.max(old.start,s);old.end=Math.min(old.end,e);old.last=row;next.push(old);i++;
   }else next.push({start:s,end:e,first:row,last:row});
  }
  while(i<active.length)finish(active[i++]);
  active=next;
  if(rects.length>10000)throw Error('complex');
 }
 for(const g of active)finish(g);
 return rects;
}
/* Recover source-supported solid bands that a thin intersecting CAD line extends
   on only a few scanlines. First select longitudinally supported ink, then measure
   transverse thickness. This does not dilate, complete white space, or grow from
   a recovered fragment; it must attach to an original solid band. */
function recoverSolidBands(mask,w,h,k,solid){
 if(!solid.length||k>.04)return [];
 const minT=Math.max(2,Math.ceil(.075/k)),maxT=Math.max(minT,Math.floor(.42/k)),minRun=Math.max(4,Math.ceil(.35/k)),out=[];
 for(let axis=0;axis<2;axis++){
  const L=axis?h:w,C=axis?w:h,idx=(a,t)=>axis?a*w+t:t*w+a;
  const support=new Uint8Array(mask.length);
  for(let t=0;t<C;t++){
   let a0=-1;
   for(let a=0;a<=L;a++){
    if(a<L&&mask[idx(a,t)]){if(a0<0)a0=a}
    else if(a0>=0){if(a-a0>=minRun)for(let x=a0;x<a;x++)support[idx(x,t)]=1;a0=-1}
   }
  }
  // Cross-sections may have very different longitudinal extents. Match only
  // near-identical cross sections and retain their common, evidenced interval.
  let active=[];
  const finish=g=>{
   const t=g.end-g.start+1,l=g.last-g.first+1;
   if(t<minT||t>maxT||l<Math.max(minRun,2*t))return;
   const r=axis?[g.start,g.first,g.end+1,g.last+1]:[g.first,g.start,g.last+1,g.end+1];
   const contact=solid.some(q=>{
    const ox=Math.min(q[2],r[2])-Math.max(q[0],r[0]),oy=Math.min(q[3],r[3])-Math.max(q[1],r[1]);
    return (ox>=0&&oy>=Math.max(2,Math.ceil(.04/k)))||(oy>=0&&ox>=Math.max(2,Math.ceil(.04/k)));
   });
   if(contact){out.push(r);if(out.length>10000)throw Error('complex');}
  };
  for(let a=0;a<L;a++){
   const runs=[];let t0=-1;
   for(let t=0;t<=C;t++){
    if(t<C&&support[idx(a,t)]){if(t0<0)t0=t}
    else if(t0>=0){if(t-t0>=minT&&t-t0<=maxT)runs.push([t0,t-1]);t0=-1}
   }
   const next=[];let i=0;
   for(const [start,end] of runs){
    while(i<active.length&&active[i].start<start-1)finish(active[i++]);
    const old=active[i];
    if(old&&Math.abs(old.start-start)<=1&&Math.abs(old.end-end)<=1){
     old.start=Math.max(old.start,start);old.end=Math.min(old.end,end);old.last=a;next.push(old);i++;
    }else next.push({start,end,first:a,last:a});
   }
   while(i<active.length)finish(active[i++]);
   active=next;
  }
  for(const g of active)finish(g);
 }
 return out;
}
/* Double-line candidates: paired parallel edges, both caps observed, interior blank, and
   orthogonal contact with a separate supported band. Detached rectangles remain review. */
function outlined(mask,w,h,k,solid){
 if(k>.025)return [];
 const all=[];
 for(let a=0;a<2;a++){
  const thin=strips(mask,w,h,k,Boolean(a),true).map(r=>a?[r[1],r[0],r[3],r[2]]:r);
  thin.sort((e,f)=>e[1]-f[1]);
  const endTol=Math.floor(.42/k);
  for(let m=0;m<thin.length;m++)for(let n=m+1;n<thin.length;n++){
   const e=thin[m],f=thin[n];
   if(f[1]-e[1]>endTol)break;
   if(Math.abs(e[0]-f[0])>endTol)continue;
   const thick=f[3]-e[1],l=Math.min(e[2],f[2])-Math.max(e[0],f[0]);
   if(f[1]<=e[3]||thick*k<.075||thick*k>.42||l<4*thick||Math.abs(e[2]-f[2])>endTol)continue;
   const x0=Math.max(e[0],f[0]),x1=Math.min(e[2],f[2]),y0=e[1],y1=f[3],sample=(x,y)=>mask[a?x*w+y:y*w+x];
   let caps=0;for(let y=e[3];y<f[1];y++){if(sample(x0,y)&&sample(x1-1,y))caps++}
   if(caps<f[1]-e[3])continue;
   let empty=true;
   for(let y=e[3];y<f[1]&&empty;y++)for(let x=x0+4;x<x1-4;x++)if(sample(x,y)){empty=false;break}
   if(!empty)continue;
   all.push({a,r:a?[y0,x0,y1,x1]:[x0,y0,x1,y1]});
   if(all.length>2000)throw Error('complex');
  }
 }
 const ax=r=>r[2]-r[0]>=r[3]-r[1]?0:1;
 const connection=(u,v)=>{const a=u.r,b=v.r;if(u.a===v.a)return false;
  const overlapX=Math.min(a[2],b[2])-Math.max(a[0],b[0]),overlapY=Math.min(a[3],b[3])-Math.max(a[1],b[1]);
  return (overlapX>=2&&overlapY>=-1)||(overlapY>=2&&overlapX>=-1)};
 return all.filter(u=>all.some(v=>v!==u&&connection(u,v))||solid.some(r=>connection(u,{a:ax(r),r}))).map(u=>u.r);
}
/* Union accepted rectangles as a mask, then split into non-overlapping orthogonal rectangles.
   The union is from analytically reconstructed strips, not a traced drawing. Adjacent faces
   share the same coordinate, leaving detected openings untouched. */
function partition(mask,w,h){
 const out=[];let active=new Map();
 for(let y=0;y<h;y++){
  const next=new Map();let a=-1;
  for(let x=0;x<=w;x++){
   const filled=x<w&&mask[y*w+x];
   if(filled&&a<0)a=x;
   if(!filled&&a>=0){
    const key=a+':'+x,old=active.get(key);
    next.set(key,old?(old[3]=y+1,old):[a,y,x,y+1]);active.delete(key);a=-1;
   }
  }
  for(const r of active.values())out.push(r);
  active=next;
  if(out.length>10000)throw Error('complex');
 }
 return out.concat([...active.values()]);
}
function rebuild(rgba,w,h,{k,threshold=160,invert=false,minArea=1,normalizeLight=true,trace,recognizeDoors=false,recognizeWindows=false}={}){
 if(typeof trace!=='function'||!Number.isFinite(k)||k<=0||minArea<1||minArea>100||!Number.isFinite(threshold)||threshold<1||threshold>254)throw Error('settings');
 const normalized=normalizeLight?normalize(rgba,w,h,{k,threshold,invert}):null;
 const input=normalized?.rgba||rgba,mask=new Uint8Array(w*h),wall=new Uint8Array(w*h),weakWindow=recognizeWindows?new Uint8Array(w*h):null,windowThreshold=Math.max(threshold,Math.min(215,threshold+35));let ink=0;
 for(let i=0,j=0;i<mask.length;i++,j+=4){
  const alpha=input[j+3]/255,gray=(.2126*input[j]+.7152*input[j+1]+.0722*input[j+2])*alpha+255*(1-alpha);
  mask[i]=!normalized&&invert?gray>255-threshold&&alpha>0:gray<threshold;ink+=mask[i];if(weakWindow)weakWindow[i]=!normalized&&invert?gray>255-windowThreshold&&alpha>0:gray<windowThreshold;
 }
 if(!ink||ink>w*h*.85)throw Error('ink');
 // Highly unresolved scales cannot support physically meaningful 2+ px wall widths.
 const possible=k<=.075;
 const solid=possible?strips(mask,w,h,k,false).concat(strips(mask,w,h,k,true)):[],recovered=recoverSolidBands(mask,w,h,k,solid),bands=solid.concat(recovered);
 for(const [x0,y0,x1,y1] of bands)for(let y=y0;y<y1;y++)wall.fill(1,y*w+x0,y*w+x1);
 // A geometry-only Foreman check: support, calibrated band thickness and edge contacts.
 // Use row boundary indexes instead of an O(rectangles²) intersection pass.
 let unsupported=0;for(let i=0;i<wall.length;i++)if(wall[i]&&!mask[i])unsupported++;
 if(unsupported)throw Error('trace');
 const outlineBands=possible?outlined(mask,w,h,k,bands):[];
 let outlinedArea=0;
 for(const [x0,y0,x1,y1] of outlineBands)for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
  const i=y*w+x;if(!wall[i]&&!mask[i])outlinedArea++;
  wall[i]=1;
 }
 const thickness=bands.concat(outlineBands).map(([x0,y0,x1,y1])=>Math.min(x1-x0,y1-y0)*k);
 const walls=partition(wall,w,h),paths=walls.map(([x0,y0,x1,y1])=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]);
 const layers=paths.map(()=>WALL);
 const edgeGroups=new Map();
 function edge(axis,pos,lo,hi,side){const key=axis+':'+pos,group=edgeGroups.get(key)||[[],[]];group[side].push([lo,hi]);edgeGroups.set(key,group)}
 for(const [x0,y0,x1,y1] of walls){edge('x',x0,y0,y1,0);edge('x',x1,y0,y1,1);edge('y',y0,x0,x1,0);edge('y',y1,x0,x1,1)}
 let contacts=0;
 for(const [left,right] of edgeGroups.values()){
  left.sort((a,b)=>a[0]-b[0]);right.sort((a,b)=>a[0]-b[0]);let i=0,j=0;
  while(i<left.length&&j<right.length){
   const a=left[i],b=right[j];if(Math.min(a[1],b[1])>Math.max(a[0],b[0]))contacts++;
   if(a[1]<b[1])i++;else if(a[1]>b[1])j++;else{i++;j++}
  }
 }
 const audit={unsupportedPixels:unsupported,contacts,thickness:thickness.length?[Math.min(...thickness),Math.max(...thickness)]:null,semanticBlocksApproved:false,outlineBands:outlineBands.length,outlinedArea:outlinedArea*k*k,recoveredBands:recovered.length};
 const O=root.BlacklinePlanOpenings,doors=recognizeDoors&&O?O.detect(mask,wall,w,h,k,walls):[];
 const windows=recognizeWindows&&O?.detectWindows?O.detectWindows(mask,wall,w,h,k,walls,doors,weakWindow):[];
 const doorInk=new Uint8Array(w*h),windowInk=new Uint8Array(w*h);
 for(const d of doors)for(const i of d.pixels)doorInk[i]=1;
 audit.doorCandidates=doors.length;let claimedWindowInk=0;for(const q of windows)for(const i of q.pixels){if(!mask[i]||wall[i]||doorInk[i])throw Error('trace');if(!windowInk[i])claimedWindowInk++;windowInk[i]=1}audit.windowCandidates=windows.length;audit.windowInkPixels=claimedWindowInk;audit.sourceInkPixels=ink;
 const residual=new Uint8Array(w*h*4);let wallInk=0,residualInk=0;
 for(let i=0,j=0;i<mask.length;i++,j+=4){
  if(wall[i]&&mask[i])wallInk++;
  const v=mask[i]&&!wall[i]&&!doorInk[i]&&!windowInk[i]?0:255;residualInk+=v===0;
  residual[j]=residual[j+1]=residual[j+2]=v;residual[j+3]=255;
 }
 audit.residualInkPixels=residualInk;
 let discarded=0;
 if(residualInk){
  try{
   const r=trace(residual,w,h,{threshold:160,minArea,tolerance:.6});
   discarded=r.discarded;
   for(const p of r.paths){
    layers.push(REVIEW);paths.push(p);
   }
  }catch(e){if(e.message!=='ink'||!walls.length)throw e;discarded=null}
 }
 if(!paths.length)throw Error('ink');
 const counts={[WALL]:0,[REVIEW]:0,[TRACE]:0};for(const l of layers)counts[l]++;
 const vertices=paths.reduce((n,p)=>n+p.length,0);if(vertices>350000)throw Error('complex');
 return {paths,layers,counts,vertices,discarded,wallInkFraction:wallInk/ink,lowBackground:normalized?.lowBackground||0,wallRects:walls,possible,audit,doors:doors.map(({pixels,...d})=>d),windows:windows.map(({pixels,...d})=>d)};
}
root.BlacklinePlanArchitecture={normalize,rebuild,WALL,REVIEW,TRACE};
if(typeof module!=='undefined')module.exports=root.BlacklinePlanArchitecture;
})(globalThis);
