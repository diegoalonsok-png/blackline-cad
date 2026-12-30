'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),base=path.join(root,'assets/arq-details/v1');
require('../cad-dxf-parser.js');const parse=globalThis.CAD2DDxfParser.parse;
const decode=b=>{try{return new TextDecoder('utf-8',{fatal:true}).decode(b)}catch{return new TextDecoder('windows-1252').decode(b)}};
const n=v=>+v.toFixed(6),p=q=>[n(q.x),n(q.y)];
function checkGeometry(entities,d){
 assert.equal(entities.length,d.primitives.length,d.id);for(let i=0;i<entities.length;i++){
  const e=entities[i],q=d.primitives[i];assert.equal(e.type,q.t,d.id+' primitive '+i);assert.equal(e.layer,q.layer);
  if(q.t==='line'){assert.deepEqual(p(e.a),q.a);assert.deepEqual(p(e.b),q.b)}
  if(q.t==='polyline'){assert.deepEqual(e.pts.map(p),q.points);assert.equal(e.closed,q.closed)}
  if(q.t==='circle'){assert.deepEqual(p(e.c),q.c);assert.equal(n(e.r),q.r)}
  if(q.t==='text'){assert.equal(e.text,q.s);assert.equal(n(e.h),q.h);assert.equal(n(e.rotation),q.rot);if(!q.al)assert.deepEqual(p(e.p),q.p)}
 }
}
test('eight original window/door detail assets are deterministically generated, metric, editable blocks and exact shared preview/AXO source',async()=>{
 const {generatedDetails,detailDXF,catalogueItem,bounds}=await import('../scripts/window-door-reference-details.mjs');
 const d=generatedDetails(),g=JSON.parse(fs.readFileSync(path.join(base,'window-door-reference-details.json'),'utf8')),c=JSON.parse(fs.readFileSync(path.join(base,'index.json'),'utf8'));
 assert.equal(d.length,8);assert.equal(new Set(d.map(x=>x.id)).size,8);assert.deepEqual(g,{version:1,units:'m',items:d});
 assert.equal(c.items.filter(q=>d.some(x=>x.id===q.id)).length,8);
 assert.equal(c.items.length,new Set(c.items.map(q=>q.id)).size);
 for(const q of d){const item=c.items.find(x=>x.id===q.id);assert.deepEqual(item,catalogueItem(q));assert.equal(item.reviewStatus,'schematic-reference');assert.match(item.preview,/NO APTO PARA OBRA/);assert.doesNotMatch(item.preview,/Andes|<image\b|https?:\/\/(?!www\.w3\.org)/i);
  const s=fs.readFileSync(path.join(base,q.id+'.dxf'),'utf8');assert.equal(s,detailDXF(q));assert.match(s,/\$INSUNITS\s+70\s+6/);assert.match(s,/NO APTO PARA OBRA/);
  const native=parse(s);assert.equal(native.unitCode,6);assert.equal(native.entities.length,1);assert.equal(native.entities[0].type,'blockRef');assert.equal(Object.keys(native.blocks).length,1);assert.equal(Object.values(native.blocks)[0].entities.length,q.primitives.length);assert.deepEqual(native.warnings,[]);
  const editable=parse(s,{explodeInserts:true});assert.deepEqual(editable.warnings,[]);checkGeometry(editable.entities,q);
  const [x,y,X,Y]=bounds(q),k=Number(q.scale.split(':')[1]);assert.ok([10,20,50].includes(k));assert.ok((X-x)*1000/k<400&&(Y-y)*1000/k<277,'full card fits an A3 landscape interior at '+q.scale);
 }
 assert.equal(d[0].referenceDimensions.openingWidthM,1.8);assert.equal(d[0].referenceDimensions.openingHeightM,2.2);
 assert.equal(d[3].referenceDimensions.leafThicknessM,.04);assert.equal(d[4].referenceDimensions.panelWidthM,.75);
 assert.deepEqual(d[5].referenceDimensions.frameM,[.027,.044]);
 const rects=q=>q.primitives.filter(p=>p.t==='polyline'&&p.closed&&p.points.length===4).map(p=>[n(Math.max(...p.points.map(x=>x[0]))-Math.min(...p.points.map(x=>x[0]))),n(Math.max(...p.points.map(x=>x[1]))-Math.min(...p.points.map(x=>x[1])))]),has=(q,w,h)=>assert.ok(rects(q).some(p=>p[0]===w&&p[1]===h),q.id+' physical '+w+'x'+h+' m');
 has(d[0],1.8,2.2);has(d[2],.83,1.75);has(d[3],.9,2.1);has(d[3],.79,.04);has(d[3],.33,.2);has(d[3],.055,.1);has(d[4],3,2.4);const wood=d[3],open=wood.primitives.find(p=>p.t==='polyline'&&!p.closed&&p.layer==='A-DET-OCULTO'&&p.points.length===25);assert.ok(open&&Math.max(...open.points.map(q=>q[1]))<.20,'plan swing separated below elevation label/cotas');has(d[5],.044,.027);
 const divider=d[4].primitives.filter(q=>q.t==='line'&&q.layer==='A-DET-CORTE'&&q.a[0]===q.b[0]&&Math.abs(Math.abs(q.b[1]-q.a[1])-2.4)<1e-8).map(q=>q.a[0]);assert.ok([.75,1.5,2.25].every(x=>divider.includes(x)),'actual equal steel panel divisions');
 assert.match(d[1].referenceDimensions.scale,/not stated/);assert.match(d[6].referenceDimensions.openingWidthNote,/scope unverified/);assert.match(d[7].referenceDimensions.scale,/no legible dimensions/);assert.equal(d[7].referenceDimensions.families.length,5);const hx=3.25+.18,hy=4.14+1.19,marks=d[7].primitives.filter(q=>q.t==='polyline'&&!q.closed&&q.layer==='A-DET-OCULTO'&&q.points.length===3&&q.points.every(p=>p[0]>hx&&p[0]<hx+1.5&&p[1]>hy&&p[1]<hy+1.95));assert.equal(marks.length,2,'two separate double-leaf elevation opening marks');assert.ok(marks.every(q=>q.points.every(p=>p[0]<hx+.75)||q.points.every(p=>p[0]>hx+.75)),'each dashed marker stays inside its own leaf');
});
test('actual published DWG kernel roundtrips all eight metric DXF blocks without losing editable primitives',async()=>{
 const {generatedDetails}=await import('../scripts/window-door-reference-details.mjs');
 const m=await import('../dwg-wasm/pkg/blackline_dwg.js');await m.default({module_or_path:fs.readFileSync(path.join(root,'dwg-wasm/pkg/blackline_dwg_bg.wasm'))});
 for(const d of generatedDetails()){const bytes=fs.readFileSync(path.join(base,d.id+'.dxf')),dwg=m.dxf_to_dwg(bytes),back=decode(m.dwg_to_dxf(dwg));assert.match(new TextDecoder().decode(dwg.slice(0,6)),/^AC10\d\d$/);const q=parse(back,{explodeInserts:true});assert.equal(q.unitCode,6);assert.equal(q.entities.length,d.primitives.length);assert.deepEqual(q.warnings,[]);checkGeometry(q.entities,d)}
});
