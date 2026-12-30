const test=require('node:test'),assert=require('node:assert/strict');
test('native WC and bidet rear is +Y, orientations 0/90/180/270 correct only against unique solid wall',async()=>{
 const {sanitaryOrientation}=await import('../axo/sanitary-orientation.mjs');
 for(const o of ['wc','bidet'])for(const angle of [0,90,180,270]){
  const a=angle*Math.PI/180,rear=[-Math.sin(a),Math.cos(a)],r={id:1},room={at:()=>r},e={o,x:0,y:0,z:0,r:angle,p:{w:.38,d:.64}},wall={x:-rear[0]*.43,y:-rear[1]*.43,r:angle,w:3,t:.2,op:[]},item={id:'o1',x:0,y:0,w:.38,d:.64};
  const C={extra:[e,{o:'other',x:9}],levels:[{z:0,walls:[wall],rooms:room,items:[item]}],model:{spec:{}}},q=sanitaryOrientation(C,{repair:true});assert.equal(q.fixed,1);assert.deepEqual(q.extra[0],{...e,r:(angle+180)%360});assert.equal(q.extra[1],C.extra[1]);assert.equal(e.r,angle);
  assert.equal(sanitaryOrientation({...C,extra:q.extra},{repair:true}).fixed,0,'idempotent');
  for(const L of [{...C.levels[0],walls:[]},{...C.levels[0],walls:[wall,{...wall,x:-wall.x,y:-wall.y}]},{...C.levels[0],walls:[{...wall,op:[{offset:0,w:.9}]}]},{...C.levels[0],rooms:{at:()=>null}}]){const x=sanitaryOrientation({...C,levels:[L]},{repair:true});assert.equal(x.fixed,0);assert.ok(x.issues.length)}
  assert.equal(sanitaryOrientation({...C,model:{spec:{lock:['fixtures']}}},{repair:true}).fixed,0);
  assert.equal(sanitaryOrientation({...C,extra:[{...e,kit:'custom'}]},{repair:true}).fixed,0);
 }
});
test('actual AXO model room and wall geometry supports reversible sanitary orientation',async()=>{
 const {build}=await import('../axo/model.mjs'),{scene}=await import('../axo/mesa-axo.mjs'),{sanitaryOrientation}=await import('../axo/sanitary-orientation.mjs');
 const wall=(x,y,r)=>({o:'wall',x,y,r,z:0,p:{w:4,h:2.7,t:.2}});
 const extra=[wall(0,2,0),wall(0,-2,0),wall(2,0,90),wall(-2,0,90),{o:'wc',x:0,y:1.56,r:180,z:0,p:{w:.38,d:.65}},{o:'bidet',x:1.61,y:0,r:90,z:0,p:{w:.35,d:.58}},{o:'wc',x:-1,y:1.56,r:0,z:0,p:{w:.38,d:.65}}];
 const m=build({type:'blank',ground:'none',extra}),cur=scene(m.spec,[],m),q=sanitaryOrientation(cur,{repair:true});
 assert.equal(q.fixed,2,JSON.stringify(q.issues));assert.deepEqual(q.extra.slice(4).map(x=>x.r),[0,270,0]);assert.deepEqual(q.extra.slice(0,4),m.spec.extra.slice(0,4));assert.deepEqual(m.spec.extra.slice(4).map(x=>x.r),[180,90,0]);
 const next=build({...m.spec,extra:q.extra});assert.equal(next.parts.filter(p=>p.t==='wall').length,4);
});
