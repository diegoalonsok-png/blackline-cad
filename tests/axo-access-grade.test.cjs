'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const raw=(extra=[],accessGrade)=>({type:'blank',extra,...(accessGrade?{accessGrade}:{})});
const slab=(l,p={},x=0,r=0)=>({o:'slab',l,x,y:0,z:.2,r,p:{w:4,d:2,h:.18,...p}});
test('Exterior ground paving falls 1% only along explicit direction to verified drain or permitted street, not merely a wall',async()=>{
 const D=await import('../axo/drainage.mjs'),M=await import('../axo/model.mjs'),e=slab('SOLADO_EXTERIOR',{fallDirection:'x+'}),W={o:'wall',x:-2.1,y:0,z:0,r:90,p:{w:2,t:.2,h:2.7}};
 assert.equal(D.drainageOf(e,[W]).reason,'destination');
 assert.equal(D.drainageOf({...e,p:{...e.p,fallDirection:'auto',fallDestination:'street-approved'}},[W]).reason,'direction');
 const confirmed={...e,p:{...e.p,fallDestination:'street-approved'}},q=D.drainageOf(confirmed,[W]);assert.equal(q.active,true);assert.equal(q.destination,'street-approved');
 const drain=slab('PISO_EXTERIOR',{fallDirection:'y-',fallDestination:'drain'},8,35);assert.equal(D.drainageOf(drain).active,true);
 const inside=slab('LOSAS',{fallDirection:'x+',fallDestination:'street-approved'},14),roof=slab('CUBIERTA',{drainageUse:'paving',fallDirection:'x+',fallDestination:'drain'},20);
 assert.equal(D.drainageOf(inside).active,false);assert.equal(D.drainageOf(roof).active,false);
 const b=M.build(raw([confirmed,drain,inside,roof])),parts=b.spec.extra.map((_,i)=>b.parts.find(p=>p.own===i+1));
 assert.equal(parts[0].t,'mesh');near(Math.max(...parts[0].polys[1].map(v=>v[2]))-Math.min(...parts[0].polys[1].map(v=>v[2])),.04);
 assert.equal(parts[1].t,'mesh');near(Math.max(...parts[1].polys[1].map(v=>v[2]))-Math.min(...parts[1].polys[1].map(v=>v[2])),.02);
 assert.equal(parts[2].t,'box');assert.equal(parts[3].t,'box');assert.equal(b.spec.extra[0].p.fallDestination,'street-approved');
 assert.equal(D.drainageOf(slab('BALCON',{fallDirection:'x+'})).active,true,'existing balcony outward rule preserved');
 assert.ok(D.drainageAudit([e]).some(v=>v.code==='drainage-destination'));assert.deepEqual(M.build(JSON.parse(JSON.stringify(b.spec))).spec.extra,b.spec.extra);
});
test('Measured sidewalk/FFL conflict is a warning, never a source geometry shift or invented access',async()=>{
 const M=await import('../axo/model.mjs'),G=await import('../axo/access-grade.mjs'),R=await import('../axo/revision-3d.mjs'),W=[{o:'wall',x:0,y:-2,r:0,z:.25,p:{w:4,t:.2,h:2.7}},{o:'wall',x:0,y:2,r:0,z:.25,p:{w:4,t:.2,h:2.7}},{o:'wall',x:2,y:0,r:90,z:.25,p:{w:4,t:.2,h:2.7}},{o:'wall',x:-2,y:0,r:90,z:.25,p:{w:4,t:.2,h:2.7}}],extra=[...W,slab('LOSAS')],base=M.build(raw(extra)),m=M.build(raw(extra,{mode:'measured',sidewalk:.15,floor:.25}));
 assert.deepEqual(m.parts,base.parts);assert.deepEqual(m.spec.extra,base.spec.extra);assert.equal(m.spec.accessGrade.applyNative,false);
 const findings=G.gradeAudit(m.spec,m);const w=findings.find(v=>v.code==='access-grade-minimum');assert.ok(w);near(w.deltaM,.10);assert.ok(findings.some(v=>v.code==='accessibility-review'));
 const checked=R.review3D(m,{repair:true});assert.ok(checked.left.some(v=>v.code==='access-grade-minimum'));assert.equal(checked.model.spec.accessGrade.floor,.25);
 const missing=M.build(raw(extra,{mode:'measured',floor:.25}));assert.equal(missing.spec.accessGrade.sidewalk,null);assert.ok(G.gradeAudit(missing.spec).some(v=>v.code==='access-datum-missing'));assert.deepEqual(missing.parts,base.parts);
 const proposed=M.build({...raw(extra,{mode:'proposed',sidewalk:.15,floor:.25,applyNative:true}),planRaised:true});assert.equal(proposed.spec.accessGrade.applyNative,false);assert.deepEqual(proposed.parts,base.parts);
});
test('Only explicitly enabled new native house adjusts actual FFL to project difference; no access structures created',async()=>{
 const M=await import('../axo/model.mjs'),G=await import('../axo/access-grade.mjs'),base=M.build({type:'house',p:{floors:2,pilotis:false,pool:false}}),draft=M.build({...base.spec,accessGrade:{mode:'proposed',sidewalk:.35,floor:.40,applyNative:true}});
 assert.equal(draft.spec.accessGrade.applyNative,true);near(draft.spec.accessGrade.requestedFloor,.40);near(draft.spec.accessGrade.floor,.55);near(Math.min(...draft.parts.filter(p=>p.t==='wall').map(p=>p.z)),.55);
 assert.equal(draft.parts.length,base.parts.length);assert.equal(draft.parts.filter(p=>p.k==='stair').length,base.parts.filter(p=>p.k==='stair').length);
 for(let i=0;i<base.parts.length;i++){const a=base.parts[i],b=draft.parts[i];if(a.t==='wall'){near(a.x,b.x);near(a.y,b.y);near(a.h,b.h);near(b.z-a.z,.25)}}
 assert.ok(G.gradeAudit(draft.spec,draft).some(v=>v.code==='accessibility-review'));assert.ok(!G.gradeAudit(draft.spec,draft).some(v=>v.code==='access-grade-minimum'));
 const persisted=M.build(JSON.parse(JSON.stringify(draft.spec)));near(Math.min(...persisted.parts.filter(p=>p.t==='wall').map(p=>p.z)),.55);
 const after=M.build({...draft.spec,extra:[slab('LOSAS',{},100)]});near(Math.min(...after.parts.filter(p=>p.t==='wall').map(p=>p.z)),.55);
 const noDatum=M.build({...base.spec,accessGrade:{mode:'proposed',floor:.40,applyNative:true}});assert.equal(noDatum.spec.accessGrade.applyNative,false);assert.deepEqual(noDatum.parts,base.parts);
 const old=M.build({...base.spec,accessGrade:{mode:'measured',sidewalk:.35,floor:.40,applyNative:true}});assert.equal(old.spec.accessGrade.applyNative,false);assert.deepEqual(old.parts,base.parts);
 const imported=M.build({...base.spec,extra:[slab('LOSAS')],accessGrade:{mode:'proposed',sidewalk:.35,floor:.40,applyNative:true}});assert.equal(imported.spec.accessGrade.applyNative,false);
});

test('New project datum is opt-in by creation route; DXF raw source Z or explicit level evidence blocks guessed defaults',async()=>{const G=await import('../axo/access-grade.mjs'),M=await import('../axo/model.mjs');const native={type:'house',p:{pilotis:false,floors:1}},n=M.build(G.newNativeHouse(native));near(Math.min(...n.parts.filter(p=>p.t==='wall').map(p=>p.z)),.2);assert.equal(n.spec.accessGrade.sidewalk,0);assert.deepEqual(G.newNativeHouse({...native,levels:[{n:'PB',z:1.2}]}),{...native,levels:[{n:'PB',z:1.2}]});const d=(a,b)=>['0','SECTION','2','ENTITIES','0','LINE','10','0','20','0','30',a,'11','10','21','0','31',b,'0','ENDSEC','0','EOF'].join('\n');assert.deepEqual(G.sourcePlanDatum(d(0,0),1),{kind:'flat'});assert.deepEqual(G.sourcePlanDatum(d(1.2,1.2),1),{kind:'source-z',z:1.2});assert.deepEqual(G.sourcePlanDatum(d(1.2,1.3),1),{kind:'ambiguous'});assert.deepEqual(G.sourcePlanDatum(d(0,0),1,[{s:'NPT +1.20'}]),{kind:'ambiguous'});const source=[{o:'wall',z:0,x:0,y:0,p:{}},{o:'slab',z:-.2,p:{h:.2}}],shift=G.shiftRaised(source,.2);assert.deepEqual(shift.map(p=>p.z),[.2,0]);assert.deepEqual(source.map(p=>p.z),[0,-.2]);const P=await import('../axo/plan-elevations.mjs'),metres=n.spec.accessGrade;for(const region of ['AR','US','EU']){const p={region,reference:region==='AR'?'sidewalk':'house'},m=M.build({...n.spec,accessGrade:{...metres,presentation:p}});assert.deepEqual(m.parts,n.parts);assert.equal(m.spec.accessGrade.floor,.2);assert.equal(m.spec.accessGrade.sidewalk,0);const datum=P.gradeDatum(m.spec,[.2,3.1]);near(datum,region==='AR'?0:.2);const label=P.spotLabel(P.levelValue(.2,m.spec,[.2,3.1]),'es');assert.equal(label,region==='AR'?'NPT +0,20 m':region==='US'?'FFE ±0′–0″':'NPT ±0,00 m');if(region==='US')assert.equal(P.levelText(-.2,'es','US'),'≈ −0′–7.87″');}const custom={...n.spec,accessGrade:{...metres,presentation:{region:'EU',reference:'custom',custom:-.4}}};near(P.gradeDatum(custom,[.2,3.1]),-.4);assert.deepEqual(M.build(custom).parts,n.parts);});
