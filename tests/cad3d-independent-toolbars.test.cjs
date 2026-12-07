'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const s=fs.readFileSync('cad3d-lab.js','utf8');
test('independent 3D/BIM bars render real catalog commands and share dispatch',()=>{
 const a=s.indexOf('const CAD3D_RIBBON_GROUPS'),b=s.indexOf('function cad3dBindCommandRibbon',a),calls=[],input={value:'',focus(){}},c={ico:()=>'<svg/>',text(){},run3DCommand(){calls.push(input.value);input.value='';}};
 vm.runInNewContext(s.slice(a,b)+';this.groups=CAD3D_INDEPENDENT_BARS;this.markup=cad3dIndependentBars()',c);
 assert.equal(c.groups.length,8);assert.equal((c.markup.match(/data-independent-command=/g)||[]).length,92);
 const commands=c.groups.flatMap(group=>group[2]);assert.equal(new Set(commands).size,commands.length,'No repeated independent toolbar commands');
 for(const [id,label,commands] of c.groups){assert.ok(c.markup.includes('data-independent-bar="'+id+'"'));for(const cmd of commands){assert.ok(c.markup.includes('data-independent-command="'+cmd+'"'));input.value='';assert.equal(c.cad3dDispatchToolbarCommand(cmd,input),true);if(['MIRROR3D','ARRAY3D','ARRAYPOLAR3D'].includes(cmd))assert.equal(input.value,cmd+' ');else assert.equal(calls.pop(),cmd);}}
 input.value='unfinished';assert.equal(c.cad3dDispatchToolbarCommand('UCS',input),false);assert.equal(input.value,'unfinished');
 assert.ok(s.includes('...CAD3D_INDEPENDENT_BARS.map(([id])=>[id,cad3dIndependentSelector(id)])'));
 assert.ok(s.includes('...CAD3D_INDEPENDENT_BARS.map(([id,label])=>[id,label,cad3dIndependentSelector(id)])'));
});

 test('3D ribbon catalog has one definition per exact command and no conflicting aliases',()=>{
 const line=s.split('\n').find(l=>l.startsWith('const CAD3D_RIBBON_GROUPS='));assert.ok(line);
 const groups=JSON.parse(line.slice(line.indexOf('=')+1,line.lastIndexOf(';')));
 const rows=groups.flatMap(g=>g[1]),names=rows.map(r=>r[0].toUpperCase());
 assert.equal(new Set(names).size,names.length,'Duplicate exact command');
 const aliases=new Map();for(const [cmd,alias] of rows){if(!alias)continue;const key=alias.toUpperCase();assert.ok(!aliases.has(key)||aliases.get(key)===cmd,'Conflicting alias: '+key);aliases.set(key,cmd);}
 for(const cmd of ['UCS','3DMOVE','3DROTATE','ROTATEX','ROTATEY','ROTATEZ','3DSCALE','CHECK3D','INTERFERE','IFCOUT'])assert.ok(names.includes(cmd),cmd);
 });
