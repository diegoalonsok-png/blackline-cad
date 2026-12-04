'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const B=require('../cad-bim.js');
test('BIM CSV blanks nonfinite quantities and preserves genuine signed numbers',()=>{
 const rows=[{name:'\ntext',qty:Infinity},{name:'\uFEFF=1+1',qty:NaN},{name:'\ttext',qty:-2.5},{name:'Muro "A"',qty:1.12345678}];
 const out=B.scheduleCSV(rows,['name','qty']);
 assert.ok(out.includes("\"'\ntext\",\"\""));assert.ok(out.includes("\"'\uFEFF=1+1\",\"\""));
 assert.ok(out.includes("\"'\ttext\",\"-2.5\""));assert.ok(out.includes('"Muro ""A""","1.123457"'));
 assert.doesNotMatch(out,/Infinity|NaN/);
});
test('inventory and schedule share consistent CSV handling',()=>{
 const row={id:1,class:'Wall',name:'\rtext',grossAreaM2:Infinity};
 const s=B.csv([row]);assert.ok(s.includes("\"'\rtext\""));assert.doesNotMatch(s,/Infinity/);
});
test('BIM aggregate marks overflow and does not resume a false total',()=>{
 const rows=[1e308,1e308,2].map(grossAreaM2=>({level:'PB',class:'Wall',material:'Brick',grossAreaM2}));
 const s=B.summarize(rows)[0];
 assert.equal(s.totals.grossAreaM2,null);assert.equal(s.overflow.grossAreaM2,true);assert.equal(s.measured.grossAreaM2,3);
 assert.equal(s.unmeasured.lengthM,3);
});

test('BIM summary CSV distinguishes overflow from unmeasured and valid zero',()=>{
 const rows=[1e308,1e308,2].map(grossAreaM2=>({level:'PB',class:'Wall',material:'Brick',grossAreaM2,lengthM:0}));
 const [header,line]=B.summaryCSV(rows).split('\r\n');
 const fields=header.split(','),values=line.split(',').map(v=>JSON.parse(v));
 const cell=k=>values[fields.indexOf(k)];
 assert.equal(cell('grossAreaM2'),'');
 assert.equal(cell('grossAreaM2Measured'),'3');
 assert.equal(cell('grossAreaM2Overflow'),'1');
 assert.equal(cell('perimeterM'),'');
 assert.equal(cell('perimeterMUnmeasured'),'3');
 assert.equal(cell('perimeterMOverflow'),'0');
 assert.equal(cell('lengthM'),'0');
 assert.equal(cell('lengthMOverflow'),'0');
});
test('CSV neutralizes leading controls even after whitespace or BOM',()=>{
 const out=B.scheduleCSV([{name:' \ttext'},{name:'\uFEFF\ntext'},{name:'  harmless'}],['name']);
 assert.ok(out.includes("\"' \ttext\""));
 assert.ok(out.includes("\"'\uFEFF\ntext\""));
 assert.ok(out.includes('"  harmless"'));
});
