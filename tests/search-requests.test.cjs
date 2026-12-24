const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const w={};w.window=w;const ctx=vm.createContext(Object.assign(w,{console}));for(const f of ["cad-search.js","cad-data.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../search",f),"utf8"),ctx);
const find=(q)=>w.BlacklineCadSearch.create(w.BlacklineCadData).search(q,"all").rows;
test("a request in plain words finds the same drawings as its short form",()=>{
 for(const [q,area] of [["buscar modelos de casas de 75 mts 2 y conseguir las plantas en dwg o dxf",75],["necesito planos de casas de 100 m2 y descargarlos en dxf",100],["conseguime una casa de 60 metros cuadrados en dwg",60],["find me house plans of 90 sqm and send them in dwg or dxf",90],["me podes pasar ejemplos de viviendas de 120 m2 en dwg?",120]]){const r=find(q);assert.ok(r.length>0,q);assert.ok(r.every(x=>x.type==="plans"&&Math.abs(x.item.area-area)<=area*.25&&x.item.formats.some(f=>f==="DWG"||f==="DXF")),q)}
 for(const q of ["buscame bloques de sillas en dxf","necesito puertas corredizas en dxf","dame un inodoro en dwg o dxf","i need trees in dxf","pasame arboles y autos en dxf"]){const r=find(q);assert.ok(r.length>0,q);assert.ok(r.every(x=>x.type==="blocks"),q)}
});
test("rooms asked in words count, in singular or plural",()=>{const r=find("quiero ver casas de un dormitorio en dwg o dxf");assert.ok(r.length>0&&r.every(x=>x.item.beds===1&&x.item.cat==="house"))});
test("a biography or a recipe is not mistaken for a drawing",()=>{for(const q of ["escribir una breve biografia de akenaton y entregarla en pdf","buscar recetas de empanadas","quien fue le corbusier"])assert.equal(find(q).length,0,q)});
