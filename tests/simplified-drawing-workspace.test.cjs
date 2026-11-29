'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','workspace-upgrade.js'),'utf8');
const bar=fs.readFileSync(path.join(__dirname,'..','cad-quickbar.js'),'utf8');
test('Simple reuses the original ArqAssist quickbar, not a second toolbar',()=>{
 assert.doesNotMatch(src,/cadSimpleDrawingBar/);
 assert.match(src,/#cadQuickBar\{display:flex!important/);
 for(const k of ['LINE','PLINE','HATCH','DIM','TEXT','WALLADD'])assert.ok(bar.includes("run('"+k+"')"),k);
 assert.match(bar,/CAD2D_ARQ\?\.openGallery\?\.\(\)/);
 assert.ok(bar.indexOf("['simple','Simple")<bar.indexOf("['arqassist','ARQASSIST"));
});
test('Simple hides professional chrome and preserves workspace preferences',()=>{
 assert.match(src,/let simpleDrawing=false/);
 assert.match(src,/function setSimpleDrawing\(on\)\{simpleDrawing=!!on;closeMenu\(\);applyPrefs\(\)\}/);
 assert.match(src,/classList\.toggle\('cad-focus',!!prefs\.focus\|\|simpleDrawing\)/);
 assert.match(src,/\.brandbar,\.tabbar,\.ribbon-shell,\.cmd,\.status/);
 assert.match(src,/if\(restoring\|\|simpleDrawing\|\|!panel\.getClientRects\(\)\.length\)return/);
 assert.match(src,/CAD2D_SIMPLE_WORKSPACE=Object\.freeze/);
});
test('existing quickbar toggle remains accessible when minimized',()=>{
 assert.match(bar,/id==='simple'\)\{b\.classList\.add\('qb-toggle'\)/);
 assert.match(bar,/cad-simple-workspace-change/);
 assert.match(bar,/CAD2D_SIMPLE_WORKSPACE\?\.toggle\(\)/);
});
test('Simple leaves the original ArqAssist instruction control callable',()=>{
 assert.match(bar,/toggleArchitectureBar/);
 assert.doesNotMatch(src,/cad-simple-drawing[^\n]*#cadArqInstructionBar[^\n]*display:none/);
});

test('Ctrl+0 and Cmd+0 toggle Simple; other modifiers and keys do not',()=>{
 const a=src.indexOf('function isSimpleShortcut('),b=src.indexOf('// Capture before',a);
 const shortcut=new Function(src.slice(a,b)+';return isSimpleShortcut')();
 for(const event of [{ctrlKey:true,key:'0'},{metaKey:true,key:'0'},{ctrlKey:true,code:'Numpad0'}])assert.ok(shortcut(event));
 for(const event of [{key:'0'},{ctrlKey:true,key:'1'},{ctrlKey:true,key:'0',shiftKey:true},{metaKey:true,key:'0',altKey:true}])assert.equal(!!shortcut(event),false);
 assert.match(src,/event.preventDefault\(\);event.stopImmediatePropagation\(\);\s*if\(!event.repeat\)setSimpleDrawing\(!simpleDrawing\)/);
});
