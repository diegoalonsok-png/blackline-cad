'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),B=require('../cad-bim.js');
test('BIM workbook has five worksheets, measured quantities as numbers, unknown values as blank cells',()=>{
 const rows=[{id:'s1',class:'Space',level:'PB',name:'Living & comedor',footprintM2:20,heightM:3,perimeterM:18},{id:'s2',class:'Space',name:'=1+1'},{id:'w1',class:'Wall',lengthM:5,heightM:3,grossAreaM2:15},{id:'d1',class:'Door',entityIds:[1],code:'D01',widthM:.9,openingHeightM:2.1}];
 const before=JSON.stringify(rows),xml=B.quantityWorkbook(rows);
 for(const name of ['Notes','Spaces','Walls','Openings','Materials'])assert.ok(xml.includes('ss:Name="'+name+'"'));
 assert.equal((xml.match(/<Worksheet /g)||[]).length,5);
 assert.ok(xml.includes('Living &amp; comedor'));
 assert.ok(xml.includes('<Data ss:Type="Number">20</Data>'));
 assert.ok(xml.includes('<Data ss:Type="String">=1+1</Data>'));
 assert.ok(xml.includes('<Cell/>'));
 assert.ok(!xml.includes('ss:Formula'));
 assert.equal(JSON.stringify(rows),before);
});
test('empty workbook and nonfinite values do not corrupt numeric cells',()=>{
 assert.ok(B.quantityWorkbook([]).endsWith('</Workbook>'));
 const s=B.quantityWorkbook([{id:1,class:'Wall',lengthM:Infinity,grossAreaM2:NaN,name:'<wall>'}]);
 assert.ok(!s.includes('>Infinity<')&&!s.includes('>NaN<'));
 assert.ok(s.includes('&lt;wall&gt;'));
});
