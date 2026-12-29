'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const rows=JSON.parse(fs.readFileSync('assets/arq-reference-dxf/v1/index.json','utf8'));
const parse=new Function('performance',fs.readFileSync('cad-dxf-parser.js','utf8')+';return globalThis.CAD2DDxfParser.parse')({now:()=>0});
test('ten reference DXFs have corresponding vector previews, unique ids and honest scale status',()=>{
 assert.equal(rows.length,10);assert.equal(new Set(rows.map(x=>x.id)).size,10);
 for(const x of rows){assert.equal(x.area,null);assert.equal(x.area_basis,'unverified-image-scale');assert.ok(fs.existsSync(x.dxf));assert.ok(fs.readFileSync(x.preview,'utf8').startsWith('<svg '));assert.ok(x.typologies.length);}
});
test('reference DXFs import as CAD entities and retain individually editable door and fixture blocks',()=>{
 for(const x of rows){const d=parse(fs.readFileSync(x.dxf,'utf8'),{},{textHeight:.2});assert.ok(d.entities.length>=30,x.id);
 assert.ok(d.entities.some(e=>e.type==='line'||e.type==='polyline'),x.id);
 assert.ok(d.entities.some(e=>e.type==='blockRef'&&e.blockName==='DOOR_SWING'),x.id);
 assert.ok(d.entities.some(e=>e.type==='blockRef'&&e.blockName==='BL_BED'),x.id);
 assert.ok(d.entities.some(e=>e.type==='blockRef'&&e.blockName==='BL_WC'),x.id);
 }
});
test('gallery adds references to the editable house results and excludes them from verified area filters',()=>{
 const s=fs.readFileSync('cad-block-browser.js','utf8');assert.match(s,/async function referenceDxfHouses\(target,typ\)/);assert.match(s,/if\(target\)return \[\]/);assert.match(s,/reference\.concat\(\(await userCadIndex\(\)\)/);
});

test('incomplete references are held out of the public gallery without deleting source CAD',()=>{
 const s=fs.readFileSync('cad-block-browser.js','utf8');
 const gate=new Function(s.slice(s.indexOf(' function referenceDxfApproved'),s.indexOf(' async function referenceDxfHouses'))+';return referenceDxfApproved')();
 assert.ok(rows.every(x=>!gate(x)&&['needs-redraw','redrawn-awaiting-review'].includes(x.status)));
 const approved={status:'ready',review:{wallJoins:true,openingCompleteness:true,fixtureFidelity:true,sourceComparison:true,approved:true}};
 assert.equal(gate(approved),true);assert.equal(gate({...approved,review:{...approved.review,wallJoins:false}}),false);
 assert.match(s,/rows\.filter\(x=>referenceDxfApproved\(x\)/);
});

test('reference 09 redraw has closed wall contours and independent openings',()=>{const d=parse(fs.readFileSync(rows.find(x=>x.id==='ref-20261201-09').dxf,'utf8'),{},{textHeight:.2});assert.ok(d.entities.filter(e=>e.type==='polyline').every(e=>e.closed));assert.equal(d.entities.filter(e=>e.type==='blockRef'&&e.blockName==='DOOR_SWING').length,9);assert.equal(d.entities.filter(e=>e.type==='blockRef'&&e.blockName==='WINDOW').length,12);});
