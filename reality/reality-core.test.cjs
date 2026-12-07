const assert = require('node:assert/strict');
require('./reality-core.js');
const C=globalThis.BlacklineRealityCore;
const p=C.parse('x,y,z\n0,0,0\n3,4,12\n','csv');
assert.equal(C.distance(...p),13);
assert.equal(C.crop(p,1,12).length,1);
assert.deepEqual(C.bounds(p),{lo:[0,0,0],hi:[3,4,12]});
assert.match(C.dxf(p,'m'),/\$INSUNITS\n70\n6/);
assert.throws(()=>C.dxf(p,''));
assert.throws(()=>C.parse('1,,3,4','csv'));
assert.throws(()=>C.parse('1 2 Infinity','xyz'));
assert.throws(()=>C.parse('ply\nformat binary_little_endian 1.0\nend_header\n','ply'));
assert.throws(()=>C.crop(p,3,1));
assert.deepEqual(C.parse(C.csv(p),'csv'),p);
assert.deepEqual(C.parse(C.ply(p),'ply'),p);
const q=[[0,0,0],[.2,.4,.6],[2,2,2]];
assert.deepEqual(C.voxel(q,1),[[.1,.2,.3],[2,2,2]]);
assert.deepEqual(C.voxel(q,1,2),[[.1,.2,.3]]);
assert.deepEqual(C.voxel(q,1,3),[]);
assert.throws(()=>C.voxel(q,0));
assert.equal(C.quality(q,6,'m').retainedFraction,.5);
assert.equal(C.quality(q,6,'m').metricAccuracyVerified,false);
const survey=[[0,0,2],[.1,.2,4],[1.1,0,1]];
const g=C.terrain(survey,1);
assert.deepEqual(C.scale([[1,2,3]],2,4),[[2,4,6]]);
assert.throws(()=>C.scale(survey,0,2));
assert.equal(g.cells.length,2);
assert.equal(g.cells[0].z,3);
assert.equal(C.volume(g,2).above,1);
assert.equal(C.volume(g,2).below,1);
assert.equal(C.volume(g,2).coveredArea,2);
assert.equal(C.terrain(survey,1,'max').cells[0].z,4);
assert.equal(C.terrain(survey,1,'min').cells[0].z,2);
assert.match(C.terrainCsv(g),/0.5,0.5,3,2/);
assert.throws(()=>C.terrain(survey,0));
assert.throws(()=>C.terrain([[0,0,0],[1e6,1e6,0]],1));

function binaryFixture(little,count=1){
 const header=Uint8Array.from('ply\nformat binary_'+(little?'little':'big')+'_endian 1.0\nelement vertex '+count+'\nproperty uchar red\nproperty double z\nproperty float x\nproperty short y\nend_header\n',v=>v.charCodeAt(0));
 const buffer=new ArrayBuffer(header.length+count*15),d=new DataView(buffer);
 new Uint8Array(buffer).set(header);
 for(let i=0;i<count;i++){const at=header.length+i*15;d.setUint8(at,22);d.setFloat64(at+1,3.5,little);d.setFloat32(at+9,1.25,little);d.setInt16(at+13,-2,little);}
 return buffer;
}
assert.deepEqual(C.parsePlyBuffer(binaryFixture(true)),[[1.25,-2,3.5]]);
assert.deepEqual(C.parsePlyBuffer(binaryFixture(false)),[[1.25,-2,3.5]]);
assert.throws(()=>C.parsePlyBuffer(binaryFixture(true).slice(0,-1)));
assert.deepEqual(C.parsePlyBuffer(Uint8Array.from(C.ply(p),v=>v.charCodeAt(0)).buffer),p);
assert.equal(C.parsePlyBuffer(binaryFixture(true,500000)).length,500000);
assert.throws(()=>C.parsePlyBuffer(binaryFixture(true,500001)));
console.log('35 assertions passed');

