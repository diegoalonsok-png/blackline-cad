'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
global.window=global;require('../cad-dxf-parser.js');
test('Styles imported full drawing retains remote architectural linework, hatch outlines and annotations while fitting paper',async()=>{
 const {read,sheet,STYLES}=await import('../styles/engine.mjs');
 const d=window.CAD2DDxfParser.parse(fs.readFileSync('styles/example.dxf','utf8'),{explodeInserts:true,tagBlocks:true});
 d.layers.push({name:'DETALLE REMOTO',visible:true},{name:'HIDDEN',visible:false},{name:'SOMBREADO',visible:true});
 d.entities.push({type:'line',layer:'DETALLE REMOTO',a:{x:35,y:20},b:{x:45,y:20}},{type:'hatch',layer:'SOMBREADO',pts:[{x:42,y:23},{x:46,y:23},{x:46,y:26},{x:42,y:26}]},{type:'text',layer:'DETALLE REMOTO',p:{x:45,y:24},h:.25,text:'DETALLE A'},{type:'line',layer:'HIDDEN',a:{x:10000,y:10000},b:{x:11000,y:11000}});
 const cropped=read(d),full=read(d,undefined,{fullDrawing:true});assert.ok(full.box[2]-full.box[0]>40);assert.ok(cropped.box[2]-cropped.box[0]<35);assert.ok(full.box[2]-full.box[0]<100);assert.ok(full.lines.some(q=>q.s[4]==='DETALLE REMOTO'));assert.ok(full.lines.filter(q=>q.s[4]==='SOMBREADO').length>=4);assert.ok(full.texts.some(t=>t.s.includes('DETALLE A')));assert.ok(!full.lines.some(q=>q.s[4]==='HIDDEN'));
 const result=sheet(full,STYLES[0],{page:'a3l',scale:'auto',show:{texts:1,dims:1},es:true});assert.ok(result.fits);assert.match(result.svg,/DETALLE A/);const P=[result.at(full.box[0],full.box[1]),result.at(full.box[2],full.box[3])];assert.ok(P.every(([x,y])=>x>0&&x<result.W&&y>0&&y<result.H));assert.ok(full.rooms.length>0);
});
