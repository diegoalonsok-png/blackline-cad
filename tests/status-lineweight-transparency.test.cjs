const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const parser=fs.readFileSync(require('node:path').join(__dirname,'../cad-dxf-parser.js'),'utf8');
test('status controls affect normal and cached strokes and hatch only',()=>{
 for(const id of ['cadLineweightToggle','cadHatchTransparency'])assert.ok(html.includes('id="'+id+'"'));
 assert.match(html,/w=cadDisplayStrokeWidth\(e,lay\)/);
 assert.match(html,/w=cadDisplayStrokeWidth\(k,lay\)/);
 assert.match(html,/ctx\.globalAlpha\*=1-cadHatchTransparency\/100/);
 assert.match(html,/!e\.wipeout&&!e\.__cadDimSymbol/);
});
test('DXF layer and entity preserve zero lineweight',()=>{
 global.self=globalThis;new Function(parser).call(globalThis);
 const dxf=['0','SECTION','2','TABLES','0','TABLE','2','LAYER','0','LAYER','2','COTAS','62','7','370','0','0','ENDTAB','0','ENDSEC','0','SECTION','2','ENTITIES','0','LINE','8','COTAS','10','0','20','0','11','1','21','0','370','0','0','ENDSEC','0','EOF'].join('\n');
 const d=globalThis.CAD2DDxfParser.parse(dxf,{},{});assert.equal(d.layers.find(l=>l.name==='COTAS').width,0);assert.equal(d.entities[0].width,0);
});
