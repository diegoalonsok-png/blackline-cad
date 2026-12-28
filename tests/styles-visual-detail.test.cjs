'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
global.window=global;require('../cad-dxf-parser.js');
test('Styles enhanced artistic detail changes actual render, not source geometry or measurements',async()=>{
 const {read,sheet,STYLES}=await import('../styles/engine.mjs');const {interiorModel,interiorSheet}=await import('../styles/interior.mjs');
 const d=window.CAD2DDxfParser.parse(fs.readFileSync('assets/ambientes/v1/amb-cocina-09.dxf','utf8'),{explodeInserts:true,tagBlocks:true}),scene=read(d),source=JSON.stringify(scene),style=STYLES[0];
 const plain=sheet(scene,style,{page:'a3l',scale:'auto',es:true}),rich=sheet(scene,style,{page:'a3l',scale:'auto',es:true,enhanced:true});assert.equal(rich.scale,plain.scale);assert.ok(rich.svg.includes('data-detail-item'));assert.ok(rich.svg.includes('data-detail-floor'));assert.ok(!plain.svg.includes('data-detail-item'));
 const M=interiorModel(scene),a=interiorSheet(M,{look:'warmstudy',es:true}),b=interiorSheet(M,{look:'warmstudy',es:true,enhanced:true}),c=interiorSheet(M,{look:'warmstudy',es:true,enhanced:true,shadows:false});
 assert.equal(a.faces,b.faces);assert.equal(a.windows,b.windows);assert.ok(b.svg.includes('data-detail-plan-item'));assert.ok(b.svg.includes('data-detail-material'));assert.ok(b.svg.includes('data-detail-edge'));assert.ok(b.svg.includes('data-contact-shadows'));assert.ok(!c.svg.includes('data-contact-shadows'));assert.ok(b.svg.includes('15,00 m²'));assert.ok(!a.svg.includes('data-detail-material'));assert.ok(!b.svg.includes('NaN'));assert.equal(JSON.stringify(scene),source)
});
