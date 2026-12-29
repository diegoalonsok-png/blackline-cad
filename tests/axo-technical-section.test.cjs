'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
test('AXO technical views use physical view depth, preserve direction and distinguish only assigned visual materials',async()=>{
 const {technicalDepth,depthInk,cutMaterial,cutMaterialArt}=await import('../axo/technical-section.mjs');
 const bounds={min:[-5,-7,0],max:[5,7,3]};
 for(const [az,normal,front,span] of [[0,[0,-1,0],7,14],[90,[1,0,0],5,10],[180,[0,1,0],7,14],[270,[-1,0,0],5,10]]){
  const z=technicalDepth({az,el:0,id:'front'},bounds);assert.deepEqual(z.normal,normal);assert.equal(z.front,front);assert.equal(z.span,span);
 }
 const cut=technicalDepth({id:'long',az:0,el:0,side:[0,-1,0,0],hierarchy:false},bounds);
 assert.equal(cut.front,0);assert.equal(cut.span,7);assert.equal(cut.hierarchy,false);
 assert.equal(technicalDepth({id:'axon',az:35,el:30},bounds),null);
 assert.equal(depthInk(0,7),1);assert.ok(depthInk(3,7)>depthInk(6,7));assert.equal(depthInk(14,7),.56);
 assert.equal(cutMaterial({k:'roof'}),'neutral');assert.equal(cutMaterial({k:'slab',c:1}),'neutral');
 assert.equal(cutMaterial({m:'concrete'}),'concrete');assert.equal(cutMaterial({m:'brick'}),'masonry');assert.equal(cutMaterial({m:'wood'}),'wood');assert.equal(cutMaterial({m:'insulation'}),'insulation');
 const groups=Object.fromEntries(['neutral','masonry','concrete','wood','insulation'].map(k=>[k,['M0 0L1 0L1 1Z']]));
 const art=cutMaterialArt(groups,'detailA',n=>+n.toFixed(2),1,true),off=cutMaterialArt(groups,'detailA',n=>+n.toFixed(2),1,false);
 assert.equal((art.match(/<pattern /g)||[]).length,4);assert.doesNotMatch(art,/id="detailA-neutral"/);assert.equal((art.match(/data-cut-material=/g)||[]).length,5);assert.equal((off.match(/<pattern /g)||[]).length,0);
 assert.match(art,/stroke-width="0.8"/);
 assert.equal((art.match(/M0 0L1 0L1 1Z/g)||[]).length,14);assert.equal((off.match(/M0 0L1 0L1 1Z/g)||[]).length,10);
});
