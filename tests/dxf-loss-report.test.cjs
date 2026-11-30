const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const scope={performance:{now:()=>0},console};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../cad-dxf-parser.js'),'utf8'),scope);
const parse=records=>scope.CAD2DDxfParser.parse(['0','SECTION','2','ENTITIES',...records.flat(),'0','ENDSEC','0','EOF',''].join('\n'));
test('unsupported drawing objects report loss while supported geometry remains intact',()=>{
 const types=['3DSOLID','REGION','IMAGE','WIPEOUT','OLE2FRAME','VIEWPORT'];
 const r=parse([['0','LINE','8','0','10','0','20','0','11','10','21','0'],...types.map(t=>['0',t,'8','0'])]);
 assert.equal(r.entities.length,1);assert.equal(r.entities[0].b.x,10);
 for(const t of types)assert.ok(r.warnings.includes(t+' (1)'),t);
});
test('malformed hatch and polyline warn but intentionally empty text stays silent',()=>{
 const r=parse([['0','HATCH','8','0'],['0','LWPOLYLINE','8','0','90','0'],['0','TEXT','8','0','1','']]);
 assert.equal(r.entities.length,0);assert.equal(r.warnings.length,2);
 assert.ok(r.warnings.some(w=>w.startsWith('HATCH ')));assert.ok(r.warnings.some(w=>w.startsWith('LWPOLYLINE ')));
});
