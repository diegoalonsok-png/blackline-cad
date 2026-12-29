const test=require('node:test'),assert=require('node:assert/strict');
const modules=Promise.all([import('../axo/opening-grips.mjs'),import('../axo/model.mjs')]);
test('hinged door mirror and reverse swing preserve exact hosted hole and anchor even when source is reversed',async()=>{
 const [{selectedHostedOpening,mirroredDoor,validatedGripEdit},{build,toCAD}]=await modules;
 const m=build({type:'blank',extra:[{o:'wall',r:90,p:{w:6,h:2.8,t:.2}},{o:'door',x:0,y:-1.2,r:270,p:{w:.9,h:2.1,hg:'right',sg:'out',st:'bl-carp3-swing-white-plain'}}]});
 const H=selectedHostedOpening(m,2);assert.equal(H.o.hinge,'left');assert.equal(H.o.swing,'in');
 const p=mirroredDoor(H,'hinge'),s=validatedGripEdit(m.spec,m,H,p);assert.ok(s);const a=build(s),q=selectedHostedOpening(a,2);assert.equal(q.o.hinge,'right');assert.equal(q.o.at,H.o.at);assert.equal(q.o.w,H.o.w);assert.equal(q.o.h,H.o.h);assert.deepEqual([q.e.x,q.e.y],[H.e.x,H.e.y]);
 const r=mirroredDoor(q,'swing'),b=build(validatedGripEdit(a.spec,a,q,r)),v=selectedHostedOpening(b,2);assert.equal(v.o.swing,'out');assert.equal(v.o.hinge,'right');assert.equal(v.o.at,H.o.at);
 const rec=toCAD(b).records.find(x=>x.type==='wall').openings[0];assert.equal(rec.hinge,'right');assert.equal(rec.swing,'out');
});
test('window grip drags along rotated actual wall, fixes opposite jamb, clamps to neighbor, and rebuilds measured hole',async()=>{
 const [{selectedHostedOpening,resizedWindow,validatedGripEdit},{build}]=await modules;
 const a=30*Math.PI/180,pos=u=>({x:u*Math.cos(a),y:u*Math.sin(a)}),m=build({type:'blank',extra:[{o:'wall',r:30,p:{w:8,h:2.8,t:.2}},{o:'window',...pos(-1.2),r:30,p:{w:1.2,h:1.2,sill:.9}},{o:'door',...pos(1.2),r:30,p:{w:.9,h:2.1}}]});
 const H=selectedHostedOpening(m,2),edge=H.o.at+H.o.w/2;const res=resizedWindow(H,'left',-2.5);assert.ok(res);assert.equal(res.limited,false);
 const s=validatedGripEdit(m.spec,m,H,res.next,res.centre);assert.ok(s);const b=build(s),q=selectedHostedOpening(b,2);assert.ok(Math.abs(q.o.at+q.o.w/2-edge)<.002);assert.ok(q.o.w>H.o.w);assert.equal(q.o.sill,H.o.sill);assert.equal(q.o.h,H.o.h);
 const far=resizedWindow(q,'right',3.8);assert.ok(far.limited);const c=build(validatedGripEdit(b.spec,b,q,far.next,far.centre)),v=selectedHostedOpening(c,2),neighbor=selectedHostedOpening(c,3);assert.ok(v.o.at+v.o.w/2<=neighbor.o.at-neighbor.o.w/2-.019);
 assert.ok(Math.abs(v.e.x*Math.sin(a)-v.e.y*Math.cos(a))<.001,'centre lies on original host line');assert.equal(c.spec.extra.length,3);
});
