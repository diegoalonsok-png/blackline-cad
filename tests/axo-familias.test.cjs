const test=require('node:test'),assert=require('node:assert/strict');
const modules=Promise.all([import('../axo/familias.mjs'),import('../axo/pieces.mjs'),import('../axo/model.mjs'),import('../axo/carpinteria.mjs')]);
const raw=extra=>({type:'blank',ground:'none',extra});
test('native door/window families preserve hosted opening and dimensions, re-edit frame and type',async()=>{
 const [{familyFields,familyChange},{fresh,cleanPiece},{build,solids,toCAD},{bimOf}]=await modules;
 for(const [type,operation,dims] of [['window','double-tilt-turn',{w:1.4,h:1.1,sill:.85}],['door','double-sliding',{w:1.6,h:2.1}]]){
  const origin=fresh(type,{x:.15,y:0,z:0,f:0,r:0,p:dims}),wall=fresh('wall',{p:{w:4,h:3,t:.2}});
  assert.ok(familyFields(origin).some(q=>q.key==='op'));
  let e=familyChange(origin,'op',operation);assert.ok(e);assert.equal(bimOf({door:type==='door',st:e.p.st}).leaves,2);
  e=familyChange(e,'tone','black');assert.ok(e);assert.equal(e.p.w,origin.p.w);assert.equal(e.p.h,origin.p.h);assert.equal(e.p.sill,origin.p.sill);assert.equal(e.x,origin.x);
  const a=build(raw([wall,e])),b=build(raw([wall,cleanPiece({...e,p:{...e.p,frame:.08}})]));
  const W=m=>m.parts.find(q=>q.t==='wall').openings[0];assert.equal(W(a).w,W(b).w);assert.equal(W(a).h,W(b).h);assert.equal(W(b).frame,.08);
  const parts=m=>solids(m.parts).filter(q=>q.own===2&&q.t==='box');assert.notDeepEqual(parts(a),parts(b));
  assert.equal(toCAD(b).records.find(r=>r.type==='wall').openings[0].leaves,2);
  const json=JSON.stringify(b.spec);assert.equal(build(JSON.parse(json)).spec.extra[1].p.frame,.08);
  assert.equal(familyChange(e,'op','not-a-native-family'),null);
 }
});
test('family L/U/straight stair changes preserve total rise; landing and derived floor opening regenerate',async()=>{
 const [{familyChange,stairDimensions},{fresh,cleanPiece},{build,faces}]=await modules;
 let s=fresh('stair-concrete',{p:{h:3.2,w:5.04,d:1.1,n:18},x:0,y:0,z:0});
 const slabs=[fresh('slab',{z:-.2,p:{w:12,d:12,h:.2}}),fresh('slab',{z:3,p:{w:12,d:12,h:.2}}),fresh('slab',{z:6.2,p:{w:12,d:12,h:.2}})];
 const base=build(raw([...slabs,s]));assert.equal(base.stairOpenings.length,1);assert.equal(base.stairOpenings[0].target,3.2);
 s=familyChange(s,'type','stair-l');assert.equal(s.p.h,3.2);assert.equal(stairDimensions(s).going,.28);
 const l=build(raw([...slabs,s]));assert.equal(l.stairOpenings.length,1);assert.equal(l.stairOpenings[0].target,3.2);assert.notDeepEqual(l.stairOpenings[0].polygons,base.stairOpenings[0].polygons);
 s=familyChange(s,'type','stair-u');s=cleanPiece({...s,p:{...s.p,landingDepth:1.5,stairGap:.18,d:1.25}});
 const u=build(raw([...slabs,s]));assert.equal(u.stairOpenings.length,1);assert.equal(u.stairOpenings[0].target,3.2);assert.ok(u.stairOpeningReport.areaRemoved>0);assert.notDeepEqual(u.stairOpenings[0].polygons,l.stairOpenings[0].polygons);
 let top=0;for(const p of u.parts.filter(p=>p.k==='stair'))faces(p,V=>{for(const q of V)top=Math.max(top,q[2])});assert.ok(Math.abs(top-3.2)<1e-6);assert.equal(u.parts.filter(p=>p.k==='slab'&&Math.abs(p.z-6.2)<1e-6).length,1);assert.deepEqual(u.spec.extra.slice(0,3),base.spec.extra.slice(0,3));
 const widened=build(raw([...slabs,cleanPiece({...s,p:{...s.p,d:1.6}})]));assert.ok(widened.stairOpeningReport.areaRemoved>u.stairOpeningReport.areaRemoved);
});
test('native handrail types preserve location and regenerate spacing, height and profile',async()=>{
 const [{familyChange},{fresh,cleanPiece},{build}]=await modules;
 let e=fresh('rail-metal',{x:2,y:-1,z:3.2,r:30,p:{w:4,h:1.05,railRise:.5,postSpacing:1,d:.06}});
 e=familyChange(e,'type','rail-glass-slope');assert.equal(e.x,2);assert.equal(e.p.w,4);assert.equal(e.p.railRise,.5);
 const a=build(raw([e])),b=build(raw([cleanPiece({...e,p:{...e.p,postSpacing:.5,d:.09,h:1.2}})]));
 assert.ok(b.parts.length>a.parts.length);assert.ok(b.bounds.max[2]>a.bounds.max[2]);assert.equal(b.spec.extra[0].p.d,.09);
});
