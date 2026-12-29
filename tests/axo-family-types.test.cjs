const test=require('node:test'),assert=require('node:assert/strict');
const modules=Promise.all([import('../axo/family-types.mjs'),import('../axo/model.mjs'),import('../axo/linked-levels.mjs')]);
const OK=(r)=>{assert.ok(r.ok,r.es);return r.spec};
const wall=(z=0)=>({o:'wall',z,p:{w:10,h:3,t:.2}});
test('two linked windows share width, preserve per-instance sill/orientation, reject invalid host changes, duplicate and unlink independently',async()=>{
 const [{createFamilyType,assignFamilyType,renameFamilyType,editFamilyType,typeMembers},{build}]=await modules;
 let s=build({type:'blank',extra:[wall(),{o:'window',x:-2,r:0,p:{w:1.2,h:1.1,sill:.9}},{o:'window',x:2,r:180,p:{w:1.3,h:1.1,sill:1.2}}]}).spec;
 s=OK(createFamilyType(s,2,'V01'));const id=s.familyTypes[0].id;
 s=OK(assignFamilyType(s,[3],id));assert.deepEqual(typeMembers(s,id),[2,3]);assert.equal(s.extra[2].p.w,1.2);assert.equal(s.extra[2].p.sill,1.2);assert.equal(s.extra[2].r,180);
 const original=JSON.stringify(s);s=OK(editFamilyType(s,id,{w:1.5,st:'bl-carp3-double-tilt-turn-black-plain',frame:.05}));assert.deepEqual(s.extra.slice(1).map(q=>q.p.w),[1.5,1.5]);assert.deepEqual(s.extra.slice(1).map(q=>q.p.sill),[.9,1.2]);
 const m=build(s),ops=m.parts.find(w=>w.t==='wall').openings;assert.deepEqual(ops.map(q=>q.w),[1.5,1.5]);assert.deepEqual(ops.map(q=>q.at),[-2,2]);
 assert.equal(editFamilyType(s,id,{w:7}).ok,false);assert.equal(editFamilyType(s,id,{sill:1.3}).ok,false);
 s=OK(renameFamilyType(s,id,'V01 doble'));assert.equal(s.familyTypes[0].name,'V01 doble');
 s=OK(createFamilyType(s,2,'V02'));const id2=s.extra[1].typeId;assert.notEqual(id,id2);assert.equal(s.extra[2].typeId,id);
 s=OK(editFamilyType(s,id2,{w:1.3}));assert.deepEqual(s.extra.slice(1).map(q=>q.p.w),[1.3,1.5]);
 s=OK(assignFamilyType(s,[3],null));s=OK(editFamilyType(s,id,{w:1.7}));assert.equal(s.extra[2].p.w,1.5);assert.equal(s.extra[2].typeId,undefined);
 const reload=build(JSON.parse(JSON.stringify(s))).spec;assert.deepEqual(reload.familyTypes,s.familyTypes);assert.equal(reload.extra[1].typeId,id2);assert.equal(JSON.parse(original).extra[1].p.w,1.2);
});
test('door style type changes both native leaves without changing individual hinge, swing or host; incompatible sanitary assignment rejected',async()=>{
 const [{createFamilyType,assignFamilyType,editFamilyType},{build}]=await modules;
 let s=build({type:'blank',extra:[wall(),{o:'door',x:-2,p:{w:.9,h:2.1,hg:'left',sg:'in'}},{o:'door',x:2,r:180,p:{w:1,h:2.1,hg:'right',sg:'out'}},{o:'wc',x:0,y:3}]}).spec;
 s=OK(createFamilyType(s,2,'D01'));const id=s.familyTypes[0].id;s=OK(assignFamilyType(s,[3],id));assert.equal(assignFamilyType(s,[4],id).ok,false);
 const before=s.extra.slice(1,3).map(q=>[q.x,q.y,q.r,q.p.hg,q.p.sg]);s=OK(editFamilyType(s,id,{st:'panel',w:1}));assert.deepEqual(s.extra.slice(1,3).map(q=>[q.x,q.y,q.r,q.p.hg,q.p.sg]),before);
 assert.deepEqual(build(s).parts.find(w=>w.t==='wall').openings.map(q=>q.w),[1,1]);
});
test('native stair type leaves height/risers instance-specific and linked floor edit keeps both types and actual holes',async()=>{
 const [{createFamilyType,assignFamilyType,editFamilyType},{build},{linkedLevelChange}]=await modules;
 const levels=[{n:'PB',z:0},{n:'PA',z:3.2},{n:'P2',z:6.4}],slab=z=>({o:'slab',z:z-.2,p:{w:12,d:12,h:.2}}),stair=(z,h,n)=>({o:'stair-u',x:2,y:2,z,p:{h,n,w:5.04,d:1.05}});
 let s=build({type:'blank',levels,extra:[wall(0),wall(3.2),wall(6.4),slab(3.2),slab(6.4),stair(0,3.2,18),stair(3.2,3.2,18)]}).spec;
 s=OK(createFamilyType(s,6,'Esc U'));const id=s.familyTypes[0].id;s=OK(assignFamilyType(s,[7],id));
 s=OK(editFamilyType(s,id,{d:1.1}));assert.deepEqual(build(s).stairOpenings.map(q=>q.target),[3.2,6.4]);
 s=OK(linkedLevelChange(s,s.levels,1,3));assert.deepEqual(s.extra.slice(-2).map(q=>[q.z,q.p.h,q.p.n,q.typeId]),[[0,3,17,id],[3,3.2,18,id]]);
 assert.deepEqual(build(s).stairOpenings.map(q=>q.target),[3,6.2]);assert.equal(editFamilyType(s,id,{h:2.8}).ok,false);
});
test('sanitary assignment is explicit and new substantial geometric overlap is rejected; railing type keeps instance length/slope',async()=>{
 const [{createFamilyType,assignFamilyType,editFamilyType},{build}]=await modules;
 let s=build({type:'blank',extra:[{o:'wc',x:0,p:{w:.38,d:.65}},{o:'bidet',x:.46,p:{w:.35,d:.58}},{o:'wc',x:3,p:{w:.36,d:.6}},{o:'rail-metal',x:0,y:5,p:{w:3,h:1,railRise:0}},{o:'rail-metal',x:6,y:5,p:{w:4,h:1,railRise:.7}}]}).spec;
 s=OK(createFamilyType(s,1,'WC01'));let id=s.familyTypes[0].id;s=OK(assignFamilyType(s,[3],id));assert.equal(s.extra[1].o,'bidet');assert.equal(editFamilyType(s,id,{w:.75}).ok,false);
 s=OK(editFamilyType(s,id,{w:.44}));assert.deepEqual([s.extra[0].p.w,s.extra[2].p.w],[.44,.44]);
 s=OK(createFamilyType(s,4,'R01'));id=s.extra[3].typeId;s=OK(assignFamilyType(s,[5],id));s=OK(editFamilyType(s,id,{postSpacing:.7,h:1.1}));assert.deepEqual(s.extra.slice(3).map(q=>[q.p.w,q.p.railRise,q.p.h]),[[3,0,1.1],[4,.7,1.1]]);
});
