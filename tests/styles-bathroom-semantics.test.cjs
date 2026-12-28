'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const root=__dirname+'/../';
globalThis.window=globalThis;
vm.runInThisContext(fs.readFileSync(root+'cad-dxf-parser.js','utf8'));
const parse=t=>CAD2DDxfParser.parse(t,{explodeInserts:true,tagBlocks:true});
const modules=Promise.all([import('../styles/engine.mjs'),import('../styles/interior.mjs'),import('../axo/obra.mjs'),import('../axo/obra-dxf.mjs'),import('../assets/stock-layers.mjs'),import('../axo/model.mjs')]);
const raw=(id,stock)=>stock.stockDXF(fs.readFileSync(root+'assets/ambientes/v1/'+id+'.dxf','utf8'),'/assets/ambientes/v1/'+id+'.dxf');
const has=(S,o)=>S.raised.things.filter(t=>t.o===o).length,invalid=/^(kitchen|fridge|island|hob|oven|sofa|armchair)$/;
test('8.02 m² long bathroom: WC and bidet remain distinct in both perspective views and after Foreman',async()=>{
 const [E,I,O,X,N,M]=await modules;
 const text=raw('amb-bano-02',N),S=E.read(parse(text));
 function inspect(scene){
  const r=scene.rooms.find(r=>r.name.en==='Bathroom');
  assert.ok(r&&Math.abs(r.area-8.022)<.01);
  const fixtures=scene.raised.things.filter(t=>r.spans.some(b=>t.x>=b.x0-.03&&t.x<=b.x1+.03&&t.y>=b.y0-.03&&t.y<=b.y1+.03));
  assert.equal(fixtures.filter(t=>t.o==='wc').length,1);
  assert.equal(fixtures.filter(t=>t.o==='bidet').length,1);
  for(const name of ['basin','shower','tub'])assert.ok(fixtures.some(t=>t.o===name),name);
  assert.ok(!fixtures.some(t=>invalid.test(t.o)));const data=I.interiorModel(scene),before=JSON.stringify(data.extra);
  for(const view of [false,true]){const sheet=I.interiorSheet(data,{perspectivePlan:view,es:false,enhanced:true,cut:0});
   assert.match(sheet.svg,/8\.02 m²/);assert.doesNotMatch(sheet.svg,/NaN|undefined|Infinity/);assert.ok(sheet.faces>0)}
  assert.equal(JSON.stringify(data.extra),before);
  const tub=fixtures.find(t=>t.o==='tub'),model=M.build({type:'blank',ground:'none',extra:[tub]});
  assert.ok(model.parts.some(p=>p.t==='bar'));assert.ok(model.parts.some(p=>p.t==='cyl'));
 }
 inspect(S);
 const {objectPresentation}=await import('../styles/objects.mjs'),P=objectPresentation();P.sync(S,parse(text));
 const row=P.rows.find(r=>r.kind==='bidet'&&P.canReplace(r));assert.ok(row,'bidet can be edited from Styles');await P.replace(row,null,0,'basin');assert.equal(P.replacement(row).type,'basin');
 // The Foreman operates on a private DXF copy; after moving/re-layering,
 // reread again rather than assuming its classification survived the export.
 const L=O.level2D(parse(text)),C=O.correct(L),r=X.edit(text,L,{L:C.L,...O.changes(L,C.L)},{layers:true});
 assert.ok(r.dxf.includes('GRIFERIA'));
 const after=E.read(parse(r.dxf));inspect(after);P.sync(after,parse(r.dxf),{moves:r.done.filter(m=>m.from&&m.to)});const remembered=P.rows.find(q=>P.replacement(q)?.type==='basin');assert.ok(remembered,'manual presentation replacement survives Foreman');assert.equal(P.derive(after).raised.things.filter(t=>t.o==='bidet').length,0);assert.equal(after.raised.things.filter(t=>t.o==='bidet').length,1,'source remains unchanged by replacement');
 const L2=O.level2D(parse(r.dxf)),C2=O.correct(L2),r2=X.edit(r.dxf,L2,{L:C2.L,...O.changes(L2,C2.L)},{layers:true});inspect(E.read(parse(r2.dxf)));
});
test('stock bathroom fixtures retain wet fixture classes, kitchen stays kitchen',async()=>{
 const [E,I,O,X,N]=await modules;
 for(const id of [...Array.from({length:17},(_,i)=>'amb-bano-'+String(i+1).padStart(2,'0')),...Array.from({length:8},(_,i)=>'amb-bano-vista-'+String(i+1).padStart(2,'0'))]){
  const S=E.read(parse(raw(id,N))),room=S.rooms.find(r=>/bath|baño/i.test(r.name.en+' '+r.name.es));assert.ok(room,id);
  if(id==='amb-bano-06'){assert.equal(has(S,'washer'),1);assert.equal(has(S,'chair'),0);assert.equal(has(S,'basin'),1)}
  assert.ok(!S.raised.things.filter(t=>room.spans.some(b=>t.x>=b.x0-.03&&t.x<=b.x1+.03&&t.y>=b.y0-.03&&t.y<=b.y1+.03)).some(t=>invalid.test(t.o)),id);
 }
 const D=E.read(parse(raw('amb-bano-17',N)));assert.ok(D.raised.pending.some(q=>q.k==='bathFixture'),'uncertain fixture flagged rather than inventing a sofa');
 const K=E.read(parse(raw('amb-cocina-09',N)));assert.ok(has(K,'kitchen')>0);assert.ok(has(K,'fridge')>0);
});
