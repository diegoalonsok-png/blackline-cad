'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('index.html','utf8'),three=fs.readFileSync('cad3d-lab.js','utf8');
test('2D command catalog and literal typed alias keys are unique',()=>{
 const a=source.indexOf('const CAD_COMMANDS='),b=source.indexOf('function executeCADSearchCommand',a);
 const rows=vm.runInNewContext(source.slice(a,b)+';CAD_COMMANDS');
 assert.equal(rows.length,new Set(rows.map(r=>r[0])).size);
 const part=source.slice(source.indexOf('const CAD2D_TYPED_ALIASES='),source.indexOf('/* Keyboard alias profiles.'));
 const keys=[...part.matchAll(/\b([A-Z][A-Z0-9_]*)\s*:\s*'[^']+'/g)].map(x=>x[1]);
 assert.equal(keys.length,new Set(keys).size);
});
test('3D ribbon and independent bars each list canonical commands once',()=>{
 const a=three.indexOf('const CAD3D_RIBBON_GROUPS'),b=three.indexOf('function cad3dIndependentSelector',a);
 const [ribbon,bars]=vm.runInNewContext(three.slice(a,b)+';[CAD3D_RIBBON_GROUPS,CAD3D_INDEPENDENT_BARS]');
 const names=ribbon.flatMap(g=>g[1].map(r=>r[0])),ind=bars.flatMap(g=>g[2]);
 assert.equal(names.length,new Set(names).size);
 assert.equal(ind.length,new Set(ind).size);
 for(const cmd of ind)assert.ok(names.includes(cmd),cmd);
});
