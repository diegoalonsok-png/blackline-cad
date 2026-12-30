'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
test('native hob geometry is distinct, bounded, source anchored and absent when requested',async()=>{
 const {Kit,FURN,RICH,faces,solids}=await import('../axo/model.mjs');
 const {cleanPiece,place}=await import('../axo/pieces.mjs');
 for(const type of ['ceramic','gas']){
  for(const [w,d,hob] of [[3,.63,.7],[.58,.35,.04],[2,.7,.75]]){
   const k=new Kit();FURN.kitchen(k,{w,d,hob,sink:'none',upper:false,hobType:type});
   const q=k.parts.filter(p=>p.hobVisual);assert(q.length>10&&q.length<=40);
   assert.equal(q.filter(p=>p.hobVisual==='deck').length,1);assert.equal(q[0].x,hob);
   assert.equal(q.filter(p=>p.hobVisual===(type==='gas'?'burner-cap':'outer-mark')).length,4);
   assert.equal(q.filter(p=>p.hobVisual===(type==='gas'?'knob':'control-mark')).length,4);
   assert.equal(q.filter(p=>p.hobVisual==='grate').length,type==='gas'?16:0);
   assert.equal(q.filter(p=>p.hobGraphic).length,type==='gas'?0:10);assert(q.filter(p=>p.hobGraphic).every(p=>p.t==='mesh'));
   for(const part of solids(q))faces(part,vs=>{for(const v of vs){assert(v.every(Number.isFinite));assert(Math.abs(v[0])<=w/2+1e-8);assert(Math.abs(v[1])<=d/2+1e-8);assert(v[2]>=.9-1e-8)}});
  }
 }
 const e=cleanPiece({o:'kitchen',x:2,y:3,r:90,p:{w:3,d:.63,hob:.7,sink:-.7,hobType:'gas',upper:false}});const k=new Kit();place(k,e);const deck=k.parts.find(p=>p.hobVisual==='deck');
 assert.equal(e.p.hob,.7);assert.equal(e.p.sink,-.7);assert.equal(e.p.hobType,'gas');assert(Math.abs(deck.x-2)<1e-8);assert(Math.abs(deck.y-3.7)<1e-8);
 assert.equal(cleanPiece({o:'kitchen',p:{hobType:'bogus'}}).p.hobType,'ceramic');
 const empty=new Kit();FURN.kitchen(empty,{w:3,sink:'none',hob:'none'});assert(!empty.parts.some(p=>p.hobVisual));
 const rich=new Kit();RICH.on=true;try{FURN.kitchen(rich,{w:3,hobType:'ceramic'})}finally{RICH.on=false}assert(rich.parts.some(p=>p.hobVisual==='outer-mark'));
});
