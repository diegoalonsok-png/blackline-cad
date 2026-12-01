const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('cad3d-lab.js','utf8'),ent=fs.readFileSync('cad3d-entourage.js','utf8');
function extract(a,b){const x=source.indexOf(a),y=source.indexOf(b,x+a.length);assert(x>=0&&y>x,a);return source.slice(x,y)}
const ctx={clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),Math,Number,String,escapeHtml:String};vm.createContext(ctx);
vm.runInContext(extract('const ARCH_STYLES=','/* Independent parametric leaf specification')+'\n'+extract('function cad3DOpeningDefaults','/* Component presets remain parametric')+'\n'+extract('function cad3DGlazingPattern','/* Build a true miter')+'\n'+extract('function cad3dCatalogPreview','function renderArchPalette')+'\nthis.styles=ARCH_STYLES;',ctx);
test('eight unique new doors are genuine hosted geometry with distinct design relief',()=>{
 const models=ctx.styles.door.filter(x=>x.id.startsWith('bl-carp2-'));assert.equal(models.length,8);
 const counts=new Map();
 for(const st of models){
  const parts=[];ctx.architectureParts({type:'wall',w:st.w+1,d:.2,h:st.h+.5,openings:[{...st,id:8,kind:'door',styleId:st.id,offset:0,openAngle:30,openPercent:35}]},(...a)=>parts.push(a));
  const meshes=parts.filter(p=>p[8]===8);assert(meshes.length>=9,st.id);counts.set(st.id,meshes.length);
  for(const p of meshes){assert(p.slice(0,7).every(Number.isFinite),st.id);assert(p.slice(0,3).every(n=>n>0),st.id);}
  if(st.id.includes('glazed'))assert.equal(meshes.filter(p=>p[6]===0x4d8297).length,ctx.cad3DOpeningDefaults('door',st.id).leaves);
  assert(!/NaN|Infinity/.test(ctx.cad3dCatalogPreview('door',st)));
 }
 assert(counts.get('bl-carp2-swing-black-louver')>counts.get('bl-carp2-swing-white-shaker'));
});
test('six detailed 2.5D botanical models render lazily, at metric scale and with distinct strokes',()=>{
 let calls=0,gradients=0;
 const numeric=(...v)=>{assert(v.every(Number.isFinite));calls++;};
 const context={save(){},restore(){},clearRect:numeric,translate:numeric,rotate:numeric,beginPath(){},moveTo:numeric,lineTo:numeric,quadraticCurveTo:numeric,bezierCurveTo:numeric,ellipse:numeric,closePath(){},fill(){calls++},stroke(){calls++},createLinearGradient(...v){numeric(...v);gradients++;return{addColorStop(){}}}};
 const document={createElement(t){assert.equal(t,'canvas');return {width:0,height:0,getContext:()=>context}}};
 const sandbox={document,module:{exports:{}}};vm.createContext(sandbox);vm.runInContext(ent,sandbox);
 const api=sandbox.module.exports;const specs=api.LIBRARY.filter(s=>s.detail);
 assert.equal(specs.length,6);assert.equal(calls,0);
 for(const st of specs){const prior=calls,g=gradients,canvas=api.draw(st.id,1024);assert.equal(canvas.height,1024);assert(st.w>0&&st.h>0&&st.mount==='cross');assert(calls-prior>100,st.id);if(!st.id.includes('pampas'))assert(gradients>g,st.id);}
 assert(source.includes('detail:e.detail===true'));assert(source.includes('if(spec.remote)return'));
});
