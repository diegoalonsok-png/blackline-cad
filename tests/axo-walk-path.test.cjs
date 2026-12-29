const test=require('node:test'),assert=require('node:assert/strict');
test('route checks door openings and obstacles, interpolates a camera without mutating source',async()=>{
 const {build}=await import('../axo/model.mjs'),{route}=await import('../axo/stroll.mjs'),{checkPath,pathEye}=await import('../axo/walk-path.mjs');
 const source={type:'blank',ground:'none',extra:[{o:'wall',p:{w:8,h:2.7,t:.2},x:0,y:-3,z:0,op:[{at:0,w:1.2,h:2.1,sill:0,door:true}]},{o:'wall',p:{w:8,h:2.7,t:.2},x:0,y:3,z:0},{o:'wall',p:{w:6,h:2.7,t:.2},x:-4,y:0,z:0,r:90},{o:'wall',p:{w:6,h:2.7,t:.2},x:4,y:0,z:0,r:90}]};
 const before=JSON.stringify(source),m=build(source),R=route(m),W=m.parts.filter(p=>p.t==='wall');
 assert.ok(checkPath(R.pts,R,W).ok);assert.ok(checkPath([[0,-4.2],[0,-1.2]],R,W).ok);assert.equal(checkPath([[2,-4.2],[2,-1.2]],R,W).ok,false);
 const a=pathEye([[0,-4.2],[0,-1.2],[2,-1.2]],1,1.5,R.z),b=pathEye([[0,-4.2],[0,-1.2],[2,-1.2]],4,1.5,R.z);assert.ok(a.y<-3&&b.x>0);assert.equal(a.z,R.z+1.5);assert.notEqual(a.yaw,b.yaw);assert.equal(JSON.stringify(source),before);
});
