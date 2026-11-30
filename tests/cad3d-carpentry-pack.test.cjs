const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('cad3d-lab.js','utf8');
const extract=(a,b)=>{const x=source.indexOf(a),y=source.indexOf(b,x+a.length);assert(x>=0&&y>x,a);return source.slice(x,y)};
const ctx={clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),Math,Number,String,escapeHtml:String};
vm.createContext(ctx);
vm.runInContext(extract('const ARCH_STYLES=','/* Independent parametric leaf specification')+'\n'+extract('function cad3DOpeningDefaults','/* Component presets remain parametric')+'\n'+extract('function cad3DCarpentryFinish','/* Build a true miter')+'\n'+extract('function cad3dCatalogPreview','function renderArchPalette')+'\nthis.styles=ARCH_STYLES;',ctx);
test('24 new unique models augment the original architecture catalogue',()=>{
 assert.doesNotThrow(()=>new vm.Script(source));
 for(const kind of ['door','window']){
  const all=ctx.styles[kind],newItems=all.filter(x=>x.id.startsWith('bl-carp-'));
  assert.equal(newItems.length,12);assert.equal(new Set(all.map(x=>x.id)).size,all.length);
  assert.equal(all[0].id,kind==='door'?'single-swing':'fixed');
  for(const st of newItems)assert(st.w>0&&st.h>0&&st.sill>=0);
 }
});
test('all new models produce valid hosted mesh parts and geometry-derived previews',()=>{
 for(const kind of ['door','window'])for(const st of ctx.styles[kind].filter(x=>x.id.startsWith('bl-carp-'))){
  const parts=[],host={type:'wall',w:st.w+1,d:.2,h:st.h+st.sill+.5,openings:[{...st,id:9,kind,styleId:st.id,offset:0}]};
  const before=JSON.stringify(host);ctx.architectureParts(host,(...a)=>parts.push(a));
  const meshes=parts.filter(p=>p[8]===9);assert(meshes.length>=5,st.id);
  for(const p of meshes){assert(p.slice(0,7).every(Number.isFinite),st.id);assert(p.slice(0,3).every(x=>x>0),st.id);}
  assert.equal(JSON.stringify(host),before);
  const glass=meshes.filter(p=>p[6]===0x4d8297);
  if(kind==='window'||st.id.includes('glazed'))assert.equal(glass.length,ctx.cad3DOpeningDefaults(kind,st.id).leaves,st.id);
  else assert.equal(glass.length,0);
  assert(meshes.some(p=>p[6]===ctx.cad3DCarpentryFinish(st.id).frame),st.id);
  const preview=ctx.cad3dCatalogPreview(kind,st);assert(preview.includes('<svg')&&preview.includes('<rect'),st.id);assert(!/NaN|Infinity/.test(preview));
 }
});
test('new leaf operations and finishes are distinct, with existing models untouched',()=>{
 assert.equal(ctx.cad3DOpeningDefaults('door','bl-carp-pivot-oak-fluted').operation,'pivot');
 assert.equal(ctx.cad3DOpeningDefaults('door','bl-carp-four-sliding-bronze-glazed').leaves,4);
 assert.equal(ctx.cad3DOpeningDefaults('window','bl-carp-double-awning-black').operation,'awning');
 assert.equal(ctx.cad3DOpeningDefaults('window','bl-carp-double-tilt-turn-bronze').leaves,2);
 assert.equal(ctx.cad3DCarpentryFinish('single-swing'),null);
 assert.notEqual(ctx.cad3DCarpentryFinish('bl-carp-swing-oak-panel').leaf,ctx.cad3DCarpentryFinish('bl-carp-swing-walnut-panel').leaf);
});
