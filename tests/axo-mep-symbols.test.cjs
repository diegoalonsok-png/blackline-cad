'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const load=import('../axo/mep-symbols.mjs');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
test('sanitary symbols are explicit, schematic at 1:100 and trace width only from entered diameter at 1:50',async()=>{
 const {mepSymbolGeometry,cleanMepSymbol,SYMBOLS}=await load;
 for(const kind of Object.keys(SYMBOLS)){const q={kind,system:'cold',...(kind==='run'?{lengthM:4}:{})};const a=mepSymbolGeometry(q,100);assert.ok(a.paths.length,kind);assert.equal(a.mode,'symbolic');assert.equal(a.label.length,0);assert.ok(a.modelPaths.every(p=>p.pts.every(q=>q.every(Number.isFinite))));assert.equal(mepSymbolGeometry(q,50).mode,'symbolic')}
 const e={kind:'elbow90',system:'cold',diameterM:.032,tag:'AF-01',source:'explicit-source',sourceRef:'sheet A'};
 const p=mepSymbolGeometry(e,100),q=mepSymbolGeometry(e,50);
 assert.equal(p.mode,'symbolic');assert.equal(p.paths.length,1);assert.equal(q.mode,'explicit-width-outline');assert.equal(q.paths.length,2);
 near(Math.abs(q.modelPaths[0].pts[0][1]-q.modelPaths[1].pts[0][1]),.032);
 assert.ok(q.notes.includes('fitting-arm-symbolic'));assert.equal(q.symbol.source,'explicit-source');
 assert.equal(cleanMepSymbol({kind:'elbow90',system:'electric'}),null);assert.equal(cleanMepSymbol({kind:'run',system:'cold'}),null);
});
test('elbows distinguish 45/90 degrees, tee and reducer require separately entered branch/end diameter',async()=>{
 const {mepSymbolGeometry}=await load;
 for(const [kind,expected] of [['elbow90',90],['elbow45',45]]){const q=mepSymbolGeometry({kind,system:'sewer',diameterM:.11},100);near(Math.atan2(q.ports[1][1],q.ports[1][0])*180/Math.PI,expected)}
 const input={kind:'tee',system:'cold',diameterM:.05};
 assert.equal(mepSymbolGeometry(input,50).mode,'symbolic');
 const tee=mepSymbolGeometry({...input,otherDiameterM:.025},50);assert.equal(tee.mode,'explicit-width-outline');assert.equal(tee.ports.length,3);
 near(Math.abs(tee.modelPaths[3].pts[1][0]-tee.modelPaths[4].pts[1][0]),.025);
 const reducer=mepSymbolGeometry({kind:'reducer',system:'cold',diameterM:.05,otherDiameterM:.025},50);
 near(Math.abs(reducer.modelPaths[0].pts[0][1]-reducer.modelPaths[1].pts[0][1]),.05);
 near(Math.abs(reducer.modelPaths[0].pts.at(-1)[1]-reducer.modelPaths[1].pts.at(-1)[1]),.025);
 const absent=mepSymbolGeometry({kind:'reducer',system:'cold',diameterM:.05},50);assert.equal(absent.mode,'symbolic');assert.match(absent.label.join(' '),/50 mm/);assert.ok(!absent.label.join(' ').includes('25 mm'));
});
test('no slope, tag, arm length, material, branch or manufacturer geometry is invented',async()=>{
 const {mepSymbolGeometry,cleanMepSymbol}=await load;
 const q=mepSymbolGeometry({kind:'inspection',system:'sewer',diameterM:.11,material:'PVC',slope:'i= 2%',tag:'CI-01'},50);
 assert.equal(q.mode,'symbolic');assert.deepEqual(q.label,['CI-01','Ø 110 mm','PVC','i= 2%']);assert.ok(q.notes.includes('diameter-label-only'));
 const el=mepSymbolGeometry({kind:'elbow90',system:'sewer',diameterM:.11,armM:.02},50);assert.equal(el.mode,'symbolic');assert.ok(el.notes.includes('measured-arm-too-short-for-contour-review'));
 const clean=cleanMepSymbol({kind:'valve',system:'cold',diameterM:'0.05',slope:'',source:'explicit-source'});assert.equal(clean.diameterM,undefined);assert.equal(clean.slope,undefined);assert.equal(clean.source,'user-entered');
});
test('measured run length exact across scales, main/branch weight distinction without inferred network',async()=>{
 const {mepSymbolGeometry}=await load;
 for(const scale of [100,50]){const q=mepSymbolGeometry({kind:'run',system:'hot',lengthM:6,diameterM:.025,role:'main'},scale);near(q.modelPorts[1][0]-q.modelPorts[0][0],6)}
 const a=mepSymbolGeometry({kind:'run',system:'hot',lengthM:6,role:'main'},100),b=mepSymbolGeometry({kind:'run',system:'hot',lengthM:6,role:'branch'},100);assert.ok(a.strokeMM>b.strokeMM);
});
test('AXO symbol group contains explicit typed source metadata, graphic-only local primitives and editable placement',async()=>{
 const {mepSymbolGroup,mepSymbolGeometry}=await load;const {SYSTEMS}=await import('../axo/mep-sheet.mjs');
 const input={kind:'tee',system:'hot',id:'fixture-1',diameterM:.03,otherDiameterM:.02,tag:'AC-1'};
 const a=mepSymbolGroup(input,{x:2,y:4,z:3.2,r:90});assert.equal(a.o,'group');assert.equal(a.x,2);assert.equal(a.y,4);assert.equal(a.z,3.2);assert.equal(a.r,90);assert.equal(a.mepSymbol.id,'fixture-1');assert.equal(a.mepSymbol.diameterM,.03);
 assert.ok(a.parts.length>0&&a.parts.every(p=>p.mepRole==='symbol'&&p.mepRepresentation==='symbolic'&&p.mepSymbolId==='fixture-1'&&p.mepRGB===SYSTEMS.hot.colour));
 assert.ok(a.parts.every(p=>p.a[2]===.006&&p.b[2]===.006));assert.ok(mepSymbolGeometry(a.mepSymbol,50).mode==='explicit-width-outline');
});
test('native DXF is one editable BLOCK + INSERT in metres, has source system layer, exact insertion/rotation, no guessed label',async()=>{
 const {mepSymbolDXF}=await load;await import('../cad-dxf-parser.js');
 const text=mepSymbolDXF({kind:'tee',system:'cold',tag:'AF-01',diameterM:.032,otherDiameterM:.02,material:'PVC'},{scale:50,x:1,y:2,r:45});
 assert.ok(text.includes('\\U+00D8'));const q=globalThis.CAD2DDxfParser.parse(text);
 assert.equal(q.unitCode,6);assert.equal(q.diagnostics.output.blockRefs,1);assert.equal(q.diagnostics.output.blockDefinitions,1);assert.equal(q.diagnostics.output.entities,1);assert.equal(q.warnings.length,0);
 assert.equal(q.entities[0].type,'blockRef');assert.deepEqual(q.entities[0].p,{x:1,y:2});assert.equal(q.entities[0].rotation,45);
 const block=Object.values(q.blocks)[0];assert.ok(block.entities.some(e=>e.type==='text'&&e.text.includes('Ø 32 mm')));assert.ok(block.entities.filter(e=>e.type==='line').length>=5);
 const unknown=mepSymbolDXF({kind:'valve',system:'cold'}, {scale:50});assert.ok(!unknown.includes('TEXT'));assert.equal(globalThis.CAD2DDxfParser.parse(unknown).diagnostics.output.blockRefs,1);
});
