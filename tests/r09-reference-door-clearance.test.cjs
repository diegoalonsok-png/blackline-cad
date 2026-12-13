'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const generate=require('../architecture/generate-reference-plans-r08.cjs'),lib=require('../assets/cad2d-arq-generators.js');
const specs=require('../architecture/reference-plans-r08-20261213.json'),root=path.join(__dirname,'../assets/plans-vectorized/v1');
const template=fs.readFileSync(path.join(root,'trace-20261212-03.dxf'),'utf8'),catalog=require('../assets/plans-vectorized/v1/index.json');
test('five R09 reference plans pass door, passage and sanitary envelope checks',()=>{for(const [i,s] of specs.entries()){const g=generate(s,template,lib),m=g.metrics,id='trace-20261213-0'+(i+1);assert.equal(m.doorUnresolved,0,id);assert.equal(m.hingedClear+m.slidingClear,m.doors,id);assert.deepEqual(m.passageWarnings,[],id);assert.deepEqual(m.fixtureClearanceWarnings,[],id);assert.equal(m.fixturesUnresolved,0,id);assert.equal(m.blockOverlapCandidates,0,id);assert.equal(fs.readFileSync(path.join(root,id+'.dxf'),'utf8'),g.dxf,id);assert.equal(fs.readFileSync(path.join(root,id+'.svg'),'utf8'),g.svg,id);assert.equal(catalog.find(x=>x.id===id).revision,9,id);}});
