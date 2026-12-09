'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const A=require('../architecture/blackline-engine.js');
for(const notation of ['120 m²','120 m2','120 m^2','120 mts2','120 metros cuadrados','120 square meters','120 square metres','120 sq m','120,5 m²']){
 test('ArqAssist preserves explicit area '+notation,()=>{
  const p=A.run('house of '+notation+' with three bedrooms two bathrooms kitchen living room');
  assert.equal(p.brief.request.target,notation.includes(',5')?120.5:120);
  assert.equal(p.rooms.filter(r=>r.kind==='bedroom').length,3);
  assert.equal(p.rooms.filter(r=>r.kind==='bathroom').length,2);
 });
}
for(const area of ['9 m²','1000 m²','-120 m²','0 m2']){
 test('ArqAssist rejects out-of-range area '+area,()=>assert.throws(()=>A.run('casa de '+area+' con tres dormitorios dos baños cocina living'),/fuera del rango/));
}
test('ambiguous explicit areas are not silently discarded',()=>assert.throws(()=>A.run('casa de 120 m² o 150 m² con tres dormitorios dos baños cocina living'),/Superficies explícitas/));
test('mixed-house area aliases are not silently ignored',()=>assert.throws(()=>A.run('house of 120 square metres with three bedrooms two bathrooms living room pool'),/superficie total objetivo/));
const src=fs.readFileSync('cad3d-lab.js','utf8');
function harness(){
 const dl={disabled:false},original={width:800,height:600},preview={width:800,height:600},title={textContent:'previous'};
 const elements={'.cad3dSketchDownload':dl,'.cad3dSketchCaptureOriginal':original,'.cad3dSketchCapturePreview':preview,'.cad3dSketchCompare>div:last-child strong':title};
 const panel={querySelector:s=>elements[s],hidden:false,dataset:{captureKind:'presentation'}};let cancelled=0;
 const c={root:{querySelector:()=>panel},renderer:null,fallbackCanvas:null,cad3dSketchSource:{old:true},cad3dDirectResult:{old:true},cad3dPresentationSource:{old:true},cad3dPresentationEnhanced:true,cad3dStudioGBuffer:{old:true},cad3dStudioPreview:{old:true},cad3dDirectCancel:()=>{cancelled++;dl.disabled=false;},text:()=>{}};
 vm.createContext(c);vm.runInContext(src.slice(src.indexOf('function cad3dInvalidateCapture('),src.indexOf('function cad3dSketchGeometryEdges(')),c);
 return {c,dl,original,preview,title,cancelled:()=>cancelled};
}
test('missing camera source invalidates previous output and disables export',()=>{
 const {c,dl,original,preview,title,cancelled}=harness();c.cad3dSketchCapture();
 for(const k of ['cad3dSketchSource','cad3dDirectResult','cad3dPresentationSource','cad3dStudioGBuffer','cad3dStudioPreview'])assert.equal(c[k],null);
 assert.equal(c.cad3dPresentationEnhanced,false);assert.equal(c.root.querySelector().dataset.captureKind,'none');assert.equal(dl.disabled,true);assert.equal(cancelled(),1);
 assert.equal(original.width,1);assert.equal(preview.height,1);assert.equal(title.textContent,'Sin captura válida');
});
test('export processing rejects missing or hidden capture',()=>{
 const c={root:{querySelector:()=>({hidden:false})},cad3dSketchSource:null};
 vm.createContext(c);vm.runInContext(src.slice(src.indexOf('function cad3dSketchProcess('),src.indexOf('function cad3dSketchProcess(')+src.slice(src.indexOf('function cad3dSketchProcess(')).indexOf(' var directStyle='))+'}',c);
 assert.equal(c.cad3dSketchProcess(true,{}),false);
});

test('alternative areas with a shared trailing unit are ambiguous',()=>{for(const q of ['casa de 120 o 150 m² con tres dormitorios dos baños cocina living','house of 120 or 150 square metres with three bedrooms two bathrooms kitchen living room'])assert.throws(()=>A.run(q),/Superficies explícitas/);});
