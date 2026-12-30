'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
test('real stock window clipped above, preserved behind true section, source and aperture unchanged',async()=>{
 const root=path.resolve(__dirname,'..');globalThis.window=globalThis;vm.runInThisContext(fs.readFileSync(path.join(root,'cad-dxf-parser.js'),'utf8'));
 const [{read},{interiorModel,interiorSheet,overheadOpeningKind},{stockDXF}]=await Promise.all([import('../styles/engine.mjs'),import('../styles/interior.mjs'),import('../assets/stock-layers.mjs')]);
 assert.equal(overheadOpeningKind({k:'window'},{o:'wall'}),'window');assert.equal(overheadOpeningKind({k:'door'},{o:'wall'}),'door');assert.equal(overheadOpeningKind({stylesCurtain:true},{}),'curtain');assert.equal(overheadOpeningKind({k:'furniture'},{o:'wardrobe'}),'');
 const f='assets/ambientes/v1/amb-cocina-09.dxf',S=read(CAD2DDxfParser.parse(stockDXF(fs.readFileSync(path.join(root,f),'utf8'),'/'+f),{explodeInserts:true,tagBlocks:true})),m=interiorModel(S),i=m.extra.findIndex(e=>e.o==='window');
 assert(i>=0);const src=JSON.stringify(m.extra),room=m.rooms.findIndex(r=>r.whole),key=i+1;
 const variant=sill=>({...m,extra:m.extra.map((e,j)=>j===i?{...e,p:{...e.p,sill,h:.9}}:e)}),opts={perspectivePlan:true,room,cut:20,look:'intense-sun',shadows:true,clearGlass:true,sunlight:true,sunStrength:100,sunAltitude:28};
 const low=variant(.45),high=variant(1.30),lowBefore=JSON.stringify(low.extra),highBefore=JSON.stringify(high.extra);
 const L=interiorSheet(low,opts),H=interiorSheet(high,opts),mark=(svg,kind)=>[...svg.matchAll(new RegExp('data-'+kind+'-opening-kind="window" data-opening-owner="'+key+'" data-opening-z-max="([0-9.]+)"','g'))].map(q=>+q[1]);
 assert(mark(L.svg,'overhead').length>0,'low window retained');assert(mark(L.svg,'overhead').every(z=>z<=1.050001));assert.equal(mark(H.svg,'overhead').length,0,'above-cut sill leaves no floating frame');
 const caps=[...L.svg.matchAll(/data-overhead-opening-cap="[^"]+" data-opening-owner="[0-9]+" data-opening-z-max="([0-9.]+)"/g)].map(q=>+q[1]);assert(caps.length>0&&caps.every(z=>z===1.05));
 assert([0,1,2,3].some(side=>mark(interiorSheet(high,{...opts,side}).svg,'section').some(z=>z>1.05)),'intact high window behind section remains visible');
 assert.equal(JSON.stringify(m.extra),src);assert.equal(JSON.stringify(low.extra),lowBefore);assert.equal(JSON.stringify(high.extra),highBefore);assert.match(L.svg,/data-sun-aperture/);assert.doesNotMatch(L.svg,/NaN|Infinity|undefined/);
});
