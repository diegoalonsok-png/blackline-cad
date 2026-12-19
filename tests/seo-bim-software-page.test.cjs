'use strict';
// Páginas del módulo BIM: solo comandos y clases IFC que existen, metadatos completos y enlaces desde el sitio.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const R=require('../assets/cad-command-reference.js');
const lab=fs.readFileSync('cad3d-lab.js','utf8');
const known2d=new Set(R.commands.flatMap(r=>[r.cmd,...(r.es+','+r.en).split(',').map(x=>x.trim())]));
const pages={'software-bim-online.html':['es','https://blackline-cad.org/software-bim-online','https://blackline-cad.org/online-bim-software'],'online-bim-software.html':['en','https://blackline-cad.org/online-bim-software','https://blackline-cad.org/software-bim-online']};
const sitemap=fs.readFileSync('sitemap.xml','utf8');
for(const [file,[lang,url,other]] of Object.entries(pages)){
 test(file+': comandos y clases IFC reales',()=>{
  const html=fs.readFileSync(file,'utf8');
  for(const [,c] of html.matchAll(/<code>([A-Z0-9]+)<\/code>/g))assert.ok(known2d.has(c)||lab.includes("'"+c+"'")||lab.includes('"'+c+'"'),'comando '+c);
  for(const [,k] of html.matchAll(/\bIfc([A-Z][A-Za-z]+)/g))assert.ok(lab.includes("'IFC"+k.toUpperCase()+"'"),'el exportador escribe Ifc'+k);
  assert.doesNotMatch(html,/autocad|autodesk|revit|sketchup|archicad/i);
 });
 test(file+': metadatos, idiomas y sitemap',()=>{
  const html=fs.readFileSync(file,'utf8');const head=html.split('</head>')[0];
  assert.match(head,new RegExp('<html lang="'+lang+'"'));
  assert.ok(head.includes('<link rel="canonical" href="'+url+'">'));
  assert.ok(head.includes('hreflang="'+(lang==='es'?'en':'es')+'" href="'+other+'"'));
  assert.ok(head.includes('property="og:image"'));
  const types=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1])['@type']);
  assert.deepEqual(types,['SoftwareApplication','WebPage','FAQPage']);
  assert.ok(!/"offers"/.test(html),'sin precios inventados');
  assert.ok(sitemap.includes('<loc>'+url+'</loc>'));
  assert.ok(html.includes('href="/?mode=workspace"'),'abre el espacio de trabajo');
 });
}
test('el sitio enlaza las páginas BIM',()=>{
 assert.ok(fs.readFileSync('index.html','utf8').includes('href="/software-bim-online"'));
 assert.ok(fs.readFileSync('cad-2d-3d-online.html','utf8').includes('href="/software-bim-online"'));
 assert.ok(fs.readFileSync('online-2d-3d-cad.html','utf8').includes('href="/online-bim-software"'));
});
