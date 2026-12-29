'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),http=require('node:http');
const source=fs.readFileSync('cad3d-lab.js','utf8'),plain=x=>JSON.parse(JSON.stringify(x));
const extract=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert(i>=0&&j>i);return source.slice(i,j)};
const ctx=vm.createContext({console});
for(const code of [extract('function cad3dDecodeIFC(source){','async function cad3dImportMeshFile('),extract('function cad3dEncodeIFC(items,randomBytes){','function exportIFC('),extract('function cad3dBimCategory(r){','/* DXF 3D for visualisation'),extract('function cad3dIfcLabels(api,id,W){','async function cad3dImportIFCWeb(')])vm.runInContext(code,ctx);
const make=async()=>{
 const {build,toCAD}=await import('../axo/model.mjs'),{mepSourceGroups}=await import('../axo/mep-sheet.mjs');
 const spec={type:'blank',ground:'none',levels:[{n:'PB',z:0},{n:'PA',z:3.2}],extra:[
  {o:'water',x:0,y:0,z:0,f:0,p:{w:.05,z:.3},pts:[[0,0],[2,0]],l:'P-COLD',mt:'metal'},
  {o:'light',x:2,y:2,z:3.2,f:1,p:{w:.4,d:.2}},
  {o:'socket',x:4,y:4,z:0,f:0,p:{z:.4}},
  {o:'board',x:5,y:5,z:0,f:0,p:{w:.5,h:.7,z:1.1}},
  {o:'downpipe',x:1,y:1,z:0,f:0,p:{w:.11,h:3}},
  {o:'duct',x:1,y:3,z:0,f:0,p:{w:.35,z:2.4},pts:[[0,0],[0,2]]},
  {o:'water',x:0,y:2,z:0,f:0,p:{w:.05,z:.3},pts:[[0,0],[2,0],[2,2]]},
  {o:'water',x:5,y:2,z:0,p:{w:.05,z:.3}}, // default preview path, not actual supplied route
  {o:'wall',x:0,y:7,z:0,f:0,p:{w:5,h:2.8,t:.2}},...mepSourceGroups({segs:[[0,1,4,1,'AGUA_FRIA',1,'#123b73'],[0,2,4,2,'GAS',2,'#987300']],mepLabels:[{x:1,y:1,s:'AF-ORIGEN',layer:'AGUA_FRIA'}]})
 ]};const original=JSON.stringify(spec),m=build(spec),r=toCAD(m).records;assert.equal(JSON.stringify(spec),original);return r;
};
const world=r=>{const v=r.meshVertices,P=i=>[r.x+v[i]*r.w,r.y+v[i+1]*r.d,r.z+v[i+2]*r.h],out=[];for(let i=0;i<v.length;i+=9)out.push([P(i),P(i+3),P(i+6)]);return out};
const known=r=>r.ifcNativeProps?.NativeId?.startsWith('AXO:')&&r.ifcNativeProps.NativeType!=='mep-reference-2d';
const rng=()=>{let n=0;return ()=>{const b=new Uint8Array(16);b[14]=n>>8;b[15]=++n&255;return b}};
test('AXO native MEP source → actual CAD3D record → semantic IFC4 mesh export and roundtrip',async()=>{
 const r=await make(),typed=r.filter(known),k=Object.fromEntries(typed.map(p=>[p.ifcNativeProps.NativeType,p]));assert.equal(typed.length,6);
 assert.deepEqual(typed.map(p=>ctx.cad3dBimCategory(p)).sort(),['ductsegment','electricdistributionboard','lightfixture','outlet','pipesegment','pipesegment']);
 assert.ok(r.filter(p=>p.name==='Water pipe'&&p.ifcClass==='proxy').length>=2,'bent and default preview paths are not false pipe segments');
 assert.ok(r.some(p=>p.type==='wall'),'architecture remains editable');const reference=r.find(p=>p.ifcNativeProps?.NativeType==='mep-reference-2d');assert.ok(reference?.meshVertices.length&&reference.ifcClass==='proxy'&&ctx.cad3dIfcReferenceOnly(reference),'original DXF installation display geometry retained as reference rather than false IFC pipe');
 assert.deepEqual(k.light.bimLevel,{name:'PA',elevation:3.2});assert.equal(k.water.ifcMaterial,'steel');assert.equal(k.water.ifcNativeProps.Layer,'P-COLD');
 assert.equal(k.water.ifcNativeProps.ModeledDiameterM,'0.05');assert.equal(k.water.ifcNativeProps.ModeledLengthM,'2');assert.equal(k.board.ifcNativeProps.ModeledWidthM,'0.5');
 const objects=typed.map((p,i)=>({id:p.id,type:ctx.cad3dBimCategory(p),name:p.name,level:p.bimLevel,material:p.ifcMaterial,nativeProps:p.ifcNativeProps,ifcGuid:'0'+String(i+1).padStart(21,'0'),triangles:world(p)}));const out=ctx.cad3dEncodeIFC(objects,rng()),back=plain(ctx.cad3dDecodeIFC(out));
 assert.equal(back.length,6);assert.equal((out.match(/IFCPIPESEGMENT\(/g)||[]).length,2);assert.equal((out.match(/IFCDUCTSEGMENT\(/g)||[]).length,1);
 for(const p of objects){const q=back.find(o=>o.ifcGuid===p.ifcGuid);assert.ok(q);assert.equal(q.ifcClass,p.type);assert.deepEqual(q.level,p.level);assert.deepEqual(q.nativeProps,p.nativeProps);assert.equal(q.material,p.material);assert.equal(q.triangles.length,p.triangles.length);for(let i=0;i<q.triangles.length;i++)for(let j=0;j<3;j++)for(let h=0;h<3;h++)assert.ok(Math.abs(q.triangles[i][j][h]-p.triangles[i][j][h])<1e-8)}
 const second=ctx.cad3dEncodeIFC(back.map(o=>({...o,id:o.sourceId,type:o.ifcClass})),rng());assert.deepEqual(plain(ctx.cad3dDecodeIFC(second)).map(o=>o.ifcGuid),objects.map(o=>o.ifcGuid),'stable IFC GUID through save and reexport');
 assert.doesNotMatch(out,/IFCDISTRIBUTIONSYSTEM\(|NominalVoltage|NominalPressure|CurrentRating/);assert.equal(ctx.cad3dBimCategory({type:'polyline3d',ifcClass:'pipesegment',name:'P-COLD'}),'proxy');
});
test('Independent bundled Web-IFC reads actual IFC4 BIM products, geometry, elevations and source properties',async()=>{
 const r=await make(),typed=r.filter(known),others=typed.map((p,i)=>({id:p.id,guid:'0'+String(i+1).padStart(21,'0'),cls:p.ifcClass,name:p.name,level:p.bimLevel,material:p.ifcMaterial,native:p.ifcNativeProps}));typed.forEach((p,i)=>p.ifcGuid=others[i].guid);
 // Invoke the actual IFC export command, substituting only UI and already-collected world geometry
 // (the CAD3D bridge records supply exact triangle coordinates). Architecture remains native.
 const wall=r.find(p=>p.type==='wall');wall.bimLevel={name:'PB',elevation:0};let downloaded,status='';
 Object.assign(ctx,{T:{},records:r,visibleRecord:()=>true,window:{},crypto:require('node:crypto').webcrypto,archStyle:()=>null,layerForRecord:()=>({name:'0'}),cad3dIsCurtainWall:()=>false,cad3dCollectParts:()=>r.filter(p=>p.meshVertices).map(p=>({owner:p.id,opening:null,triangles:world(p),color:[150,170,190],opacity:1})),cad3dParametricSolid:()=>null,cad3dSpacesFromCAD2D:()=>[],cad3dBimGridAxes:()=>[],cad3dBimGrid:null,download:(name,content)=>{downloaded={name,content}},text:s=>{status=s}});
 vm.runInContext(extract('function exportIFC(){','function exportIFCMesh(){'),ctx);ctx.exportIFC();assert.equal(downloaded?.name,'CAD2D3D-BIM.ifc');assert.match(status,/referencias MEP 2D conservadas en CAD, no exportadas IFC/);assert.doesNotMatch(downloaded.content,/mep-reference-2d/);const out=downloaded;

 const W=vm.runInThisContext(fs.readFileSync('assets/vendor/web-ifc/web-ifc-api-iife.js','utf8')+'\nWebIFC');
 const wasm=fs.readFileSync('assets/vendor/web-ifc/web-ifc.wasm'),server=http.createServer((req,res)=>{res.setHeader('Content-Type','application/wasm');res.end(wasm)});
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));let api,id;try{
  api=new W.IfcAPI();api.SetWasmPath('http://127.0.0.1:'+server.address().port+'/',true);await api.Init();id=api.OpenModel(new TextEncoder().encode(out.content));assert.ok(id>=0);assert.equal(api.GetModelSchema(id),'IFC4');
  const labels=ctx.cad3dIfcLabels(api,id,W),found=new Map();api.StreamAllMeshes(id,m=>{let triangles=0;for(let i=0;i<m.geometries.size();i++){const g=api.GetGeometry(id,m.geometries.get(i).geometryExpressID);triangles+=g.GetIndexDataSize()/3;g.delete?.()}found.set(m.expressID,triangles)});
  for(const o of others){const type={pipesegment:W.IFCPIPESEGMENT,ductsegment:W.IFCDUCTSEGMENT,lightfixture:W.IFCLIGHTFIXTURE,outlet:W.IFCOUTLET,electricdistributionboard:W.IFCELECTRICDISTRIBUTIONBOARD}[o.cls],ids=api.GetLineIDsWithType(id,type);let element;for(let i=0;i<ids.size();i++)if(api.GetLine(id,ids.get(i)).GlobalId.value===o.guid)element=ids.get(i);assert.ok(element!==undefined,o.cls);assert.ok(found.get(element)>0,o.cls+' actual triangles');const l=plain(labels.get(element));assert.equal(l.ifcStorey,o.level.name);assert.deepEqual(l.bimLevel,o.level);assert.deepEqual(l.ifcNativeProps,{Layer:"0",...o.native});if(o.material)assert.equal(l.ifcMaterial,o.material)}
  assert.equal(api.GetLineIDsWithType(id,W.IFCWALL).size(),1);
  ctx.trianglesWorld=fn=>r.filter(p=>p.meshVertices).forEach(p=>world(p).forEach(t=>fn(t,p.id,{})));
  vm.runInContext(extract('function exportIFCMesh(){','// 3MF Core package'),ctx);ctx.exportIFCMesh();assert.equal(downloaded.name,'CAD2D3D-model.ifc');assert.match(status,/referencias MEP 2D conservadas en CAD, no exportadas IFC/);assert.doesNotMatch(downloaded.content,/mep-reference-2d/);assert.ok(plain(ctx.cad3dDecodeIFC(downloaded.content)).filter(q=>q.nativeProps?.NativeId?.startsWith('AXO:')).length===6);
  console.log('Web-IFC IFC4 products read, MEP geometry and source metadata / levels / material preserved:',others.length);
 }finally{if(id!==undefined)api.CloseModel(id);server.closeAllConnections();await new Promise(ok=>server.close(ok))}
});
