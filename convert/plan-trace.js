/* Loss-limited raster ink tracing. Does not infer architectural object classes. */
(function(root){
'use strict';
const MAX_PIXELS=9000000,MAX_EDGES=1400000,MAX_VERTICES=350000;
function scale(a,b,metres){
 const n=Math.hypot(b[0]-a[0],b[1]-a[1]);
 if(!Number.isFinite(n)||n<2||!Number.isFinite(metres)||metres<=0||metres>100000)throw Error('scale');
 return metres/n;
}
function dist2(p,a,b){
 const x=b[0]-a[0],y=b[1]-a[1],d=x*x+y*y,t=d?Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/d)):0;
 return (p[0]-a[0]-x*t)**2+(p[1]-a[1]-y*t)**2;
}
function simplify(p,tol){
 const keep=new Uint8Array(p.length);keep[0]=keep[p.length-1]=1;
 const todo=[[0,p.length-1]],min=tol*tol;
 while(todo.length){
  const [s,e]=todo.pop();let best=min,ix=-1;
  for(let i=s+1;i<e;i++){const d=dist2(p[i],p[s],p[e]);if(d>best){best=d;ix=i}}
  if(ix>=0){keep[ix]=1;todo.push([s,ix],[ix,e])}
 }
 return p.filter((_,i)=>keep[i]);
}
function trace(rgba,w,h,{threshold=160,invert=false,tolerance=.8,minArea=1}={}){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<2||h<2||w*h>MAX_PIXELS||rgba.length!==w*h*4)throw Error('size');
 if(!Number.isFinite(threshold)||threshold<1||threshold>254||!Number.isFinite(tolerance)||tolerance<0||tolerance>1.5||!Number.isFinite(minArea)||minArea<1||minArea>100)throw Error('settings');
 const ink=new Uint8Array(w*h);let count=0;
 for(let i=0,j=0;i<ink.length;i++,j+=4){
  const alpha=rgba[j+3]/255,gray=(.2126*rgba[j]+.7152*rgba[j+1]+.0722*rgba[j+2])*alpha+255*(1-alpha);
  ink[i]=invert?gray>255-threshold&&alpha>0:gray<threshold;count+=ink[i];
 }
 if(!count||count>w*h*.85)throw Error('ink');
 const stride=w+1,edges=new Set(),add=(x,y,d)=>{edges.add((y*stride+x)*4+d);if(edges.size>MAX_EDGES)throw Error('complex')};
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x;if(!ink[i])continue;
  if(!y||!ink[i-w])add(x,y,0);
  if(x===w-1||!ink[i+1])add(x+1,y,1);
  if(y===h-1||!ink[i+w])add(x+1,y+1,2);
  if(!x||!ink[i-1])add(x,y+1,3);
 }
 const shifts=[1,stride,-1,-stride],point=v=>[v%stride,Math.floor(v/stride)],paths=[];let n=0,discarded=0;
 while(edges.size){
  const start=edges.values().next().value,v0=Math.floor(start/4);let edge=start,p=[point(v0)],area=0;
  for(;;){
   edges.delete(edge);const v=Math.floor(edge/4),d=edge%4,next=v+shifts[d],q=point(next),last=p[p.length-1];
   area+=last[0]*q[1]-last[1]*q[0];p.push(q);
   if(next===v0)break;
   // Keep foreground to the right, separating diagonally touching pixel islands.
   edge=[(d+1)%4,d,(d+3)%4,(d+2)%4].map(k=>next*4+k).find(k=>edges.has(k));
   if(edge===undefined)throw Error('trace');
  }
  area=Math.abs(area)/2;
  if(area<minArea){discarded++;continue}
  // Closed rings are simplified along two independently anchored arcs.
  let far=1,best=0;for(let i=1;i<p.length-1;i++){const d=dist2(p[i],p[0],p[0]);if(d>best){best=d;far=i}}
  const q=simplify(p.slice(0,far+1),tolerance).concat(simplify(p.slice(far),tolerance).slice(1,-1));
  const raw=q.length>=3?q:p.slice(0,-1);
  const clean=raw.filter((v,i)=>dist2(v,raw[(i+raw.length-1)%raw.length],raw[(i+1)%raw.length])>1e-12);
  const ring=clean.length>=3?clean:raw;
  n+=ring.length;if(n>MAX_VERTICES)throw Error('complex');
  paths.push(ring);
 }
 if(!paths.length)throw Error('ink');
 return {paths,vertices:n,discarded,inkFraction:count/(w*h)};
}
function dxf(paths,k,height,layers=null,{blocks=false,doors=[],windows=[]}={}){
 const permitted={'RASTER_TRACE':[7,13],'A-WALL-CANDIDATE':[4,35],'A-REVIEW':[2,13],'A-DOOR-CANDIDATE':[3,18],'A-WINDOW-CANDIDATE':[5,18]};
 if(layers&&(!Array.isArray(layers)||layers.length!==paths.length||layers.some(l=>!Object.hasOwn(permitted,l))))throw Error('settings');
 const names=layers?[...new Set(['RASTER_TRACE',...layers,...(doors.length?['A-DOOR-CANDIDATE']:[]),...(windows.length?['A-WINDOW-CANDIDATE']:[])])]:['RASTER_TRACE'];
 if(!Number.isFinite(k)||k<=0||!Number.isFinite(height)||height<=0||!paths.length)throw Error('scale');
 const o=[],write=(...a)=>o.push(...a),num=x=>{if(!Number.isFinite(x))throw Error('trace');return String(+x.toFixed(8))};
 const xy=([x,y])=>[x*k,(height-y)*k],rel=([x,y],[a,b])=>[(x-a)*k,(b-y)*k];
 const point=(code,p)=>write(code,num(p[0]),code+10,num(p[1]));
 const defs=[],insertions=[],direct=[];
 for(const [i,p] of paths.entries()){
  if(p.length<3)continue;
  const layer=layers?layers[i]:'RASTER_TRACE';
  if(blocks&&layer==='A-WALL-CANDIDATE'){
   const origin=p[0],name='WALL_CANDIDATE_'+String(i+1).padStart(5,'0');
   defs.push({name,layer,poly:p.map(q=>rel(q,origin))});insertions.push({name,layer,p:xy(origin)});
  }else direct.push({layer,poly:p.map(xy)});
 }
 for(const [i,d] of doors.entries()){
  const layer='A-DOOR-CANDIDATE',origin=d.center,name='DOOR_CANDIDATE_'+String(i+1).padStart(5,'0'),v=rel(d.open,origin),u=rel(d.closed,origin);
  const deg=p=>(Math.atan2(p[1],p[0])*180/Math.PI+360)%360;
  let a=deg(u),b=deg(v);if((b-a+360)%360>180)[a,b]=[b,a];
  const data={line:[[0,0],v],arc:{c:[0,0],r:d.radius*k,a,b}};
  if(blocks){defs.push({name,layer,...data});insertions.push({name,layer,p:xy(origin)})}
  else{const c=xy(origin);direct.push({layer,line:[c,[c[0]+v[0],c[1]+v[1]]],arc:{...data.arc,c}})}
 }
 for(const [i,d] of windows.entries()){
  if(!Array.isArray(d.center)||d.center.length!==2||!Array.isArray(d.rails)||d.rails.length<3||d.rails.length>5)throw Error('trace');
  const layer='A-WINDOW-CANDIDATE',origin=d.center,name='WINDOW_CANDIDATE_'+String(i+1).padStart(5,'0');
  const lines=d.rails.map(q=>{if(!Array.isArray(q.a)||!Array.isArray(q.b)||q.a.length!==2||q.b.length!==2||![...q.a,...q.b].every(Number.isFinite))throw Error('trace');return [rel(q.a,origin),rel(q.b,origin)]});
  if(blocks){defs.push({name,layer,lines});insertions.push({name,layer,p:xy(origin)})}
  else direct.push({layer,lines:d.rails.map(q=>[xy(q.a),xy(q.b)])});
 }
 let next=256;const handle=()=>String((next++).toString(16)).toUpperCase(),record=handle(),model=handle(),paper=handle();
 const allDefs=[{name:'*Model_Space',h:model},{name:'*Paper_Space',h:paper},...defs.map(d=>({...d,h:handle()}))];
 const ltype=handle(),layerTable=handle();
 function entity(type,layer,owner){write(0,type,5,handle(),330,owner,100,'AcDbEntity',8,layer)}
 function primitives(d,layer,owner){
  if(d.poly){entity('LWPOLYLINE',layer,owner);write(100,'AcDbPolyline',90,d.poly.length,70,1);for(const p of d.poly)point(10,p)}
  for(const L of d.lines||(d.line?[d.line]:[])){entity('LINE',layer,owner);write(100,'AcDbLine');point(10,L[0]);write(30,0);point(11,L[1]);write(31,0)}
  if(d.arc){const a=d.arc;entity('ARC',layer,owner);write(100,'AcDbCircle');point(10,a.c);write(30,0,40,num(a.r),100,'AcDbArc',50,num(a.a),51,num(a.b))}
 }
 write(0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,6,9,'$MEASUREMENT',70,1,9,'$HANDSEED',5,'FFFFFF',0,'ENDSEC');
 write(0,'SECTION',2,'TABLES',0,'TABLE',2,'LTYPE',5,ltype,330,0,100,'AcDbSymbolTable',70,1,0,'LTYPE',5,handle(),330,ltype,100,'AcDbSymbolTableRecord',100,'AcDbLinetypeTableRecord',2,'CONTINUOUS',70,0,3,'Solid line',72,65,73,0,40,0,0,'ENDTAB',0,'TABLE',2,'LAYER',5,layerTable,330,0,100,'AcDbSymbolTable',70,names.length+1);
 for(const name of ['0',...names])write(0,'LAYER',5,handle(),330,layerTable,100,'AcDbSymbolTableRecord',100,'AcDbLayerTableRecord',2,name,70,0,62,permitted[name]?.[0]||7,6,'CONTINUOUS',370,permitted[name]?.[1]||25);
 write(0,'ENDTAB',0,'TABLE',2,'BLOCK_RECORD',5,record,330,0,100,'AcDbSymbolTable',70,allDefs.length);
 for(const d of allDefs)write(0,'BLOCK_RECORD',5,d.h,330,record,100,'AcDbSymbolTableRecord',100,'AcDbBlockTableRecord',2,d.name,70,0,280,1,281,0);
 write(0,'ENDTAB',0,'ENDSEC',0,'SECTION',2,'BLOCKS');
 for(const d of allDefs){
  entity('BLOCK','0',d.h);write(100,'AcDbBlockBegin',2,d.name,70,0,10,0,20,0,30,0,3,d.name,1,'');
  primitives(d,'0',d.h);entity('ENDBLK','0',d.h);write(100,'AcDbBlockEnd');
 }
 write(0,'ENDSEC',0,'SECTION',2,'ENTITIES');
 for(const d of direct)primitives(d,d.layer,model);
 for(const d of insertions){entity('INSERT',d.layer,model);write(100,'AcDbBlockReference',2,d.name);point(10,d.p);write(30,0,41,1,42,1,43,1,50,0)}
 write(0,'ENDSEC',0,'EOF');return o.join('\r\n')+'\r\n';
}
root.BlacklinePlanTrace={trace,scale,dxf};
if(typeof module!=='undefined')module.exports=root.BlacklinePlanTrace;
})(globalThis);
