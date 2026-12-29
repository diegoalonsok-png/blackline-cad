'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const load=Promise.all([import('../axo/mep-quantities.mjs'),import('../axo/mep-sheet.mjs'),import('../axo/mep-quantities-ui.mjs')]);
const trace=(a,b,layer,own=1,rgb)=>({t:'bar',k:'line',a,b,lay:layer,own,mepRGB:rgb});
const native=(o,l,p,rest={})=>({o,l,p,x:0,y:0,z:0,...rest});
const row=(r,s,k,f=0)=>r.rows.find(q=>q.system===s&&q.source===k&&q.floor===f);
test('2D DXF traces preserve explicit layers and colours, merge reversed and partially overlapping geometry, never assert 3D/conductor metres',async()=>{
 const [{mepQuantities,unionSegments,cleanCircuitRows},{mepSourceGroups},{mepCSV}]=await load;
 const source=mepSourceGroups({segs:[[0,0,4,0,'AGUA_FRIA',0,'#123456'],[4,0,0,0,'AGUA_FRIA'],[2,0,6,0,'AGUA_FRIA'],[3,0,3,2,'AGUA_FRIA'],[0,0,4,0,'AGUA_CALIENTE'],[0,0,10,0,'PLUMBING']],mepLabels:[{x:1,y:1,layer:'ELECTRICIDAD',s:'C1'}]});
 assert.equal(source.length,1);
 const model={spec:{extra:source},parts:source[0].parts.map(p=>({...p,own:1}))};
 const r=mepQuantities(model,{levels:[0,3]});
 assert.equal(row(r,'cold','graphic-2d').projectedM,8);
 assert.equal(row(r,'cold','graphic-2d').overlapRemovedM,6);
 assert.equal(row(r,'cold','graphic-2d').true3DM,null);
 assert.deepEqual(row(r,'cold','graphic-2d').colours,['#123456']);
 assert.equal(row(r,'hot','graphic-2d').projectedM,4);
 assert.equal(r.rows.length,2);
 assert.equal(r.circuits.length,0);
 assert.ok(r.issues.some(q=>q.code==='source-tags-not-circuit-assignment'));
});
test('native route centerline actual 3D/2D with size and transformed scale, repetitions and floor boundaries',async()=>{
 const [{mepQuantities,unionSegments,cleanCircuitRows},{mepSourceGroups},{mepCSV}]=await load;
 const extra=[native('water','AGUA_FRIA',{w:.04,z:.28},{pts:[[0,0],[3,0],[3,4]],s:2,r:90,rep:{n:2,x:12,z:3}}),native('downpipe','CLOACALES',{w:.11,h:6},{x:10,y:2}),native('water','AGUA_CALIENTE',{w:.02,z:0},{pts:[[0,0],[3,0]],rx:0,ry:90})];
 const r=mepQuantities({spec:{extra},parts:[]},{levels:[0,3,6]});
 assert.equal(row(r,'cold','modeled-centerline',0).true3DM,14);
 assert.equal(row(r,'cold','modeled-centerline',3).true3DM,14);
 assert.equal(row(r,'cold','modeled-centerline',0).details[0].meta.diameter,.08);
 assert.equal(row(r,'sewer','modeled-centerline',0).true3DM,3);
 assert.equal(row(r,'sewer','modeled-centerline',3).projectedM,0);
 assert.equal(row(r,'sewer','modeled-centerline',3).true3DM,3);
 const hot=r.rows.filter(q=>q.system==='hot');assert.ok(Math.abs(hot.reduce((n,q)=>n+q.true3DM,0)-3)<1e-5);assert.equal(hot.reduce((n,q)=>n+q.projectedM,0),0);
});
test('coincident physical routes with indistinguishable geometry count once, conflicting diameter enters review',async()=>{
 const [{mepQuantities,unionSegments,cleanCircuitRows},{mepSourceGroups},{mepCSV}]=await load;
 const extra=[native('water','AGUA_FRIA',{w:.03,z:0},{pts:[[0,0],[4,0]]}),native('water','AGUA_FRIA',{w:.03,z:0},{pts:[[4,0],[0,0]]}),native('water','AGUA_FRIA',{w:.04,z:-.005},{pts:[[2,0],[6,0]]})];
 const r=mepQuantities({spec:{extra},parts:[]},{levels:[0]});
 const q=row(r,'cold','modeled-centerline');
 assert.equal(q.true3DM,6);assert.equal(q.projectedM,6);assert.equal(q.overlapRemovedM,6);
 assert.deepEqual(q.details.map(d=>[d.meta.kind,d.length]),[['water',2],['review-overlap',2],['water',2]]);
 assert.ok(r.issues.some(q=>q.code==='conflicting-overlap'));
});
test('same projected plan geometry at distinct height is not double counted in 2D, both physical routes remain 3D',async()=>{
 const [{mepQuantities,unionSegments,cleanCircuitRows},{mepSourceGroups},{mepCSV}]=await load;
 const extra=[native('water','AGUA_FRIA',{w:.04,z:0},{pts:[[0,0],[4,0]]}),native('water','AGUA_FRIA',{w:.04,z:1},{pts:[[0,0],[4,0]]})];
 const r=mepQuantities({spec:{extra},parts:[]},{levels:[0]});
 assert.equal(row(r,'cold','modeled-centerline').projectedM,4);assert.equal(row(r,'cold','modeled-centerline').true3DM,8);
});
test('explicit fixtures counted once per instance, not CAD symbols or model face edges; no default routes or circuit inference',async()=>{
 const [{mepQuantities,unionSegments,cleanCircuitRows},{mepSourceGroups},{mepCSV}]=await load;
 const extra=[native('light','ELECTRICIDAD',{}, {z:2.2,rep:{n:3,x:1}}),native('light','ELECTRICIDAD',{}, {z:2.2}),native('socket','',{}, {x:2,z:0}),native('board','ELECTRICIDAD',{}),native('wc','',{}),native('bidet','',{}, {x:1}),native('water','AGUA_FRIA',{w:.04,z:.2}),native('downpipe','unspecified',{w:.11,h:3})];
 const model={spec:{extra},parts:[trace([0,0,0],[3,0,0],'ELECTRICIDAD',3)]},before=JSON.stringify(model);
 const r=mepQuantities(model,{levels:[0],circuits:[{id:'C7',floor:'PB',sectionMm2:'2,5',voltageV:'230',currentA:'',protection:'',sourceRef:'manual check'}]});
 assert.equal(JSON.stringify(model),before);
 assert.equal(r.fixtures.find(x=>x.kind==='light').count,3);assert.equal(r.fixtures.find(x=>x.kind==='socket').count,1);
 assert.equal(r.fixtures.find(x=>x.kind==='wc').system,'unassigned');assert.equal(r.fixtures.find(x=>x.kind==='bidet').count,1);
 assert.equal(r.rows.filter(x=>x.source==='modeled-centerline').length,0);
 assert.ok(r.issues.some(x=>x.code==='route-geometry-required'));assert.ok(r.issues.some(x=>x.code==='unclassified-route'));
 assert.equal(r.circuits.length,1);assert.equal(r.circuits[0].sectionMm2,'2.5');assert.equal(r.circuits[0].currentA,'');assert.equal(r.circuits[0].protection,'');
 assert.equal(cleanCircuitRows([{id:'C1',currentA:'1+1',sectionMm2:'-2'}])[0].sectionMm2,'');
 assert.equal(cleanCircuitRows([{id:'C0',currentA:'0'}])[0].currentA,'0');
});
test('non-collinear and crossing geometry unique; zero-length ignored',async()=>{
 const [{mepQuantities,unionSegments,cleanCircuitRows},{mepSourceGroups},{mepCSV}]=await load;
 const meta={kind:'graphic',diameter:null},s=(a,b,ref)=>({a,b,meta,ref});
 const q=unionSegments([s([0,0,0],[2,2,0],'a'),s([1,1,0],[3,3,0],'b'),s([0,3,0],[3,0,0],'c'),s([0,0,0],[0,0,0],'d')]);
 assert.ok(Math.abs(q.length-6*Math.SQRT2)<1e-6);
});

test('CSV keeps circuit inputs explicit, blanks, region and neutralizes spreadsheet formula injection',async()=>{
 const [{mepQuantities},{mepSourceGroups},{mepCSV}]=await load;
 const r=mepQuantities({spec:{extra:[]},parts:[]},{levels:[0],circuits:[{id:'C1',floor:'PB',description:'=1+1',sectionMm2:'2,5'}]});
 const csv=mepCSV(r,r.circuits,(_,es)=>es,{region:'ar',jurisdiction:'Buenos Aires',edition:'2026'});
 assert.match(csv,/Buenos Aires/);assert.match(csv,/Argentina/);assert.match(csv,/'=1\+1/);assert.match(csv,/"C1";"PB";"'=1\+1";"";"2\.5";"";"";"";""/);assert.match(csv,/profesional habilitado/);
});
test('AXO model build preserves native centerline and actual source layers',async()=>{
 const [{mepQuantities},{mepSourceGroups}]=await load;
 const {build}=await import('../axo/model.mjs');
 const source=mepSourceGroups({segs:[[0,0,4,0,'AGUA_FRIA'],[2,0,6,0,'AGUA_FRIA']]});
 const spec={type:'blank',p:{w:20,d:16},ink:'plugin',seed:7,ground:'none',extra:[...source,{o:'water',l:'AGUA_FRIA',p:{w:.03,z:.2},pts:[[0,0],[3,0]],x:0,y:0,z:0},{o:'downpipe',l:'CLOACALES',p:{w:.11,h:3},x:4,y:0,z:0},{o:'light',p:{w:.4,d:.4},x:2,y:2,z:2.2}]};
 const model=build(spec), q=mepQuantities(model,{spec:model.spec,levels:[0,3]});
 assert.equal(row(q,'cold','graphic-2d').projectedM,6);assert.equal(row(q,'cold','modeled-centerline').true3DM,3);assert.equal(row(q,'sewer','modeled-centerline').true3DM,3);assert.equal(q.fixtures.find(x=>x.kind==='light').count,1);
});
