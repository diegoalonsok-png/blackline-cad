const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const s=fs.readFileSync('cad3d-lab.js','utf8');
function fn(name){const i=s.indexOf('function '+name+'(');const j=s.indexOf('\nfunction ',i+10);return s.slice(i,j);}
const ctx={clamp:(v,a,b)=>Math.min(b,Math.max(a,v))};vm.createContext(ctx);
vm.runInContext(fn('cad3DOpeningDefaults')+fn('cad3DOpeningConfig')+fn('cad3DLeafMotion'),ctx);
test('gallery: new door and window systems resolve to the right mechanism and leaf count',()=>{
 const d=id=>ctx.cad3DOpeningDefaults('door',id),w=id=>ctx.cad3DOpeningDefaults('window',id);
 assert.equal(d('double-acting-door').operation,'double-acting');assert.equal(d('double-acting-door').leaves,1);
 assert.equal(d('double-acting-double-door').leaves,2);
 assert.equal(d('closet-fold-four-door').operation,'folding');assert.equal(d('closet-fold-four-door').leaves,4);
 assert.equal(w('pivot-window').operation,'pivot');assert.equal(w('double-pivot-window').leaves,2);
 assert.equal(w('pivot-h-window').operation,'pivot-horizontal');assert.equal(w('louver-window').operation,'fixed');
 assert.equal(w('hopper-bath-window').operation,'hopper');
});
test('horizontal pivot rotates about the mid-height axis; double-acting swings like a hinged leaf',()=>{
 const m=ctx.cad3DLeafMotion({operation:'pivot-horizontal',hinge:'left',swing:'out',openAngle:30,openPercent:0},0,1,0,1.2,.9,1.2);
 assert.equal(m.axis,'x');assert.ok(Math.abs(m.pivotZ-1.5)<1e-9);assert.ok(Math.abs(Math.abs(m.angle)-Math.PI/6)<1e-9);
 const h=ctx.cad3DLeafMotion({operation:'double-acting',hinge:'left',swing:'in',openAngle:40,openPercent:0},0,1,0,.9,0,2.1);
 assert.equal(h.axis,'z');assert.ok(Math.abs(Math.abs(h.angle)-40*Math.PI/180)<1e-9);
});
test('every new gallery style is registered once',()=>{
 for(const id of ['double-acting-door','double-acting-double-door','closet-fold-double-door','closet-fold-four-door','pocket-sliding-double-door','garage-door-wide','glazed-service-door','six-pane-glazed-door','entrance-pivot-wide-door','pivot-window','double-pivot-window','pivot-h-window','pivot-h-strip-window','louver-window','louver-tall-window','hopper-bath-window','awning-strip-window'])
  assert.equal(s.split("{id:'"+id+"'").length-1,1,id);
 assert.match(s,/'double-acting1left':'DOUBLE_SWING_LEFT'/);
});
