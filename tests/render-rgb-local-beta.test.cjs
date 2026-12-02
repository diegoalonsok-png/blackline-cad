'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const core=require('../assets/cad3d-rgb-finish-core.js');
const model=()=>({format:'blackline-rgb-finish-v1',cap:.18,layers:[[24,7,3,3],[24,24,3,3],[16,24,3,3],[3,16,1,1]].map(shape=>({shape,scale:.01,weights:Buffer.alloc(shape.reduce((a,b)=>a*b,1)).toString('base64'),bias:Array(shape[0]).fill(0)}))});
test('RGB beta preserves original resolution and alpha; identity model is exact',()=>{
 const p=new Uint8ClampedArray([10,30,60,255,90,120,200,123,200,120,60,255,30,60,90,255]);
 const d=core.infer(p,2,2,0,model());assert(d.every(x=>Math.abs(x)<1e-7));
 assert.deepEqual(core.applyDelta(p,2,2,d,2,2),p);
 const m=model();m.layers[3].bias[0]=1;
 const delta=core.infer(p,2,2,2,m);assert(Math.abs(delta[0]-.18*Math.tanh(1))<1e-6);
 const out=core.applyDelta(p,2,2,delta,2,2);
 assert(out[0]>p[0]);assert.equal(out[1],p[1]);assert.equal(out[7],123);
 assert.throws(()=>core.decode({...model(),cap:.9}),/incompatible/);
});
test('render panel imports explicitly selected local checkpoint and runs independent worker',()=>{
 const src=fs.readFileSync('cad3d-lab.js','utf8');
 assert(src.includes('data-sketch-torch-ai'));assert(src.includes('data-sketch-torch-import'));assert(src.includes('cad3d-rgb-finish-worker.js'));assert(src.includes('blackline-render-rgb-beta-v1'));
 const worker=fs.readFileSync('assets/cad3d-rgb-finish-worker.js','utf8');assert.doesNotMatch(worker,/fetch\s*\(|\/croquis\/render|Authorization/);
});
