const test=require('node:test'),assert=require('node:assert/strict');
require('../cad-model-compare.js');const {compare}=globalThis.CAD2DCompare;
const {solve}=require('../cad-constraints.js');
const p=(x,y)=>({x,y}),line=(id,a=p(0,0),b=p(4,0))=>({id,type:'line',a,b,layer:'walls'});
const doc=entities=>({unit:'m',entities,blocks:{},layers:[]});
test('comparison identifies the actual deleted overlapping entity regardless of order',()=>{
 const before=doc([line(1),line(2),line(3)]),after=doc([line(3),line(1)]),snapshot=JSON.stringify([before,after]);
 const r=compare(after,before);assert.deepEqual(r.removed,[2]);assert.deepEqual(r.added,[]);assert.equal(r.unchanged,2);assert.equal(JSON.stringify([before,after]),snapshot);
});
test('same-id geometry is reserved before newly numbered identical objects',()=>{
 const r=compare(doc([line(9),line(2),line(8)]),doc([line(2),line(1)]));
 assert.deepEqual(r.added,[8]);assert.deepEqual(r.removed,[]);assert.equal(r.unchanged,2);
});
test('singleton signature prefers the surviving ID even if another identical object appears first',()=>{
 const r=compare(doc([line(9),line(1)]),doc([line(1)]));assert.deepEqual(r.added,[9]);assert.equal(r.unchanged,1);
});
test('different IDs alone do not count as geometry changes',()=>{
 const r=compare(doc([line(9)]),doc([line(1)]));assert.equal(r.unchanged,1);assert.deepEqual(r.added,[]);assert.deepEqual(r.removed,[]);
});
test('changed coordinates remain a removed and added record',()=>{
 const r=compare(doc([line(1,p(0,0),p(5,0))]),doc([line(1)]));assert.deepEqual(r.added,[1]);assert.deepEqual(r.removed,[1]);assert.equal(r.unchanged,0);
});
test('coincidence rejects distinct representable anchors at large coordinates',()=>{
 const e=line(1,p(1e15,0),p(1e15+4,0)),a=line(2,p(1e15,0),p(1e15,1)),b=line(3,p(1e15+.125,0),p(1e15+.125,1));
 const rules=[{kind:'coincident',anchor:'a',ref:2,refPoint:'a'},{kind:'coincident',anchor:'a',ref:3,refPoint:'a'}];
 assert.equal(solve(e,rules,[a,b]).ok,false);assert.equal(solve(e,[rules[0],rules[0]],[a,b]).ok,true);
});
test('concentric rejects distinct centers at large coordinates',()=>{
 const circle=(id,x)=>({id,type:'circle',c:p(x,0),r:1});const e=circle(1,1e15);
 assert.equal(solve(e,[{kind:'concentric',ref:2},{kind:'concentric',ref:3}],[circle(2,1e15),circle(3,1e15+.125)]).ok,false);
});
test('radius and diameter must be finite positive numeric values',()=>{
 const e={id:1,type:'circle',c:p(0,0),r:2};
 for(const kind of ['radius','diameter'])for(const value of [null,undefined,'4',true,NaN,Infinity,0,-1])assert.equal(solve(e,[{kind,value}]).ok,false);
 assert.equal(solve(e,[{kind:'diameter',value:4}]).entity.r,2);
});
