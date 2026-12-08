'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const two=fs.readFileSync('index.html','utf8'),three=fs.readFileSync('cad3d-lab.js','utf8'),reference=fs.readFileSync('bim-command-reference.html','utf8');
function extract(source,start,end){const a=source.indexOf(start),b=source.indexOf(end,a+start.length);assert(a>=0&&b>a);return source.slice(a,b);}
test('2D catalog and typed aliases contain no repeated definitions',()=>{
 const rows=vm.runInNewContext(extract(two,'const CAD_COMMANDS=','function executeCADSearchCommand')+';CAD_COMMANDS');
 const names=rows.map(r=>r[0]);assert.equal(names.length,new Set(names).size);
 for(const cmd of ['LIST','SELECTALL','REGEN','BIMLIVE'])assert(names.includes(cmd),cmd);
 const aliases=extract(two,'const CAD2D_TYPED_ALIASES=','/* Keyboard alias profiles.');
 const keys=[...aliases.matchAll(/\b([A-Z][A-Z0-9_]*)\s*:\s*'[^']+'/g)].map(m=>m[1]);
 assert.equal(keys.length,new Set(keys).size);
});
test('3D ribbon and independent toolbars retain one canonical entry per command',()=>{
 const [ribbon,bars]=vm.runInNewContext(extract(three,'const CAD3D_RIBBON_GROUPS=','function cad3dIndependentSelector')+';[CAD3D_RIBBON_GROUPS,CAD3D_INDEPENDENT_BARS]');
 const rows=ribbon.flatMap(g=>g[1]),names=rows.map(r=>r[0]),ind=bars.flatMap(g=>g[2]);
 assert.equal(names.length,new Set(names).size);assert.equal(ind.length,new Set(ind).size);
 for(const cmd of ind)assert(names.includes(cmd),'Missing command: '+cmd);
 const aliases=rows.filter(r=>r[1]).map(r=>r[1].toUpperCase());assert.equal(aliases.length,new Set(aliases).size);
 const groups=Object.fromEntries(ribbon.map(([name,items])=>[name,items.map(r=>r[0])]));
 for(const cmd of ['WALL','SLAB','BIMCOLUMN','BIMBEAM','BIMLEVEL','BIMQTO','BIMSCHEDULE','IFCOUT','INTERFERE','SECTIONPLANE','SECTION2D'])assert(groups.BIM.includes(cmd),'Missing native BIM command: '+cmd);
 for(const cmd of ['UCS','3DMOVE','3DROTATE','CHECK3D'])assert(!groups.BIM.includes(cmd),'Duplicate general CAD command in BIM: '+cmd);
 assert(groups['UCS / XYZ'].includes('UCS'));assert(groups.Modify.includes('3DMOVE'));assert(groups.Modify.includes('3DROTATE'));assert(groups['Solid editing'].includes('CHECK3D'));
});
test('command reference keeps CAD2D and 3D/BIM contexts distinct',()=>{
 const sections=[...reference.matchAll(/<h2[^>]*>([^<]+)<\/h2>[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/g)];
 const byMode={two:[],three:[]};for(const [,heading,body] of sections){const names=[...body.matchAll(/<tr><td><code>([^<]+)/g)].map(m=>m[1]);assert.equal(names.length,new Set(names).size,heading);byMode[heading.startsWith('CAD2D')?'two':'three'].push(...names);}
 for(const [mode,names] of Object.entries(byMode))assert.equal(names.length,new Set(names).size,mode);
 for(const cmd of ['WALL','BIM','BIMJSON','DOORSCHEDULE','UPDATESECTIONS'])assert(byMode.two.includes(cmd)&&byMode.three.includes(cmd),cmd+' must remain accessible in both documented contexts');
});
