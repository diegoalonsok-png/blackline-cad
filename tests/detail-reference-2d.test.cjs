'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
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
function parse(s,explodeInserts=true){globalThis.window=globalThis;if(!globalThis.CAD2DDxfParser)vm.runInThisContext(fs.readFileSync(path.join(root,'cad-dxf-parser.js'),'utf8'));return CAD2DDxfParser.parse(s,{explodeInserts,tagBlocks:true})}
test('exact reserved layer, nested INSERT ancestor, source immutable, unknown/fuzzy remain',async()=>{
 const {isDetailLayer,detailPartition,detailPaperMillimetresPerUnit}=await import('../axo/detail-reference-2d.mjs');
 assert(isDetailLayer('detail-2d'));for(const name of ['DETALLE','DETAIL','A-DETAIL-2D','DETAIL-2D-FUZZ','DETAIL-2D ','wall-detail','COTA'])assert(!isDetailLayer(name));
 const d=parse(fixture()),before=JSON.stringify(d);assert(d.inserts.some(q=>q.name==='DETAIL_CHILD'&&q.parent>=0&&q.layer==='MUROS'));assert(d.entities.some(e=>e.layer==='MUROS'&&e.src>=0));freeze(d);
 const {model,reference}=detailPartition(d);assert.equal(JSON.stringify(d),before);assert(reference&&reference.readOnly);assert(reference.sourceInsertIndices.length===2);
 assert(reference.entities.some(e=>e.layer==='MUROS'&&e.src>=0));assert(reference.entities.some(e=>e.layer==='SANITARIOS'&&e.src>=0));assert(reference.entities.some(e=>e.type==='text'&&e.text==='Detail note'));
 assert(!model.entities.some(e=>isDetailLayer(e.layer)));assert(model.entities.some(e=>e.layer==='A-DETAIL-2D'));assert(model.inserts.some(q=>q.layer==='DETAIL-2D-FUZZ'));assert(!model.inserts.some(q=>q.name==='DETAIL_CHILD'||q.name==='DETAIL_PARENT'));
 assert.equal(model.entities.length+reference.entities.length,d.entities.length);assert.equal(reference.metresPerUnit,.001);assert.equal(detailPaperMillimetresPerUnit(reference,20),.05);
 const mm=reference.entities.find(e=>e.type==='line'&&e.layer==='detail-2d');assert.equal(Math.hypot(mm.b.x-mm.a.x,mm.b.y-mm.a.y)*detailPaperMillimetresPerUnit(reference,20),50);
 const native=parse(fixture(),false);assert(native.entities.some(e=>e.type==='blockRef'&&isDetailLayer(e.layer)));const nativeBefore=JSON.stringify(native);const separate=detailPartition(native);assert(separate.reference.entities.some(e=>e.type==='blockRef'));assert.equal(JSON.stringify(native),nativeBefore);assert.equal(separate.model.blocks,native.blocks,'native definitions not overwritten');
});
test('partition before plan interpretation leaves existing scale, walls, fixtures and 3D geometry equal to original plan-only DXF',async()=>{
 const {detailPartition}=await import('../axo/detail-reference-2d.mjs');
 const {planOf,raiseOf,piecesOf}=await import('../axo/plan.mjs');const {build}=await import('../axo/model.mjs');
 const original=parse(fixture(false)),full=parse(fixture(true)),filtered=detailPartition(full).model;
 const base=planOf(original),actual=planOf(filtered);assert.equal(actual.at.k,.001);assert.deepEqual(actual.at,base.at);assert.equal(actual.w,base.w);assert.equal(actual.d,base.d);assert.deepEqual(actual.segs,base.segs);assert.deepEqual(actual.things,base.things);
 const raised=raiseOf(actual),expected=raiseOf(base);assert(raised.walls.length>0);const extra=piecesOf(raised),old=piecesOf(expected);assert.deepEqual(extra,old);
 const a=build({type:'blank',extra}),b=build({type:'blank',extra:old});assert.equal(a.parts.length,b.parts.length);assert.deepEqual(a.bounds,b.bounds);assert.equal(a.area,b.area);assert(!a.parts.some(p=>Math.abs(p.x||0)>100));
});
test('unitless details require explicit calibrated scale; no fuzzy or default unit inference',async()=>{
 const {detailPartition,detailPaperMillimetresPerUnit}=await import('../axo/detail-reference-2d.mjs');const d=parse(fixture(true,0));let q=detailPartition(d).reference;assert.equal(q.metresPerUnit,null);assert.equal(detailPaperMillimetresPerUnit(q,20),null);
 q=detailPartition(d,{confirmedMetresPerUnit:.001}).reference;assert.equal(q.scaleSource,'confirmed');assert.equal(detailPaperMillimetresPerUnit(q,50),.02);
 const unmarked=parse(fixture(false));const r=detailPartition(unmarked);assert.equal(r.model,unmarked);assert.equal(r.reference,null);
 const cyclic={entities:[{type:'line',layer:'DETAIL',src:0},{type:'line',layer:'MUROS',src:8}],inserts:[{layer:'0',parent:1},{layer:'0',parent:0}]};const c=detailPartition(cyclic);assert.equal(c.model,cyclic);assert.equal(c.reference,null);
});
