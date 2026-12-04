'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {benchmark,A,P,topology}=require('../research/arqassist-benchmark/run.cjs');
test('100 architectural briefs: geometry audit and actual worker protocol',async()=>{
 const dir=path.join(__dirname,'../architecture');let response;
 const self={postMessage:r=>{response=r}};
 const context=vm.createContext({self,console,importScripts:name=>{vm.runInContext(fs.readFileSync(path.join(dir,name.split('?')[0]),'utf8'),context,{filename:name});}});
 vm.runInContext(fs.readFileSync(path.join(dir,'solver-worker.js'),'utf8'),context);
 const report=benchmark(A,P,topology);assert.equal(report.metrics.total,100);
 let id=0,workerGenerated=0,workerMatches=0;
 for(const row of report.rows){
  response=null;await self.onmessage({data:{id:++id,text:row.q,semantic:false}});
  assert.equal(response?.id,id);
  if(response.plan){workerGenerated++;let direct;try{direct=A.run(row.q)}catch(e){assert.fail('Worker unexpectedly generated: '+row.q)}
   assert.equal(JSON.stringify(response.plan),JSON.stringify(direct),'worker differs: '+row.q);workerMatches++;
  }else{assert.equal(typeof response.error,'string');assert.equal(row.generated,false,'Worker rejected generated case: '+row.q);}
 }
 console.log('ARQ100_METRICS '+JSON.stringify({...report.metrics,workerGenerated,workerMatches}));
 console.log('ARQ100_FAMILIES '+JSON.stringify(report.families));
 for(const row of report.rows.filter(r=>!r.success))console.log('ARQ100_GAP '+JSON.stringify({id:row.id,q:row.q,issues:row.issues}));
 assert.ok(report.metrics.complete>=50,'regression below historical 50 complete cases');
 assert.equal(report.metrics.negativePassed,report.metrics.negativeTotal);
 assert.equal(workerGenerated,report.metrics.generated);
});
