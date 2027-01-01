const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('cad3d-lab.js','utf8');
const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync('cad3d-solid-ops.js','utf8'),ctx);const K=ctx.CAD3DSolidOps;
function meshEdges(t){
 const counts=new Map(),p=i=>t.slice(i,i+3).map(v=>Math.round(v*1e9)).join(',');
 for(let i=0;i<t.length;i+=9)for(const [a,b] of [[i,i+3],[i+3,i+6],[i+6,i]]){
  const x=p(a),y=p(b);assert.notEqual(x,y);const key=[x,y].sort().join('|'),s=counts.get(key)||[0,0];s[0]++;s[1]+=x<y?1:-1;counts.set(key,s);
 }
 assert([...counts.values()].every(([n,balance])=>n===2&&balance===0),'all seams must be closed and consistently oriented');
}
test('fillets and chamfers on all 12 box edges are closed solids with correct bounds and positive volume',()=>{
 for(const [w,d,h,r] of [[4,2,3,.2],[.3,.4,2,.03],[2,2,2,.49]])for(const mode of ['fillet','chamfer']){
  const t=K.boxEdges(w,d,h,r,mode);meshEdges(t);
  const vol=K.volume(t);assert(vol>0&&vol<w*d*h);
  for(const [i,min,max] of [[0,-w/2,w/2],[1,-d/2,d/2],[2,0,h]]){
   const a=t.filter((_,j)=>j%3===i);assert(Math.abs(Math.min(...a)-min)<1e-8);assert(Math.abs(Math.max(...a)-max)<1e-8);
  }
  // Chamfer: inner box, 6 slabs, 12 triangular edge prisms, 8 corner tetrahedra.
  const [x,y,z]=[w-2*r,d-2*r,h-2*r];
  const expected=mode==='chamfer'?x*y*z+2*r*(x*y+x*z+y*z)+2*r*r*(x+y+z)+4*r**3/3:x*y*z+2*r*(x*y+x*z+y*z)+Math.PI*r*r*(x+y+z)+4*Math.PI*r**3/3;
  assert(Math.abs(vol-expected)<(mode==='chamfer'?1e-8:expected*.003),mode);
 }
 assert.throws(()=>K.boxEdges(1,1,1,.5,'fillet'));assert.throws(()=>K.boxEdges(1,1,1,0,'chamfer'));
});
const extract=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+a.length);assert(i>=0&&j>i);return source.slice(i,j)};
test('commands commit only validated results; XYZ translation preserves native BIM geometry and locked records',()=>{
 const records=[{id:1,type:'box',x:2,y:3,z:0,w:4,d:2,h:3,rot:30,layerId:'A'},{id:2,type:'wall',x:1,y:0,z:0,w:4,d:.2,h:3,openings:[{id:8,w:1,h:2,sill:0,offset:0}]}];
 let commits=0;const c={records,selected:[1],cad3dSolidKernel:()=>K,editableRecord:r=>!r.locked,text(){},redraw(){},renderProps(){},cad3dHistoryStart(){},cad3dMakeSolid:(t,r,name)=>({t,name,layerId:r.layerId}),cad3dCommitSolids:(ids,results)=>{commits++;c.result=results;return true}};
 vm.createContext(c);vm.runInContext(extract('function cad3dEdgeSelection(','function cad3dShellSelection(){'),c);
 assert.equal(c.cad3dEdgeSelection('fillet',.2),true);assert.equal(commits,1);meshEdges(c.result[0].t);assert.equal(c.result[0].layerId,'A');
 c.selected=[1,2];assert.equal(c.cad3dEdgeSelection('chamfer',.2),false);assert.equal(commits,1);
 const openings=JSON.stringify(records[1].openings);assert.equal(c.cad3dMoveXYZ(1,2,3),true);assert.equal(records[1].z,3);assert.equal(JSON.stringify(records[1].openings),openings);
 records[0].locked=true;const before=JSON.stringify(records);c.cad3dMoveXYZ(1,1,1);assert.equal(JSON.stringify(records),before);
 c.selected=[2];assert.equal(c.cad3dMirrorSelection('x',0,true),false);
});
test('solid mirror reverses triangle winding, keeps volume and defaults to copying',()=>{
 const t=Array.from(K.boxEdges(4,2,3,.2,'chamfer')),before=t.slice(),r={id:1,type:'boolean',layerId:'0'};
 const c={records:[r],selected:[1],cad3dSolidTriangles:()=>t.slice(),editableRecord:()=>true,cad3dMakeSolid:t=>({type:'boolean',t}),text(m){c.said=m},serial:2,cad3dHistoryStart(){},setPlacement(){},redraw(){},renderProps(){}};
 vm.createContext(c);vm.runInContext(extract('function cad3dMirrorSelection(','function cad3dShellSelection(){'),c);
 assert(c.cad3dMirrorSelection('x',5,true),c.said);assert.equal(c.records.length,2);assert.equal(c.records[0],r);c.result=c.records[1].t;assert.equal(c.records[1].id,2);meshEdges(c.result);
 assert(Math.abs(K.volume(c.result)-K.volume(before))<1e-8);
 assert(Math.abs(Math.min(...c.result.filter((_,i)=>i%3===0))-8)<1e-8);
 c.records=[r];c.selected=[1];assert(c.cad3dMirrorSelection('z',0,false));assert.equal(c.records.length,1);assert.equal(c.records[0].id,1);
 assert(source.includes("['extrudeface','presspull','offsetface'].includes(a)"));
 assert(source.includes('var edgeCommand=raw.match'));
});
