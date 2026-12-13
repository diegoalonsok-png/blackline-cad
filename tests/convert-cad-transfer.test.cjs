'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('convert/cad-transfer.js','utf8'),app=fs.readFileSync('convert/app.js','utf8'),html=fs.readFileSync('convert/index.html','utf8'),cad=fs.readFileSync('index.html','utf8'),lab=fs.readFileSync('cad3d-lab.js','utf8');
const bridge=cad.match(/\/\/ Blackline Convert transfer: inside CAD runtime scope, never inside print HTML\.\s*([\s\S]*?\n\}\)\(\);)\n\}\)\(\);\n<\/script>/)[1];
const classify=new Function('const MAX=100*1024*1024;'+src.slice(src.indexOf('async function classify('),src.indexOf('if(ch)ch.onmessage'))+';return classify')();
test('native CAD files are distinguished from ordinary JSON',async()=>{
 const blob=x=>new Blob([x]);
 assert.equal(await classify('plan.dwg',blob('AC1032')), '2d');
 assert.equal(await classify('plan.dxf',blob('0\nSECTION\n')), '2d');
 assert.equal(await classify('plan.json',blob('{"entities":[],"layers":[]}')), '2d');
 for(const ext of ['json','json3d','3djson'])assert.equal(await classify('model.'+ext,blob('{"format":"BLACKLINE-CAD3D-1","records":[]}')), '3d');
 assert.equal(await classify('data.json',blob('{"hello":"world"}')),null);
 assert.equal(await classify('fake.dwg',blob('not a DWG')),null);
});
test('transfer bridge parses and connects local results to native importers',()=>{
 for(const s of [src,app,bridge,lab])new vm.Script(s);
 assert.ok(html.indexOf('src="cad-transfer.js')<html.indexOf('src="app.js'));
 assert.match(app,/BlacklineConvertTransfer\?\.attach\(n,name,b\)/);
 assert.match(bridge,/cadInsertDxfPlan\(null,name,\{base,text\}\)/);
 assert.match(bridge,/openProjectFile\(new File/);
 assert.match(bridge,/window\.confirm/);
 assert.match(src,/BroadcastChannel/);
 assert.doesNotMatch(src,/\bfetch\(/);
});
