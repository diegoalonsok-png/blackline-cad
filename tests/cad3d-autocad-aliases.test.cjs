'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('cad3d-lab.js','utf8');
const a=source.indexOf('function run3DCommand(){'),b=source.indexOf('function action(a,presetId){',a);
test('3D command parser routes AutoCAD aliases through existing actions',()=>{
 const input={value:''},calls=[];
 const ctx={window:{},cad3dLastCommand:'',text(){},root:{querySelector(){return input}},placing:null,cad3dZoomActive:false,firstPoint:null,selected:[1],draftModes:{},viewPresets:[],cad3dViewAlias(){return false},action(x){calls.push(x);return true},cad3dUndo(){calls.push('undo')},cad3dRedo(){calls.push('redo')},focus3DProperties(){calls.push('properties')}};
 vm.runInNewContext(source.slice(a,b),ctx);
 for(const [typed,expected] of Object.entries({L:'line',PL:'polyline',REC:'rectangle',RECTANG:'rectangle',C:'circle',M:'move',MOVE:'move',MAT:'materials',MATERIALS:'materials',CP:'copy',CO:'copy',RO:'rotate',E:'erase',EXT:'extrude',REV:'revolve',CYL:'cylinder',CH:'properties',PR:'properties',U:'undo',UNDO:'undo',REDO:'redo','._LINE':'line','_COPY':'copy'})){
  input.value=typed;ctx.run3DCommand();assert.equal(calls.pop(),expected,typed);assert.equal(input.value,'');
 }
});

test('Active zoom options take precedence over erase and pan aliases',()=>{
 const input={value:''},calls=[];
 const ctx={window:{},cad3dLastCommand:'',text(){},root:{querySelector(){return input}},placing:null,firstPoint:null,cad3dZoomActive:true,selected:[],draftModes:{},viewPresets:[],cad3dViewAlias(){return false},cad3dEndZoom(){calls.push('end')},fit3DModel(){calls.push('extents')},cad3dPreviousView(){calls.push('previous')},cad3dZoomStep(n){calls.push(n)},action(x){throw Error('Unexpected action '+x)}};
 vm.runInNewContext(source.slice(a,b),ctx);
 for(const [typed,expected] of [['E','extents'],['P','previous'],['+','1'],['-','-1']]){input.value=typed;ctx.run3DCommand();assert.equal(String(calls.pop()),expected);}
});
