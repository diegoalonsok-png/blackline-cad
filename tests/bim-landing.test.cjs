'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const R=require('../assets/cad-command-reference.js');
const lab=fs.readFileSync('cad3d-lab.js','utf8');
const known=new Set(R.commands.flatMap(r=>[r.cmd,...(r.es+','+r.en).split(',').map(x=>x.trim())]));
for(const [file,id] of [['cad-2d-3d-online.html','bim-hoy'],['online-2d-3d-cad.html','bim-today']]){
 test(file+' lists only BIM features and IFC classes that exist',()=>{
  const html=fs.readFileSync(file,'utf8');
  assert.ok(html.includes('id="'+id+'"'),'section present');
  assert.ok(html.includes('href="/manual-comandos"'),'links the command reference');
  for(const [,c] of html.matchAll(/<code>([A-Z0-9]+)<\/code>/g))assert.ok(known.has(c),'documented command '+c);
  const sec=html.slice(html.indexOf('id="'+id+'"'));
  for(const [,k] of sec.matchAll(/\bIfc([A-Z][A-Za-z]+)/g))assert.ok(lab.includes("'IFC"+k.toUpperCase()),'exporter writes Ifc'+k);
  assert.doesNotMatch(html,/AutoCAD|Autodesk/i);
 });
}
