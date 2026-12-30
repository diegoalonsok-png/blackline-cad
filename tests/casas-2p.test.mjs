/* Las cuatro casas de dos plantas en lote angosto (30 dic 2026): Axo encima la planta alta por la escalera en U. */
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';
globalThis.window=globalThis;createRequire(import.meta.url)('../cad-dxf-parser.js');const P=await import('../axo/plan.mjs'),K=await import('../axo/check.mjs');
for(const i of ['02','03','04','05'])test('la casa amb-casa-2p-'+i+' se arma en dos plantas: escalera en U, cochera doble y tres dormitorios arriba',()=>{
 const p=P.planOf(CAD2DDxfParser.parse(readFileSync(new URL('../assets/ambientes/v1/amb-casa-2p-'+i+'.dxf',import.meta.url),'latin1'),{explodeInserts:true,tagBlocks:true}));
 assert.deepEqual(p.levels.map(l=>[l.rank,l.z]),[[0,0],[1,2.9]]);const E=P.piecesOf(K.best(p,P.raiseOf,{stacked:P.stacked}),2.7,{roof:true});
 assert.equal(E.filter(e=>e.o==='ustair').length,1);assert.equal(E.filter(e=>e.o==='car').length,2);assert.equal(E.filter(e=>e.o==='bed'&&e.z>2).length,3);assert.ok(E.some(e=>e.o==='slab'))});
