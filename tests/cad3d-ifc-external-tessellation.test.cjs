const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('cad3d-lab.js','utf8'),ctx={};vm.createContext(ctx);
for(const [a,b] of [['function cad3dDecodeIFC(','function cad3dImportIFC('],['function cad3dEncodeIFC(','function exportIFC(']]){const i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i);vm.runInContext(src.slice(i,j),ctx);}
const t=[[[0,0,0],[2,0,0],[0,0,3]]],rng=()=>new Uint8Array(16);
const native=ctx.cad3dEncodeIFC([{id:1,type:'wall',name:'Wall',level:{name:'PB',elevation:0},triangles:t}],rng);
const external=native.replace('Experimental tessellated exchange','External coordination model').replace('*,.LENGTHUNIT.,$,.METRE.','*,.LENGTHUNIT.,.MILLI.,.METRE.');
const lp=native.match(/#(\d+)=IFCLOCALPLACEMENT\(\$,#\d+\);/)[1];
const model=external.replace('ENDSEC;\nEND-ISO','#9001=IFCCARTESIANPOINT((1000.,2000.,3000.));\n#9002=IFCDIRECTION((0.,1.,0.));\n#9003=IFCAXIS2PLACEMENT3D(#9001,$,#9002);\n#9004=IFCLOCALPLACEMENT(#'+lp+',#9003);\nENDSEC;\nEND-ISO').replace(new RegExp('(=IFCWALL\\([^;]*?),#'+lp+',(#\\d+,)'),'$1,#9004,$2');
const triangles=s=>JSON.parse(JSON.stringify(ctx.cad3dDecodeIFC(s)[0].triangles));
const close=(a,b)=>{const x=a.flat(2),y=b.flat(2);assert.equal(x.length,y.length);for(let i=0;i<x.length;i++)assert.ok(Math.abs(x[i]-y[i])<1e-9);};
test('external IFC4 tessellation converts mm and cm to metres',()=>{close(triangles(external),[[[0,0,0],[.002,0,0],[0,0,.003]]]);close(triangles(external.replace('.MILLI.','.CENTI.')),[[[0,0,0],[.02,0,0],[0,0,.03]]]);assert.deepEqual(triangles(native),t);});
test('external IFC4 nested local placement applies rotation and translation in world coordinates',()=>{close(triangles(model),[[[1,2,3],[1,2.002,3],[1,2,3.003]]]);});
test('cycles, unsupported schemas, extra geometry and unsupported native transforms reject',()=>{assert.throws(()=>triangles(model.replace('#9004=IFCLOCALPLACEMENT(#'+lp,'#9004=IFCLOCALPLACEMENT(#9004')),/cyclic/);assert.throws(()=>triangles(model.replace('IFC4','IFC2X3')),/only Blackline IFC4/);assert.throws(()=>triangles(model.replace('ENDSEC;\nEND-ISO','#9005=IFCPRODUCTDEFINITIONSHAPE($,$,(#9003));\nENDSEC;\nEND-ISO')),/unassigned geometry/);assert.throws(()=>triangles(native.replace('0.,0.,0.','1.,0.,0.')),/nonidentity/);});
