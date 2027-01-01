'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),http=require('node:http');
const src=fs.readFileSync('cad3d-lab.js','utf8'),extract=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i);return src.slice(i,j)};
const fixture=()=>JSON.parse(fs.readFileSync('axo/examples/vivienda-pb-pa-mep.axo.json','utf8'));
test('AXO IFC handoff preserves world Z including negative slab, assigned declared storeys and native source MEP',async()=>{
 const {build,toCAD}=await import('../axo/model.mjs'),raw=fixture(),before=JSON.stringify(raw),m=build(raw),r=toCAD(m).records;assert.equal(JSON.stringify(raw),before);
 assert.equal(r.filter(o=>o.type==='wall').length,15);assert.equal(r.filter(o=>o.type==='slab').length,6);
 const wall=r.filter(o=>o.type==='wall');assert.deepEqual(wall.filter(o=>o.bimLevel.name==='PB').map(o=>o.z),Array(7).fill(0));assert.deepEqual(wall.filter(o=>o.bimLevel.name==='PA').map(o=>o.z),Array(8).fill(3.05));
 const slabs=r.filter(o=>o.type==='slab');assert.equal(slabs.find(o=>o.bimLevel.name==='PB').z,-.25);assert.equal(slabs.filter(o=>o.bimLevel.name==='PA'&&o.z===2.8).length,4);
 assert.deepEqual([...new Set(r.filter(o=>o.bimLevel).map(o=>o.bimLevel.name+'@'+o.bimLevel.elevation))].sort(),['PA@3.05','PB@0']);
 const known=r.filter(o=>o.ifcNativeProps?.NativeId?.startsWith('AXO:')&&o.ifcNativeProps.NativeType!=='mep-reference-2d'),mep=(k,l)=>known.filter(o=>o.ifcClass===k&&o.bimLevel?.name===l).length;
 // 55 de instalaciones y la escalera, que ahora viaja con sus medidas.
 assert.equal(known.length,56);assert.equal(new Set(known.map(o=>o.ifcNativeProps.NativeId)).size,56);
 for(const [k,pb,pa] of [['pipesegment',21,12],['lightfixture',5,5],['outlet',5,5],['electricdistributionboard',1,1]])assert.deepEqual([mep(k,'PB'),mep(k,'PA')],[pb,pa],k);
 const refs=r.filter(o=>o.ifcNativeProps?.NativeType==='mep-reference-2d');assert.equal(refs.length,2);assert.ok(refs.every(o=>!o.bimLevel),'2D display graphics remain references, not modelled storeys');
 const level=(r,o)=>r.filter(q=>q.type==='imported3d'&&q.ifcClass===o);assert.ok(level(r,'stair').every(o=>o.bimLevel?.name==='PB'));assert.equal(new Set(r.map(o=>o.id)).size,r.length);
 assert.equal(wall.flatMap(o=>o.openings).filter(o=>o.kind==='door').length,8);assert.equal(wall.flatMap(o=>o.openings).filter(o=>o.kind==='window').length,18);
});
test('Level mapper handles negative datum and explicit floor faces without synthesizing levels from graphics',async()=>{
 const {ifcStoreys,ifcStoreyAt,partStorey}=await import('../axo/ifc-levels.mjs');
 const l=ifcStoreys([{n:'PB',z:.2},{n:'PA',z:3.4}],[]);assert.equal(ifcStoreyAt(l,-.1).name,'PB');assert.equal(ifcStoreyAt(l,3.55).name,'PA');
 assert.equal(partStorey(l,{k:'slab',z:3.15,h:.25}).name,'PA');assert.equal(partStorey(l,{t:'wall',z:.2}).elevation,.2);
 assert.deepEqual(ifcStoreys([],[]),[]);assert.equal(ifcStoreyAt([],2),null);
 const one=ifcStoreys([],[{z:0},{z:3.2}]);assert.equal(one.length,2);assert.equal(one[1].elevation,3.2);
});
// Decode the semantic exporter alone independently from the browser renderer.
// UI roundtrip tests separately verify real collection of opening fill geometry.
test('Independent Web-IFC validates full AXO IFC4 classes, void/fill relations and storeys from CAD exporter',async()=>{
 const {build,toCAD}=await import('../axo/model.mjs'),r=toCAD(build(fixture())).records,ctx=vm.createContext({console});
 for(const s of [extract('function cad3dEncodeIFC(items,randomBytes){','function exportIFC('),extract('function cad3dBimCategory(r){','/* DXF 3D for visualisation'),extract('function cad3dIfcLabels(api,id,W){','async function cad3dImportIFCWeb('),extract('function exportIFC(){','function exportIFCMesh(){')])vm.runInContext(s,ctx);
 const world=r=>{const v=r.meshVertices,P=i=>[r.x+v[i]*r.w,r.y+v[i+1]*r.d,r.z+v[i+2]*r.h],out=[];for(let i=0;i<v.length;i+=9)out.push([P(i),P(i+3),P(i+6)]);return out};
 let result,status='';Object.assign(ctx,{T:{},records:r,visibleRecord:()=>true,window:{},crypto:require('node:crypto').webcrypto,archStyle:()=>null,layerForRecord:()=>({name:'0'}),cad3dIsCurtainWall:()=>false,cad3DOpeningConfig:o=>({operation:o.operation,leaves:o.leaves||1,hinge:o.hinge||'left'}),cad3dCollectParts:()=>r.filter(p=>p.meshVertices).map(p=>({owner:p.id,opening:null,triangles:world(p),color:[150,170,190],opacity:1})),cad3dParametricSolid:()=>null,cad3dSpacesFromCAD2D:()=>[],cad3dBimGridAxes:()=>[],cad3dBimGrid:null,download:(name,content)=>{result={name,content}},text:s=>{status=s}});
 ctx.exportIFC();assert.equal(result?.name,'CAD2D3D-BIM.ifc');assert.match(status,/2 referencias MEP 2D conservadas en CAD, no exportadas IFC/);assert.doesNotMatch(result.content,/mep-reference-2d/);
 const W=vm.runInThisContext(fs.readFileSync('assets/vendor/web-ifc/web-ifc-api-iife.js','utf8')+'\nWebIFC'),wasm=fs.readFileSync('assets/vendor/web-ifc/web-ifc.wasm'),server=http.createServer((req,res)=>{res.setHeader('Content-Type','application/wasm');res.end(wasm)});
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));let api,id;try{
  api=new W.IfcAPI();api.SetWasmPath('http://127.0.0.1:'+server.address().port+'/',true);await api.Init();id=api.OpenModel(new TextEncoder().encode(result.content));assert.ok(id>=0);assert.equal(api.GetModelSchema(id),'IFC4');
  const list=k=>{const v=api.GetLineIDsWithType(id,W[k]);return Array.from({length:v.size()},(_,i)=>v.get(i))};
  const counts={IFCWALL:15,IFCSLAB:6,IFCOPENINGELEMENT:26,IFCRELVOIDSELEMENT:26,IFCRELFILLSELEMENT:26,IFCDOOR:8,IFCWINDOW:18,IFCSTAIR:1,IFCPIPESEGMENT:33,IFCLIGHTFIXTURE:10,IFCOUTLET:10,IFCELECTRICDISTRIBUTIONBOARD:2};for(const [k,n] of Object.entries(counts))assert.equal(list(k).length,n,k);
  const levels=list('IFCBUILDINGSTOREY').map(i=>{const l=api.GetLine(id,i);return {name:l.Name.value,z:l.Elevation.value}}).sort((a,b)=>a.z-b.z);assert.deepEqual(levels,[{name:'PB',z:0},{name:'PA',z:3.05}]);
  const labels=ctx.cad3dIfcLabels(api,id,W);
  for(const [k,a,b] of [['IFCWALL',7,8],['IFCSLAB',1,5],['IFCDOOR',4,4],['IFCWINDOW',9,9],['IFCPIPESEGMENT',21,12],['IFCLIGHTFIXTURE',5,5],['IFCOUTLET',5,5],['IFCELECTRICDISTRIBUTIONBOARD',1,1]])assert.deepEqual([list(k).filter(i=>labels.get(i)?.ifcStorey==='PB').length,list(k).filter(i=>labels.get(i)?.ifcStorey==='PA').length],[a,b],k+' containment');
  const identifiers=['IFCWALL','IFCSLAB','IFCDOOR','IFCWINDOW','IFCPIPESEGMENT','IFCLIGHTFIXTURE','IFCOUTLET','IFCELECTRICDISTRIBUTIONBOARD'].flatMap(k=>list(k).map(i=>api.GetLine(id,i).GlobalId.value));assert.equal(new Set(identifiers).size,identifiers.length);
  const found=new Set();api.StreamAllMeshes(id,m=>{let triangles=0;for(let i=0;i<m.geometries.size();i++){const g=api.GetGeometry(id,m.geometries.get(i).geometryExpressID);triangles+=g.GetIndexDataSize()/3;g.delete?.()}if(triangles)found.add(m.expressID)});
  for(const k of ['IFCWALL','IFCSLAB','IFCSTAIRFLIGHT','IFCPIPESEGMENT','IFCLIGHTFIXTURE','IFCOUTLET','IFCELECTRICDISTRIBUTIONBOARD'])assert.ok(list(k).every(i=>found.has(i)),k+' geometry');
  const nativeIds=['IFCPIPESEGMENT','IFCLIGHTFIXTURE','IFCOUTLET','IFCELECTRICDISTRIBUTIONBOARD'].flatMap(k=>list(k).map(i=>labels.get(i)?.ifcNativeProps?.NativeId));assert.ok(nativeIds.every(i=>i?.startsWith('AXO:')));assert.equal(new Set(nativeIds).size,55);
  console.log('IFC4 complete-house audit',JSON.stringify({levels,counts,stairFlights:list('IFCSTAIRFLIGHT').length,rooms:list('IFCSPACE').length}));
  // A second IFC generated from the same geometry at a positive world datum.
  // Native local import must stay identical, while its retained world offset changes.
  api.CloseModel(id);id=undefined;
  const {readIFC}=await import('../axo/bim.mjs');
  const first=readIFC(api,W,new TextEncoder().encode(result.content));
  const raw=fixture(),rise=100,raised={...raw,levels:raw.levels.map(q=>({...q,z:q.z+rise})),extra:raw.extra.map(e=>({...e,z:(e.z||0)+rise}))};
  const shifted=toCAD(build(raised)).records;ctx.records=shifted;ctx.cad3dCollectParts=()=>shifted.filter(p=>p.meshVertices).map(p=>({owner:p.id,opening:null,triangles:world(p),color:[150,170,190],opacity:1}));
  ctx.exportIFC();const second=readIFC(api,W,new TextEncoder().encode(result.content));
  assert.deepEqual(first.sourceLevels,[{n:'PB',z:.25},{n:'PA',z:3.3}]);assert.deepEqual(second.sourceLevels,first.sourceLevels);
  assert.equal(first.ifcOrigin.offset[2],-.25);assert.equal(second.ifcOrigin.offset[2],99.75);
  assert.deepEqual(second.ifcOrigin.levels.map(q=>q.worldZ),[100,103.05]);
  assert.deepEqual(second.counts,first.counts);
  assert.ok(first.extra.filter(e=>e.ifcIdentity).length>140&&second.extra.filter(e=>e.ifcIdentity).length>140);

 }finally{if(id!==undefined)api.CloseModel(id);server.closeAllConnections();await new Promise(ok=>server.close(ok))}
});
