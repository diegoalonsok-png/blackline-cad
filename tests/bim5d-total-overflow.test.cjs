'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),B=require('../cad-bim-5d.js');
const row=(material,quantity)=>({level:'PB',class:'Wall',material,basis:'gross-wall-volume',unit:'m3',part:'whole',quantity,unmeasured:0});
test('finite line subtotals that overflow in aggregate never crash or display a fabricated total',()=>{
 const rows=[row('A',1e308),row('B',1e308),row('C',2)],before=JSON.stringify(rows);
 const r=B.estimate(rows,Object.fromEntries(rows.map(x=>[B.key(x),1])));
 assert.equal(r.totalOverflow,true);assert.equal(r.subtotal,null);assert.equal(r.priced,3);
 assert.deepEqual(r.lines.map(x=>x.subtotal),[1e308,1e308,2]);assert.equal(JSON.stringify(rows),before);
});
test('normal totals and explicit zero remain unchanged after overflow',()=>{
 const a=row('A',2),b=row('B',3);
 const r=B.estimate([a,b],{[B.key(a)]:10,[B.key(b)]:0});
 assert.equal(r.subtotal,20);assert.equal(r.totalOverflow,undefined);assert.equal(r.priced,2);
});
