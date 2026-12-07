const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const js=fs.readFileSync(path.join(__dirname,'../cad3d-lab.js'),'utf8');
const between=(a,b)=>{const i=js.indexOf('function '+a+'('),j=js.indexOf('function '+b+'(',i+1);assert.ok(i>=0&&j>i);return js.slice(i,j);};
function setup(locked=false){
 const records=[{id:1,type:'box',x:10,y:20,z:3,w:2,d:4,h:6,rot:90}];let commit=null;
 const c=vm.createContext({records,selected:[1],currentLayer:'out',editableRecord:()=>!locked,text:()=>{},
 cad3dUcsToWorld:([x,y,z])=>[100-y,200+x,300+z],cad3dUcsCross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
 cad3dCommitSolids:(remove,results)=>{commit=JSON.parse(JSON.stringify({remove,results}));return true;}});
 vm.runInContext(between('cad3dSolidBounds','cad3dMakeSolid')+between('cad3dFaceTriangles','cad3dXYZList')+between('cad3dBoxCorners','cad3dThickenPlanar')+between('cad3dPolyline3DRecord','cad3dPolyline3DWorld'),c);
 return {run:raw=>c.cad3dSolidEdit(raw),result:()=>commit};
}
test('SOLIDEDIT FACE COPY preserves BOX and creates displaced planar face in rotated UCS',()=>{
 const s=setup();assert.equal(s.run('FACE COPY +Z 2,0,1'),true);
 const {remove,results}=s.result();assert.deepEqual(remove,[]);assert.equal(results.length,1);const r=results[0];assert.equal(r.type,'imported3d');assert.equal(r.meshVertices.length,18);assert.equal(r.x,10);assert.equal(r.y,22);assert.equal(r.z,10);assert.ok(r.meshVertices.every((v,i)=>i%3!==2||v===0));
});
test('SOLIDEDIT EDGE COPY creates one 3D polyline and rejects invalid or locked output',()=>{
 const s=setup();assert.equal(s.run('EDGE COPY 1 0,0,1'),true);const r=s.result().results[0];assert.equal(r.type,'polyline3d');assert.equal(r.z,4);assert.equal(Math.round(Math.hypot(...r.points3d[1].map((v,i)=>v-r.points3d[0][i]))),2);
 for(const [locked,raw] of [[false,'EDGE COPY 13 0,0,1'],[false,'FACE COPY +Z 0,0,NaN'],[true,'FACE COPY +Z 0,0,1']]){const s=setup(locked);assert.equal(s.run(raw),false);assert.equal(s.result(),null);}
});
