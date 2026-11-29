'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../structural/struct-concrete.js'),B=require('../structural/struct-core.js');
function near(a,b){assert.ok(Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(b)),a+' != '+b);}
test('gross rectangular section uniform compression and biaxial elastic stress',()=>{
 const a=C.rectangularGrossSection({width:.4,depth:.6,N:240,Mx:0,My:0});near(a.meanCompressionKPa,1000);near(a.minCompressionKPa,1000);near(a.maxCompressionKPa,1000);
 const s=C.rectangularGrossSection({width:.4,depth:.6,N:240,Mx:24,My:12});near(s.Ix,.0072);near(s.Iy,.0032);near(s.maxCompressionKPa,2750);near(s.minCompressionKPa,-750);
});
test('centered footing constant pressure and vertical equilibrium',()=>{const s=C.footingFullContact({width:2,length:3,N:600,Mx:0,My:0});near(s.minKPa,100);near(s.maxKPa,100);near(s.meanKPa*s.area,600);});
test('uniaxial eccentricity: pressure at kern boundary',()=>{const s=C.footingFullContact({width:2,length:3,N:600,Mx:0,My:200});near(s.ex,1/3);near(s.minKPa,0);near(s.maxKPa,200);});
test('biaxial eccentricity: reconstruct resultant from four corner pressures',()=>{const s=C.footingFullContact({width:2,length:3,N:600,Mx:60,My:-60});near(s.minKPa,50);near(s.maxKPa,150);near((s.cornerPP+s.cornerPN+s.cornerNP+s.cornerNN)/4*s.area,600);near((s.cornerPP+s.cornerNP-s.cornerPN-s.cornerNN)*2*3**2/24,60);near((s.cornerPP+s.cornerPN-s.cornerNP-s.cornerNN)*3*2**2/24,-60);});
test('outside kern cannot return full-contact pressure',()=>{const s=C.footingFullContact({width:2,length:3,N:600,Mx:0,My:220});assert.equal(s.status,'unsupported-partial-contact');assert.equal(s.minKPa,undefined);});
test('one-way strip matches independent beam solver',()=>{const s=C.simpleSlabStrip({span:4,stripWidth:1,areaLoad:8,E:30e6,thickness:.2});const b=B.solveBeam({support:'simple',length:4,E:30e6,I:.2**3/12,uniformLoad:8,pointLoads:[]});near(s.reactionKN,b.reactions.left);near(s.maxMomentKNm,b.maxMoment.moment);near(s.midspanDeflectionM,b.at(2).deflection);});
test('straight stair waist weight by volume',()=>{const s=C.stairWaistWeight({horizontalRun:4,rise:3,width:1.2,waistThickness:.2,unitWeight:25});near(s.inclinedLength,5);near(s.volumeM3,1.2);near(s.weightKN,30);near(s.horizontalProjectedAreaLoadKPa,6.25);});
test('invalid inputs fail closed',()=>{assert.throws(()=>C.footingFullContact({width:2,length:3,N:0,Mx:0,My:0}));assert.throws(()=>C.simpleSlabStrip({span:4,stripWidth:1,areaLoad:-8,E:30e6,thickness:.2}));});
