'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const main=async()=>{const G=await import('../axo/roof-geometry.mjs'),P=await import('../axo/pieces.mjs'),M=await import('../axo/model.mjs');return {G,P,M}};
const R=[[0,0],[8,0],[8,6],[0,6]],Q=[[0,0],[8,0],[9,4],[5,7],[0,5]],L=[[0,0],[8,0],[8,3],[3,3],[3,6],[0,6]],eq=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' != '+b);
test('Roof profiles: exact fall, ridge, eaves, closed shell and volume for rectangular and irregular convex footprints',async()=>{const {G,P}=await main();
 for(const [p,n] of [[R,4],[Q,5]])for(const mode of ['shed','gable','hip','butterfly','mansard']){
  const q=G.roofSkin(p,{mode,pitch:40,direction:90,eave:.3,thick:.18});assert.ok(!q.error);
  assert.equal(q.cells.length,mode==='shed'?1:mode==='gable'||mode==='butterfly'?2:mode==='mansard'?n*2:n);
  eq(q.cells.reduce((s,c)=>s+G.area2(c.xy),0),q.area);eq(P.volume(q.faces),q.area*.18);
  const E=new Map(),key=a=>a.map(v=>Math.round(v*1e6)).join(',');
  for(const f of q.faces)f.forEach((a,i)=>{const b=f[(i+1)%f.length],k=[key(a),key(b)].sort().join('|');E.set(k,(E.get(k)||0)+1)});
  assert.ok([...E.values()].every(n=>n===2),'watertight shared edges');
  if(p===R){eq(q.area,8.6*6.6);if(mode==='hip'||mode==='gable'){eq(q.zMin,-.12);eq(q.zMax,1.38)}if(mode==='shed'){eq(q.zMin,-.12);eq(q.zMax,2.7)}if(mode==='butterfly')eq(q.zMin,0)}
 }
 assert.ok(!G.roofSkin(L).error);assert.equal(G.roofSkin(L,{mode:'gable'}).error,'convex');assert.equal(G.roofSkin([[0,0],[6,6],[0,6],[6,0]]).error,'convex');
 assert.equal(G.roofSkin(R,{pitch:0}).error,'parameters');
 const J=G.roofSkin(R,{mode:'hip',pitch:40,eave:0,thick:.18});const slopes=J.cells.map(c=>Math.hypot(...c.f.n));slopes.forEach(v=>eq(v,.4));
 const r=J.faces.flat().filter(p=>Math.abs(p[2]-J.zMax)<1e-6).map(p=>p.slice(0,2));assert.ok(r.some(p=>Math.abs(p[0]-3)<1e-6&&Math.abs(p[1]-3)<1e-6)&&r.some(p=>Math.abs(p[0]-5)<1e-6&&Math.abs(p[1]-3)<1e-6),'hip ridge length exactly 2m');
});
test('Auto roof footprint follows closed rectangular walls and rotation; refuses L, incomplete and enclosed patio',async()=>{const {G}=await main(),w=(x,y,len,rot)=>({t:'wall',x,y,len,th:.2,rot,h:2.7,z:0});
 const W=[w(0,-3,8,0),w(0,3,8,0),w(-4,0,6,90),w(4,0,6,90)],r=G.wallRectangle(W);eq(G.area2(r.pts),8.2*6.2);eq(r.z,2.7);
 const a=.42,X=W.map(p=>({...p,x:p.x*Math.cos(a)-p.y*Math.sin(a),y:p.x*Math.sin(a)+p.y*Math.cos(a),rot:p.rot+a*180/Math.PI}));eq(G.area2(G.wallRectangle(X).pts),8.2*6.2);assert.equal(G.wallRectangle(W.slice(1)),null);
 assert.equal(G.wallRectangle([...W,w(0,-1,2,0),w(0,1,2,0),w(-1,0,2,90),w(1,0,2,90)]),null);assert.equal(G.wallRectangle([...W,w(0,-1,5,0),w(0,1,5,0),w(-1,0,5,90),w(1,0,5,90)]),null,'inner court with long connecting walls also requires manual contour');
 assert.equal(G.wallRectangle([w(4,0,8,0),w(8,1.5,3,90),w(5.5,3,5,0),w(3,4.5,3,90),w(1.5,6,3,0),w(0,3,6,90)]),null);
});
test('Parametric roof is saved, rebuilt, visible on roof layer, exported and editable without changing walls',async()=>{const {G,P,M}=await main(),C=await import('../axo/colors.mjs'),plan=await import('../axo/plan.mjs');
 const wall={o:'wall',x:0,y:-3,r:0,p:{w:8,t:.2,h:2.7}},raw={o:'roofskin',pts:R,p:{mode:'hip',pitch:40,direction:90,eave:.3,thick:.18},z:2.7,mt:'rooftile',tint:true};
 const e=P.cleanPiece(raw);assert.ok(e);assert.equal(e.mt,'rooftile');assert.deepEqual(e.pts,R);assert.ok(P.cleanPiece({...raw,pts:L}));assert.equal(P.cleanPiece({...raw,pts:L,p:{...raw.p,mode:'gable'}}),null);
 const a=M.build({type:'blank',extra:[wall,e]}),b=M.build(JSON.parse(JSON.stringify(a.spec))),p=b.parts.find(q=>q.k==='roof');assert.ok(p&&p.t==='mesh');assert.equal(C.layerOf(p),'roofs');assert.equal(p.m,'rooftile');assert.deepEqual([a,b].map(m=>m.parts.filter(q=>q.t==='wall').map(({g,...p})=>p))[0],[a,b].map(m=>m.parts.filter(q=>q.t==='wall').map(({g,...p})=>p))[1]);eq(P.volume(P.polys(e)),G.roofSkin(R,e.p).area*.18);
 const g=P.cleanPiece({...e,p:{...e.p,mode:'shed',pitch:60},mt:'metal'});assert.ok(g);assert.notEqual(M.build({type:'blank',extra:[wall,g]}).bounds.max[2],b.bounds.max[2]);assert.equal(g.mt,'metal');
 const dx=plan.toDXF(b,'3d',{layerOf:C.layerOf,solids:M.solids,faces:M.faces,names:{}});assert.match(dx,/3DFACE/);assert.match(dx,/roofs/i);
});

test('All roof profiles make a closed roof cap in AXO vertical sections',async()=>{const {M}=await main(),C=await import('../axo/caps.mjs');for(const mode of ['shed','gable','hip','butterfly','mansard']){const m=M.build({type:'blank',extra:[{o:'roofskin',pts:R,z:2.7,p:{mode,pitch:40,direction:90,eave:.3,thick:.18}}]}),p=m.parts.find(p=>p.k==='roof');for(const x of [1,4,6.3]){const L=C.loops(p,[1,0,0],x);assert.equal(L.length,1);assert.ok(L[0].length>=4);assert.ok(L[0].every(v=>Math.abs(v[0]-x)<1e-6));}}});

test('Exact single-loop orthogonal L/T equal-pitch hip: valleys, ridges, rotated eaves, oriented manifold and true volume',async()=>{const {G,P,M}=await main(),C=await import('../axo/caps.mjs'),T=[[0,0],[8,0],[8,3],[5,3],[5,7],[3,7],[3,3],[0,3]],U=[[0,0],[8,0],[8,7],[5,7],[5,3],[3,3],[3,7],[0,7]],rot=(p,a)=>p.map(([x,y])=>[12+x*Math.cos(a)-y*Math.sin(a),-7+x*Math.sin(a)+y*Math.cos(a)]),len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),key=a=>a.map(v=>Math.round(v*1e6)).join(',');
 for(const P0 of [L,T])for(const pts of [P0,rot(P0,.57)])for(const eave of [0,.3]){
  const q=G.roofSkin(pts,{mode:'hip',pitch:40,eave,thick:.18});assert.ok(!q.error,JSON.stringify(q));assert.ok(q.orthogonal);
  const per=P0.reduce((s,a,i)=>s+len(a,P0[(i+1)%P0.length]),0);eq(q.area,G.area2(P0)+per*eave+4*eave*eave);eq(q.zMin,-.4*eave);eq(q.zMax,.78);
  eq(q.cells.reduce((s,c)=>s+G.area2(c.xy),0),q.area);eq(P.volume(q.faces),q.area*.18);
  const E=new Map();for(const f of q.faces)f.forEach((a,i)=>{const b=f[(i+1)%f.length],ka=key(a),kb=key(b),k=[ka,kb].sort().join('|'),r=E.get(k)||[0,0];assert.notEqual(ka,kb);r[0]++;r[1]+=ka<kb?1:-1;E.set(k,r)});
  assert.ok([...E.values()].every(([n,d])=>n===2&&d===0),'oriented watertight edge manifold');
  for(const c of q.cells){eq(Math.hypot(...c.f.n),.4);for(const v of c.xy)assert.ok(q.faces.some(f=>f.some(x=>len(x,v)<1e-6&&Math.abs(x[2]-(v[0]*c.f.n[0]+v[1]*c.f.n[1]+c.f.c+.18))<1e-6)))}
  assert.ok(q.creases.length>=6);assert.equal(q.cells.length,P0.length,'each test footprint has one planar face per boundary edge; no coplanar subdivision');
 }
 const l=G.roofSkin(L,{pitch:40,eave:0,thick:.18}),has=(r,a,b)=>r.creases.some(([x,y])=>len(x,a)<1e-6&&len(y,b)<1e-6||len(x,b)<1e-6&&len(y,a)<1e-6);
 assert.ok(has(l,[3,3],[1.5,1.5]),'reflex valley from inner corner');assert.ok(has(l,[1.5,1.5],[6.5,1.5]),'horizontal ridge');assert.ok(has(l,[1.5,1.5],[1.5,4.5]),'vertical ridge');const th=G.roofSkin(T,{pitch:40,eave:0,thick:.18});assert.ok(has(th,[3,3],[4,2])&&has(th,[5,3],[4,2]),'T reflex valleys meet at exact wavefront split');assert.ok(has(th,[4,2],[4,6]),'T stem ridge');
 assert.equal(G.roofSkin(U).error,'convex');assert.equal(G.roofSkin([[0,0],[8,0],[8,3],[3,4],[3,6],[0,6]]).error,'convex');assert.equal(G.roofSkin([L,[[1,1],[2,1],[2,2],[1,2]]]).error,'convex');
 const m=M.build({type:'blank',extra:[{o:'roofskin',pts:L,z:2.7,p:{mode:'hip',pitch:40,eave:0,thick:.18}}]}),part=m.parts.find(p=>p.k==='roof');assert.ok(part?.t==='mesh');for(const x of [1,4,6.8]){const v=C.loops(part,[1,0,0],x);assert.equal(v.length,1);assert.ok(v[0].length>=4);assert.ok(v[0].every(q=>Math.abs(q[0]-x)<1e-6))}
});