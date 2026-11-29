const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const src=fs.readFileSync('cad-dwg-local-worker.js','utf8');
const ctx={TextEncoder,self:{}};
vm.runInNewContext(src,ctx);
const bytes=s=>new TextEncoder().encode(s);
test('ordinary DXF remains intact',()=>{
 const raw=bytes('0\nSECTION\n0\nENDSEC\n0\nEOF\n');
 assert.equal(ctx.cadDwgTrailerOffset(raw),raw.length);
});
test('embedded project trailer is omitted without modifying input',()=>{
 const prefix='0\nEOF\r\n',raw=bytes(prefix+'CAD2D-PROJECT-JSON\n{}');
 assert.equal(ctx.cadDwgTrailerOffset(raw),bytes(prefix).length);
 assert.equal(new TextDecoder().decode(raw),prefix+'CAD2D-PROJECT-JSON\n{}');
});
test('marker elsewhere is not stripped',()=>{
 const raw=bytes('0\nTEXT\n1\nCAD2D-PROJECT-JSON\n0\nEOF\n');
 assert.equal(ctx.cadDwgTrailerOffset(raw),raw.length);
});
