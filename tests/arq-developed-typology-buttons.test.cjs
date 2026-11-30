'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('Residential typology controls support the uploaded DXF catalogue and combined area selection',()=>{
 const src=fs.readFileSync('cad-block-browser.js','utf8');
 const api=new Function(src.slice(src.indexOf('const RESIDENTIAL_TYPES='),src.indexOf('function strictRoomCategory('))+';return {arqTypology,isResidentialType,typologyMatch,ARQ_TYPOLOGIES,DEVELOPED_ARQ_TYPOLOGIES};')();
 for(const [query,key] of [['Casas con patio de 100 m²','casa-patio'],['Dúplex de 80 m²','duplex'],['Casas en L de 120 m²','casa-l'],['Apartamentos de 45 m²','apartamento'],['Casas lineales de 90 m²','casa-lineal'],['Sin clasificar de 60 m²','tipologia-pendiente']]){
  assert.equal(api.arqTypology(query),key);assert(api.isResidentialType(key));
 }
 assert(!api.isResidentialType('iglesia'));
 assert(api.typologyMatch({typology:'duplex',typologies:['duplex','casa-lineal']},'casa-lineal'));
 assert(!api.typologyMatch({typology:'duplex'},'casa-patio'));
 assert.ok(src.includes('ARQ_TYPOLOGIES.filter(([k])=>DEVELOPED_ARQ_TYPOLOGIES.has(k)).map'));
 const ix=JSON.parse(fs.readFileSync('assets/arq-tipologias/v1/index.json','utf8'));
 assert.ok(ix.some(x=>/patio/i.test(x.schemeName)));
 assert.ok(src.includes('data-web="area"'));assert.ok(src.includes('data-web="ref-type"'));
 const area=new Function(src.slice(src.indexOf('function houseAreaMatch('),src.indexOf('async function uploadedHousePreviews('))+';return {houseAreaMatch,houseAreaSort};')();
 assert(area.houseAreaMatch({area:93.9},100));assert(!area.houseAreaMatch({area:150},100));assert(!area.houseAreaMatch({area:null},100));
 assert.deepEqual([{area:null},{area:100},{area:45}].sort(area.houseAreaSort).map(x=>x.area),[45,100,null]);
});
