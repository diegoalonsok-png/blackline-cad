'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const s=fs.readFileSync('cad3d-lab.js','utf8');
test('independent 3D/BIM bars render real catalog commands and share dispatch',()=>{
 const a=s.indexOf('const CAD3D_RIBBON_GROUPS'),b=s.indexOf('function cad3dBindCommandRibbon',a),calls=[],input={value:'',focus(){}},c={ico:()=>'<svg/>',text(){},run3DCommand(){calls.push(input.value);input.value='';}};
 vm.runInNewContext(s.slice(a,b)+';this.groups=CAD3D_INDEPENDENT_BARS;this.markup=cad3dIndependentBars()',c);
 assert.equal(c.groups.length,9);const commands=c.groups.flatMap(g=>g[2]);assert.equal(new Set(commands).size,commands.length,'Duplicate commands in independent bars');assert.equal((c.markup.match(/data-independent-command=/g)||[]).length,commands.length);for(const required of ['CHECK3D','SOLIDEDIT','THICKEN','SECTIONPLANE','3DMOVE','UCS','BIMQTO','MEASUREANGLE','POSITIONCAMERA','LOOKAROUND','VIEWPREVIOUS','SECTIONCUT','SECTIONDISPLAY'])assert(commands.includes(required),required);
 for(const [id,label,commands] of c.groups){assert.ok(c.markup.includes('data-independent-bar="'+id+'"'));for(const cmd of commands){assert.ok(c.markup.includes('data-independent-command="'+cmd+'"'));input.value='';assert.equal(c.cad3dDispatchToolbarCommand(cmd,input),true);if(['MIRROR3D','ARRAY3D','ARRAYPOLAR3D'].includes(cmd))assert.equal(input.value,cmd+' ');else assert.equal(calls.pop(),cmd);}}
 input.value='unfinished';assert.equal(c.cad3dDispatchToolbarCommand('UCS',input),false);assert.equal(input.value,'unfinished');
 assert.ok(s.includes('...CAD3D_INDEPENDENT_BARS.map(([id])=>[id,cad3dIndependentSelector(id)])'));
 assert.ok(s.includes('...CAD3D_INDEPENDENT_BARS.map(([id,label])=>[id,label,cad3dIndependentSelector(id)])'));
});
