const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../cad-comandos-plus.js'),'utf8');
new vm.Script(source);
const start=source.indexOf('function duplicateLayoutSpec('),end=source.indexOf("if(typeof cadLayouts",start);
assert.ok(start>=0&&end>start);
const copy=vm.runInNewContext(source.slice(start,end)+'\nduplicateLayoutSpec;');
test('copy layout retains paper settings, title block and independent viewports',()=>{
 const live={paper:'A1',scale:'50',viewports:[{x:1,y:2,frozenLayers:['Walls']}],titleFields:{plano:'Ground floor'}};
 const layouts=[{name:'Ground floor'},{name:'GROUND FLOOR (2)'}];
 const duplicate=copy(layouts,0,live);
 assert.equal(duplicate.name,'Ground floor (3)');
 assert.equal(JSON.stringify(duplicate.state),JSON.stringify(live));
 duplicate.state.viewports[0].frozenLayers.push('Doors');
 duplicate.state.titleFields.plano='Section';
 assert.equal(live.viewports[0].frozenLayers.length,1);
 assert.equal(live.titleFields.plano,'Ground floor');
 assert.equal(layouts.length,2);
});
test('copy layout respects persisted name and count limits',()=>{
 assert.equal(copy([{name:'x'.repeat(30)}],0,{}).name.length,30);
 assert.throws(()=>copy(Array.from({length:20},()=>({name:'Layout'})),0,{}),/Layout limit/);
 assert.throws(()=>copy([],0,{}),/Invalid layout/);
});
