import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";import {gunzipSync} from "node:zlib";
import {asksLot,lotOf,layout,choose,site,houseBox,told} from "../mind/lote.mjs";import {asks} from "../mind/explorar.mjs";
const J=p=>JSON.parse(readFileSync(new URL("../"+p,import.meta.url))),idx=J("assets/arq-tipologias/v1/index.json"),pub=new Set(J("plans/catalog.json").houses),car=J("assets/blackline-dk-demand-v1/dk-auto-planta.json"),tree=J("assets/blackline-dk-demand-v1/dk-arbol-follaje.json");
const lib=idx.filter(t=>pub.has(t.code)),dxfOf=c=>gunzipSync(readFileSync(new URL("../assets/arq-tipologias/v1/"+c+".dxf.gz",import.meta.url))).toString();
test("entiende el lote, la cochera y el patio, en castellano y en inglés",()=>{
 assert.deepEqual(lotOf("lote de 10 x 30"),{w:10,d:30});assert.deepEqual(lotOf("un terreno de 8,66 por 40"),{w:8.66,d:40});assert.deepEqual(lotOf("10 m de frente y 30 de fondo"),{w:10,d:30});assert.deepEqual(lotOf("a 12 x 35 lot"),{w:12,d:35});
 const x=asksLot("casa de 3 dormitorios en lote de 10 x 30 con cochera y patio");assert.equal(x.do,"lot");assert.equal(x.beds,3);assert.deepEqual(x.lot,{w:10,d:30});assert.ok(x.garage&&x.patio);
 assert.equal(asksLot("Quiero una casa de 2 dormitorios con cochera").lot,null);
 for(const q of ["¿Cuánto cuesta una casa en lote de 10 x 30?","Dibujame una casa de 3 dormitorios y 2 baños","Buscame plantas con cochera en la biblioteca","departamento de 2 dormitorios en lote de 10 x 30"])assert.equal(asksLot(q),null,q);
 assert.equal(asks("casa de 3 dormitorios en lote de 10 x 30 con cochera y patio").do,"lot");assert.equal(asks("Dibujame una casa de 3 dormitorios y 2 baños").do,"design");assert.equal(asks("Buscame plantas de casas de 3 dormitorios en la biblioteca").do,"libplans");
});
test("la casa entra en el lote con su cochera, al costado o en el retiro, y deja el fondo libre",()=>{
 const a=layout({w:10,d:30},[5.2,20.8],{garage:true});assert.equal(a.kind,"side");assert.ok(a.garage.x+a.garage.w<=a.house.x+1e-9);
 const b=layout({w:10,d:30},[7.7,14.3],{garage:true});assert.equal(b.kind,"front");assert.equal(b.front,5.5);assert.ok(b.patio.d>=4);
 assert.equal(layout({w:10,d:30},[12.15,8.25],{garage:true}),null);assert.equal(layout({w:10,d:15},[7.7,14.3],{garage:true}),null);
 const R=choose(lib,asksLot("casa de 3 dormitorios en lote de 10 x 30 con cochera y patio")),best=R.find(r=>r.L);assert.ok(best);assert.equal(best.t.dorms,3);assert.ok(best.t.dims[0]<=10);assert.ok(best.L.fos<.5);
 for(const q of ["casa de 2 dormitorios en lote de 8,66 x 25 con cochera","casa de 4 dormitorios en terreno de 20 x 40 con garage","casa de 1 dormitorio en lote de 10 x 20"]){const r=choose(lib,asksLot(q)).find(r=>r.L);assert.ok(r,q);assert.ok(r.L.house.x>=0&&r.L.house.x+r.L.house.w<=r.L.lot.w+1e-9&&r.L.patio.d>=4,q)}
 assert.match(told(best.L,(a,b)=>b,true),/cochera .* retiro de frente de 5,50 m.*FOS 0,\d\d/);
});
test("el terreno se dibuja alrededor de la casa sin mover sus muros, cada cosa en su capa y el auto y los árboles como bloques",()=>{
 const R=choose(lib,asksLot("casa de 3 dormitorios en lote de 10 x 30 con cochera y patio")),best=R.find(r=>r.L),src=dxfOf(best.t.code),out=site(src,best.L,{es:true,car,tree});
 assert.deepEqual(houseBox(out),houseBox(src));
 const P=out.split("\n"),pairs=[];for(let i=0;i+1<P.length;i+=2)pairs.push([P[i].trim(),P[i+1].trim()]);
 const H=pairs.filter(([c])=>c==="5").map(([,v])=>v);assert.equal(new Set(H).size,H.length,"handles únicos");
 for(const n of ["TERRENO","LINEA DE EDIFICACION","SOLADOS","VEHICULOS","VEGETACION","PATIO"])assert.ok(pairs.some(([c,v],i)=>c==="0"&&v==="LAYER"&&pairs.slice(i,i+8).some(q=>q[0]==="2"&&q[1]===n)),n);
 assert.ok(out.includes("AUTO EN PLANTA")&&out.includes("ARBOL"));assert.ok(/LÍNEA MUNICIPAL/.test(out)&&/COCHERA 3,00 × 5,50/.test(out)&&/PATIO \d+,\d\d m²/.test(out));
 /* El auto queda en la cochera, afuera de la casa. */const ins=pairs.findIndex(([c,v],i)=>c==="2"&&v==="AUTO EN PLANTA"&&pairs[i-1]?.[1]==="AcDbBlockReference"),x=+pairs[ins+1][1],y=+pairs[ins+2][1],b=houseBox(src);assert.ok(y+car.d<=b[1]+1e-6||x+car.w<=b[0]+1e-6||x>=b[2]-1e-6,"el auto no entra en la casa");
 /* El título de la lámina queda abajo del lote. */const t=pairs.findIndex(([c,v])=>c==="1"&&/^VIVIENDA/.test(v));assert.ok(t>0);
});
test("la implantación se ve entera: lote, casa, cochera, auto y patio",async()=>{globalThis.window??=globalThis;await import("../cad-dxf-parser.js");const {siteSVG}=await import("../mind/lote.mjs");
 const R=choose(lib,asksLot("casa de 3 dormitorios en lote de 10 x 30 con cochera y patio")),best=R.find(r=>r.L),out=site(dxfOf(best.t.code),best.L,{es:true,car,tree}),s=siteSVG(globalThis.CAD2DDxfParser.parse(out,{explodeInserts:true,tagBlocks:true}).entities);
 assert.match(s,/^<svg /);assert.match(s,/#edf5e8/);assert.match(s,/#f3ede3/);assert.match(s,/LÍNEA MUNICIPAL/);assert.match(s,/#4d6a8c/);assert.ok(!/<script/i.test(s));
});
