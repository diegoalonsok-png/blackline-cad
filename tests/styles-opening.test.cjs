const test=require('node:test'),assert=require('node:assert/strict');
test('opening recognizer main-thread fallback retains same source/parser/read options',async()=>{
 const {createRecognizer}=await import('../styles/opening-client.mjs');let seen,phases=[];
 const r=createRecognizer((p,layer,options)=>{seen=[p,layer,options];return {ok:true}},(t,opts)=>({t,opts}),{makeWorker(){throw Error('blocked worker')}});
 const out=await r.recognize('source',true,v=>phases.push(v));assert.deepEqual(phases,['parse','recognize']);assert.deepEqual(seen,[{t:'source',opts:{explodeInserts:true,tagBlocks:true}},null,{fullDrawing:true,rawDXF:'source'}]);assert.deepEqual(out.scene,{ok:true});assert.equal(out.stats.worker,false)
});
test('opening recognizer cancels stale jobs and only commits the last source',async()=>{
 const {createRecognizer}=await import('../styles/opening-client.mjs');const workers=[];
 const r=createRecognizer(()=>{throw Error('unexpected fallback')},()=>{}, {makeWorker(){const w={postMessage(d){this.input=d},terminate(){this.dead=true}};workers.push(w);return w}});
 const first=r.recognize('first',false);const rejected=assert.rejects(first,{name:'AbortError'});const second=r.recognize('second',true);await rejected;assert.equal(workers[0].dead,true);
 workers[0].onmessage({data:{id:workers[0].input.id,type:'result',scene:{wrong:true}}});
 workers[1].onmessage({data:{id:workers[1].input.id,type:'result',scene:{correct:true},parsed:{},stats:{worker:true,hit:false}}});
 assert.deepEqual((await second).scene,{correct:true})
});
