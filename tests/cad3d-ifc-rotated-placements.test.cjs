'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('cad3d-lab.js','utf8'),ctx={};vm.createContext(ctx);
for(const [a,b] of [['function cad3dDecodeIFC(','function cad3dImportIFC('],['function cad3dEncodeIFC(','function exportIFC(']]){const i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i);vm.runInContext(src.slice(i,j),ctx);}
const t=[[[0,0,0],[2,0,0],[0,0,3]]],base=ctx.cad3dEncodeIFC([{id:1,type:'wall',name:'Wall',triangles:t}],()=>new Uint8Array(16));
const decode=s=>JSON.parse(JSON.stringify(ctx.cad3dDecodeIFC(s)[0].triangles));
const near=(actual,expected)=>{const a=actual.flat(2),b=expected.flat(2);assert.equal(a.length,b.length);a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<1e-9,v+' != '+b[i]));};
function nested(extra,origin,axis,guide){
 const lp=base.match(/#(\d+)=IFCLOCALPLACEMENT\(\$,#\d+\);/)[1];
 return base.replace('ENDSEC;\nEND-ISO',()=>extra+'\n#9001=IFCCARTESIANPOINT(('+origin+'));\n#9002=IFCAXIS2PLACEMENT3D(#9001,'+axis+','+guide+');\n#9003=IFCLOCALPLACEMENT(#'+lp+',#9002);\nENDSEC;\nEND-ISO').replace(new RegExp('(=IFCWALL\\([^;]*?),#'+lp+',(#\\d+,)'),'$1,#9003,$2');
}
test('local IFC rotation and translation preserve original unrotated import',()=>{
 near(decode(base),t);
 near(decode(nested('#9004=IFCDIRECTION((0.,1.,0.));','1.,2.,3.','$','#9004')),[[[1,2,3],[1,4,3],[1,2,6]]]);
});
test('tilted axis projects reference direction and preserves right handed basis',()=>{
 const m=nested('#9004=IFCDIRECTION((0.,1.,0.));\n#9005=IFCDIRECTION((2.,1.,0.));','0.,0.,0.','#9004','#9005');
 near(decode(m),[[[0,0,0],[2,0,0],[0,3,0]]]);
});
test('nested parent rotation rotates child origin and composes axes',()=>{
 const m=nested('#9004=IFCDIRECTION((0.,1.,0.));\n#9005=IFCCARTESIANPOINT((10.,0.,0.));\n#9006=IFCAXIS2PLACEMENT3D(#9005,$,#9004);\n#9007=IFCLOCALPLACEMENT($,#9006);','1.,2.,3.','$','#9004').replace(/#9003=IFCLOCALPLACEMENT\(#\d+,#9002\);/,'#9003=IFCLOCALPLACEMENT(#9007,#9002);');
 near(decode(m),[[[8,1,3],[6,1,3],[8,1,6]]]);
});
test('zero and parallel axes reject instead of inventing geometry',()=>{
 for(const dir of ['0.,0.,0.','0.,0.,1.']){
  assert.throws(()=>decode(nested('#9004=IFCDIRECTION(('+dir+'));','0.,0.,0.','$','#9004')),/invalid placement direction/);
 }
});
