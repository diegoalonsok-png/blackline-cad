'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
test('AXO distinguishes auxiliary AEC metadata from graphical loss and guards partial DWG',async()=>{
 const {planImportReview,cleanPlanImport,dwgPlanRead}=await import('../axo/plan-import.mjs?v=1');
 const meta=planImportReview({unitCode:6,diagnostics:{events:[{kind:'limitation',type:'DXF',reason:'Registro AEC auxiliar no interpretado · AEC_WALL_STYLE',count:2}]}},'DXF');assert.equal(meta.requiresReview,false);assert.equal(meta.auxiliary,2);
 const p=planImportReview({unitCode:4,diagnostics:{events:[{kind:'omitted',type:'AEC_WALL',reason:'proxy-no-geometry',count:3},{kind:'simplified',type:'ACAD_PROXY_ENTITY',reason:'proxy-geometry-only',count:1}]}},'DXF');assert.equal(p.requiresReview,true);assert.equal(p.omitted,3);assert.equal(p.simplified,1);assert.deepEqual(cleanPlanImport(p),p);
 const {parseAecOmissions}=await import('../cad-dwg-aec.mjs?v=2');
 assert.equal(parseAecOmissions('AEC_OMISSIONS: 0 entidades y 448 registros auxiliares no exportables. Clases: AEC_WALL_STYLE, AECS_DISP_PROPS_MEMBER, AECS_DISP_PROPS_MEMBER_LOGICAL, AECS_DISP_PROPS_MEMBER_PLAN, AECS_DISP_PROPS_MEMBER_PLAN_SKETCH, AECS_DISP_PROPS_MEMBER_PROJECTED.').metadataOnly,true);
 assert.equal(parseAecOmissions('AEC_OMISSIONS: 0 entidades y 448 registros auxiliares no exportables. Clases: AEC_AECDBDISPREPBDGELEVLINEPLAN100, AECS_DISP_REP_MEMBER_PLAN_DESIGN, AEC_DISPROPSOPENINGSILLPLAN, AEC_DISP_ROPS_STAIR_PLAN_50, AecDbPropertySet.').metadataOnly,true);
 assert.equal(parseAecOmissions('AEC_OMISSIONS: 0 entidades y 1 registros auxiliares no exportables. Clases: AECS_UNKNOWN.').metadataOnly,false);
 assert.equal(parseAecOmissions('AEC_OMISSIONS: 1 entidades y 448 registros auxiliares no exportables. Clases: AECS_DISP_PROPS_MEMBER.').metadataOnly,false);
 const callsUnknown=[],unknown=async(f,partial)=>{callsUnknown.push(partial);if(!partial)throw Error('AEC_OMISSIONS: 0 entidades y 1 registros auxiliares no exportables. Clases: AECS_UNKNOWN.');return 'DXF'};
 await assert.rejects(()=>dwgPlanRead({},unknown),e=>e.omissions?.entities===0&&!e.omissions.metadataOnly);assert.deepEqual(callsUnknown,[false]);assert.equal((await dwgPlanRead({},unknown,true)).text,'DXF');assert.deepEqual(callsUnknown,[false,false,true]);
 const calls=[],f={name:'test.dwg'},read=async(f,partial)=>{calls.push(partial);if(!partial)throw Error('AEC_OMISSIONS: 2 entidades y 1 registros auxiliares no exportables. Clases: AEC_WALL, AEC_WALL_STYLE.');return 'DXF'};
 await assert.rejects(()=>dwgPlanRead(f,read),e=>e.message==='aec-review'&&e.omissions.entities===2);assert.deepEqual(calls,[false]);assert.equal((await dwgPlanRead(f,read,true)).text,'DXF');
 calls.length=0;const a=await dwgPlanRead(f,async(f,partial)=>{calls.push(partial);if(!partial)throw Error('AEC_OMISSIONS: 0 entidades y 2 registros auxiliares no exportables. Clases: AEC_WALL_STYLE.');return 'DXF'});assert.deepEqual(calls,[false,true]);assert.equal(planImportReview({unitCode:6},'DWG',a.omissions).requiresReview,false);
});
