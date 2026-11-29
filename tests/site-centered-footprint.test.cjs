'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const site=require('../architecture/site-intelligence.js');
const rect=[[0,0],[20,0],[20,12],[0,12]];
const outline=[[0,0],[6,0],[6,4],[0,4]];
function distance(c,b){return Math.hypot(c.x+c.width/2-(b[0]+b[2])/2,c.y+c.depth/2-(b[1]+b[3])/2);}
for(const steps of [2,8,12,24,7]){
 test('exact centered rectangular footprint at steps='+steps,()=>{
  const r=site.findFootprints(rect,6,4,{steps,limit:1});
  assert.ok(distance(r.candidates[0],r.site.bounds)<1e-8);
 });
 test('exact centered arbitrary outline at steps='+steps,()=>{
  const r=site.findOutlinePlacements(rect,outline,{steps,limit:1});
  assert.ok(distance(r.candidates[0],r.site.bounds)<1e-8);
 });
}
test('center candidate still respects concave parcel notch',()=>{
 const p=[[0,0],[15,0],[15,6],[5,6],[5,15],[0,15]];
 for(const r of [site.findFootprints(p,4,4,{steps:8,limit:10}),site.findOutlinePlacements(p,[[0,0],[4,0],[4,4],[0,4]],{steps:8,limit:10})]){
  assert.ok(r.candidates.length>0);
  for(const c of r.candidates)assert.ok(c.x+c.width<5||c.y+c.depth<6);
 }
});
