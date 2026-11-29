'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {solveBeam}=require('../structural/struct-core.js');
const E=30e6,I=.002,L=6,EI=E*I;
const solve=(w=0,pointLoads=[])=>solveBeam({support:'simple',length:L,E,I,uniformLoad:w,pointLoads});
function near(a,b){assert.ok(Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(b)),a+' != '+b);}
test('uniform load: equilibrium and analytical response',()=>{
 const w=12,r=solve(w);near(r.reactions.left,w*L/2);near(r.reactions.right,w*L/2);
 near(r.maxMoment.moment,w*L**2/8);near(r.maxMoment.x,L/2);
 near(r.at(L/2).deflection,5*w*L**4/(384*EI));near(r.at(0).deflection,0);near(r.at(L).deflection,0);
 near(r.at(0).moment,0);near(r.at(L).moment,0);
});
test('center point load: classical moment, shear jump and deflection',()=>{
 const P=18,r=solve(0,[{x:L/2,P}]);near(r.reactions.left,P/2);near(r.reactions.right,P/2);
 near(r.maxMoment.moment,P*L/4);near(r.at(L/2).deflection,P*L**3/(48*EI));
 near(r.at(L/2,'left').shear-r.at(L/2,'right').shear,P);
});
test('eccentric point load: equilibrium and deflection at load',()=>{
 const P=20,a=2,b=L-a,r=solve(0,[{x:a,P}]);near(r.reactions.left,P*b/L);near(r.reactions.right,P*a/L);
 near(r.maxMoment.moment,P*a*b/L);near(r.at(a).deflection,P*a*a*b*b/(3*EI*L));
});
test('combined loading: superposition and boundary conditions',()=>{
 const p=[{x:2,P:20},{x:4,P:10}],a=solve(7),b=solve(0,p),r=solve(7,p);
 near(r.reactions.left+r.reactions.right,7*L+30);
 for(const x of [0,1,2,3,4,5,L])for(const k of ['moment','shear','deflection'])near(r.at(x)[k],a.at(x)[k]+b.at(x)[k]);
 near(r.at(L).moment,0);near(r.at(L).deflection,0);
});
test('zero loading and unsupported inputs',()=>{
 const r=solve();near(r.maxMoment.moment,0);near(r.at(3).deflection,0);
 assert.throws(()=>solve(-1));assert.throws(()=>solve(1,[{x:L,P:2}]));assert.throws(()=>solveBeam({support:'fixed'}));assert.throws(()=>solveBeam({support:'simple',length:0,E,I,uniformLoad:1,pointLoads:[]}));
});
