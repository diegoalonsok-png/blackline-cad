'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
test('whole-dwelling explicit fields preserve unrelated finishes and reject invalid centers without mutation',async()=>{
 const M=await import('../axo/room-finish.mjs');const a={x:-2,y:0,area:10},b={x:2,y:0,area:10},invalid={x:5,y:5,area:10},at=(x,y)=>y===0?(x<0?a:b):null;
 const old=M.setRoomFinish([],a,0,at,{base:{on:true,h:.12,d:.02,profile:'stepped',material:'wood',color:'#c27a46'},floor:{on:true,material:'tile',color:'#123456'}}),copy=JSON.stringify(old);
 const targets=[a,b,invalid].map(room=>({room,z:0,at}));
 const out=M.applyRoomFinishScope(old,targets,{base:{on:true,h:.15},upper:{on:true,h:.08,d:.015}});
 assert.equal(out.count,2);assert.equal(out.records.length,2);assert.equal(JSON.stringify(old),copy);
 const A=M.finishFor(a,0,out.records,at),B=M.finishFor(b,0,out.records,at);
 assert.equal(A.base.color,'#c27a46');assert.equal(A.base.profile,'stepped');assert.equal(A.base.d,.02);assert.equal(A.floor.color,'#123456');assert.ok(A.floor.on&&!B.floor.on);
 for(const q of [A,B])assert.ok(q.base.on&&q.base.h===.15&&q.upper.on&&q.upper.h===.08);
 const off=M.applyRoomFinishScope(out.records,targets,{base:{on:false}});assert.ok(off.records.every(q=>!q.base.on&&q.upper.on));assert.equal(off.records.filter(q=>q.floor.on).length,1);assert.equal(M.applyRoomFinishScope(old,[{room:invalid,z:0,at}],{base:{on:true}}),null);
});
