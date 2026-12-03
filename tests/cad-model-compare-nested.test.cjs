const test=require('node:test'),assert=require('node:assert/strict');
require('../cad-model-compare.js');const {compare}=globalThis.CAD2DCompare;
const ref=(id,name,layer='0')=>({id,type:'blockRef',blockName:name,layer});
const line=(x,layer='0')=>({type:'line',a:{x:0,y:0},b:{x,y:0},layer});
const model=()=>({unit:'m',layers:[{id:'0',color:'white'},{id:'A',color:'red'}],entities:[ref(1,'outer'),ref(2,'unrelated')],blocks:{outer:{entities:[ref(10,'inner')]},inner:{entities:[line(1,'A')]},unrelated:{entities:[line(1)]}}});
test('nested block edits select all affected top-level references, not unrelated blocks',()=>{const before=model(),after=model();after.blocks.inner.entities[0].b.x=2;const snapshot=JSON.stringify(after);const r=compare(after,before);assert.deepEqual(r.changedBlocks,[{name:'inner',kind:'changed'}]);assert.deepEqual(r.affected,[1]);assert.equal(r.unchanged,2);assert.equal(JSON.stringify(after),snapshot);});
test('layer edits inside a nested block propagate to its outer reference',()=>{const before=model(),after=model();after.layers[1].color='blue';assert.deepEqual(compare(after,before).affected,[1]);});
test('nested references with a cycle terminate and base point and layer behavior are compared',()=>{const before=model(),after=model();for(const doc of [before,after])doc.blocks.inner.entities.push(ref(20,'outer'));after.blocks.inner.base={x:1,y:0};assert.deepEqual(compare(after,before).affected,[1]);after.blocks.inner.base=null;after.blocks.inner.libraryLayer0=true;assert.deepEqual(compare(after,before).affected,[1]);});
test('removed inner definition still marks current parent references',()=>{const before=model(),after=model();delete after.blocks.inner;assert.deepEqual(compare(after,before).affected,[1]);});
