const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('cad3d-lab.js','utf8');
test('IFC4 external tessellation, SI units, nested translations and independent openings',()=>{
 const ctx={};vm.createContext(ctx);
 for(const [a,b] of [['function cad3dDecodeIFC(source){','function cad3dImportIFC('],['function cad3dEncodeIFC(items,randomBytes){','function exportIFC(']]){const start=source.indexOf(a),end=source.indexOf(b,start);assert(start>=0&&end>start);vm.runInContext(source.slice(start,end),ctx);}
 const encode=ctx.cad3dEncodeIFC,decode=s=>JSON.parse(JSON.stringify(ctx.cad3dDecodeIFC(s)));
const triangles=[[[0,0,0],[2,0,0],[0,0,3]]],random=()=>new Uint8Array(16);
const encoded=encode([{id:1,type:'door',name:'Door',triangles,level:{name:'PB',elevation:3}},{id:2,type:'window',name:'Window',triangles}],random);
assert.equal(decode(encoded)[0].ifcClass,'Door');assert.equal(decode(encoded)[1].ifcClass,'Window');
const external=encoded.replace("Experimental tessellated exchange","External IFC4 fixture").replace("*,.LENGTHUNIT.,$,.METRE.","*,.LENGTHUNIT.,.MILLI.,.METRE.").replace(/IFCCARTESIANPOINTLIST3D\(\(\(0\.,0\.,0\.\),\(2\.,0\.,0\.\),\(0\.,0\.,3\.\)\)\)/g,"IFCCARTESIANPOINTLIST3D(((0.,0.,0.),(2000.,0.,0.),(0.,0.,3000.)))").replace(/\.ELEMENT\.,3\.\)/,".ELEMENT.,3000.)");
assert.deepEqual(decode(external)[0].triangles,triangles);assert.equal(decode(external)[0].level.elevation,3);
const translated=external.replace(/(#\d+)=IFCLOCALPLACEMENT\(\$,(#\d+)\);/,(_,id,axis)=>"#90001=IFCCARTESIANPOINT((1000.,2000.,3000.));\n#90002=IFCAXIS2PLACEMENT3D(#90001,$,$);\n#90003=IFCLOCALPLACEMENT($,#90002);\n"+id+"=IFCLOCALPLACEMENT(#90003,"+axis+");");
assert.deepEqual(decode(translated)[0].triangles,[[[1,2,3],[3,2,3],[1,2,6]]]);
assert.throws(()=>decode(translated.replace("IFCLOCALPLACEMENT($,#90002)","IFCLOCALPLACEMENT(#90003,#90002)")),/cyclic/);
assert.throws(()=>decode(external.replace(".MILLI.",".KILO.")),/SI units/);
assert.throws(()=>decode(encoded.replace("FILE_SCHEMA(('IFC4'));","FILE_SCHEMA(('IFC2X3'));")),/only Blackline IFC4/);
assert.throws(()=>decode(encoded.replace("ENDSEC;\nEND-ISO","#99999=IFCPRODUCTDEFINITIONSHAPE($,$,());\nENDSEC;\nEND-ISO")),/unassigned/);
});
