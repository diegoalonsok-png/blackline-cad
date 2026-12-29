/* Local, bounded candidate search. The audit rasterizes re-read DXF geometry (including
   exploded INSERTs) in the measured source coordinate system, independently of each
   reconstruction threshold. No semantic certification or automatic publication. */
(function(root){
'use strict';
const MAX_AUDIT_PIXELS=1200000,MAX_PASSES=6,MAX_TIME=12000,MAX_VERTICES=650000;
const WALL='A-WALL-CANDIDATE',DOOR='A-DOOR-CANDIDATE',WINDOW='A-WINDOW-CANDIDATE',clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ratio=(a,b)=>b?a/b:0;
function reference(rgba,w,h,k,invert=false){
 if(!Number.isFinite(k)||k<=0||w<2||h<2||rgba.length!==w*h*4)throw Error('settings');
 const s=Math.min(1,Math.sqrt(MAX_AUDIT_PIXELS/(w*h))),W=Math.max(2,Math.floor(w*s)),H=Math.max(2,Math.floor(h*s)),sx=W/w,sy=H/h;
 const n=W*H,luma=new Uint8Array(n);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const j=(Math.min(h-1,Math.floor((y+.5)/sy))*w+Math.min(w-1,Math.floor((x+.5)/sx)))*4,a=rgba[j+3]/255;
  const g=.2126*rgba[j]+.7152*rgba[j+1]+.0722*rgba[j+2];luma[y*W+x]=Math.round((invert?255-g:g)*a+255*(1-a));
 }
 // Independent paper model: fixed high-percentile tiles, bilinear interpolation.
 // Unlike proposal normalisation, never varies with its threshold/radius.
 const tile=clamp(Math.round(Math.max(16,Math.min(W,H)*.06,.5*s/k)),16,128),nx=Math.ceil(W/tile),ny=Math.ceil(H/tile),paper=new Float64Array(nx*ny);
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  const bins=new Uint32Array(256);let total=0;
  for(let y=j*tile;y<Math.min(H,(j+1)*tile);y++)for(let x=i*tile;x<Math.min(W,(i+1)*tile);x++){bins[luma[y*W+x]]++;total++}
  let count=0,v=0;for(;v<255;v++){count+=bins[v];if(count>=total*.88)break}paper[j*nx+i]=v;
 }
 const strong=new Uint8Array(n),weak=new Uint8Array(n),structure=new Uint8Array(n);let ink=0,weakInk=0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const gx=clamp((x+.5)/tile-.5,0,nx-1),gy=clamp((y+.5)/tile-.5,0,ny-1),ix=Math.floor(gx),iy=Math.floor(gy),fx=gx-ix,fy=gy-iy;
  const p00=paper[iy*nx+ix],p10=paper[iy*nx+Math.min(nx-1,ix+1)],p01=paper[Math.min(ny-1,iy+1)*nx+ix],p11=paper[Math.min(ny-1,iy+1)*nx+Math.min(nx-1,ix+1)];
  const bg=Math.max(65,(p00*(1-fx)+p10*fx)*(1-fy)+(p01*(1-fx)+p11*fx)*fy),a=luma[y*W+x],v=a/bg,id=y*W+x;
  strong[id]=a<48||v<.57;weak[id]=a<65||v<.79;ink+=strong[id];weakInk+=weak[id];
 }
 // Structural ink proxy: long continuous horizontal/vertical runs in the
 // independently reconstructed source; other ink still participates in overall recall.
 for(let axis=0;axis<2;axis++){
  const len=axis?H:W,lines=axis?W:H,step=axis?W:1,across=axis?1:W,minRun=Math.max(4,Math.ceil(.8*(axis?sy:sx)/k));
  for(let line=0;line<lines;line++){
   let start=-1;for(let i=0;i<=len;i++){
    const id=line*across+i*step,hit=i<len&&strong[id];
    if(hit&&start<0)start=i;
    if(!hit&&start>=0){if(i-start>=minRun)for(let j=start;j<i;j++)structure[line*across+j*step]=1;start=-1}
   }
  }
 }
 let structuralInk=0;for(const a of structure)structuralInk+=a;
 return {W,H,w,h,sx,sy,k,strong,weak,structure,ink,weakInk,structuralInk};
}
function scan(poly,W,H,visit,budget){
 if(poly.length<3)return;
 // Edge buckets: avoid repeatedly scanning every polygon vertex for each row.
 // Bound total intersection/filled-pixel work for complex or adversarial DXF.
 const rows=new Map();
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[j],b=poly[i];if(a[1]===b[1])continue;
  const lo=Math.max(0,Math.ceil(Math.min(a[1],b[1])-.5)),hi=Math.min(H,Math.ceil(Math.max(a[1],b[1])-.5));
  budget.left-=Math.max(0,hi-lo);if(budget.left<0)throw Error('complex');
  for(let y=lo;y<hi;y++){const list=rows.get(y)||[];list.push(a[0]+(y+.5-a[1])*(b[0]-a[0])/(b[1]-a[1]));rows.set(y,list)}
 }
 for(const [y,cross] of rows){cross.sort((a,b)=>a-b);for(let i=0;i+1<cross.length;i+=2){
  const lo=Math.max(0,Math.ceil(cross[i]-.5)),hi=Math.min(W,Math.ceil(cross[i+1]-.5));budget.left-=Math.max(0,hi-lo);if(budget.left<0)throw Error('complex');
  for(let x=lo;x<hi;x++)visit(y*W+x,x,y);
 }}
}
function line(mask,W,H,a,b){
 const steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*2));
 if(steps>20000)return;
 for(let j=0;j<=steps;j++){const t=j/steps,x=Math.floor(a[0]+(b[0]-a[0])*t),y=Math.floor(a[1]+(b[1]-a[1])*t);if(x>=0&&x<W&&y>=0&&y<H)mask[y*W+x]=1}
}
function near(mask,W,H,i){
 const x=i%W,y=(i-x)/W;
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(x+dx>=0&&x+dx<W&&y+dy>=0&&y+dy<H&&mask[(y+dy)*W+x+dx])return true;
 return false;
}
function auditDXF(model,ref,meta={},withDiff=false){
 const {W,H,w,h,sx,sy,k,strong,weak,structure,ink,structuralInk}=ref,n=W*H;
 if(model?.unitCode!==6||!Array.isArray(model.entities))throw Error('scale');
 const budget={left:n*24+4000000};
 const footprint=new Uint8Array(n),wallInk=new Uint8Array(n),review=new Uint8Array(n),doorInk=new Uint8Array(n),windowInk=new Uint8Array(n);
 let overlaps=0,bridged=0,wallCount=0,doorCount=0,windowLines=0,unsupportedWindows=0,unknown=0,offPage=0,outlineCount=0,reviewEntities=0,unsupportedWalls=0,wideWalls=0;const rects=[],observedThickness=[];
 const pt=p=>[p.x/k*sx,(h-p.y/k)*sy],inside=p=>p[0]>=-.01&&p[0]<=W+.01&&p[1]>=-.01&&p[1]<=H+.01;
 for(const e of model.entities){
  if(e.type==='polyline'&&e.closed&&e.pts?.length>=3){
   const poly=e.pts.map(pt);if(poly.some(p=>!p.every(Number.isFinite)||!inside(p))){offPage++;continue}
   if(e.layer!==WALL){if(e.layer==='A-REVIEW'||e.layer==='RASTER_TRACE'){reviewEntities++;scan(poly,W,H,i=>{review[i]^=1},budget)}else unknown++;continue}
   wallCount++;
   let pixels=0,supported=0,x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
   for(const p of poly){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}
   scan(poly,W,H,i=>{pixels++;supported+=weak[i];overlaps+=footprint[i]===1;footprint[i]=1},budget);
   const filled=ratio(supported,pixels)>=.53;
   const t=Math.min((x1-x0)*k/sx,(y1-y0)*k/sy);observedThickness.push(t);if(t>.43)wideWalls++;
   rects.push([x0,y0,x1,y1]);
   // The DXF is a physical wall outline. Compare filled-in source strips as a
   // footprint and source-delineated strips as outlines; never demand black ink
   // in a genuine blank wall interior.
   if(filled)scan(poly,W,H,i=>{wallInk[i]=1},budget);
   else{outlineCount++;for(let i=0;i<poly.length;i++)line(wallInk,W,H,poly[i],poly[(i+1)%poly.length])}
   // Individually unsupported candidates cannot hide inside high aggregate precision.
   if(filled){if(ratio(supported,pixels)<.70)unsupportedWalls++}
   else{let total=0,hit=0;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])));for(let j=0;j<=steps;j++){const x=Math.floor(a[0]+(b[0]-a[0])*j/steps),y=Math.floor(a[1]+(b[1]-a[1])*j/steps);if(x>=0&&x<W&&y>=0&&y<H){total++;hit+=near(weak,W,H,y*W+x)}}}if(ratio(hit,total)<.70)unsupportedWalls++}
   const horizontal=x1-x0>=y1-y0,a=Math.max(0,Math.floor(horizontal?x0:y0)),b=Math.min(horizontal?W:H,Math.ceil(horizontal?x1:y1)),c=Math.max(0,Math.floor(horizontal?y0:x0)),d=Math.min(horizontal?H:W,Math.ceil(horizontal?y1:x1)),gapMin=Math.max(3,Math.ceil(.25*(horizontal?sx:sy)/k));
   // A substantial blank run bounded by supported wall on both sides is a
   // possible blocked opening. Only count rectangles long enough to test.
   let run=0,prior=false;
   if(b-a>gapMin*2&&d>c)for(let u=a;u<b;u++){
    let hits=0,total=0;for(let v=c;v<d;v++){
     if(!filled&&v!==c&&v!==d-1)continue;
     const id=horizontal?v*W+u:u*W+v;hits+=weak[id];total++;
    }
    if(ratio(hits,total)<.25){if(prior)run++}else{if(prior&&run>=gapMin)bridged++;prior=true;run=0}
   }
  }else if(e.type==='line'&&e.layer===DOOR){
   const a=pt(e.a),b=pt(e.b);if(!inside(a)||!inside(b)){offPage++;continue}line(doorInk,W,H,a,b);
  }else if(e.type==='line'&&e.layer===WINDOW){
   const a=pt(e.a),b=pt(e.b);if(!inside(a)||!inside(b)){offPage++;continue}windowLines++;line(windowInk,W,H,a,b);
   const steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])));let total=0,hit=0;
   if(steps>20000){unsupportedWindows++;continue}
   for(let u=0;u<=steps;u++){const x=Math.floor(a[0]+(b[0]-a[0])*u/steps),y=Math.floor(a[1]+(b[1]-a[1])*u/steps);if(x>=0&&x<W&&y>=0&&y<H){total++;hit+=near(weak,W,H,y*W+x)}}
   if(ratio(hit,total)<.82)unsupportedWindows++;
  }else if(e.type==='arc'&&e.layer===DOOR){
   doorCount++;
   const c=e.c,r=e.r,a=e.a0,b=e.a1;if(![c?.x,c?.y,r,a,b].every(Number.isFinite)||r<=0){unknown++;continue}
   const span=((b-a)%(2*Math.PI)+2*Math.PI)%(2*Math.PI),nseg=clamp(Math.ceil(span*r/k*Math.max(sx,sy)),8,3000);
   let prev=pt({x:c.x+r*Math.cos(a),y:c.y+r*Math.sin(a)});
   for(let i=1;i<=nseg;i++){const t=a+span*i/nseg,p=pt({x:c.x+r*Math.cos(t),y:c.y+r*Math.sin(t)});if(!inside(p)){offPage++;break}line(doorInk,W,H,prev,p);prev=p}
  }else unknown++;
 }
 const candidate=new Uint8Array(n);let pred=0,wallPred=0,reviewPred=0,rec=0,prec=0,wallMatch=0,structuralMatch=0,windowPred=0,windowMatch=0;
 for(let i=0;i<n;i++){candidate[i]=wallInk[i]||review[i]||doorInk[i]||windowInk[i];pred+=candidate[i];wallPred+=wallInk[i];reviewPred+=review[i]&&!wallInk[i]&&!doorInk[i]&&!windowInk[i]}
 const difference=withDiff?new Uint8Array(n):null;
 for(let i=0;i<n;i++){
  const match=strong[i]&&near(candidate,W,H,i),support=candidate[i]&&near(weak,W,H,i);
  if(match)rec++;if(support)prec++;
  if(wallInk[i]&&near(weak,W,H,i))wallMatch++;if(windowInk[i]){windowPred++;if(near(weak,W,H,i))windowMatch++}
  if(structure[i]&&near(wallInk,W,H,i))structuralMatch++;
  if(difference){if(strong[i]&&!match)difference[i]=1;else if(candidate[i]&&!support)difference[i]=2}
 }
 const precision=ratio(prec,pred),recall=ratio(rec,ink),f1=ratio(2*precision*recall,precision+recall),wallPrecision=ratio(wallMatch,wallPred),structuralRecall=ratio(structuralMatch,structuralInk),reviewFraction=ratio(reviewPred,Math.max(1,ink)),windowPrecision=windowPred?ratio(windowMatch,windowPred):null;
 const score=clamp(.48*f1+.32*structuralRecall+.20*wallPrecision-.12*Math.min(1,ratio(overlaps,Math.max(1,wallPred)))-.12*Math.min(3,bridged)-.10*Math.min(3,unsupportedWalls+wideWalls+unsupportedWindows)-.05*Math.min(2,offPage+unknown),0,1);
 // Count independent contacts directly from the actual CAD rectangle bounds.
 const edgeGroups=new Map(),rounded=v=>Math.round(v*1000);
 function edge(axis,pos,lo,hi,side){const key=axis+':'+rounded(pos),group=edgeGroups.get(key)||[[],[]];group[side].push([lo,hi]);edgeGroups.set(key,group)}
 for(const [x0,y0,x1,y1] of rects){edge('x',x0,y0,y1,0);edge('x',x1,y0,y1,1);edge('y',y0,x0,x1,0);edge('y',y1,x0,x1,1)}
 let contacts=0;for(const [left,right] of edgeGroups.values()){left.sort((a,b)=>a[0]-b[0]);right.sort((a,b)=>a[0]-b[0]);let i=0,j=0;while(i<left.length&&j<right.length){const a=left[i],b=right[j];if(Math.min(a[1],b[1])-Math.max(a[0],b[0])>.001)contacts++;if(a[1]<b[1])i++;else if(a[1]>b[1])j++;else{i++;j++}}}
 const thickness=meta.thickness||null,observedBandThickness=observedThickness.length?[Math.min(...observedThickness),Math.max(...observedThickness)]:null,gate=wallCount>=3&&contacts>=2&&!!thickness&&thickness[0]>=.074&&thickness[1]<=.421&&ink>0&&structuralInk>0&&precision>=.94&&recall>=.90&&wallPrecision>=.94&&structuralRecall>=.84&&reviewFraction<=.12&&!overlaps&&!bridged&&!unsupportedWalls&&!wideWalls&&!unsupportedWindows&&(windowPrecision===null||windowPrecision>=.90)&&!unknown&&!offPage;
 const metrics={score,precision,recall,wallPrecision,structuralRecall,reviewFraction,wallCount,doorCount,windowLines,windowPrecision,unsupportedWindows,outlineCount,reviewEntities,overlaps,bridged,unsupportedWalls,wideWalls,unknown,offPage,contacts,thickness,observedBandThickness,gate,missing:ink-rec,extra:pred-prec,auditPixels:n};
 return {metrics,difference,W,H};
}
function settings(base){
 const clampT=t=>clamp(t,30,240),t=base.threshold,normal=base.normalizeLight,arr=[{threshold:t,normalizeLight:normal},{threshold:t,normalizeLight:!normal},{threshold:clampT(t-18),normalizeLight:normal},{threshold:clampT(t+18),normalizeLight:normal},{threshold:clampT(t-18),normalizeLight:!normal},{threshold:clampT(t+18),normalizeLight:!normal}];
 return arr.filter((p,i)=>!arr.slice(0,i).some(q=>q.threshold===p.threshold&&q.normalizeLight===p.normalizeLight));
}
/* makeCandidate accepts a local proposal generator; future structured visual
   interpretation can supply DXF the same way. The audit always re-reads the
   candidate separately, and never treats a proposer confidence as proof. */
async function run({rgba,w,h,k,invert,base,makeCandidate,parse,cancelled=()=>false,onPass=()=>{},yieldPass=()=>Promise.resolve(),maxMs=MAX_TIME}){
 const start=Date.now(),ref=reference(rgba,w,h,k,invert),passes=[],choices=[];let best=null,reason='limit',vertices=0;
 const configs=settings(base).slice(0,MAX_PASSES);
 for(const config of configs){
  if(cancelled()){reason='cancelled';break}
  if(passes.length&&Date.now()-start>Math.min(MAX_TIME,maxMs)){reason='time';break}
  const index=passes.length+1;
  try{
   const candidate=await makeCandidate(config),out=auditDXF(parse(candidate.text),ref,candidate.audit),m={...out.metrics,blocks:candidate.blockCount??null};
   const item={index,config,candidate,metrics:m};passes.push({index,config,metrics:m});
   vertices+=candidate.vertices||candidate.paths?.reduce((s,p)=>s+p.length,0)||0;choices.push(item);
   // Keep baseline or prior on near ties. Never select a tiny wall subset merely
   // because it is precise; structural recall is a separate acceptance criterion.
   if(!best||m.score>best.metrics.score+.008&&m.structuralRecall>=best.metrics.structuralRecall-.015&&m.recall>=best.metrics.recall-.025&&(m.doorCount>=best.metrics.doorCount||m.score>best.metrics.score+.06)&&(m.windowLines>=best.metrics.windowLines||m.score>best.metrics.score+.06)&&m.bridged<=best.metrics.bridged&&m.overlaps<=best.metrics.overlaps&&m.unsupportedWalls<=best.metrics.unsupportedWalls&&m.wideWalls<=best.metrics.wideWalls&&m.unsupportedWindows<=best.metrics.unsupportedWindows)best=item;
  }catch(e){passes.push({index,config,error:String(e?.message||e)})}
  onPass({passes:[...passes],bestIndex:best?.index||null});await yieldPass();
  if(cancelled()){reason='cancelled';break}
  if(vertices>MAX_VERTICES){reason='memory';break}
  if(passes.length>=3&&best?.metrics.gate){reason='gate';break}
  if(passes.length>=3&&passes.slice(-3).every(p=>p.metrics&&best&&Math.abs(p.metrics.score-best.metrics.score)<.002&&Math.abs(p.metrics.structuralRecall-best.metrics.structuralRecall)<.002&&Math.abs(p.metrics.wallPrecision-best.metrics.wallPrecision)<.002&&p.metrics.wallCount===best.metrics.wallCount&&p.metrics.doorCount===best.metrics.doorCount&&p.metrics.windowLines===best.metrics.windowLines)){reason='stable';break}
 }
 if(!best&&reason!=='cancelled')throw Error(passes.find(p=>p.error)?.error||'ink');
 return {ref,passes,choices,best,reason,elapsedMs:Date.now()-start};
}
root.BlacklinePlanLoop={reference,auditDXF,run,settings,MAX_PASSES,MAX_TIME};
if(typeof module!=='undefined')module.exports=root.BlacklinePlanLoop;
})(globalThis);
