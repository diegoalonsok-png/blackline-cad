import test from "node:test";import assert from "node:assert/strict";
import {asksNorm,normsFor,NORMS,official} from "../mind/normas-base.mjs";import {asks} from "../mind/explorar.mjs";
test("Mind reconoce las preguntas de normas y elige por país y tema",()=>{
 const a=asksNorm("¿Qué altura mínima de baranda exige la norma?");assert.equal(a.do,"norms");assert.deepEqual(a.topics,["guard"]);
 assert.deepEqual(normsFor(a).map(n=>n.region),["AR","ES","US"]);
 assert.deepEqual(asksNorm("¿Qué dice la AEA sobre circuitos?").regions,["AR"]);assert.equal(normsFor(asksNorm("¿Qué dice la AEA sobre circuitos?"))[0].id,"ar-aea");
 assert.equal(normsFor(asksNorm("Rampa accesible pendiente máxima en España"))[0].id,"es-cte-sua");
 assert.equal(normsFor(asksNorm("¿Qué dice el IPC sobre ventilación del sifón?"))[0].id,"us-ipc");
 for(const q of ["Dibujame una casa de 3 dormitorios","¿Qué es un sifón?","¿Quién diseñó la Villa Savoye?","normas para ventanas"])assert.equal(asksNorm(q)?.topics?.includes("water")??null,asksNorm(q)?false:null,q);
 assert.equal(asks("escalera mínima según el código en Argentina").do,"norms");assert.equal(asks("casa de 3 dormitorios en lote de 10 x 30 con cochera y patio").do,"lot");
});
test("cada norma tiene su emisor, su texto oficial en https y su alcance en los dos idiomas; los datos llevan artículo",()=>{
 const ids=new Set();for(const n of NORMS){assert.ok(!ids.has(n.id));ids.add(n.id);assert.ok(["AR","ES","EU","US"].includes(n.region));assert.match(n.url,/^https:\/\//);assert.ok(n.by&&n.es&&n.en&&n.code);assert.ok(official(n.url),n.id);if(n.fact){assert.ok(n.fact.es&&n.fact.en);assert.match(n.fact.es+n.fact.en,/\((?:[A-Z]|SUA|ITC|IPC|tabla|table|\d)/,n.id)}}
 assert.ok(!official("https://upcodes.com/x"));assert.ok(official("https://www.boe.es/buscar/act.php"));
});
