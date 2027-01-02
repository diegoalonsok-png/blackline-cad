'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const opening=read('cad-aberturas.js'),arq=read('cad-arq-pro.js'),LIB=require('../assets/cad2d-arq-generators.js');
const section=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i);return s.slice(i,j)};
function fixture(name,centered,rot=0){
 const y0=centered?-.5:0,y1=y0+1;
 const dxf=['0','SECTION','2','HEADER','9','$INSUNITS','70','6','0','ENDSEC','0','SECTION','2','BLOCKS','0','BLOCK','2',name,'10','0','20','0','0','LWPOLYLINE','8','0','90','4','70','1'];
 for(const [x,y] of [[0,y0],[1,y0],[1,y1],[0,y1]])dxf.push('10',String(x),'20',String(y));
 dxf.push('0','LINE','8','0','10','0','20',String(y0+.5),'11','1','21',String(y0+.5),'0','ENDBLK','0','ENDSEC','0','SECTION','2','ENTITIES','0','INSERT','8','0','2',name,'10','2','20','3','41','.76','42','.12','50',String(rot),'0','ENDSEC','0','EOF');
 const parse=new Function('performance',read('cad-dxf-parser.js')+';return globalThis.CAD2DDxfParser.parse')({now:()=>0});
 return parse(dxf.join('\n'),{},{textHeight:.2});
}
test('WINDOW and VENTANA imports recognize actual 76x12 cm window, not a generic object',()=>{
 for(const [name,centered,rot] of [['WINDOW',false,90],['VENTANA',true,0],['WINDOW (2)',false,0],['WINDOW_120_020',true,0],['WINDOW_120_020 (2)',true,90]]){
  const d=fixture(name,centered,rot),ref=d.entities[0],before=JSON.stringify(d);
  const source=section(opening,'const TYPES=','const defOf=')+section(opening,'function openingInfo','const isOpening=')+section(opening,'const family=','const k=');
  const {openingInfo,choices}=new Function('defOf','KINDS','window',source+';return {openingInfo,choices}')(e=>d.blocks[e.blockName],['swing-door','double-door','framed-window'],{});
  const i=openingInfo(ref);assert.equal(i.kind,'framed-window');assert.ok(Math.abs(i.params.width-.76)<1e-9);assert.ok(Math.abs(i.params.frameDepth-.12)<1e-9);
  assert.ok(Math.abs(Math.hypot(i.centerOffset.x,i.centerOffset.y)-(centered?0:.06))<1e-9);
  assert(choices([ref]).every(t=>t.kind==='framed-window'));assert.equal(JSON.stringify(d),before);
 }
});
test('replacement preserves window position in wall even when the imported base is on the frame edge',()=>{
 const d=fixture('WINDOW',false,90),ref=d.entities[0];ref.id='w1';ref.layerId='A-WINDOWS';d.selected=[ref.id];d.tool='select';d.unit='m';
 const old={...ref.p};let saved=0;
 const CORE={layerFor:()=>({locked:false,visible:true}),U:{m:1000},saveHistory:()=>saved++,updateAll(){},toast(){}};
 const window={CAD2D_OPENING_CATALOGUE:{list:()=>[{id:'window-model',kind:'framed-window',w:.8,mullion:false,vano:false}],ensure:id=>{d.blocks[id]={parametric:{kind:'framed-window',defaults:{width:.8,frameDepth:.12,frameWidth:.03}}};return id}}};
 const swap=new Function('CORE','S','L','window','bar',section(opening,'const KINDS=','/* ---------- Barra flotante')+';return swap')(CORE,()=>d,(a,b)=>b,window,{refresh(){}});
 assert.equal(swap('door-l',[ref]),0);assert.equal(swap('window',[ref],'window-model'),1);
 assert.equal(ref.layerId,'A-WINDOWS');assert.ok(Math.abs(ref.params.width-.76)<1e-9);assert.ok(Math.abs(ref.params.frameDepth-.12)<1e-9);assert.ok(Math.abs(ref.p.x-(old.x-.06))<1e-9);assert.ok(Math.abs(ref.p.y-old.y)<1e-9);assert.equal(saved,1);
});
test('sofas and armchairs stay in the compatible seating family, including explicit all flag',()=>{
 const def={source:'dxf',entities:[{type:'rect',a:{x:0,y:0},b:{x:.85,y:.85}}]};
 const state={blocks:{SILLON:def,SOFA:def,'gal-sofa':def,native:{arq:{id:'mob-sillon',w:.85,d:.85}},WINDOW:def}};
 const source=section(arq,'function replacementKey','function variantSelection')+section(arq,'function genericImportedVariant','function swapVariant');
 const resolve=new Function('LIB','S','f','byId','arqOf','window',source+';return variantContext')(LIB,()=>state,()=>1,id=>LIB.library.find(x=>x.id===id),ref=>state.blocks[ref.blockName]?.arq,{});
 for(const blockName of ['SILLON','SOFA','gal-sofa','native']){
  for(const all of [false,true]){
   const ctx=resolve({type:'blockRef',blockName},all);assert(ctx?.strictFamily,blockName);assert(ctx.items.some(v=>v.id==='mob-sillon'));assert(ctx.items.some(v=>v.id==='mob-sofa2'));assert(ctx.items.every(v=>/^(?:sof[aá]|sill[oó]n|butaca|couch|armchair)/i.test(v.name)));assert(!ctx.all);
  }
 }
 assert.equal(resolve({type:'blockRef',blockName:'WINDOW'}),null);
});
