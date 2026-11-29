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
 assert.match(arq,/const eligible=ref&&ctx&&ctx.items.length>\(ctx.imported\?0:1\)/);
});
