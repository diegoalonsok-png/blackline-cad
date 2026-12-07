'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('cad3d-lab.js','utf8'),a=src.indexOf('function cad3dNewPrimitiveMesh('),b=src.indexOf('function run3DCommand(){',a);
const ctx={};vm.runInNewContext(src.slice(a,b),ctx);
const mesh=(...x)=>ctx.cad3dNewPrimitiveMesh(...x),transform=(...x)=>ctx.cad3dTransformMesh(...x);
function volume(t){let v=0;for(let i=0;i<t.length;i+=9){const [a,b,c,d,e,f,g,h,j]=t.slice(i,i+9);v+=(a*(e*j-f*h)+b*(f*g-d*j)+c*(d*h-e*g))/6;}return v;}
function closed(t){const edges=new Map();for(let i=0;i<t.length;i+=9){const p=[0,3,6].map(o=>t.slice(i+o,i+o+3).map(v=>v.toFixed(8)).join(','));for(let j=0;j<3;j++){const a=p[j],b=p[(j+1)%3],k=[a,b].sort().join('|'),v=edges.get(k)||[0,0];v[0]++;v[1]+=a<b?1:-1;edges.set(k,v);}}return [...edges.values()].every(([n,d])=>n===2&&d===0);}
test('WEDGE, PYRAMID and TORUS create closed oriented geometry with correct volume',()=>{
 for(const [kind,args,v] of [['WEDGE',[2,3,4,3,-2,1],12],['PYRAMID',[2,3,4,0,0,0],8],['TORUS',[2,.5,0,0,0],Math.PI*Math.PI]]){const t=mesh(kind,args);assert.ok(closed(t),kind);assert.ok(Math.abs(volume(t)-v)/v<.02,kind);}
 assert.throws(()=>mesh('TORUS',[1,2,0,0,0]));assert.throws(()=>mesh('WEDGE',[0,3,4,0,0,0]));assert.throws(()=>mesh('PYRAMID',[2,3,4,Infinity,0,0]));
});
test('rotation preserves volume and scaling multiplies by determinant, around specified base',()=>{
 const t=mesh('WEDGE',[2,3,4,3,-2,1]),v=volume(t);
 for(const axis of [0,1,2])assert.ok(Math.abs(volume(transform(t,'rotate',[axis,90,3,1,2]))-v)<1e-8);
 assert.ok(Math.abs(volume(transform(t,'scale',[2,3,4,1,2,3]))-24*v)<1e-7);
 const q=transform([2,0,0,3,0,0,2,1,0],'rotate',[2,90,1,0,0]);assert.ok(Math.abs(q[0]-1)<1e-9&&Math.abs(q[1]-1)<1e-9);
 assert.throws(()=>transform(t,'scale',[1,0,1,0,0,0]));
});
test('BIM level report groups actual records, counts hosted openings and retains unassigned',()=>{
 const rows=ctx.cad3dBimLevelRows([{bimLevel:{name:'L1',elevation:3},openings:[{},{}]},{bimLevel:{name:'L1',elevation:3},slabPolyHoles:[{}]},{type:'box'},{bimLevel:{name:'GF',elevation:0}}]);
 assert.equal(JSON.stringify(rows),JSON.stringify([{name:'GF',elevation:0,objects:1,openings:0},{name:'L1',elevation:3,objects:2,openings:3},{name:'Unassigned',elevation:null,objects:1,openings:0}]));
});
test('BIM selection uses actual editable objects and preserves selection on no match',()=>{
 const c={records:[{id:1,type:'wall',bimLevel:{name:'L1'}},{id:2,type:'box',bimClass:'Column',bimLevel:{name:'L1'}},{id:3,type:'wall',locked:true,bimLevel:{name:'L1'}}],selected:[3],selectedOpeningId:9,editableRecord:r=>!r.locked,setPlacement(){},highlight(){},renderProps(){},text(){}};
 vm.runInNewContext(src.slice(a,b),c);c.cad3dBimSelectBy('level','l1');assert.equal(JSON.stringify(c.selected),'[1,2]');c.cad3dBimSelectBy('class','column');assert.equal(JSON.stringify(c.selected),'[2]');c.cad3dBimSelectBy('level','unknown');assert.equal(JSON.stringify(c.selected),'[2]');
});
test('commands route to real functions, ribbon and docked solid toolbar contain buttons',()=>{
 const c={window:{},placing:null,cad3dLastCommand:'',text(){},root:{querySelector(){return input}},cad3dCreateNewPrimitive:(...x)=>calls.push(x),cad3dTransformSelection:(...x)=>calls.push(x),cad3dBimSelectBy:(...x)=>calls.push(x),cad3dBimLevelsReport:()=>calls.push(['levels'])},input={value:''},calls=[];
 const i=src.indexOf('function run3DCommand(){'),j=src.indexOf('function action(a,presetId){',i);vm.runInNewContext(src.slice(i,j),c);
 for(const [cmd,expected] of [['WEDGE 2 3 4 0 0 0',['WEDGE','2 3 4 0 0 0']],['._TORUS',['TORUS','']],['ROTATE3D Z 90 0 0 0',['rotate','Z 90 0 0 0']],['3DSCALE',['scale','']],['BIMSELECTLEVEL First floor',['level','First floor']],['BIMSELECTCLASS Column',['class','Column']],['BIMLEVELS',['levels']]]){input.value=cmd;c.run3DCommand();assert.equal(JSON.stringify(calls.pop()),JSON.stringify(expected));}
 for(const cmd of ['WEDGE','PYRAMID','TORUS','3DROTATE','3DSCALE','BIMSELECTLEVEL','BIMSELECTCLASS','BIMLEVELS'])assert.ok(src.includes('["'+cmd+'",""'),cmd);
 const start=src.indexOf('const CAD3D_RIBBON_GROUPS'),end=src.indexOf('function cad3dBindCommandRibbon',start),ui={ico:()=>'<svg/>'};vm.runInNewContext(src.slice(start,end)+';this.markup=cad3dIndependentBars()',ui);
 for(const cmd of ['WEDGE','PYRAMID','TORUS','3DROTATE','3DSCALE'])assert.ok(ui.markup.includes('data-independent-command="'+cmd+'"'),cmd);
});
