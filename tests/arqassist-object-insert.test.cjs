const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const html=read('index.html'),browser=read('cad-block-browser.js');
test('ArqAssist separates floor plans from individual uploaded objects',()=>{
 const a=browser.indexOf(' const ucNorm='),b=browser.indexOf(' async function userCadMatches(',a);
 assert.ok(a>=0&&b>a);
 const {uploadedIsFloorPlan,uploadedInsertOptions}=new Function(browser.slice(a,b)+';return {uploadedIsFloorPlan,uploadedInsertOptions}')();
 const cases=[
  [{category:'house',name:'Casa lineal 3 dormitorios'},true],
  [{category:'bathroom',name:'Baño completo'},true],
  [{category:'kitchen',name:'Kitchen floor plan'},true],
  [{category:'bedroom',name:'Planta dormitorio'},true],
  [{category:'bathroom',name:'Inodoro'},false],
  [{category:'kitchen',name:'Bacha doble'},false],
  [{category:'furniture',name:'Silla'},false],
  [{category:'door',name:'Puerta'},false],
  [{category:'bathroom',name:'Alzado baño completo'},false],
  [{category:'misc',drawing_type:'floor-plan'},true]
 ];
 for(const [item,plan] of cases){
  assert.equal(uploadedIsFloorPlan(item),plan,item.name);
  const current=()=>true,opts=uploadedInsertOptions(item,current);
  assert.equal(opts.asBlock,!plan);assert.equal(opts.isCurrent,current);
 }
 assert.match(browser,/cadInsertDxfPlan\(item\.uploaded\.cadUrl,item\.name,uploadedInsertOptions\(item\.uploaded,current\)\)/);
 assert.match(browser,/floorPlan:uploadedIsFloorPlan\(x\)/);
 assert.match(browser,/asBlock:false,preservePlanBlocks:true/);
 assert.ok(html.includes("opts.asBlock&&!(parsed.entities.length===1"));
});
test('DXF architectural assembly keeps every object INSERT and separate wall lines',()=>{
 const parser=read('cad-dxf-parser.js');
 const parse=new Function('performance',parser+';return globalThis.CAD2DDxfParser.parse')({now:()=>0});
 const names=['DOOR','WINDOW','BED','TABLE','CHAIR','TOILET','BIDET','SINK','COOKTOP'];
 const lines=['0','SECTION','2','HEADER','9','$INSUNITS','70','6','0','ENDSEC','0','SECTION','2','BLOCKS'];
 for(const name of names)lines.push('0','BLOCK','2',name,'10','0','20','0','0','LINE','8','0','10','0','20','0','11','1','21','0','0','ENDBLK');
 lines.push('0','ENDSEC','0','SECTION','2','ENTITIES','0','LINE','8','WALL','10','0','20','0','11','10','21','0');
 names.forEach((name,i)=>lines.push('0','INSERT','8',name,'2',name,'10',String(i),'20','1'));
 lines.push('0','ENDSEC','0','EOF');
 const d=parse(lines.join('\n'),{},{textHeight:.2});
 assert.deepEqual(d.entities.filter(e=>e.type==='blockRef').map(e=>e.blockName),names);
 assert.equal(d.entities.filter(e=>e.type==='line').length,1);
 assert.equal(Object.keys(d.blocks).length,names.length);
});
test('Loose geometry is stored in a definition and one model reference on layer zero',()=>{
 assert.match(html,/galleryBlock=cadPrepareDynamicBlock\(\{name:'ARQ DXF/);
 assert.match(html,/c\.layer='0';c\.color='#ffffff'/);
 const branch=html.slice(html.indexOf('if(galleryBlock){'),html.indexOf('// Capas: se agregan las que faltan (por nombre).',html.indexOf('if(galleryBlock){')));
 assert.match(branch,/type:'blockRef'/);assert.match(branch,/state\.entities\.push\(ref\)/);assert.match(branch,/return \[ref\.id\]/);
});
test('Compact gallery uses bounded previews and non-overlapping rows',()=>{
 assert.match(browser,/arq-block-search \.grid\{[^}]*grid-auto-rows:max-content/);
 assert.match(browser,/arq-block-search \.card \.preview\{[^}]*height:116px;max-height:116px/);
 assert.match(browser,/arq-block-search \.card \.preview svg,[^}]*max-height:100%!important/);
});
