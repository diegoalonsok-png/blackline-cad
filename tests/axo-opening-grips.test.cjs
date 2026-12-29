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

test('Top resolves the true visible host cap and never selects through roof, another surface or locked/hidden opening',async()=>{
 const [{selectedHostedOpening,topHostedHit},{build}]=await modules;
 const m=build({type:'blank',ground:'none',extra:[{o:'wall',p:{w:6,h:2.7,t:.2}},{o:'door',x:-1.5,p:{w:.9,h:2.1}},{o:'window',x:1.2,p:{w:1.2,h:1.2,sill:.8}},{o:'slab',x:0,y:0,z:2.7,p:{w:6,d:3,h:.2}}]});
 const stage={el:90,eye:null,persp:false,u:{lift:{value:0},cut:{value:1e9}}};
 const H=selectedHostedOpening(m,2),cap={own:H.w.own,g:H.w.g,p:[-1.5,0,2.7],n:[0,0,1]};
 assert.equal(topHostedHit(m,stage,cap).own,2);
 assert.equal(topHostedHit(m,stage,{...cap,p:[1.2,0,2.7]}).own,3);
 assert.equal(topHostedHit(m,stage,{...cap,p:[0,0,2.7]}).own,1);
 assert.equal(topHostedHit(m,stage,{...cap,own:4,p:[-1.5,0,2.9]}).own,4,'must never select hidden opening through slab');
 assert.equal(topHostedHit(m,{...stage,persp:true},cap).own,1);
 assert.equal(topHostedHit({...m,spec:{...m.spec,hide:['openings']}},stage,cap).own,1);
 assert.equal(topHostedHit({...m,spec:{...m.spec,lock:['openings']}},stage,cap).own,1);
 assert.equal(topHostedHit(m,{...stage,u:{...stage.u,cut:{value:.2}}},{...cap,p:[1.2,0,.2]}).own,1);
});
test('door and window native grips resize and translate within an actual rotated wall, protect neighbors, preserve export, and clamp before crossing',async()=>{
 const [{selectedHostedOpening,resizedOpening,movedOpening,validatedGripEdit,mirroredDoor},{build,solids,faces,toCAD}]=await modules;
 const {archPlan,toDXF}=await import('../axo/plan.mjs'),{layerOf}=await import('../axo/colors.mjs');
 const a=Math.PI/6,pos=u=>({x:u*Math.cos(a),y:u*Math.sin(a)}),initial=build({type:'blank',ground:'none',extra:[{o:'wall',r:30,p:{w:8,h:2.8,t:.2}},{o:'door',...pos(-1.5),r:30,p:{w:.9,h:2.1,hg:'left',sg:'in'}},{o:'window',...pos(1.5),r:30,p:{w:1.2,h:1.2,sill:.9}},{o:'column',x:1,y:2,p:{w:.3,d:.3,h:3}}]});
 let m=initial,H=selectedHostedOpening(m,2);const left=H.o.at-H.o.w/2,other=JSON.stringify(initial.spec.extra[2]),column=JSON.stringify(initial.spec.extra[3]);
 const q=resizedOpening(H,'right',H.o.at+H.o.w/2+.3);assert.ok(q);m=build(validatedGripEdit(m.spec,m,H,q.next,q.centre));H=selectedHostedOpening(m,2);assert.ok(Math.abs(H.o.at-H.o.w/2-left)<.002);assert.ok(Math.abs(H.o.w-1.2)<.002);
 const move=movedOpening(H,H.o.at+10);assert.ok(move.limited);const m2=build(validatedGripEdit(m.spec,m,H,move.next,move.centre));H=selectedHostedOpening(m2,2);const N=selectedHostedOpening(m2,3);assert.ok(H.o.at+H.o.w/2<=N.o.at-N.o.w/2-.019);
 assert.equal(JSON.stringify(m2.spec.extra[2]),other);assert.equal(JSON.stringify(m2.spec.extra[3]),column);assert.equal(H.o.h,2.1);
 assert.ok(Math.abs(H.e.x*Math.sin(a)-H.e.y*Math.cos(a))<.001);
 const C=toCAD(m2).records.find(r=>r.type==='wall');assert.equal(C.openings.length,2);assert.ok(Math.abs(C.openings[0].w-1.2)<.002);assert.equal(C.openings[0].hinge,'left');
 const plan=archPlan(m2,1.2,{solids,faces});assert.ok(plan.some(r=>r.kind==='door'));assert.ok(plan.some(r=>r.kind==='window'));
 const dxf=toDXF(m2,'3d',{layerOf,solids,faces,names:{},nameOf:()=>''});assert.match(dxf,/3DFACE/);assert.doesNotMatch(dxf,/NaN|Infinity/);
 assert.equal(resizedOpening({...H,e:{...H.e,typeId:'ft-1'}},'right',H.o.at+1),null);
 for(const st of ['bl-carp3-sectional-white-plain','bl-carp3-pivot-white-plain','bl-carp3-double-sliding-white-plain']){const q=build({type:'blank',ground:'none',extra:[{o:'wall',p:{w:8,h:3,t:.2}},{o:'door',p:{w:2.5,h:2.2,st}}]}),h=selectedHostedOpening(q,2);assert.ok(h);assert.equal(mirroredDoor(h,'hinge'),null,st);assert.equal(mirroredDoor(h,'swing'),null,st);assert.ok(resizedOpening(h,'right',h.o.at+h.o.w/2+.1),st);}
});
