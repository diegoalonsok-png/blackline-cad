'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const A=require('../architecture/blackline-engine.js');
const src=fs.readFileSync('cad-arq-pro.js','utf8');
const helpers=new Function(src.slice(src.indexOf('function arqSimpleHouseArea('),src.indexOf('function arqHouseDesignRequest('))+';return {arqSimpleHouseArea,arqSavedHouseRequest}')();
const audit=new Function(src.slice(src.indexOf('function arqAuditHouseTopology('),src.indexOf('function arqRequireHouseTopology('))+';return arqAuditHouseTopology')();
for(const [q,area] of [['crear una casa 75 mts 2',75],['crear una casa de 75 m²',75],['crear casa 50 m2',50],['crear vivienda 100 metros cuadrados',100],['crear casa 120 m2',120],['create a house of 75 square meters',75]]){
 test(q,()=>{const p=A.run(q);assert.equal(p.brief.request.target,area);assert(p.areaFit.withinTolerance);assert.equal(p.rooms.filter(r=>r.kind==='bedroom').length,2);assert.equal(p.rooms.filter(r=>r.kind==='bathroom').length,1);assert(p.walls.length&&p.openings.length&&p.blocks.length);assert.deepEqual(audit(p),[]);assert.equal(helpers.arqSimpleHouseArea(q),area);});
}
test('saved house command keeps the area and rejects additional unhandled constraints',()=>{
 assert.equal(helpers.arqSavedHouseRequest('usar bloque de casa 75 mts 2'),'Casas de 75 m²');
 assert.equal(helpers.arqSavedHouseRequest('insertar una casa de 75 m2 guardada'),'Casas de 75 m²');
 assert.equal(helpers.arqSimpleHouseArea('crear casa 75 m2 con 3 dormitorios'),null);
 assert.equal(helpers.arqSavedHouseRequest('usar bloque de casa 75 m2 con patio'),null);
 assert.equal(helpers.arqSimpleHouseArea('crear casa 900 m2'),null);
 assert.match(src,/arqOpenHouseGallery\(route.query\|\|raw\)/);
 assert.match(src,/requestedArea!==null&&plan.areaFit\?\.withinTolerance===false/);
});
