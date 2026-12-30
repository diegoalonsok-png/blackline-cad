'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const T=(en,es)=>es,len=q=>Math.hypot(q.a[0]-q.b[0],q.a[1]-q.b[1]);
test('native hosted door/window details use only exact localized model intersections at independent physical scales',async()=>{
 const {build}=await import('../axo/model.mjs'),{hostedOpenings,openingDetailTypes,openingSectionGeometry,openingDetailCard,openingDetailArtwork,OPENING_DETAIL_SCALES}=await import('../axo/opening-detail-viewport.mjs');
 const wall={o:'wall',x:0,y:0,p:{w:6,h:2.8,t:.24},op:[{at:-1.5,w:1.2,sill:.85,h:1.15,st:'panes'},{at:1.2,w:.92,sill:0,h:2.1,door:true,st:'plain'},{at:2.5,w:.4,sill:.8,h:.6,void:true}]};
 const model=build({type:'blank',extra:[wall,{...wall,x:0,y:5,z:3.2,r:90,p:{w:6,h:3,t:.31},op:[{at:0,w:1.8,sill:.7,h:1.4,st:'sliding'}]},{o:'slab',x:0,y:0,z:-.2,p:{w:8,d:6,h:.2}}]}),before=JSON.stringify({spec:model.spec,parts:model.parts}),ops=hostedOpenings(model);
 assert.equal(ops.length,3);assert.deepEqual(ops.map(o=>[o.kind,o.width,o.height,o.thickness]),[['window',1.2,1.15,.24],['door',.92,2.1,.24],['window',1.8,1.4,.31]]);assert.equal(hostedOpenings(model,0).length,2);assert.equal(hostedOpenings(model,3.2).length,1);assert(!openingDetailTypes('door').some(x=>x.id==='sill'));assert(!openingDetailTypes('window').some(x=>x.id==='threshold'));assert(OPENING_DETAIL_SCALES.includes(15));
 for(const o of ops)for(const {id} of openingDetailTypes(o.kind)){
  const G=openingSectionGeometry(model,o,id);assert(G?.segments.length>0,o.key+' '+id);const [x0,y0,x1,y1]=G.extent;assert(G.segments.every(s=>[s.a,s.b].every(p=>p[0]>=x0-.00001&&p[0]<=x1+.00001&&p[1]>=y0-.00001&&p[1]<=y1+.00001)));assert(G.segments.every(s=>['wall','door','window','slab','roof','footing','foundation'].includes(s.kind)));
  const card=k=>openingDetailCard({id:'detail',ref:'D01',scale:k,openingType:id},o,model,T),a=card(50),b=card(20),c=card(15),d=card(10);assert(a&&b&&c&&d);assert(a.geometryCount===G.segments.length&&a.geometryCount===d.geometryCount);
  assert(Math.abs(len(a.prims[0])/len(b.prims[0])-20/50)<1e-8);assert(Math.abs(len(c.prims[0])/len(d.prims[0])-10/15)<1e-8);assert(Math.abs(len(a.prims[0])-len(G.segments[0])*20)<1e-8);assert(a.prims.every(p=>p.t==='line'?p.a[0]>=0&&p.a[1]>=0&&p.b[0]<=a.W&&p.b[1]<=a.H:p.p[0]>=0&&p.p[1]>=0&&p.p[1]<=a.H));
  const art=openingDetailArtwork(c,0,0,1);assert.match(art,/data-opening-scale="15"/);assert.match(art,/No es un detalle ejecutivo/);assert(!art.includes('data-reference-detail'));assert.match(art,/data-opening-layer/);
 }
 assert.equal(JSON.stringify({spec:model.spec,parts:model.parts}),before);
});
test('unhosted drawing, void and missing support do not acquire a false opening assembly',async()=>{const {build}=await import('../axo/model.mjs'),{hostedOpenings,openingSectionGeometry,openingDetailCard}=await import('../axo/opening-detail-viewport.mjs');const flat=build({type:'blank',extra:[]});assert.equal(hostedOpenings(flat).length,0);const M=build({type:'blank',extra:[{o:'wall',p:{w:4,h:2.8,t:.2},op:[{at:0,w:.9,sill:0,h:2.1,door:true}]}]}),o=hostedOpenings(M)[0],G=openingSectionGeometry(M,o,'threshold'),C=openingDetailCard({id:'x',ref:'x',scale:10,openingType:'threshold'},o,M,T);assert(G&&!G.slab);assert(C.prims.some(q=>q.s?.includes('no modelado')));assert.equal(openingSectionGeometry(M,o,'sill'),null);assert.equal(openingDetailCard({scale:7,openingType:'threshold'},o,M,T),null)});

test('full-height architectural sections include actual intersecting upper/lower supports and explicit foundation, never infer them',async()=>{
 const {build}=await import('../axo/model.mjs'),{hostedOpenings,openingSectionGeometry,openingDetailCard,openingDetailArtwork}=await import('../axo/opening-detail-viewport.mjs');
 const M=build({type:'blank',extra:[{o:'wall',x:0,y:0,p:{w:6,h:3,t:.24},op:[{at:0,w:1.4,sill:.9,h:1.2,st:'panes'}]},{o:'slab',x:0,y:0,z:-.2,p:{w:8,d:4,h:.2}},{o:'slab',x:0,y:0,z:3,p:{w:8,d:4,h:.25}},{o:'slab',x:0,y:0,z:-.65,p:{w:4,d:.82,h:.45}}]});
 const explicit=M.parts.find(q=>q.k==='slab'&&Math.abs(q.z+.65)<.001);assert(explicit);explicit.k='footing';
 const o=hostedOpenings(M)[0],before=JSON.stringify(M),g=openingSectionGeometry(M,o,'head');
 assert(g.lower&&g.upper&&g.foundation);assert.equal(g.hostBase,0);assert.equal(g.hostTop,3);assert(g.extent[1]<=-.649&&g.extent[3]>=3.249);
 assert(g.segments.some(q=>q.kind==='footing'));assert(g.fills.some(q=>q.kind==='wall'));assert(g.fills.some(q=>q.kind==='slab'));
 const card=k=>openingDetailCard({id:'detail',ref:'D01',scale:k,openingType:'head'},o,M,T),A=card(50),B=card(10);
 const dim=C=>C.dimensions.find(q=>q.kind==='host');assert.equal(len(dim(A)),60);assert.equal(len(dim(B)),300);
 assert(B.sectionHeight>=3.899&&B.H>=419);assert(B.H>A.H*3);assert.match(openingDetailArtwork(B),/data-opening-poche="footing"/);
 assert.equal(JSON.stringify(M),before);
 const upper=build({type:'blank',extra:[{o:'wall',x:0,y:0,z:3.2,p:{w:6,h:2.8,t:.24},op:[{at:0,w:1.4,sill:.9,h:1.2}]},{o:'slab',x:0,y:0,z:3,p:{w:8,d:4,h:.2}},{o:'slab',x:0,y:0,z:6,p:{w:8,d:4,h:.25}}]});const G=openingSectionGeometry(upper,hostedOpenings(upper)[0],'vertical');assert(G.lower&&G.upper&&!G.foundation);assert(G.extent[1]>=2.999&&G.extent[3]>=6.249);
});
