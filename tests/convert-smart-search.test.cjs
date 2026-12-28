'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('convert/app.js','utf8');
new vm.Script(src);
const api=new Function(src.slice(src.indexOf('function converterSearch('),src.indexOf('function supportedInput('))+';return {converterSearch,uniqueOutputName}')();
const list=[
{id:'dwg-dxf',c:'cad',es:'DWG a DXF',en:'DWG to DXF',out:'dxf',accept:'.dwg'},
{id:'dxf-dwg',c:'cad',es:'DXF a DWG',en:'DXF to DWG',out:'dwg',accept:'.dxf'},
{id:'pdf-docx',c:'doc',es:'PDF a DOCX',en:'PDF to DOCX',out:'docx',accept:'.pdf'},
{id:'merge-pdf',c:'pdf',es:'Unir PDF',en:'Merge PDF',out:'pdf',accept:'.pdf'}];
test('directional queries preserve source and target',()=>{
 assert.deepEqual(api.converterSearch(list,'convertir DWG a DXF').map(t=>t.id),['dwg-dxf']);
 assert.deepEqual(api.converterSearch(list,'PDF to Word').map(t=>t.id),['pdf-docx']);
 assert.deepEqual(api.converterSearch(list,'juntar PDF').map(t=>t.id),['merge-pdf']);
 assert.deepEqual(api.converterSearch(list,'DWG → DXF','pdf'),[]);
});
test('output names are distinct, case insensitive and safe',()=>{
 assert.equal(api.uniqueOutputName('A.pdf',[{name:'a.PDF'}]),'A (2).pdf');
 assert.equal(api.uniqueOutputName('../x.pdf',[]),'_x.pdf');
});

test('calibrated floor plan tool is discoverable for either output',()=>{const plan={id:'plan-vectorize',c:'cad',es:'Planta JPG PNG PDF a DXF DWG',en:'Floor plan JPG PNG PDF to DXF DWG',out:'dxf / dwg',accept:'.jpg,.jpeg,.png,.pdf'};assert.deepEqual(api.converterSearch([...list,plan],'PNG to DWG').map(t=>t.id),['plan-vectorize']);assert.deepEqual(api.converterSearch([...list,plan],'JPG a DXF').map(t=>t.id),['plan-vectorize']);});
