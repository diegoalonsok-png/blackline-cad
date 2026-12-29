'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=import('../mind/plan-vector-handoff.mjs');
function cache(){const map=new Map(),deleted=[],storage={async open(n){assert.equal(n,'blackline-vector-pass-v1');return {async match(k){const r=map.get(typeof k==='string'?k:new URL(k.url).pathname);return r?.clone()},async put(k,r){map.set(k,r.clone())},async delete(k){const p=typeof k==='string'?k:new URL(k.url).pathname;deleted.push(p);return map.delete(p)},async keys(){return [...map.keys()].map(k=>new Request('https://local.test'+k))}}},async delete(){throw Error('never clear cache')}};return {map,deleted,storage}}
const measurement=(estimated=false)=>{const metres=estimated?.75:8.6,pixels=100,k=metres/pixels;return {ok:true,primary:{kind:estimated?'door-estimate':'dimension',points:[[0,0],[pixels,0]],pixels,metres,metresPerPixel:k,estimated},secondary:null,k,reference:'primary',estimated,confirmedEstimate:estimated,rasterWidth:1200,rasterHeight:1579,pdfPage:null}};
const dxf='0\nSECTION\n2\nENTITIES\n0\nLINE\n0\nENDSEC\n0\nEOF\n';
const a='a'.repeat(32),b='b'.repeat(32),c='c'.repeat(32),d='d'.repeat(32),e='e'.repeat(32);
test('Mind vector source preserves original bytes and independent owners, each selected return has its own result token',async()=>{
 const x=await M,m=cache(),now=1000,jpg=new File([new Uint8Array([255,216,1,2,3,255,217])],'Casa.jpg',{type:'image/jpeg'}),pdf=new File(['%PDF exact source'],'Casa.pdf',{type:'application/pdf'}),png=new File([new Uint8Array([137,80,78,71])],'plan.png',{type:'image/png'});
 assert.ok(x.supportedSource(jpg)&&x.supportedSource(pdf)&&x.supportedSource(png));assert.equal(x.supportedSource(new File(['x'],'a.exe')),false);
 await x.putVectorSource(m.storage,jpg,'chat-a',{now,token:a});await x.putVectorSource(m.storage,pdf,'chat-b',{now:now+100,token:b});
 const ra=await x.readVectorSource(m.storage,a,now+200),rb=await x.readVectorSource(m.storage,b,now+200);assert.equal(ra.meta.chatId,'chat-a');assert.deepEqual(new Uint8Array(await ra.file.arrayBuffer()),new Uint8Array(await jpg.arrayBuffer()));assert.equal(await rb.file.text(),'%PDF exact source');
 const review=x.reviewRecord({selected:2,choices:[{index:2,metrics:{gate:true,precision:.95,recall:.91,contacts:3}}],passes:[1,2,3],reason:'gate'},true);
 const r1=await x.putVectorResult(m.storage,a,dxf,measurement(),review,{now:now+250,token:c});
 const r2=await x.putVectorResult(m.storage,a,dxf+'999\nchanged\n',measurement(true),x.reviewRecord(null,true),{now:now+300,token:d});
 const p1=await x.readVectorResult(m.storage,c,now+400),p2=await x.readVectorResult(m.storage,d,now+400);assert.equal(await p1.file.text(),dxf);assert.equal(await p2.file.text(),dxf+'999\nchanged\n');assert.equal(p1.meta.scale.estimated,false);assert.equal(p1.meta.review.status,'geometry-gate-passed');assert.equal(p1.meta.review.semantic,'pending');assert.equal(p2.meta.scale.estimated,true);assert.match(p2.file.name,/-estimated\.dxf$/);assert.equal(p2.meta.review.status,'not-run');
 assert.equal(x.resultChat(p1.meta,[{id:'chat-b'},{id:'chat-a'}]).id,'chat-a');assert.equal(x.resultChat(p1.meta,[{id:'chat-b'}]),null);assert.equal(x.resultChat(p1.meta,[{id:'chat-a'},{id:'chat-a'}]),null);assert.equal(await (await x.readVectorSource(m.storage,a,now+400)).file.arrayBuffer().then(b=>b.byteLength),jpg.size);
 assert.ok(await x.readVectorSource(m.storage,b,now+400));assert.equal(r1.sourceToken,a);assert.equal(r2.sourceToken,a);
});
test('vector transfer TTL clears only expired scoped entries; invalid calibration and unsupported input fail closed',async()=>{
 const x=await M,m=cache(),now=1000,src=new File(['x'],'source.jpg');
 await x.putVectorSource(m.storage,src,'chat-a',{now,token:a});await x.putVectorSource(m.storage,src,'chat-b',{now:now+1000,token:b});
 await assert.rejects(x.putVectorResult(m.storage,a,dxf,{...measurement(true),confirmedEstimate:false},x.reviewRecord(null,true),{now:now+1200,token:c}),/invalid-scale/);
 await assert.rejects(x.putVectorResult(m.storage,a,dxf,measurement(),{mode:'geometric-loop',status:'geometry-gate-passed',semantic:'pending',passes:1,selected:1,reason:'gate'},{now:now+1200,token:c}),/invalid-review/);
 const notPassed=x.reviewRecord({selected:1,choices:[{index:1,metrics:{gate:true}}],passes:[1,2,3],reason:'cancelled'},true);assert.equal(notPassed.status,'geometry-gate-not-passed');assert.equal(notPassed.semantic,'pending');
 await x.putVectorResult(m.storage,a,dxf,measurement(true),notPassed,{now:now+1200,token:c});const later=now+x.TTL_MS;
 assert.equal(await x.readVectorResult(m.storage,c,later),null);assert.equal(await x.readVectorSource(m.storage,a,later),null);assert.ok(await x.readVectorSource(m.storage,b,later));
 assert.equal(x.parseVectorHash('#mind-source='+a,'mind-source'),a);assert.equal(x.parseVectorHash('#mind-result='+a,'mind-source'),null);assert.equal(x.parseVectorHash('#mind-result=../foo','mind-result'),null);
 assert.equal(await x.readVectorResult(m.storage,e,later),null);await assert.rejects(x.putVectorResult(m.storage,a,dxf,measurement(),notPassed,{now:later,token:d}),/expired-source/);
 assert.ok(m.deleted.every(k=>k.includes(a)||k.includes(c)),'cleanup must not alter live other chat');
});
