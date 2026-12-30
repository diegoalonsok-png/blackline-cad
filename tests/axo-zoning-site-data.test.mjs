import test from 'node:test';import assert from 'node:assert/strict';
import {cleanZoning,declaredFAR,zoningTable,zoningIdentity} from '../axo/zoning-site-data.mjs';
import {drawingQuantities} from '../axo/architecture-display.mjs';
const en=(a,b)=>a,es=(a,b)=>b,F=drawingQuantities('ftin',false),m=drawingQuantities('m',true);
test('blank zoning schedule does not invent parcel, thresholds, setbacks, parking or counted FAR',()=>{
 const q=cleanZoning({}),T=zoningTable(q,{levels:[{covered:100}]},F,en),rows=new Map(T.rows.map(r=>[r[0],r.slice(1)]));
 assert.equal(q.on,false);assert.equal(declaredFAR(q),null);
 assert.deepEqual(rows.get('Lot area (ft²)'),['TBD','TBD','TBD']);assert.deepEqual(rows.get('Front setback (ft/in)'),['TBD','TBD','TBD']);assert.deepEqual(rows.get('Parking spaces'),['TBD','TBD','TBD']);assert.deepEqual(rows.get('Floor area ratio (FAR)'),['TBD','TBD','TBD']);assert.deepEqual(rows.get('Living area (declared) (ft²)'),['TBD','TBD','TBD']);
 assert.equal(rows.get('Total modeled covered area')[2],'1076.39 ft²');assert.equal(rows.get('Modeled floor 1')[2],'1076.39 ft²');
 assert(T.rows.some(r=>r[0].includes('not zoning area')));assert(T.rows.some(r=>r[0].includes('no code compliance')));
});
test('FAR requires explicit common units and a definition; manual required values are not certified',()=>{
 let q=cleanZoning({on:true,rows:{far:{required:'0.30 max'},lot:{existing:'5,000 ft²'}},farLot:5000,farCounted:1600,farUnits:'ft2'});assert.equal(declaredFAR(q),null);
 q=cleanZoning({...q,basis:'Only jurisdiction-counted GFA; user-entered',jurisdiction:'Sample jurisdiction',source:'User-entered reference',notes:'Not verified'});assert.equal(declaredFAR(q),.32);
 const T=zoningTable(q,{levels:[{covered:100},{covered:45}]},F,en),rows=new Map(T.rows.map(r=>[r[0],r.slice(1)]));
 assert.deepEqual(rows.get('Floor area ratio (FAR)'),['0.30 max','TBD','0.320 *']);assert.equal(rows.get('Total modeled covered area')[2],'1560.77 ft²');assert(T.rows.some(r=>r[0].includes('declared inputs only')));
 assert.equal(declaredFAR({...q,farLot:0}),null);assert.equal(declaredFAR({...q,farCounted:-1}),null);assert.equal(declaredFAR({...q,farCounted:0}),0);
 const metric=zoningTable(q,{levels:[{covered:100},{covered:45}]},m,es);assert(metric.rows.some(r=>r[0].includes('Total cubierto')&&r[3]==='145,00 m²'));
 const unknown=zoningTable(q,{levels:[{covered:100},{covered:undefined}]},m,es);assert(unknown.rows.some(r=>r[0].includes('Total cubierto')&&r[3]==='TBD'));
 assert.equal(zoningIdentity({type:'house',p:{w:15},accessGrade:{presentation:{region:'AR'}}},{a:1}),zoningIdentity({type:'house',p:{w:15},accessGrade:{presentation:{region:'US'}}},{a:1}));
});
