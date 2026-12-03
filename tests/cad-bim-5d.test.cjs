'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),B=require('../cad-bim-5d.js');
const row={level:'PB',class:'Wall',material:'Brick',basis:'gross-layer-volume',unit:'m3',part:'layer',quantity:2.25,unmeasured:0};
test('unit rates are manual, missing prices and missing quantities remain distinct',()=>{
 const rows=[row,{...row,material:'Plaster',quantity:.75},{...row,class:'Slab',quantity:null,unmeasured:1}];const r=B.estimate(rows,{[B.key(row)]:100});
 assert.equal(r.subtotal,225);assert.equal(r.priced,1);assert.equal(r.incomplete,2);assert.deepEqual(r.lines.map(x=>x.status),['priced','unpriced','unmeasured']);assert.equal(r.lines[1].subtotal,null);
});
test('zero rates are explicit; negative, blank, nonfinite and overflowing estimates are not priced',()=>{
 assert.equal(B.rate('0'),0);assert.equal(B.rate(''),null);assert.equal(B.rate(-1),null);assert.equal(B.rate(Infinity),null);
 assert.equal(B.estimate([row],{[B.key(row)]:0}).lines[0].subtotal,0);
 const r=B.estimate([{...row,quantity:1e308}],{[B.key(row)]:1e15});assert.equal(r.lines[0].status,'overflow');assert.equal(r.incomplete,1);
});
test('measurement gaps and unspecified materials are visible and input is not mutated',()=>{
 const rows=[{...row,unmeasured:2},{...row,material:''}],before=JSON.stringify(rows),r=B.estimate(rows,Object.fromEntries(rows.map(x=>[B.key(x),10])));assert.equal(r.incomplete,2);assert.equal(r.lines[0].status,'partial-quantity');assert.equal(r.lines[1].status,'unspecified-material');assert.equal(JSON.stringify(rows),before);
});
test('cost module is only requested by BIM5D command, not the startup HTML',()=>{
 const cad=fs.readFileSync('cad-bim.js','utf8'),html=fs.readFileSync('index.html','utf8');assert.match(cad,/BIM5D:openCost/);assert.match(cad,/script\.src='cad-bim-5d\.js/);assert.ok(!html.includes('src="cad-bim-5d.js'));
});

test('duplicate estimate line keys share the same visible unit rate',()=>{const src=fs.readFileSync('cad-bim-5d.js','utf8');assert.match(src,/cell\.key===k&&cell\.input!==input\)cell\.input\.value=input\.value/);const rows=[row,{...row,quantity:1.75}];assert.deepEqual(B.estimate(rows,{[B.key(row)]:10}).lines.map(r=>r.subtotal),[22.5,17.5]);});
