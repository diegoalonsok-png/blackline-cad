const assert=require('node:assert/strict');
require('./reality-las.js');
const L=globalThis.BlacklineRealityLAS;
function fixture(minor=2,fmt=0){
 const head=minor===4?375:227,stride=fmt>=6?30:20,b=new ArrayBuffer(head+2*stride),d=new DataView(b);
 d.setUint32(0,0x4c415346);d.setUint8(24,1);d.setUint8(25,minor);d.setUint16(94,head,true);d.setUint32(96,head,true);d.setUint8(104,fmt);d.setUint16(105,stride,true);d.setUint32(107,fmt>=6?0:2,true);
 if(minor===4)d.setBigUint64(247,2n,true);
 for(let k=0;k<3;k++){d.setFloat64(131+8*k,.01,true);d.setFloat64(155+8*k,1000*(k+1),true);}
 for(let i=0;i<2;i++){const p=head+i*stride;d.setInt32(p,100+i*200,true);d.setInt32(p+4,-200,true);d.setInt32(p+8,300,true);d.setUint8(p+(fmt>=6?16:15),fmt>=6?2:34);}
 return b;
}
const a=L.parse(fixture()),b=L.parse(fixture(4,6));
assert.deepEqual(a.points,[[1001,1998,3003],[1003,1998,3003]]);
assert.equal(a.metadata.sourceClassCounts[2],2);
assert.equal(b.metadata.sourcePointCount,2);
assert.equal(b.metadata.sourceClassCounts[2],2);
assert.equal(a.metadata.crs,null);
const compressed=fixture();new DataView(compressed).setUint8(104,128);
assert.throws(()=>L.parse(compressed));
assert.throws(()=>L.parse(fixture().slice(0,-1)));
assert.throws(()=>L.parse(fixture(),1));
const scale=fixture();new DataView(scale).setFloat64(131,0,true);
assert.throws(()=>L.parse(scale));
const wrong=fixture();new DataView(wrong).setUint32(96,1,true);
assert.throws(()=>L.parse(wrong));
console.log('10 LAS assertions passed');
