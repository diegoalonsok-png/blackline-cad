/* Architecture-oriented candidate layers. Preserve measured contours; no inferred walls, openings or text. */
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
function strips(mask,w,h,k,vertical){
 const len=vertical?h:w,lines=vertical?w:h,step=vertical?w:1,across=vertical?1:w;
 const minRun=Math.max(4,Math.ceil(.9/k)),minT=Math.max(2,Math.ceil(.075/k)),maxT=Math.max(minT,Math.floor(.42/k));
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
function rebuild(rgba,w,h,{k,threshold=160,invert=false,minArea=1,normalizeLight=true,trace}={}){
 if(typeof trace!=='function'||!Number.isFinite(k)||k<=0||minArea<1||minArea>100||!Number.isFinite(threshold)||threshold<1||threshold>254)throw Error('settings');
 const normalized=normalizeLight?normalize(rgba,w,h,{k,threshold,invert}):null;
 const input=normalized?.rgba||rgba,mask=new Uint8Array(w*h),wall=new Uint8Array(w*h);let ink=0;
 for(let i=0,j=0;i<mask.length;i++,j+=4){
  const alpha=input[j+3]/255,gray=(.2126*input[j]+.7152*input[j+1]+.0722*input[j+2])*alpha+255*(1-alpha);
  mask[i]=!normalized&&invert?gray>255-threshold&&alpha>0:gray<threshold;ink+=mask[i];
 }
 if(!ink||ink>w*h*.85)throw Error('ink');
 // Highly unresolved scales cannot support physically meaningful 2+ px wall widths.
 const possible=k<=.075;
 const bands=possible?strips(mask,w,h,k,false).concat(strips(mask,w,h,k,true)):[];
 for(const [x0,y0,x1,y1] of bands)for(let y=y0;y<y1;y++)wall.fill(1,y*w+x0,y*w+x1);
 // A geometry-only Foreman check: support, calibrated band thickness and edge contacts.
 // Use row boundary indexes instead of an O(rectangles²) intersection pass.
 let unsupported=0;for(let i=0;i<wall.length;i++)if(wall[i]&&!mask[i])unsupported++;
 if(unsupported)throw Error('trace');
 const thickness=bands.map(([x0,y0,x1,y1])=>Math.min(x1-x0,y1-y0)*k);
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
 const audit={unsupportedPixels:unsupported,contacts,thickness:thickness.length?[Math.min(...thickness),Math.max(...thickness)]:null,semanticBlocksApproved:false};
 const residual=new Uint8Array(w*h*4);let wallInk=0,residualInk=0;
 for(let i=0,j=0;i<mask.length;i++,j+=4){
  if(wall[i])wallInk++;
  const v=mask[i]&&!wall[i]?0:255;residualInk+=v===0;
  residual[j]=residual[j+1]=residual[j+2]=v;residual[j+3]=255;
 }
 let discarded=0;
 if(residualInk){
  try{
   const r=trace(residual,w,h,{threshold:160,minArea,tolerance:.6});
   discarded=r.discarded;
   for(const p of r.paths){
    let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
    for(const [x,y] of p){xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y)}
    layers.push(Math.max(xmax-xmin,ymax-ymin)*k<.2?TRACE:REVIEW);paths.push(p);
   }
  }catch(e){if(e.message!=='ink'||!walls.length)throw e;discarded=null}
 }
 if(!paths.length)throw Error('ink');
 const counts={[WALL]:0,[REVIEW]:0,[TRACE]:0};for(const l of layers)counts[l]++;
 const vertices=paths.reduce((n,p)=>n+p.length,0);if(vertices>350000)throw Error('complex');
 return {paths,layers,counts,vertices,discarded,wallInkFraction:wallInk/ink,lowBackground:normalized?.lowBackground||0,wallRects:walls,possible,audit};
}
root.BlacklinePlanArchitecture={normalize,rebuild,WALL,REVIEW,TRACE};
if(typeof module!=='undefined')module.exports=root.BlacklinePlanArchitecture;
})(globalThis);
