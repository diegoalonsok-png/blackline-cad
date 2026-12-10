'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
global.self=globalThis;
require('../cad-dxf-parser.js');
const base=path.join(__dirname,'../assets/arq-room-cad/v1');
const rows=JSON.parse(fs.readFileSync(path.join(base,'index.json'))).items.filter(r=>typeof r.sheet==='string'&&r.sheet.length>0);
const catalogue=fs.readFileSync(path.join(__dirname,'../cad-block-browser.js'),'utf8');
const query=new Function(catalogue.slice(catalogue.indexOf(' function referenceSheetQuery('),catalogue.indexOf(' // Bloques DWG/DXF subidos'))+';return roomQuery')();

test('each source view occurs once, at its measured size, with a preview and native DXF components',()=>{
 const perSheet=[1,4,1,1,1,2,8,12,2,8,8,2,2,4];
 const plans=rows.filter(r=>r.drawingType==='floor-plan');
 assert.equal(new Set(rows.map(r=>r.id)).size,58);
 assert.deepEqual(perSheet.map((_,i)=>plans.filter(r=>Number(r.sheet.slice(0,2))===i+1).length),perSheet);
 assert.deepEqual(rows.filter(r=>r.drawingType==='elevation').map(r=>r.sheet),['03V','05V']);
 for(const row of rows){
  const file=path.join(base,'sheets',row.id);
  assert.match(fs.readFileSync(file+'.svg','utf8'),/<path d="/);
  const drawing=CAD2DDxfParser.parse(fs.readFileSync(file+'.dxf','utf8'));
  assert.equal(drawing.unitCode,6,row.id);
  assert.deepEqual(drawing.warnings,[],row.id);
  assert.equal(drawing.entities.length,row.entities,row.id);
  const refs=drawing.entities.filter(e=>e.type==='blockRef');
  assert.ok(refs.length&&refs.every(e=>drawing.blocks[e.blockName]?.entities.length),row.id);
  assert.ok(drawing.entities.some(e=>e.layer==='A-WALLS'),row.id);
  if(row.fixtures.wc)assert.ok(refs.some(e=>e.blockName.startsWith('BL_BATH_WC_')),row.id);
 }
 const first=plans.find(r=>r.sheet==='01A');assert.deepEqual([first.w,first.d],[1.95,1.2]);
 const d=CAD2DDxfParser.parse(fs.readFileSync(path.join(base,'sheets',first.id+'.dxf'),'utf8'));
 assert.ok(d.entities.some(e=>/^BL_BATH_DOOR_700_/.test(e.blockName)));
 assert.equal(first.fixtures.bidet,undefined);
});

test('room and sheet searches distinguish views, dimensions and CAD drawing commands',()=>{
 for(const input of ['baños DXF','plantas de baño de las láminas','bathroom sheets'])assert.ok(query(input)?.referenceSheets,input);
 assert.equal(query('baño 08H').sheet,'08H');
 assert.equal(query('bathroom sheet 2').sheet,'02');
 assert.equal(query('alzado de baño 03V').drawingType,'elevation');
 assert.deepEqual(query('buscar baño 1,95 x 1,20').dimensions,[1.95,1.2]);
 assert.equal(query('crear un baño de 2 x 3'),null);
 assert.equal(query('baño 4x3'),null);
 assert.equal(query('baños').category,'bathroom');
});

test('mixed catalogue keeps numbered bathroom sheets searchable by code and view',()=>{
 const allRows=JSON.parse(fs.readFileSync(path.join(base,'index.json'))).items;
 assert.ok(allRows.some(row=>row.sheet===true),'fixture must include non-reference sheets');
 const match=new Function('document','T',
  catalogue.slice(catalogue.indexOf(' function sheetDescriptor('),catalogue.indexOf(' async function showBathroomSheets('))+
  catalogue.slice(catalogue.indexOf(' function roomTermsMatch('),catalogue.indexOf(' async function localRoomPreviews('))+
  ';return matchingSheetRows')({baseURI:'https://example.test/'},(_en,es)=>es);
 assert.equal(match(allRows).length,58);
 const fixtures=[
  ['baño 08H','08H','bath-08h'],
  ['alzado de baño 03V','03V','bath-03v']
 ];
 for(const [input,sheet,id] of fixtures){
  const found=match(allRows,query(input));
  assert.deepEqual(found.map(row=>[row.sheet,path.basename(new URL(row.cadUrl).pathname)]),[[sheet,id+'.dxf']],input);
 }
 assert.equal(match(allRows,query('bathroom sheet 2')).length,4);
 const invalid=[{id:'bath-01a',sheet:''},{id:'bath-01a',sheet:1},{id:'bath-01a',sheet:true}];
 assert.deepEqual(match(invalid,query('baño 08H')),[]);
});
