'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../architecture/blackline-engine.js'),P=require('../architecture/plan-auditor.js');
test('detect shared wet core and isolated bathroom without prohibiting it',()=>{
 const r=P.auditDesign(A.run('casa de 150 m2 3 dormitorios 3 baños cocina living'));
 assert.equal(r.metrics.wetRooms,4);
 assert.equal(r.metrics.wetLinks.length,2);
 assert.equal(r.metrics.isolatedWetRooms,1);
 assert.equal(r.metrics.roomsWithDoor,8);
 assert.equal(r.metrics.roomsWithExteriorWindow,8);
});
test('tandem with private lateral suite and shared bathroom',()=>{
 const r=P.auditDesign(A.run('4 dormitorios de 3x4 en tandem y el ultimo con baño en suite al costado y las otras compartan un baño en esquina'));
 assert.equal(r.metrics.suites.length,1);assert.equal(r.metrics.tandem[0].length,4);
 assert.equal(r.issues.filter(i=>i.severity==='error').length,0);
});
test('detect hotel bedrooms without exterior windows',()=>{
 const r=P.auditDesign(A.run('4 habitaciones de 4x5 cada una con baño privado y pasillo de 1.5 m'));
 assert.equal(r.metrics.suites.length,4);assert.equal(r.metrics.roomsWithDoor,8);
 assert.equal(r.issues.filter(i=>i.code==='room-without-exterior-window').length,4);
});
test('sealed room triggers access error and window warning',()=>{
 const p=A.run('dormitorio 4x5');p.openings=[];
 const r=P.auditDesign(p);
 assert(r.issues.some(i=>i.code==='room-without-door'&&i.severity==='error'));
 assert(r.issues.some(i=>i.code==='room-without-exterior-window'));
});
test('interior glazing is not an exterior window',()=>{
 const p={units:'m',rooms:[{id:'a',kind:'bedroom',clearBounds:[0,0,3,4]},{id:'b',kind:'bedroom',clearBounds:[3.15,0,3,4]}],blocks:[],connections:[],walls:[{id:'w',a:[3.075,0],b:[3.075,4],thickness:.15}],openings:[{host:'w',kind:'framed-window',width:1,offset:2}]};
 const r=P.auditDesign(p);
 assert.equal(r.metrics.roomsWithExteriorWindow,0);
 assert.equal(r.issues.filter(i=>i.code==='room-without-exterior-window').length,2);
});
test('bath larger than bedroom is a design warning, not a hard ban',()=>{
 const p={units:'m',rooms:[{id:'bed',kind:'bedroom',clearBounds:[0,0,2.5,3]},{id:'bath',kind:'bathroom',clearBounds:[2.65,0,3,3]}],blocks:[],connections:[],walls:[],openings:[]};
 assert(P.auditDesign(p).issues.some(i=>i.code==='bath-larger-than-typical-bedroom'&&i.severity==='warning'));
});
