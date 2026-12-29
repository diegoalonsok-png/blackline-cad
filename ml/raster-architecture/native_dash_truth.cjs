/* Native stock source truth for AUDITOR experiment, not proposal detector. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),root=path.resolve(__dirname,'../..');
require(path.join(root,'cad-dxf-parser.js'));
const id=process.argv[2];if(!/^T-[0-9A-Z-]+[a-z]$/.test(id))throw Error('stock id');
const m=CAD2DDxfParser.parse(zlib.gunzipSync(fs.readFileSync(path.join(root,'assets/arq-tipologias/v1',id+'.dxf.gz'))).toString('utf8'),{explodeInserts:true,tagBlocks:true});if(m.unitCode!==6)throw Error('units');
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),p=q=>[q.x,q.y],lines=m.entities.filter(e=>e.layer==='PUERTAS'&&e.type==='line'),doors=[],ambiguous=[];
for(const a of m.entities.filter(e=>e.layer==='PUERTAS'&&e.type==='arc'&&e.r>=.55&&e.r<=1.25&&Math.abs(((e.a1-e.a0+2*Math.PI)%(2*Math.PI))-Math.PI/2)<.10)){
 const ends=[a.a0,a.a1].map(t=>({x:a.c.x+a.r*Math.cos(t),y:a.c.y+a.r*Math.sin(t)})),evidence=ends.map(q=>lines.filter(l=>Math.min(d(l.a,a.c)+d(l.b,q),d(l.b,a.c)+d(l.a,q))<=.10));
 if(evidence.filter(x=>x.length>0).length!==1){ambiguous.push({center:p(a.c),radius:a.r});continue}
 const i=evidence[0].length?0:1;doors.push({center:p(a.c),radius:a.r,open:p(ends[i]),closed:p(ends[1-i]),leafLine:evidence[i].map(l=>[p(l.a),p(l.b)])});
}
const wl=m.entities.filter(e=>e.layer==='VENTANAS'&&e.type==='line'),groups=new Map();
for(const e of wl){const dx=e.b.x-e.a.x,dy=e.b.y-e.a.y,axis=Math.abs(dx)>Math.abs(dy)?0:1;if(Math.min(Math.abs(dx),Math.abs(dy))>.015)continue;const u=axis?'y':'x',v=axis?'x':'y',a=Math.min(e.a[u],e.b[u]),b=Math.max(e.a[u],e.b[u]);if(b-a<.55||b-a>1.25)continue;const c=(e.a[v]+e.b[v])/2,key=axis+':'+Math.round(a*100)+':'+Math.round(b*100);if(!groups.has(key))groups.set(key,{axis,a,b,rails:[]});groups.get(key).rails.push(c)}
const windows=[];for(const q of groups.values()){q.rails.sort((a,b)=>a-b);if(q.rails.length<3||q.rails.at(-1)-q.rails[0]>.43)continue;let c=(q.rails[0]+q.rails.at(-1))/2;windows.push({center:q.axis?[c,q.a]:[q.a,c],radius:q.b-q.a,closed:q.axis?[c,q.b]:[q.b,c],open:q.axis?[c+q.b-q.a,q.a]:[q.a,c+q.b-q.a]})}
const layers={};for(const e of m.entities)layers[e.layer]=(layers[e.layer]||0)+1;
process.stdout.write(JSON.stringify({id,doors,ambiguous,windows,layers,dimensionEntities:m.entities.filter(e=>e.type==='dimension').length}));
