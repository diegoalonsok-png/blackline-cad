const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");const read=f=>fs.readFileSync(path.join(__dirname,"..",f),"utf8");
test("the layer bar follows the selection and every change can be undone",()=>{const i=read("index.html"),c=read("cad-capas.js");assert.match(i,/function updateProps\(\)\{window\.BlacklineLayers\?\.sync\(\);/);assert.match(i,/cad-capas\.js\?v=/);for(const f of ["change","choose","all","only"]){const at=c.indexOf("function "+f+"(");assert.ok(at>0&&c.slice(at,at+520).includes("C.saveHistory()"),f)}assert.match(c,/\.layer-row>\.layer-name\{grid-column:1\/-1/);assert.ok(!/autocad/i.test(c))});

test('barra de layers libre, con todos los atributos en la paleta derecha',()=>{
 const fs=require('node:fs'),path=require('node:path'),read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),bar=read('cad-capas.js'),app=read('index.html');
 for(const k of ['function edges()','function stick(','dblclick','ArrowLeft','side.prepend(panel)'])assert.ok(bar.includes(k),k);
 assert.ok(app.includes('data-act=\\"plot\\"')||app.includes('data-act="plot"'));assert.ok(app.includes("if(l.plot===false)b.push('290','0')"));
 assert.match(read('cad-dxf-parser.js'),/get\(290,1\)===0/);
});
