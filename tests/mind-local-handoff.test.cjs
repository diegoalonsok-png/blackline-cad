'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const mod=import('../mind/local-handoff.mjs');
function mock(entries){const map=new Map(entries),del=[],seen=[],storage={async open(n){assert.equal(n,'blackline-paso');return {async match(key){seen.push(key);return map.has(key)?new Response(map.get(key)):undefined},async delete(key){del.push(key);return map.delete(key)}}},async delete(){throw Error('Do not delete shared cache')}};return {map,del,seen,storage}}
test('Mind reads two simultaneous addressed tokens without deleting the other',async()=>{
 const {receiveTransfer,parseTransfer,passKey}=await mod,a=parseTransfer('#plan=first123'),b=parseTransfer('#file=second456'),m=mock([[passKey(a.token),'first'],[passKey(b.token),'second']]);
 const x=await receiveTransfer(a,{storage:m.storage,accept:async r=>await r.text()==='first'});assert.equal(x.status,'accepted');assert.deepEqual(m.del,[passKey(a.token)]);assert.ok(m.map.has(passKey(b.token)));
 const y=await receiveTransfer(b,{storage:m.storage,accept:async (r,kind)=>kind==='file'&&await r.text()==='second'});assert.equal(y.status,'accepted');assert.deepEqual(m.del,[passKey(a.token),passKey(b.token)]);
 const c=mock([[passKey(a.token),'first'],[passKey(b.token),'second']]);await Promise.all([receiveTransfer(a,{storage:c.storage,accept:async r=>await r.text()==='first'}),receiveTransfer(b,{storage:c.storage,accept:async r=>await r.text()==='second'})]);assert.equal(c.map.size,0);assert.equal(c.del.length,2);
});
test('Mind polls late arrivals, expires boundedly, and preserves rejected/invalid tokens for safe retry',async()=>{
 const {receiveTransfer,parseTransfer,passKey}=await mod,a=parseTransfer('study=123456'),key=passKey(a.token),m=mock([]);let waits=0;
 assert.equal((await receiveTransfer(a,{storage:m.storage,attempts:3,delay:async()=>{if(++waits===2)m.map.set(key,'late')},accept:async r=>await r.text()==='late'})).status,'accepted');assert.equal(waits,2);
 assert.equal((await receiveTransfer(a,{storage:m.storage,attempts:3,delay:async()=>{},accept:async()=>true})).status,'expired');assert.equal(m.seen.filter(x=>x===key).length,6);
 m.map.set(key,'invalid');assert.equal((await receiveTransfer(a,{storage:m.storage,accept:async()=>{throw Error('parse')}})).status,'rejected');assert.equal(m.map.get(key),'invalid');
 assert.equal((await receiveTransfer(a,{storage:m.storage,accept:async()=>false})).status,'rejected');assert.equal(m.map.get(key),'invalid');
 assert.equal((await receiveTransfer(a,{storage:m.storage,accept:async()=>true})).status,'accepted');assert.ok(!m.map.has(key));
 for(const h of ['#plan=short','#plan=../../other','#file=too-long-too-long-too-long','study=bad%20id','untrusted=123456'])assert.equal(parseTransfer(h),null);
 assert.equal((await receiveTransfer({kind:'plan',token:'../abc'},{storage:{open(){throw Error('unexpected access')}},accept:async()=>true})).status,'invalid');
 assert.equal((await receiveTransfer(a,{storage:{async open(){throw Error('unavailable')}},accept:async()=>true})).status,'unavailable');
});
test('Mind plan ownership is exact and figure export fails closed without an attached plan',async()=>{
 const {ownedPlan,ownedDXF,sameOwner,requireDXF,needsOwnedPlan}=await mod;
 const a={id:'chat-a',dxf:'0\nA'},b={id:'chat-b',dxf:'0\nB'};
 assert.equal(ownedPlan(a,'chat-a'),a);assert.equal(ownedDXF(a,'chat-b'),null);assert.equal(ownedDXF(b,'chat-b'),'0\nB');assert.equal(ownedDXF(b,'chat-a'),null);assert.equal(ownedDXF({id:'chat-a',dxf:''},'chat-a'),null);assert.equal(sameOwner('chat-a',{id:'chat-b'}),false);
 assert.throws(()=>requireDXF(ownedDXF(a,'chat-b')),e=>e.why==='reattach');assert.equal(needsOwnedPlan([{code:'stock'},{code:'mine'}]),true);
 const {download}=await import('../mind/files-ui.mjs');let saved=false;
 for(const kind of ['docx','pdf','pptx'])await assert.rejects(download(kind,{plans:[{code:'mine'}]},{es:false,mine:ownedDXF(a,'chat-b'),save:()=>saved=true}),e=>e.why==='reattach');
 assert.equal(saved,false);
});
