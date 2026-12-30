'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const layer='DETAIL-2D';
const freeze=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.freeze(o);for(const v of Object.values(o))freeze(v)}return o};
const line=(l,x,y,X,Y)=>[0,'LINE',8,l,10,x,20,y,30,0,11,X,21,Y,31,0];
const insert=(l,n,x,y)=>[0,'INSERT',8,l,2,n,10,x,20,y,30,0,41,1,42,1,43,1,50,0];
const block=(n,entities)=>[0,'BLOCK',8,'0',2,n,70,0,10,0,20,0,30,0,3,n,1,'',...entities,0,'ENDBLK',8,'0'];
function fixture(detail=true,units=4){
 const perimeter=(x,y,w,h)=>[...line('MUROS',x,y,x+w,y),...line('MUROS',x+w,y,x+w,y+h),...line('MUROS',x+w,y+h,x,y+h),...line('MUROS',x,y+h,x,y)];
 const blocks=[...block('ARCH_LINE',line('MUROS',0,0,1000,0)),...block('DETAIL_CHILD',[...line('MUROS',0,0,1000,0),...line('MUROS',0,150,1000,150),0,'CIRCLE',8,'SANITARIOS',10,500,20,50,30,0,40,200]),...block('DETAIL_PARENT',insert('MUROS','DETAIL_CHILD',200,100))];
 const model=[...perimeter(0,0,6000,4000),...perimeter(180,180,5640,3640),...insert('DETAIL-2D-FUZZ','ARCH_LINE',800,1000),...line('A-DETAIL-2D',100,2200,800,2200)];
 const refs=[...insert('DETAIL-2D','DETAIL_PARENT',150000,200000),...line('detail-2d',150000,201000,151000,201000),0,'TEXT',8,'DETAIL-2D',10,150000,20,201200,30,0,40,200,1,'Detail note'];
 return [0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,units,0,'ENDSEC',0,'SECTION',2,'BLOCKS',...blocks,0,'ENDSEC',0,'SECTION',2,'ENTITIES',...model,...(detail?refs:[]),0,'ENDSEC',0,'EOF'].join('\n')+'\n';
}

test('source groups retained separately, physical card dimensions, unsupported unitless references not invented',async()=>{
 globalThis.window=globalThis;vm.runInThisContext(fs.readFileSync(path.resolve(__dirname,'../cad-dxf-parser.js'),'utf8'));
 const {workspaceDetailImport,cleanWorkspaceDetails}=await import('../axo/workspace-detail-source.mjs'),{workspaceDetailItems}=await import('../axo/workspace-detail-cards.mjs'),{referenceCard,referenceArtwork}=await import('../axo/reference-detail-palette.mjs'),{clean,build}=await import('../axo/model.mjs');
 const d=CAD2DDxfParser.parse(fixture(),{explodeInserts:true,tagBlocks:true}),data=workspaceDetailImport(d),items=workspaceDetailItems(data.details);
 assert.equal(data.details.length,2);assert.equal(data.model.entities.length,10);assert.equal(data.added,2);assert(items.every(i=>i.primitives?.length));const by=items.find(i=>i.en==='DETAIL_PARENT');assert(by);
 const C=referenceCard({id:'test',ref:'D01',kind:by.id,scale:20},by,(en,es)=>es);const l=C.prims.find(p=>p.t==='line');assert(Math.abs(Math.hypot(l.b[0]-l.a[0],l.b[1]-l.a[1])-50)<1e-8);assert.match(referenceArtwork(C),/data-source-detail="true"/);assert.doesNotMatch(referenceArtwork(C),/data-library-example/);
 const spec=clean({type:'blank',extra:[{o:'wall',p:{w:5,h:2.7,t:.2}}],detailReferences:data.details}),a=build(spec),b=build({...spec,detailReferences:[]});assert.equal(spec.detailReferences.length,2);assert.deepEqual(a.bounds,b.bounds);assert.equal(a.parts.length,b.parts.length);assert.equal(a.area,b.area);assert.deepEqual(clean(JSON.parse(JSON.stringify(spec))).detailReferences,spec.detailReferences);
 const unitless=workspaceDetailImport(CAD2DDxfParser.parse(fixture(true,0),{explodeInserts:true,tagBlocks:true}));assert(workspaceDetailItems(unitless.details).every(q=>q.unavailable==='units'&&!q.primitives));const unsupported=structuredClone(data.details);unsupported[0].entities.push({type:'unsupported',layer:'DETAIL-2D'});assert.equal(cleanWorkspaceDetails(unsupported).length,2);assert(workspaceDetailItems(unsupported)[0].unavailable==='entities');assert(!workspaceDetailItems(unsupported)[0].primitives);
});
