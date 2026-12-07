const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname,'../cad3d-lab.js'),'utf8');
function get(name,next) {
 const start=source.indexOf('function '+name+'('), end=source.indexOf('function '+next+'(',start+1);
 assert.ok(start>=0&&end>start);
 return source.slice(start,end);
}
function setup(boxes,{locked=false,recordCount=boxes.length}={}) {
 const records=boxes.concat(Array.from({length:recordCount-boxes.length},(_,i)=>({id:100+i,type:'wall'})));
 let committed=null, message='';
 const context=vm.createContext({records,selected:boxes.map(b=>b.id),currentLayer:'out',editableRecord:()=>!locked,
  cad3dCommitSolids:(remove,results)=>{committed={remove,results};return true;},text:s=>{message=s;}});
 vm.runInContext(get('cad3dSolidBounds','cad3dMakeSolid')+get('cad3dPolyline3DRecord','cad3dPolyline3DWorld')+get('cad3dPolyline3DWorld','cad3dCreatePolyline3D')+get('cad3dBoxCorners','cad3dSolidEditCopy')+get('cad3dExtractEdges','cad3dFlatshot'),context);
 return {run:()=>vm.runInContext('cad3dExtractEdges()',context),result:()=>JSON.parse(JSON.stringify(committed)),message:()=>message};
}
const box={id:1,type:'box',x:10,y:20,z:3,w:2,d:4,h:6,rot:90};
test('XEDGES preserves source, creates twelve unique edges and respects rotated BOX dimensions',()=>{
 const s=setup([box]);assert.equal(s.run(),true);const {remove,results}=s.result();
 assert.deepEqual(remove,[]);assert.equal(results.length,12);
 const keys=new Set();const lengths=[];
 for(const r of results){
  assert.equal(r.type,'polyline3d');assert.equal(r.layerId,'out');assert.equal(r.closed3d,false);
  const p=r.points3d.map(v=>v.map((x,i)=>x+[r.x,r.y,r.z][i]));
  keys.add(p.map(v=>v.map(x=>x.toFixed(6)).join(',')).sort().join('|'));
  lengths.push(Math.round(Math.hypot(...p[0].map((v,i)=>v-p[1][i]))));
  for(const v of p){assert.ok(Math.abs(Math.abs(v[0]-10)-2)<1e-6);assert.ok(Math.abs(Math.abs(v[1]-20)-1)<1e-6);assert.ok(v[2]===3||v[2]===9);}
 }
 assert.equal(keys.size,12);assert.deepEqual(lengths.sort((a,b)=>a-b),[2,2,2,2,4,4,4,4,6,6,6,6]);
});
test('XEDGES rejects unsupported solids, locked output layer and capacity overflow without commit',()=>{
 for(const s of [setup([{...box,type:'sphere'}]),setup([box],{locked:true}),setup([box],{recordCount:990}),setup([])]){
  assert.equal(s.run(),false);assert.equal(s.result(),null);assert.match(s.message(),/XEDGES/);
 }
});
test('XEDGES has one dispatcher and documented toolbar and reference',()=>{
 assert.equal((source.match(/function cad3dExtractEdges\(/g)||[]).length,1);
 assert.equal((source.match(/if\(\/\^XEDGES\$\/i\.test\(raw\)\)/g)||[]).length,1);
 assert.ok(source.includes('["XEDGES","","line"]'));
 const html=fs.readFileSync(path.join(__dirname,'../bim-command-reference.html'),'utf8');
 assert.equal((html.match(/data-copy="XEDGES"/g)||[]).length,1);
});
