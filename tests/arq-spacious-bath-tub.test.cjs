'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync('cad-arq-pro.js','utf8'),lib=require('../assets/cad2d-arq-generators.js').library;
const check=new Function(src.slice(src.indexOf('function arqCheckSanitary('),src.indexOf('async function insertCataloguePlanById'))+';return arqCheckSanitary;')();
for(const id of ['T-3D-B-120a','T-3D-B-120b','T-3D-B-120c','T-3D-B-120d'])test(id+' spacious bathroom receives a native bathtub',()=>{
 const p=JSON.parse(fs.readFileSync('assets/arq-tipologias/v1/'+id+'.json','utf8')),r=check(p,lib);
 assert.deepEqual(r.issues,[]);assert.ok(r.moved.includes('replaced:san-ducha->san-banera'));
 assert.equal(r.plan.blocks.filter(b=>b.catalogId==='san-banera').length,2);
 assert.deepEqual(p.walls,r.plan.walls);assert.deepEqual(p.openings,r.plan.openings);
});
test('Compact 4.44 m² bathroom keeps its shower',()=>{const p=JSON.parse(fs.readFileSync('assets/arq-tipologias/v1/T-2D-055a.json','utf8')),r=check(p,lib);assert.ok(r.plan.blocks.some(b=>b.catalogId==='san-ducha'));});
