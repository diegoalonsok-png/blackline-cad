/* Research only: export paired stock geometry for labels and run the unchanged
 Convert raster vectorizer independently from DXF. No production imports. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),dir=path.join(root,'assets/arq-tipologias/v1');
require(path.join(root,'cad-dxf-parser.js'));require(path.join(root,'convert/plan-trace.js'));require(path.join(root,'convert/plan-openings.js'));const A=require(path.join(root,'convert/plan-architecture.js')),T=globalThis.BlacklinePlanTrace;
const idRE=/^T-[0-9A-Z-]+[a-z]$/;
function truth(id){
 const source=zlib.gunzipSync(fs.readFileSync(path.join(dir,id+'.dxf.gz'))).toString('utf8'),m=CAD2DDxfParser.parse(source,{explodeInserts:true,tagBlocks:true});
 if(m.unitCode!==6)throw Error(id+' not metres');
 const walls=m.entities.filter(e=>e.layer==='MUROS'&&e.type==='polyline'&&e.closed&&e.pts?.length>=4).map(e=>[Math.min(...e.pts.map(p=>p.x)),Math.min(...e.pts.map(p=>p.y)),Math.max(...e.pts.map(p=>p.x)),Math.max(...e.pts.map(p=>p.y))]).filter(q=>q[2]>q[0]&&q[3]>q[1]);
 if(!walls.length)throw Error(id+' no wall truth');
 const x0=Math.min(...walls.map(q=>q[0])),y0=Math.min(...walls.map(q=>q[1])),x1=Math.max(...walls.map(q=>q[2])),y1=Math.max(...walls.map(q=>q[3]));
 const doors=m.entities.filter(e=>e.layer==='PUERTAS'&&e.type==='arc'&&e.r>=.55&&e.r<=1.25&&Math.abs(((e.a1-e.a0+Math.PI*2)%(Math.PI*2))-Math.PI/2)<.10).map(e=>({center:[e.c.x,e.c.y],radius:e.r,ends:[e.a0,e.a1].map(t=>[e.c.x+e.r*Math.cos(t),e.c.y+e.r*Math.sin(t)])}));
 const norm=walls.map(q=>q.map((v,i)=>Math.round((v-(i%2?y0:x0))*1000))).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
 // Fingerprint wall geometry, not image encoding. All variants in a named family
 // are also grouped by the Python split.
 return {id,wallFingerprint:crypto.createHash('sha256').update(JSON.stringify(norm)).digest('hex'),bounds:[x0,y0,x1,y1],walls,doors};
}
if(process.argv[2]==='truth'){
 const index=JSON.parse(fs.readFileSync(path.join(dir,'index.json'),'utf8')),rows=[],fail=[];
 for(const e of index){if(!idRE.test(e.code))continue;try{const q=truth(e.code);rows.push({...q,style:e.style,program:e.program,area:e.area,family:e.code.replace(/[a-z]$/,'')})}catch(err){fail.push({id:e.code,error:String(err.message)})}}
 process.stdout.write(JSON.stringify({rows,fail}));
}else if(process.argv[2]==='raster'){
 const [raw,w0,h0,k0]=process.argv.slice(3),w=Number(w0),h=Number(h0),k=Number(k0),rgba=new Uint8Array(fs.readFileSync(raw));
 const r=A.rebuild(rgba,w,h,{k,threshold:160,normalizeLight:true,minArea:4,trace:T.trace,recognizeDoors:true,recognizeWindows:true});
 const norm=A.normalize(rgba,w,h,{k,threshold:160}).rgba;
 fs.writeFileSync(raw+'.norm',norm);process.stdout.write(JSON.stringify({walls:r.wallRects,doors:r.doors,windows:r.windows,audit:r.audit}));
}else throw Error('mode');
