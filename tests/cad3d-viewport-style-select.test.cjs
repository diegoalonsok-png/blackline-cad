'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const s=fs.readFileSync('cad3d-lab.js','utf8');
function block(a,b){const i=s.indexOf(a),j=s.indexOf(b,i+1);assert(i>=0&&j>i);return s.slice(i,j);}
test('compact dropdown contains every existing style exactly once',()=>{
 const ctx={};vm.createContext(ctx);
 vm.runInContext(block('const CAD3D_VISUAL_STYLES=','const CAD3D_SKETCH_PRESETS=')+block('function cad3dViewportStyleOptions(){','function renderStyleControls(){')+';this.keys=Object.keys(CAD3D_VISUAL_STYLES);',ctx);
 const html=ctx.cad3dViewportStyleOptions(),keys=[...html.matchAll(/<option value="([^"]+)">/g)].map(m=>m[1]);
 assert.equal(keys.length,new Set(keys).size);assert.deepEqual(keys.sort(),Array.from(ctx.keys).sort());
 for(const label of ['Wireframe (3D)','Solid','Solid + Edges','Realistic'])assert.ok(html.includes('>'+label+'<'));
});
test('the viewport dropdown delegates to the existing visual style engine and synchronizes from it',()=>{
 assert.ok(s.includes("styleSelect.addEventListener('change',function(){setVisualStyle(this.value);});"));
 assert.ok(s.includes('if(viewportStyle)viewportStyle.value=renderStyle;'));
 assert.ok(s.includes('class="cad3dViewportStyleSelect"'));
 assert.match(s,/function applyRenderStyle\(\)\{\s*renderStyleControls\(\);/);
});

test('sketch previews and controls use existing styles with neutral defaults',()=>{
 const c={};vm.createContext(c);vm.runInContext(block('const CAD3D_VISUAL_STYLES=','function renderStyleControls()'),c);
 assert.equal(c.cad3dSketchMix(0x123456,100),0x123456);
 assert.equal(c.cad3dSketchMix(0x123456,0),0xffffff);
 assert.equal(c.cad3dSketchMix(0x000000,50),0x808080);
 assert.equal(c.cad3dSketchValues('sketch-watercolor').edge,100);
 assert.match(c.cad3dStylePreview('sketch-watercolor'),/<svg/);
 assert.ok(s.includes("side.insertBefore(panel,anchor?.nextSibling||null)"));
 assert.ok(s.includes("if(!fullStylePanel.classList.contains('cad3dStyleTray'))"));
});
