'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const mods=Promise.all([import('../axo/model.mjs'),import('../axo/opening-motion.mjs'),import('../axo/family-types.mjs')]);
const wall=(r=0)=>({o:'wall',r,p:{w:9,h:3,t:.2}}),entry=(o,x,st,p={})=>({o,x,p:{w:1.2,h:o==='door'?2.1:1.2,...(o==='door'?{hg:'left',sg:'in'}:{sill:.9}),st,...p}});
const unc=(ops)=>ops.map(({openFraction,...o})=>o);
function geom(M,id,solids,faces){const q=solids(M.parts).filter(p=>p.own===id),P=[];for(const p of q)faces(p,v=>P.push(v.map(x=>x.map(a=>+a.toFixed(6)))));return {P,q}}
test('operable native windows and doors change real leaf geometry only, preserve source host and family',async()=>{
 const [{build,solids,faces},motion]=await mods;
 for(const [o,st] of [['window','casement'],['window','sliding'],['window','bl-carp3-double-awning-white-plain'],['window','bl-carp3-hopper-white-plain'],['window','bl-carp3-sash-white-plain'],['window','bl-carp3-fixed-casement-white-plain'],['window','bl-carp3-pivot-h-white-plain'],['door','plain'],['door','panel'],['door','sliding'],['door','bl-carp3-double-black-glazed']]){
  const base=build({type:'blank',ground:'none',extra:[wall(),entry(o,-2,st),entry('window',2,'fixed')]}),opened=build({...base.spec,extra:base.spec.extra.map((e,i)=>i===1?{...e,openFraction:.6}:e)}),a=base.parts.find(p=>p.t==='wall').openings,b=opened.parts.find(p=>p.t==='wall').openings;assert.ok(motion.openingMotion(opened.spec.extra[1]),st);assert.deepEqual(unc(b),unc(a),st+' host unchanged');assert.deepEqual(opened.spec.extra[1].p,base.spec.extra[1].p);assert.deepEqual(opened.spec.extra[2],base.spec.extra[2]);assert.equal(opened.spec.extra[1].openFraction,.6);
  const A=geom(base,2,solids,faces),B=geom(opened,2,solids,faces);assert.notDeepEqual(B.P,A.P,st+' actual geometry changes');assert.ok(B.q.some(p=>p.openingMoving&&p.t==='mesh'),st+' actual moved solid');assert.ok(B.P.flat(2).every(Number.isFinite));assert.deepEqual(geom(base,3,solids,faces).P,geom(opened,3,solids,faces).P,st+' neighbour unchanged');
  const closed=build({...opened.spec,extra:opened.spec.extra.map((e,i)=>i===1?{...e,openFraction:0}:e)});assert.deepEqual(geom(closed,2,solids,faces).P,A.P,st+' exact closed restoration');assert.equal(build(JSON.parse(JSON.stringify(opened.spec))).spec.extra[1].openFraction,.6);
 }
});
test('fixed windows and unavailable operations reject state, linked window motion stays instance-specific',async()=>{
 const [{build,solids,faces},motion,{createFamilyType,assignFamilyType}]=await mods;
 for(const [o,st] of [['window','fixed'],['window','panes'],['window','grid'],['door','folding'],['door','pocket']]){const s=build({type:'blank',extra:[wall(),{...entry(o,0,st),openFraction:1}]});assert.equal(motion.openingMotion(s.spec.extra[1]),null);assert.equal(s.spec.extra[1].openFraction,undefined)}
 let spec=build({type:'blank',extra:[wall(),entry('window',-2,'casement'),entry('window',2,'casement')]}).spec;const t=createFamilyType(spec,2,'Opening test');assert.ok(t.ok);spec=t.spec;const linked=assignFamilyType(spec,[3],spec.familyTypes[0].id);assert.ok(linked.ok);spec=linked.spec;const before=JSON.stringify(spec.familyTypes),p=build({...spec,extra:spec.extra.map((e,i)=>i===1?{...e,openFraction:1}:e)}).spec;assert.equal(p.extra[1].openFraction,1);assert.equal(p.extra[2].openFraction,undefined);assert.equal(JSON.stringify(p.familyTypes),before);assert.equal(p.extra[1].typeId,p.extra[2].typeId)
});
