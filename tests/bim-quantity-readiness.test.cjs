const test=require('node:test'),assert=require('node:assert/strict');
const {quantityReadiness,scheduleCSV}=require('../cad-bim.js');
test('BIM quantity audit separates measured, incomplete and unsupported bases without modifying rows',()=>{
 const rows=[
 {id:'wall',class:'Wall',entityIds:[1,2],level:'PB',material:'Brick',quality:'gross-guide',lengthM:4,thicknessM:.2,heightM:3,grossAreaM2:12,grossVolumeM3:2.4},
 {id:'door',class:'Door',entityIds:[3],level:'PB',material:'Wood',widthM:.9,openingHeightM:null},
 {id:'space',class:'Space',level:'PB',netFootprintM2:12},
 {id:'column',class:'Column',level:'PB',material:'Concrete',footprintM2:.25,heightM:3,grossVolumeM3:Infinity},
 {id:'furniture',class:'Furniture',level:'PB',material:'Wood'}];
 const before=JSON.stringify(rows),out=quantityReadiness(rows);
 assert.deepEqual(out.map(x=>x.measurement),['measured','incomplete','measured','incomplete','not-assessed']);
 assert.equal(out[0].basis,'gross-guide');assert.equal(out[0].entityIds,'1;2');
 assert.match(out[1].issues,/missing-opening-height/);assert.match(out[3].issues,/missing-prismatic-volume/);
 assert.equal(JSON.stringify(rows),before);
});
test('BIM quantity audit never accepts invalid zero or negative sizes and CSV escapes spreadsheet formulas',()=>{
 const out=quantityReadiness([{id:'x',class:'Window',name:'=1+1',widthM:0,openingHeightM:-2}]);
 assert.equal(out[0].measurement,'incomplete');assert.match(out[0].issues,/missing-opening-width/);assert.match(out[0].issues,/missing-opening-height/);
 assert.match(scheduleCSV(out,['name','measurement']),/"'=1\+1","incomplete"/);
});
