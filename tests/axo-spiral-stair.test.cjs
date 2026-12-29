'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`),area=P=>Math.abs(P.reduce((s,p,i)=>s+p[0]*P[(i+1)%P.length][1]-p[1]*P[(i+1)%P.length][0],0))/2;
const raw=(extra,levels)=>({type:'blank',ground:'none',extra,...(levels?{levels}:{})});
const settings={spiral:{h:3.2,w:1.1,a:360,n:18,innerRadius:.1},'stair-spiral-metal':{h:3.2,diameter:2.2,n:18,innerRadius:.1,turnAngle:360},'stair-spiral-clockwise':{h:3.2,d:1,n:18,innerRadius:.1,turnAngle:360}};
const S=(o='stair-spiral-metal',x=0,y=0,z=0,p={},r=0)=>({o,x,y,z,r,p:{...settings[o],...p}});
const slab=(z,x=0,y=0)=>({o:'slab',x,y,z:z-.2,p:{w:10,d:10,h:.2}}),roof=z=>({o:'flatroof',z:z-.2,p:{w:10,d:10,h:.2,b:0}});
function manifold(faces){const E=new Map(),key=a=>a.map(v=>Math.round(v*1e7)).join(',');for(const f of faces)f.forEach((a,i)=>{const b=f[(i+1)%f.length],A=key(a),B=key(b),id=[A,B].sort().join('|'),v=E.get(id)||[0,0];assert.notEqual(A,B);v[0]++;v[1]+=A<B?1:-1;E.set(id,v)});assert.ok([...E.values()].every(([n,d])=>n===2&&d===0),'closed oriented edge manifold')}
test('Native generic and metal spiral: one closed curved sector per tread, actual dimensions, continuous helical handrails with posts, optional center support',async()=>{
 const {build,faces,solids}=await import('../axo/model.mjs'),{cleanPiece,volume}=await import('../axo/pieces.mjs'),{spiralSpec}=await import('../axo/spiral-stair.mjs'),{layerOf}=await import('../axo/colors.mjs'),P=await import('../axo/plan.mjs'),C=await import('../axo/caps.mjs');
 for(const [o,r,mirror] of [['spiral',0,false],['stair-spiral-metal',35,true],['stair-spiral-clockwise',90,false]]){
  const e=cleanPiece({...S(o,4,-2,.4,{railSide:'both'},r),...(mirror?{m:1}:{})}),d=spiralSpec(e.o,e.p),m=build(raw([e])),treads=m.parts.filter(p=>p.spiralTread),hand=m.parts.filter(p=>p.spiralHandrail),posts=m.parts.filter(p=>p.spiralRail&&p.spiralPost);
  assert.equal(treads.length,d.n);assert.equal(posts.length,2*d.n);assert.ok(hand.length>2*d.n);assert.equal(m.parts.filter(p=>p.spiralPost&&!p.spiralRail).length,1);
  for(const q of treads){assert.equal(q.t,'mesh');manifold(q.polys);const z=Math.max(...q.polys.flat().map(v=>v[2]));near(z,.4+q.tread*d.rise);near(z-Math.min(...q.polys.flat().map(v=>v[2])),d.thickness);const want=(d.outer*d.outer-d.inner*d.inner)*Math.abs(d.turn)/d.n*d.thickness/2;near(volume(q.polys),want,want*.01);for(const v of q.polys.flat())assert.ok(Math.hypot(v[0]-4,v[1]+2)<=d.outer+1e-6);if(o==='stair-spiral-metal')assert.equal(q.m,'metal')}
  for(const p of posts){assert.ok(hand.some(q=>Math.hypot(...q.a.map((v,i)=>v-p.b[i]))<1e-6||Math.hypot(...q.b.map((v,i)=>v-p.b[i]))<1e-6),'rail contacts each actual post')}
  const dx=P.toDXF(m,'3d',{layerOf,solids,faces,names:{}}),plan=P.toDXF(m,'plan',{layerOf,solids,faces,names:{}});assert.match(dx,/3DFACE/);assert.match(dx,/STAIRS/);assert.match(plan,/LINE/);assert.match(plan,/STAIRS/);const planLines=P.archPlan(m,1.2,{solids,faces});assert.ok(planLines.filter(q=>q.kind==='stairs').length>10);assert.ok(planLines.some(q=>q.kind==='overhead'&&q.dash),'actual upper treads indicated dashed');
  assert.ok(C.loops(treads[0],[0,0,1],.4+d.rise-d.thickness/2).length>0,'physical section through tread');if(o==='spiral')assert.ok(C.loops(treads[0],[1,0,0],4.6).length>0,'actual vertical tread section');
 }
 const open=build(raw([S('stair-spiral-metal',0,0,0,{centerPost:false,railSide:'none'})]));assert.ok(!open.parts.some(p=>p.spiralPost||p.spiralRail));assert.ok(!cleanPiece(S('stair-spiral-metal',0,0,0,{diameter:1,innerRadius:.49})));assert.ok(!cleanPiece(S('spiral',0,0,0,{n:4,a:1440})));
});
test('Full spiral circular opening follows actual rotated footprint on exact connected floor; never cuts roof unless explicitly enabled',async()=>{
 const {build}=await import('../axo/model.mjs'),e=S('stair-spiral-metal',1.5,-.7,0,{},37),m=build(raw([slab(0),slab(3.2),slab(6.4),roof(6.4),e]));
 assert.equal(m.stairOpenings.length,1);const q=m.stairOpenings[0];near(q.target,3.2);assert.equal(q.roofAccess,false);assert.equal(q.polygons.length,1);assert.ok(q.polygons[0].length>=36);near(area(q.polygons[0]),Math.PI*1.1**2,.035);near(m.stairOpeningReport.areaRemoved,area(q.polygons[0]),1e-5);assert.ok(q.polygons[0].every(v=>Math.abs(Math.hypot(v[0]-1.5,v[1]+.7)-1.1)<1e-6));
 assert.ok(m.parts.some(p=>p.k==='slab'&&p.autoStairCut));assert.ok(!m.parts.some(p=>p.k==='roof'&&p.autoStairCut));assert.ok(m.parts.filter(p=>p.own===3).every(p=>!p.autoStairCut));assert.ok(m.parts.filter(p=>p.own===1).every(p=>!p.autoStairCut));
 const wrong=build(raw([slab(3.05),e]));assert.equal(wrong.stairOpenings.length,0);const partial=build(raw([slab(3.2),{...e,p:{...e.p,turnAngle:180}}]));assert.ok(partial.stairOpeningReport.areaRemoved<Math.PI*1.1**2);
 assert.equal(build(raw([roof(3.2),e])).stairOpenings.length,0);
 const roofAccess=build(raw([roof(3.2),{...e,p:{...e.p,roofAccess:true}}]));assert.equal(roofAccess.stairOpenings.length,1);assert.equal(roofAccess.stairOpenings[0].roofAccess,true);
});
test('Metal spiral native family manager and linked storey keep placement, actual diameter and recomputed hole',async()=>{
 const {build}=await import('../axo/model.mjs'),{familyChange,stairDimensions}=await import('../axo/familias.mjs'),{cleanPiece}=await import('../axo/pieces.mjs'),{createFamilyType}=await import('../axo/family-types.mjs'),{linkedLevelChange}=await import('../axo/linked-levels.mjs');
 const source=cleanPiece(S('spiral',1,2,0,{},35)),metal=familyChange(source,'type','stair-spiral-metal');assert.ok(metal);assert.equal(metal.mt,'metal');assert.deepEqual([metal.x,metal.y,metal.z,metal.r],[source.x,source.y,source.z,source.r]);near(stairDimensions(metal).diameter,2.2);
 const wall=z=>({o:'wall',x:0,y:-4,z,r:0,p:{w:8,t:.2,h:3}}),m=build(raw([wall(0),wall(3.2),slab(3.2),metal],[{n:'PB',z:0},{n:'PA',z:3.2}]));
 assert.equal(m.stairOpenings.length,1);const type=createFamilyType(m.spec,4,'Caracol metálica D220');assert.ok(type.ok,type.es);assert.ok(type.spec.extra[3].typeId);
 const change=linkedLevelChange(m.spec,m.spec.levels,1,3);assert.ok(change.ok,change.es);const k=build(change.spec),s=k.spec.extra[3];near(s.p.h,3);near(s.p.diameter,2.2);assert.deepEqual([s.x,s.y,s.r],[metal.x,metal.y,metal.r]);near(k.stairOpenings[0].target,3);assert.equal(k.stairOpenings[0].polygons.length,1);
});
