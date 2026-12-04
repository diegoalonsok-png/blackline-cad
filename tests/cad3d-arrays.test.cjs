const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','cad3d-lab.js'),'utf8');
const body=src.slice(src.indexOf('function cad3dArrayPlan('),src.indexOf('function run3DCommand()'));
const plan=new Function(body+';return cad3dArrayPlan')();
const box={id:1,type:'box',x:1,y:2,z:3,rot:15};
test('3D rectangular arrays preserve original and include all XYZ positions',()=>{
 const copies=plan([box],'rect',[2,2,2,3,4,5]);
 assert.equal(copies.length,7);
 assert.ok(copies.some(p=>p.x===4&&p.y===6&&p.z===8&&p.rot===15));
 assert.deepEqual(box,{id:1,type:'box',x:1,y:2,z:3,rot:15});
});
test('polar arrays do not duplicate the original on a full turn',()=>{
 const p=plan([{...box,x:2,y:0,rot:0}],'polar',[4,360,0,0]);
 assert.equal(p.length,3);
 assert.ok(Math.abs(p[0].x)<1e-9&&Math.abs(p[0].y-2)<1e-9);
 assert.equal(p[0].rot,90);
 assert.ok(Math.abs(p[2].y+2)<1e-9);
 assert.equal(p[2].rot,270);
});
test('partial negative polar sweep includes endpoint and preserves elevation',()=>{
 const p=plan([box],'polar',[3,-90,1,1]);
 assert.equal(p.length,2);
 assert.ok(Math.abs(p[1].x-2)<1e-9&&Math.abs(p[1].y-1)<1e-9);
 assert.equal(p[1].z,3);
 assert.equal(p[1].rot,285);
});
test('arrays reject invalid ranges, overlapping zero spacing, and BIM records',()=>{
 for(const [s,m,a] of [
 [[box],'rect',[2,1,1,0,0,0]],
 [[box],'rect',[256,2,1,1,1,1]],
 [[{...box,bimClass:'Column'}],'rect',[2,1,1,1,0,0]],
 [[{...box,x:9999}],'rect',[2,1,1,2,0,0]],
 [[box],'polar',[1,360,0,0]],
 [[undefined],'rect',[2,1,1,1,0,0]],
 [[{...box,openings:[{id:1}]}],'rect',[2,1,1,1,0,0]]
 ]) assert.throws(()=>plan(s,m,a));
});
test('multi-object arrays preserve offsets and limit total copies',()=>{
 const p=plan([box,{...box,id:2,x:4}],'rect',[3,1,1,-2,0,0]);
 assert.equal(p.length,4);
 assert.deepEqual(p.map(v=>v.x),[-1,2,-3,0]);
 assert.throws(()=>plan([box,{...box,id:2}],'rect',[130,1,1,1,0,0]));
});
test('selection adapter commits all copies at once, rejects locked records',()=>{
 const records=[box,{...box,id:2,locked:true}];let commits=[],messages=[];
 const invoke=new Function('records','selected','editableRecord','cad3dCloneRecord','cad3dCommitSolids','text',body+';return cad3dArraySelection') ;
 const run=selected=>invoke(records,selected,r=>!r.locked,r=>JSON.parse(JSON.stringify(r)),(remove,results)=>{commits.push({remove,results});return true;},m=>messages.push(m));
 assert.equal(run([1,2])('rect',[2,1,1,2,0,0]),false);
 assert.equal(commits.length,0);
 assert.equal(run([1])('rect',[3,1,1,2,0,0]),true);
 assert.equal(commits.length,1);
 assert.deepEqual(commits[0].remove,[]);
 assert.equal(commits[0].results.length,2);
 assert.equal(commits[0].results[0].id,undefined);
 assert.equal(commits[0].results[0].x,3);
 assert.equal(box.x,1);
});
