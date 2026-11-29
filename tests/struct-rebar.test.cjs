'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {geometry}=require('../structural/struct-rebar.js');
const bar=(straights,bends=[],quantity=1)=>geometry({diameter:12,density:7850,quantity,straights,bends});
function near(a,b){assert.ok(Math.abs(a-b)<1e-8*Math.max(1,Math.abs(b)),a+' != '+b);}
test('straight length and nominal mass',()=>{const r=bar([1000],[],3);near(r.centerlineLengthMm,1000);near(r.nominalTotalMassKg,3*Math.PI*.012**2/4*7850);near(r.totalCenterlineLengthMm,3000);});
test('quarter-turn adds centerline arc and preserves tangency',()=>{const r=bar([100,200],[{innerRadius:24,angle:90}]);near(r.centerlineLengthMm,300+30*Math.PI/2);const a=r.path[1];near(a.radius,30);near(a.center.x,100);near(a.center.y,30);near(a.end.x,130);near(a.end.y,30);near(r.path[2].end.x,130);near(r.path[2].end.y,230);});
test('clockwise quarter-turn is mirrored',()=>{const a=bar([100,200],[{innerRadius:24,angle:-90}]);near(a.path[2].end.x,130);near(a.path[2].end.y,-230);});
test('multiple bends and U shape',()=>{const a=bar([100,200,100],[{innerRadius:24,angle:90},{innerRadius:24,angle:90}]);near(a.centerlineLengthMm,400+30*Math.PI);near(a.path.at(-1).end.x,0);near(a.path.at(-1).end.y,260);});
test('semicircular bend',()=>{const a=bar([100,100],[{innerRadius:24,angle:180}]);near(a.centerlineLengthMm,200+30*Math.PI);near(a.path.at(-1).end.x,0);near(a.path.at(-1).end.y,60);});
test('rejects unspecified, impossible or unsupported input',()=>{assert.throws(()=>bar([100,100],[]));assert.throws(()=>bar([100,100],[{innerRadius:0,angle:90}]));assert.throws(()=>bar([100,100],[{innerRadius:24,angle:181}]));assert.throws(()=>bar([0]));assert.throws(()=>bar([100],[],1.5));assert.throws(()=>bar([Infinity]));});
