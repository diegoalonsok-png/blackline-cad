'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','workspace-upgrade.js'),'utf8');
const start=src.indexOf('const simpleTools='),end=src.indexOf('const simpleBar=',start);
const {simpleTools,runSimpleTool}=new Function(src.slice(start,end)+';return {simpleTools,runSimpleTool}')();
test('simplified toolbar exposes native drafting, wall, block and undo commands',()=>{
 const keys=simpleTools.map(x=>x[1]);for(const k of ['LINE','PLINE','HATCH','DIM','TEXT','WALLADD','BLOCKS','UNDO','REDO'])assert.ok(keys.includes(k));assert.equal(new Set(keys).size,keys.length);
});
test('simple tools delegate to existing core, selection and modal block gallery',()=>{
 const calls=[],core={command:k=>calls.push(k),setTool:k=>calls.push(k),toast:k=>calls.push(k)};
 for(const [,k] of simpleTools)runSimpleTool(k,core,{openGallery:()=>calls.push('gallery')});
 assert.deepEqual(calls,simpleTools.map(([,k])=>k==='SELECT'?'select':k==='BLOCKS'?'gallery':k));
});
test('simple mode does not write the professional focus preference or palette geometry',()=>{
 assert.match(src,/let simpleDrawing=false/);assert.match(src,/function setSimpleDrawing\(on\)\{simpleDrawing=!!on;closeMenu\(\);applyPrefs\(\)\}/);
 assert.match(src,/classList\.toggle\('cad-focus',!!prefs\.focus\|\|simpleDrawing\)/);
 assert.match(src,/if\(restoring\|\|simpleDrawing\|\|!panel\.getClientRects\(\)\.length\)return/);
 assert.match(src,/simpleExit\.addEventListener\('click',\(\)=>setSimpleDrawing\(false\)\)/);
});
test('toolbar is hidden outside simple mode and other floating bars are suppressed only inside it',()=>{
 assert.match(src,/#cadSimpleDrawingBar\[hidden\]\{display:none!important\}/);
 assert.match(src,/\.app\.cad-simple-drawing :is\(\.bl-icon-rail,#cadQuickBar,#cadArqInstructionBar/);
});
