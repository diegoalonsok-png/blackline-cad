'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),B=require('../cad-bim.js');
const space=(w,h)=>({id:1,type:'rect',a:{x:0,y:0},b:{x:w,y:h},bim:{class:'Space',name:'Local',level:'PB'}});
test('live schedule follows geometry changes and deletion without mutating the model',()=>{
 const st={entities:[space(4,5)]},before=JSON.stringify(st);const rows=()=>B.inventory(st,1000);
 assert.equal(B.liveSchedule(rows(),'spaces').data[0].areaM2,20);assert.equal(JSON.stringify(st),before);
 st.entities[0].b.x=6;assert.equal(B.liveSchedule(rows(),'spaces').data[0].areaM2,30);
 st.entities=[];assert.equal(B.liveSchedule(rows(),'spaces').data.length,0);
});
test('level filters and unknown quantities remain explicit',()=>{
 const rows=B.inventory({entities:[space(4,5),{id:2,type:'line',bim:{class:'Space',name:'Unknown',level:'PA'}}]},1000);
 const m=B.liveSchedule(rows,'spaces','PA');assert.equal(m.data.length,1);assert.equal(m.data[0].areaM2,null);assert.equal(m.data[0].volumeM3,null);
 assert.throws(()=>B.liveSchedule(rows,'__proto__'));
});
test('walls with unverified guides cannot acquire invented gross quantities',()=>{
 const m=B.liveSchedule([{class:'Wall',quality:'metadata',level:'PB',lengthM:12,grossAreaM2:36,grossVolumeM3:7}], 'walls');
 assert.equal(m.data[0].lengthM,null);assert.equal(m.data[0].grossVolumeM3,null);
});
test('opening and material schedules share canonical projections and CSV columns',()=>{
 const rows=[{class:'Door',level:'PB',code:'D1',name:'Door',material:'Wood',widthM:.9,openingHeightM:2.1,entityIds:[1]}];
 for(const k of ['openings','materials']){const m=B.liveSchedule(rows,k,'PB');assert.equal(m.data.length,1);assert.ok(B.scheduleCSV(m.data,m.fields.map(f=>f[0])).includes('Wood')||k==='openings');}
});
