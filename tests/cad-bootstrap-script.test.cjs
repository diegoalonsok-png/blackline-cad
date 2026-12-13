'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
test('classic inline scripts parse exactly as HTML delivers them',()=>{
 let count=0;
 for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)){
  if(/\bsrc=/.test(m[1])||/type=["'](?:application\/ld\+json|module|importmap)/.test(m[1]))continue;
  new vm.Script(m[2],{filename:'index.html:inline-'+(++count)});
 }
 assert.ok(count>=5);
});
test('Convert bridge is outside the print iframe template and inside the CAD runtime',()=>{
 const start=html.indexOf('function cadPrintToPrinter()');
 const finish=html.indexOf('function openPrint()',start);
 const bridge=html.indexOf("const MIME='application/x-blackline-convert-file'");
 assert.ok(start>=0&&finish>start&&bridge>finish);
 assert.doesNotMatch(html.slice(start,finish),/<script\b|blackline-convert-file/);
 const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
 const runtime=scripts.find(m=>m[2].includes('function cadPrintToPrinter()'));
 assert.ok(runtime&&runtime[2].includes("const MIME='application/x-blackline-convert-file'")&&runtime[2].includes('parseDXF: (text,name)=>importDXF'));
 assert.equal((html.match(/const MIME='application\/x-blackline-convert-file'/g)||[]).length,1);
});
