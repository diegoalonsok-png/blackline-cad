const test=require('node:test'),assert=require('node:assert/strict');
test('bathroom role and crop derive only from named source records and measured room spans',async()=>{
 const {drainRole,wetRoomBounds}=await import('../axo/bathroom-drainage.mjs'),{mepSystem,overlaySVG}=await import('../axo/mep-sheet.mjs');
 assert.equal(mepSystem('MEP AGUAS RESIDUALES'),'sewer');assert.equal(mepSystem('MEP CLOACAL TRONCAL'),'sewer');assert.equal(mepSystem('DESAGUE SANITARIO PLUVIAL'),null);
 assert.equal(drainRole({layer:'AGUAS RESIDUALES'}),'branch');assert.equal(drainRole({layer:'MEP CLOACAL TRONCAL'}),'main');assert.equal(drainRole({layer:'SEWER'}),'unknown');assert.equal(drainRole({layer:'TRONCAL RAMAL'}),'unknown');
 assert.equal(drainRole({layer:'CLOACAL',symbol:{role:'branch'}}),'branch');
 const G=[{system:'sewer',a:[0,0],b:[4,0],layer:'CLOACAL TRONCAL'},{system:'sewer',a:[1,1],b:[1,0],layer:'AGUAS RESIDUALES'},{system:'cold',a:[8,8],b:[9,9],layer:'AGUA FRIA'}];
 assert.deepEqual(wetRoomBounds([{name:{en:'Bathroom',es:'Baño'},spans:[{x0:0,y0:0,x1:2,y1:2}]}],G,{margin:.5}),[-.5,-.5,4.5,2.5]);
 assert.equal(wetRoomBounds([{name:{en:'Living room',es:'Estar'},spans:[{x0:0,y0:0,x1:2,y1:2}]}],G),null);
 const x=overlaySVG(G,['sewer'],p=>p.join(' '),{},{bathroom:true,scale:100});assert.match(x,/data-drain-role="main"[^>]*stroke="#c32222"/);assert.match(x,/data-drain-role="branch"[^>]*stroke="#805027"/);assert.doesNotMatch(x,/data-mep-system="cold"/);
 assert.doesNotMatch(overlaySVG(G,['sewer'],p=>p.join(' '),{},{scale:100}),/data-drain-role/,'generic MEP rendering unaffected');
});
test('bathroom drawings retain exact native single-line run at 1:100 and explicit fitting widths at 1:50',async()=>{
 const {overlaySVG}=await import('../axo/mep-sheet.mjs');
 const G=[{system:'sewer',a:[0,.05],b:[2,.05],layer:'CLOACAL',owner:1},{system:'sewer',a:[0,-.05],b:[2,-.05],layer:'CLOACAL',owner:1}];
 G.nativeRuns=[{system:'sewer',a:[0,0],b:[2,0],layer:'CLOACAL',owner:1}];
 G.symbols=[{system:'sewer',anchor:[0,1],angle:0,mirror:false,layer:'MEP CLOACALES',symbol:{kind:'run',system:'sewer',role:'branch',lengthM:2,diameterM:.10}}];
 const draw=k=>overlaySVG(G,['sewer'],p=>p.join(' '),{},{bathroom:true,scale:k});
 assert.match(draw(100),/d="M0 0L2 0"/);assert.doesNotMatch(draw(100),/d="M0 0\.05/);assert.match(draw(100),/data-mep-representation="symbolic"/);
 assert.match(draw(50),/d="M0 0\.05L2 0\.05M0 -0\.05L2 -0\.05"/);assert.match(draw(50),/data-mep-representation="explicit-width-outline"/);
});

test('native explicit stored water route follows its model transform and real cut; default example is never a centerline',async()=>{
 const {build,solids,faces}=await import('../axo/model.mjs'),{loops}=await import('../axo/caps.mjs'),{mepGeometry,sectionMEP}=await import('../axo/mep-sheet.mjs');
 const model=build({type:'blank',extra:[{o:'water',l:'MEP CLOACAL TRONCAL',x:-1,y:0,z:0,pts:[[0,-2.5],[0,2.5]],p:{w:.1,z:.2}},{o:'water',l:'MEP CLOACAL',x:3,y:0,z:0,p:{w:.1,z:.2}}]});
 const g=mepGeometry(model,model.spec,0,[0],{solids,faces});
 assert.deepEqual(g.nativeRuns,[{system:'sewer',a:[-1,-2.5],b:[-1,2.5],layer:'MEP CLOACAL TRONCAL',owner:1}]);
 assert.ok(g.some(x=>x.owner===1),'true native pipe model outlines exist');
 assert.ok(sectionMEP(model,model.spec,[0,-1,0,0],{solids,loops}).some(x=>x.layer==='MEP CLOACAL TRONCAL'),'actual native 3D intersection');
});
