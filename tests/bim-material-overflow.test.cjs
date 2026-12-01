'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),B=require('../cad-bim.js'),E=require('../cad-bim-5d.js');
const wall=(v,material='Concrete')=>({class:'Wall',level:'PB',material,wallLayerStatus:'none',quality:'gross-guide',grossVolumeM3:v});
test('BIM materials invalidate overflowing group totals without leaking Infinity or recovering a false subtotal',()=>{
 const rows=[wall(1e308),wall(1e308),wall(2),wall(3,'Brick')],before=JSON.stringify(rows);
 const groups=B.scheduleMaterials(rows),bad=groups.find(x=>x.material==='Concrete'),good=groups.find(x=>x.material==='Brick');
 assert.equal(bad.quantity,null);assert.equal(bad.quantityOverflow,true);assert.equal(bad.count,3);assert.equal(bad.measured,3);
 assert.equal(good.quantity,3);assert.equal(good.quantityOverflow,undefined);assert.equal(JSON.stringify(rows),before);
 assert.ok(!B.scheduleCSV(groups,['material','quantity']).includes('Infinity'));
 const report=E.estimate(groups,Object.fromEntries(groups.map(g=>[E.key(g),2])));
 assert.equal(report.lines.find(x=>x.material==='Concrete').status,'overflow');
 assert.equal(report.lines.find(x=>x.material==='Concrete').subtotal,null);
 assert.equal(report.subtotal,6);assert.equal(report.incomplete,1);
});
test('5D rejects quantity flagged overflow even if a stale numeric total exists',()=>{
 const g={level:'PB',class:'Wall',material:'Concrete',basis:'gross-wall-volume',unit:'m3',part:'whole',quantity:5,quantityOverflow:true,unmeasured:0};
 const r=E.estimate([g],{[E.key(g)]:10});assert.equal(r.lines[0].status,'overflow');assert.equal(r.lines[0].subtotal,null);assert.equal(r.subtotal,0);
});
test('normal and partially measured BIM totals preserve previous semantics',()=>{
 const [g]=B.scheduleMaterials([wall(2),wall(3),wall(null)]);
 assert.equal(g.quantity,5);assert.equal(g.measured,2);assert.equal(g.unmeasured,1);assert.equal(E.estimate([g],{[E.key(g)]:2}).lines[0].status,'partial-quantity');
});
