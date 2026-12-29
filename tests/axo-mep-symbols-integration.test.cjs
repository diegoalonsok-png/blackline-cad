'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const load=Promise.all([import('../axo/mep-symbols.mjs'),import('../axo/pieces.mjs'),import('../axo/mep-sheet.mjs'),import('../axo/mep-quantities.mjs'),import('../axo/model.mjs'),import('../axo/plan.mjs'),import('../axo/colors.mjs')]);
const raw={type:'blank',p:{w:20,d:16},ink:'plugin',seed:7,ground:'none',levels:[{n:'PB',z:0},{n:'PA',z:3.2}],extra:[
 {o:'slab',p:{w:8,d:6,h:.2},x:0,y:0,z:-.2},{o:'wall',p:{w:8,h:2.7,t:.2},x:0,y:-3,z:0}
]};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
test('native AXO clean/build retains typed source, regenerates symbol lines from explicit metadata and excludes stale parts',async()=>{
 const [{mepSymbolGroup,mepSymbolGeometry},{cleanPiece},,,{build}]=await load;
 const group=mepSymbolGroup({kind:'tee',system:'cold',id:'symbol-1',diameterM:.05,otherDiameterM:.025,material:'PVC',source:'explicit-source',sourceRef:'AF-01'},{x:1,y:2,z:0,r:45});
 const g=cleanPiece({...group,parts:[{t:'bar',k:'line',a:[999,999,0],b:[1000,1000,0]}]});
 assert.equal(g.mepSymbol.id,'symbol-1');assert.equal(g.mepSymbol.sourceRef,'AF-01');assert.ok(g.parts.every(p=>p.mepRole==='symbol'&&Math.max(...p.a.map(Math.abs))<10));assert.equal(g.l,'MEP source');
 const m=build({...raw,extra:[...raw.extra,g]});const item=m.spec.extra.at(-1);assert.equal(item.mepSymbol.diameterM,.05);assert.equal(item.mepSymbol.otherDiameterM,.025);assert.equal(item.x,1);assert.equal(item.r,45);assert.ok(m.parts.filter(p=>p.own===3).every(p=>p.mepRole==='symbol'));
 const e=cleanPiece({...item,mepSymbol:{...item.mepSymbol,diameterM:.063}});const M=mepSymbolGeometry(e.mepSymbol,50);near(Math.abs(M.modelPaths[0].pts[0][1]-M.modelPaths[1].pts[0][1]),.063);
});
test('MEP plan overlay draws typed symbol exactly once per instance, scale toggles change representation, no fake section intersection or hidden-system symbol',async()=>{
 const [{mepSymbolGroup},{cleanPiece},{mepGeometry,overlaySVG,sectionMEP},,{build,solids,faces}]=await load;
 const v=mepSymbolGroup({kind:'tee',system:'cold',id:'tee1',diameterM:.05,otherDiameterM:.025,tag:'AF-1',rgb:'#123456'},{x:0,y:0,z:0});
 const src={o:'group',l:'MEP source',n:'Source',z:0,parts:[{t:'bar',k:'line',a:[-3,0,.006],b:[-1,0,.006],s:.012,c:2,lay:'AGUA_FRIA'}]};
 const model=build({...raw,extra:[...raw.extra,src,v]});
 const G=mepGeometry(model,model.spec,0,[0,3.2],{solids,faces});assert.equal(G.length,1);assert.equal(G.symbols.length,1);assert.equal(G.symbols[0].symbol.id,'tee1');
 const px=s=>s.map(q=>String(q*20)).join(' '),a=overlaySVG(G,['cold'],px,{}, {scale:100}),b=overlaySVG(G,['cold'],px,{}, {scale:50});
 assert.match(a,/data-mep-representation="symbolic"/);assert.match(b,/data-mep-representation="explicit-width-outline"/);assert.equal((b.match(/data-mep-symbol="/g)||[]).length,1);assert.equal((b.match(/AF-1 · Ø 50 mm \/ Ø 25 mm/g)||[]).length,1);assert.match(b,/text-anchor="middle"/);assert.equal((b.match(/<tspan /g)||[]).length,2);assert.match(b,/#123456/);
 assert.equal(overlaySVG(G,['hot'],px,{}, {scale:50}),'');assert.equal(mepGeometry(model,model.spec,3.2,[0,3.2],{solids,faces}).symbols.length,0);
 assert.equal(sectionMEP(model,model.spec,[0,1,0,0],{solids,loops:()=>[]}).length,0);
});
test('MEP quantities count typed fitting instances only once and keep explicit manual graphic run separate from traces',async()=>{
 const [{mepSymbolGroup},,,{mepQuantities},{build}]=await load;
 const tee=mepSymbolGroup({kind:'tee',system:'cold',id:'t1',diameterM:.05,otherDiameterM:.025},{x:0,y:0,z:0});
 const repeat={...tee,rep:{n:2,x:1,y:0,z:0,a:0}},duplicate={...tee,mepSymbol:{...tee.mepSymbol,id:'t2'}};
 const run=mepSymbolGroup({kind:'run',system:'cold',id:'r1',lengthM:4,diameterM:.03},{x:0,y:1,z:0});
 const src={o:'group',l:'MEP source',z:0,parts:[{t:'bar',k:'line',a:[0,1,.006],b:[3,1,.006],s:.012,c:2,lay:'AGUA_FRIA'}]};
 const model=build({...raw,extra:[...raw.extra,repeat,duplicate,run,src]});
 const Q=mepQuantities(model,{levels:[0,3.2]});assert.equal(Q.symbols.length,1);assert.equal(Q.symbols[0].kind,'tee');assert.equal(Q.symbols[0].count,2);assert.ok(Q.issues.some(q=>q.code==='coincident-symbol'));
 assert.equal(Q.rows.find(q=>q.source==='graphic-2d').projectedM,3);const R=Q.rows.find(q=>q.source==='explicit-graphic-run');assert.equal(R.projectedM,4);assert.equal(R.true3DM,null);assert.equal(Q.rows.filter(q=>q.source==='modeled-centerline').length,0);
});
test('full plan DXF adds unique native blocks for visible symbols and preserves exact architecture entities; hidden and 3D exports unchanged',async()=>{
 const [{mepSymbolGroup},,,,{build,shown,solids,faces},{toDXF},{layerOf}]=await load;
 await import('../cad-dxf-parser.js');const parser=globalThis.CAD2DDxfParser;
 const base=build(raw),a=mepSymbolGroup({kind:'tee',system:'cold',id:'A',diameterM:.05,otherDiameterM:.025},{x:1,y:1,z:0,r:45}),b=mepSymbolGroup({kind:'valve',system:'hot',id:'B',tag:'LL-01'},{x:2,y:1,z:0,r:0});
 const model=build({...raw,extra:[...raw.extra,{...a,rep:{n:2,x:1,y:0,z:0,a:0}},b],layers:['MEP source']});
 const opt={layerOf,solids,faces,names:{}};const d0=toDXF(base,'plan',opt),d1=toDXF(model,'plan',opt),Q=parser.parse(d1),P=parser.parse(d0);
 assert.equal(Q.diagnostics.output.blockDefinitions,2);assert.equal(Q.diagnostics.output.blockRefs,3);const refs=Q.entities.filter(e=>e.type==='blockRef');assert.equal(new Set(refs.map(e=>e.blockName)).size,2);
 assert.deepEqual(Q.entities.filter(e=>e.type!=='blockRef').map(e=>{const {id,...q}=e;return q}),P.entities.map(e=>{const {id,...q}=e;return q}));
 assert.equal(Q.warnings.length,0);
 const hidden=shown(build({...raw,extra:model.spec.extra,layers:['MEP source'],hide:['MEP source']}));assert.equal(toDXF(hidden,'plan',opt),d0);
 assert.equal(toDXF(model,'3d',opt),toDXF(base,'3d',opt),'Graphic-only symbols excluded from solid geometry');
});
