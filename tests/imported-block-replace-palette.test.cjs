'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const opening=read('cad-aberturas.js'),arq=read('cad-arq-pro.js'),LIB=require('../assets/cad2d-arq-generators.js');
const section=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i);return s.slice(i,j)};
test('verified DXF opening jambs are recognized, retaining span and mirrored swing',()=>{
 const names=['BL_LINKED_DOOR_138','BL_LINKED_WINDOW_146'],dxf=['0','SECTION','2','HEADER','9','$INSUNITS','70','6','0','ENDSEC','0','SECTION','2','BLOCKS'];
 for(const n of names){
  dxf.push('0','BLOCK','2',n,'10','0','20','0');
  for(const x of [0,.86]){
   dxf.push('0','LWPOLYLINE','8','0','90','4','70','1');
   for(const [px,py] of [[x,-.08],[x+.04,-.08],[x+.04,.08],[x,.08]])dxf.push('10',String(px),'20',String(py));
  }
  if(n.includes('DOOR'))dxf.push('0','ARC','8','0','10','.04','20','0','40','.82','50','0','51','90');
  dxf.push('0','ENDBLK');
 }
 dxf.push('0','ENDSEC','0','SECTION','2','ENTITIES');
 names.forEach((n,i)=>dxf.push('0','INSERT','8','0','2',n,'10','2','20','3','41','1','42',i?'1':'-1','50','90'));
 dxf.push('0','ENDSEC','0','EOF');
 const parse=new Function('performance',read('cad-dxf-parser.js')+';return globalThis.CAD2DDxfParser.parse')({now:()=>0});
 const d=parse(dxf.join('\n'),{},{textHeight:.2});
 const info=new Function('defOf','KINDS',section(opening,'function openingInfo','const isOpening=')+';return openingInfo')(e=>d.blocks[e.blockName],['swing-door','double-door','framed-window']);
 const before=JSON.stringify(d.entities),[door,win]=d.entities.map(info);
 assert.equal(door.kind,'swing-door');assert.equal(win.kind,'framed-window');
 for(const o of [door,win]){assert(Math.abs(o.params.width-.9)<1e-8);assert(Math.abs(o.params.frameDepth-.16)<1e-8);assert(Math.abs(o.rotation%360-90)<1e-8)}
 assert.equal(door.flip,true);assert.equal(win.flip,false);assert.equal(JSON.stringify(d.entities),before);
 assert.equal(info({...d.entities[0],blockName:'unknown'}),null);
 assert.match(opening,/const isOpening=e=>!!openingInfo\(e\)/);
});
test('imported furniture and fixtures resolve actual catalogue variants without changing the drawing',()=>{
 const window={CAD2D_ARQ_LIBRARY:LIB};
 vm.runInNewContext(read('assets/cad2d-modern-pro-blocks.js'),{window});
 const names=['gal-bed-double','gal-chair-dining','gal-table-dining','san-wc','san-bidet','gal-sink-double','gal-cooktop'];
 const def={source:'dxf',entities:[{type:'rect',a:{x:0,y:0},b:{x:1,y:1}}]};
 const state={blocks:Object.fromEntries(names.map(n=>[n,def]))};
 const resolve=new Function('LIB','S','f',section(arq,'function importedVariant','function variantSelection')+';return importedVariant')(LIB,()=>state,()=>1);
 for(const n of names){
  const ref={type:'blockRef',blockName:n,scaleX:.5,scaleY:.6},before=JSON.stringify(ref);
  const v=resolve(ref);assert(v?.items.length,n);assert.equal(v.a.w,.5);assert.equal(v.a.d,.6);assert.equal(JSON.stringify(ref),before);
 }
 assert.match(arq,/const eligible=ref&&ctx&&ctx.items.length>0/);
});

test('every ordinary block reference gets a searchable gallery fallback, even without source metadata',()=>{
 const state={blocks:{
  'custom-object':{entities:[{type:'rect',a:{x:0,y:0},b:{x:1.4,y:2}}]},
  'custom-bed':{entities:[{type:'rect',a:{x:0,y:0},b:{x:1.4,y:2}}]},
  'custom-xref':{xref:true,entities:[{type:'rect',a:{x:0,y:0},b:{x:1,y:1}}]},
  'custom-door':{parametric:{kind:'swing-door'},entities:[{type:'rect',a:{x:0,y:0},b:{x:1,y:1}}]}
 }};
 const source=section(arq,'function replacementKey','function importedVariant')+
  section(arq,'function genericImportedVariant','function swapVariant');
 const resolve=new Function('LIB','S','f',source+';return genericImportedVariant')(LIB,()=>state,()=>1);
 const any=resolve({type:'blockRef',blockName:'custom-object'});
 assert(any);assert(any.generic);assert(any.items.length>100);assert.equal(any.a.w,1.4);assert.equal(any.a.d,2);
 const bed=resolve({type:'blockRef',blockName:'custom-bed'});
 for(const id of ['dor-cama1','dor-cama2','dor-queen','dor-king'])assert(bed.items.some(x=>x.id===id),id);
 assert.equal(resolve({type:'blockRef',blockName:'custom-xref'}),null);
 assert.equal(resolve({type:'blockRef',blockName:'custom-door'}),null);
});
test('generic replacement swaps only the selected reference and preserves its placement and transforms',()=>{
 const state={unit:'m',selected:['r1'],entities:[{id:'r1',type:'blockRef',blockName:'custom-object',p:{x:5,y:8},rotation:90,scale:1,scaleX:1,scaleY:1,layerId:'A-MOBILIARIO',params:{old:true},dynamic:{old:true}}],blocks:{'custom-object':{entities:[{type:'rect',a:{x:0,y:0},b:{x:1,y:1}}]}}};
 let saved=0,updated=0,created=null;
 const core={layerFor:()=>({locked:false,visible:true}),saveHistory:()=>saved++,updateAll:()=>updated++,queueLocalBackup:()=>{},schedule:()=>{},toast:()=>{}};
 const source=section(arq,'function variantSize','// Group the existing catalogue')+
  section(arq,'function replacementKey','function importedVariant')+
  section(arq,'function importedVariant','function variantSelection')+
  section(arq,'function genericImportedVariant','function swapVariant')+
  section(arq,'function swapVariant','// One floating replacement palette');
 const ctx={LIB,S:()=>state,f:()=>1,byId:id=>LIB.library.find(x=>x.id===id),arqOf:()=>null,variantContext:null,allowed:()=>true,plan:()=>null,dkNeeds:()=>false,dkPrepare:async()=>{},ensureDefinition:(item,w,d)=>{created={id:item.id,w,d};state.blocks['replacement']={arq:{id:item.id,w,d}};return 'replacement'},CORE:core,syncSizeRow:()=>{}};
 const make=new Function('LIB','S','f','byId','arqOf','allowed','plan','dkNeeds','dkPrepare','ensureDefinition','CORE','syncSizeRow',source+';return {genericImportedVariant,variantContext,swapVariant}')(LIB,ctx.S,ctx.f,ctx.byId,ctx.arqOf,ctx.allowed,ctx.plan,ctx.dkNeeds,ctx.dkPrepare,ctx.ensureDefinition,ctx.CORE,ctx.syncSizeRow);
 ctx.variantContext=make.variantContext;
 const ref=state.entities[0],p={...ref.p};
 assert.equal(make.swapVariant(ref,'dor-cama2'),true);
 assert.equal(ref.blockName,'replacement');assert.deepEqual(ref.p,p);assert.equal(ref.rotation,90);assert.equal(ref.scale,1);assert.equal(ref.layerId,'A-MOBILIARIO');
 assert.equal(ref.params,undefined);assert.equal(ref.dynamic,undefined);assert.equal(saved,1);assert.equal(updated,1);assert.equal(created.id,'dor-cama2');
});

test('single native variants, nested blocks and unnamed imports all offer replacement; opening editor owns recognized doors',()=>{
 const one=LIB.library.find(x=>x.id==='san-bidet');
 const state={blocks:{native:{arq:{id:one.id,w:one.w,d:one.d}},nested:{entities:[{type:'blockRef',blockName:'other',p:{x:0,y:0}}]},custom:{entities:[{type:'rect',a:{x:0,y:0},b:{x:2,y:1}}]}}};
 const source=section(arq,'function replacementKey','function variantSelection')+section(arq,'function genericImportedVariant','function swapVariant');
 const openingRef={type:'blockRef',blockName:'custom'};
 const window={CAD2D_OPENINGS:{isOpening:ref=>ref===openingRef}};
 const resolve=new Function('LIB','S','f','byId','arqOf','window',source+';return variantContext')(LIB,()=>state,()=>1,id=>LIB.library.find(x=>x.id===id),ref=>state.blocks[ref.blockName]?.arq,window);
 const native=resolve({type:'blockRef',blockName:'native'});
 assert(native.items.some(x=>x.id!==one.id));assert(native.all);
 const nested=resolve({type:'blockRef',blockName:'nested'});
 assert(nested.items.length>100);
 assert.equal(resolve(openingRef),null);
 const custom=resolve({...openingRef,scale:2,scaleX:.5,scaleY:3});
 assert.equal(custom.a.w,2);assert.equal(custom.a.d,6);
 assert.match(arq,/Ver todos los modelos/);
});
