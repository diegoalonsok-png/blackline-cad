'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
const slab=(x=1.5,y=0,r=0,l='MACETEROS',p={})=>({o:'slab',x,y,z:3,r,l,p:{w:2,d:1,h:.2,...p}});
const wall=(x=.35,y=0,r=90,z=3.2)=>({o:'wall',x,y,z,r,p:{w:3,t:.3,h:2.7}});
const raw=extra=>({type:'blank',ground:'none',extra});
test('outdoor fall requires explicit exterior semantics and one contacting wall or chosen direction, never proximity alone',async()=>{
 const D=await import('../axo/drainage.mjs');
 for(const [e,w,d] of [[slab(),wall(),'x+'],[slab(-1.5,0,0,'BALCON_EXTERIOR'),wall(-.35),'x-'],[slab(0,1.5,90,'TERRAZA'),wall(0,.35,180),'x+']]){
  const q=D.drainageOf(e,[w]);assert.equal(q.active,true);assert.equal(q.direction,d);assert.equal(q.source,'contact');near(q.slope,.01);
 }
 assert.equal(D.drainageOf(slab(1.5,0,0,'LOSAS'),[wall()]).eligible,false);assert.equal(D.drainageOf(slab(1.5,0,0,'LOSA_EXTERIOR'),[wall()]).active,true);
 assert.equal(D.drainageOf(slab(1.5,0,0,'MACETEROS_INTERIOR'),[wall()]).eligible,false);
 assert.equal(D.drainageOf(slab(1.5,0,0,'AZOTEA_CUBIERTA'),[wall()]).eligible,false);
 assert.equal(D.drainageOf(slab(),[{...wall(.35,-.3),p:{...wall().p,w:.7}},{...wall(.35,.3),p:{...wall().p,w:.7}}]).direction,'x+','split collinear facade is combined without guessing');
 assert.equal(D.drainageOf(slab(),[wall(.0)]).active,false,'mere nearby wall does not establish direction');
 assert.equal(D.drainageOf(slab(),[wall(),wall(2.65)]).active,false,'two opposing wall contacts are ambiguous');
 assert.equal(D.drainageOf(slab(),[wall(.35,0,90,0)]).active,false,'different level');
 assert.equal(D.drainageOf(slab(1.5,0,0,'MACETEROS',{fallDirection:'x-'}),[wall()]).reason,'conflict');
 const a=slab(1.5,0,0,'LOSAS',{drainageUse:'outdoor',fallDirection:'y-'});assert.equal(D.drainageOf(a,[]).direction,'y-');
 assert.equal(D.drainageOf({...a,p:{...a.p,drainageUse:'off'}},[]).active,false);
 assert.ok(D.drainageAudit([slab()]).some(q=>q.code==='drainage-direction'));
 assert.equal(D.repairDrainage([{...slab(),ry:3}]).fixed,0,'ambiguous surface is not edited');
});
test('actual AXO mesh drops exactly 1 cm/m towards exterior, retains level and thickness, and exports 3D faces',async()=>{
 const {build,faces,solids}=await import('../axo/model.mjs'),{layerOf}=await import('../axo/colors.mjs'),{toDXF}=await import('../axo/plan.mjs'),D=await import('../axo/drainage.mjs');
 const topOf=p=>{let top,bottom;faces(p,(q,n)=>{if(n[2]>.99)top=q;if(n[2]<-.99)bottom=q});assert.ok(top&&bottom);return {top,bottom}};
 const prove=(e,w,dir)=>{
  const m=build(raw([e,w])),part=m.parts.find(p=>p.own===1);assert.equal(part.t,'mesh');
  const {top,bottom}=topOf(part),projection=p=>p[0]*dir[0]+p[1]*dir[1],sort=q=>q.slice().sort((a,b)=>projection(a)-projection(b));const T=sort(top),B=sort(bottom);
  near(T[0][2],3.2);near((T[0][2]-T.at(-1)[2])/(projection(T.at(-1))-projection(T[0])),.01);
  for(const t of T){const b=B.find(q=>Math.hypot(q[0]-t[0],q[1]-t[1])<1e-8);assert.ok(b);near(t[2]-b[2],.2)}
  return m;
 };
 const right=prove({...slab(),ry:9},wall(),[1,0]),left=prove(slab(-1.5,0,0,'BALCON_EXTERIOR'),wall(-.35),[-1,0]);
 prove(slab(0,1.5,90,'TERRAZA'),wall(0,.35,180),[0,1]);
 const mirrored=prove({...slab(),m:1},wall(),[1,0]);
 const explicit=build(raw([slab(0,0,35,'LOSAS',{drainageUse:'outdoor',fallDirection:'y-'})]));assert.equal(explicit.parts[0].t,'mesh');
 const reversed=build(raw([slab(0,0,0,'LOSAS',{drainageUse:'outdoor',fallDirection:'x-'})]));assert.equal(reversed.parts[0].t,'mesh');const R=topOf(reversed.parts[0]).top.sort((a,b)=>a[0]-b[0]);near(R.at(-1)[2]-R[0][2],.02);
 const flat=build(raw([slab(1.5,0,0,'LOSAS'),wall()]));assert.equal(flat.parts.find(p=>p.own===1).t,'box');
 // Direct DXF exporter consumes the same sloped mesh faces, not a text arrow.
 const dxf=toDXF(right,'3d',{layerOf,solids,faces,names:{},nameOf:()=>''}),lines=dxf.trim().split(/\r?\n/).map(v=>v.trim()),zs=[];let isPlanter=false;
 for(let i=0;i+1<lines.length;i+=2){const g=+lines[i],v=lines[i+1];if(g===0)isPlanter=false;if(g===8&&v==='MACETEROS')isPlanter=true;if(isPlanter&&g>=30&&g<=33)zs.push(+v)}
 assert.ok(zs.some(z=>Math.abs(z-3.2)<1e-8));assert.ok(zs.some(z=>Math.abs(z-3.18)<1e-8));assert.ok(zs.some(z=>Math.abs(z-2.98)<1e-8));
});
test('Foreman normalizes explicit drainage tilt only, untouched interior slab, roof and stair-hole geometry, persistent through rebuild',async()=>{
 const {build}=await import('../axo/model.mjs'),D=await import('../axo/drainage.mjs'),{review3D}=await import('../axo/revision-3d.mjs');
 const a={...slab(),ry:6},w=wall(),inside=slab(-3,1,0,'LOSAS_INTERIORES'),roof={o:'flatroof',x:-2,y:4,z:6,r:0,p:{w:3,d:2,h:.25,b:0}},stair={o:'stair',x:-3,y:-4,z:0,r:0,p:{h:3.2,w:1,d:.28,r:.18}},side=slab(-4,-4,0,'LOSA_INTERIOR'),extra=[a,w,inside,roof,stair,side],M=build(raw(extra));
 assert.ok(D.drainageAudit(M.spec.extra).some(q=>q.code==='drainage-legacy-tilt'));
 const repaired=review3D(M,{repair:true});assert.ok(repaired.fixed>=1);assert.equal(repaired.model.spec.extra[0].ry,undefined);
 const only=(m,i)=>m.parts.filter(p=>p.own===i);
 for(const i of [3,4,5,6])assert.deepEqual(only(M,i),only(repaired.model,i),'interior/roof/stair/slab boundary unchanged');
 assert.equal(repaired.left.some(q=>q.code==='drainage-legacy-tilt'),false);
 assert.deepEqual(only(repaired.model,1),only(build(repaired.model.spec),1),'same geometric rule on reopen/export');
});

test('existing labeled terrace deck is classified only with an actual door; joined assumed decks need review',async()=>{
 const D=await import('../axo/drainage.mjs'),r=[0,0,6,3.8],plan={labels:[{x:3,y:3.35,s:'Terraza'}]},d={o:'door',x:3,y:3.8,r:0};
 assert.equal(D.terraceDeck(r,[r],plan,[d]).fallDirection,'auto');
 assert.equal(D.terraceDeck(r,[r,[6,0,8,3.8]],plan,[d]).fallDirection,'unset');
 assert.equal(D.terraceDeck(r,[r],plan,[]).review,'terrace-label-no-access');
 assert.equal(D.terraceDeck(r,[r],{labels:[{x:3,y:3.35,s:'Cubierta verde'}]},[d]),null);
 assert.equal(D.terraceDeck(r,[r],{labels:[{x:3,y:3.35,s:'Jardinera'}]},[d]),null);
});
test('actual Casa Gabriela public DXF retains stair and green roof and never invents a planter',async()=>{
 const fs=require('node:fs'),vm=require('node:vm'),{build}=await import('../axo/model.mjs'),{planOf,piecesOf}=await import('../axo/plan.mjs'),{revised}=await import('../axo/revision.mjs'),D=await import('../axo/drainage.mjs');
 globalThis.window=globalThis;
 if(!globalThis.CAD2DDxfParser)vm.runInThisContext(fs.readFileSync('cad-dxf-parser.js','utf8'));
 const src=fs.readFileSync('assets/ambientes/v1/amb-casa-2p-01.dxf','utf8'),drawing=CAD2DDxfParser.parse(src,{explodeInserts:true,tagBlocks:true}),p=planOf(drawing),R=revised(p),extra=piecesOf(R,2.7,{roof:true}),M=build(raw(extra));
 assert.ok(R.levels?.length>=2);assert.ok(extra.some(e=>/stair$/.test(e.o)));assert.ok(extra.some(e=>e.o==='flatroof'&&e.p.v===true),'explicit green roof preserved');
 const labeled=extra.filter(e=>e.drainageSource);
 console.log('Casa Gabriela terrace candidates',JSON.stringify(labeled.map(e=>({o:e.o,l:e.l,source:e.drainageSource,p:e.p,review:e.drainageReview}))));
 assert.ok(labeled.length>=1,'explicit Terrace source label must survive as marked exterior slab or review warning');
 assert.ok(labeled.every(e=>/terraza/i.test(e.drainageSource)));
 assert.ok(!extra.some(e=>e.p?.drainageUse==='planter'),'VEGETACION is not planter geometry');
 assert.ok(extra.filter(e=>e.o==='flatroof'&&e.p.v).every(e=>!D.drainageOf(e,extra).active));
 for(const e of labeled)if(e.o==='slab'){assert.equal(e.p.h,.22,'existing modeled thickness retained');assert.equal(e.p.drainageUse,'outdoor');assert.equal(e.l,'TERRAZA_EXTERIOR')}
 // An ambiguous deck remains either an audited roof or a marked-but-flat
 // terrace; a verified direction is the only route to a sloped mesh.
 for(const [i,e] of M.spec.extra.entries())if(e.drainageSource){const d=D.drainageOf(e,M.spec.extra),part=M.parts.find(p=>p.own===i+1);console.log('Casa Gabriela drainage evidence',JSON.stringify({dir:d.direction,active:d.active,reason:d.reason,source:d.source,p:e.p,xyz:[e.x,e.y,e.z],walls:d.active?undefined:M.spec.extra.filter(w=>w.o==='wall'&&Math.abs(w.z-e.z)<.5).map(w=>[w.x,w.y,w.r,w.p.w,w.p.t,w.z])}));if(d.active){assert.equal(part.t,'mesh');const top=part.polys[1],a=top.map(v=>v[2]),span=d.direction.startsWith('x')?e.p.w:e.p.d;near(Math.max(...a)-Math.min(...a),span*.01);near(e.drainageNpt,3.20);near(Math.max(...a),3.22);near(Math.min(...a),3.18);const warning=D.drainageAudit(M.spec.extra).find(v=>v.piece===i+1&&v.code==='drainage-threshold');assert.ok(warning);near(warning.deltaM,.02)}else assert.ok(D.drainageAudit(M.spec.extra).some(q=>q.piece===i+1));}
});

test('Capataz desk surfaces unresolved exterior direction without proposing furniture moves',async()=>{
 const {scene}=await import('../axo/mesa-axo.mjs'),{look}=await import('../axo/obra.mjs');
 const walls=[wall(0,-2,0,0),wall(0,2,0,0),wall(-2,0,90,0),wall(2,0,90,0)].map(w=>({...w,p:{...w.p,w:4}}));
 const e={...slab(3.3,0,0,'LOSA_EXTERIOR',{fallDirection:'unset'}),z:0};
 const s=scene(raw([...walls,e]));assert.ok(s.levels.length);
 const a=s.levels.flatMap(L=>look(L)).filter(q=>q.code==='drainage-direction');
 assert.equal(a.length,1);assert.deepEqual(a[0].spot,[3.3,0]);assert.ok(!a[0].moves&&!a[0].doors);
});