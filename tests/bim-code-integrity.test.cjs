'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const B=require('../cad-bim.js');
const row=(id,cls,code,level='L1',w=1,h=2,material='Wood')=>({id,entityIds:[id],class:cls,code,level,material,widthM:w,openingHeightM:h,footprintM2:20,heightM:3});
const ids=(rows,issue)=>B.validationReport(rows).items.filter(i=>i.issue===issue).map(i=>i.id);
test('opening code collision across levels and case, but compatible types are reusable',()=>{
 const rows=[row(1,'Door','P01'),row(2,'Door',' p01 ','L2',1.2),row(3,'Door','P02'),row(4,'Door','P02','L2',1.0005),row(5,'Window','P03'),row(6,'Door','P03')];
 assert.deepEqual(ids(rows,'conflicting-opening-type-code'),[1,2,5,6]);
});
test('missing dimensions do not invent conflicts; known material disagreement does',()=>{
 const rows=[row(1,'Window','V1'),row(2,'Window','V1','L2',null),row(3,'Door','P1'),row(4,'Door','P1','L2',1,2,'Steel')];
 assert.deepEqual(ids(rows,'conflicting-opening-type-code'),[3,4]);
 assert.deepEqual(ids(rows,'missing-opening-width'),[2]);
});
test('space identifiers are unique within a level, read-only, and ignore blank codes or levels',()=>{
 const rows=[row(1,'Space','S1'),row(2,'Space','s1','l1'),row(3,'Space','S1','L2'),row(4,'Space',''),row(5,'Space',''),row(6,'Space','S1',''),row(7,'Space','S1','')];
 const before=JSON.stringify(rows);
 assert.deepEqual(ids(rows,'duplicate-space-code-on-level'),[1,2]);
 assert.equal(JSON.stringify(rows),before);
});
