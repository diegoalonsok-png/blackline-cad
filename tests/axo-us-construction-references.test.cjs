'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
test('USA developed references reopen as native metre geometry and exact paper scales',async()=>{
 const root=path.resolve(__dirname,'..'),{usReferenceRows,usDetailDXF,usDetailSVG}=await import('../axo/us-construction-references.mjs'),
 {referencePrimitives}=await import('../axo/reference-detail-sources.mjs'),{referenceCard,referenceArtwork,REFERENCE_SCALES}=await import('../axo/reference-detail-palette.mjs');
 require('../cad-dxf-parser.js');const rows=usReferenceRows();assert.equal(rows.length,4);assert(REFERENCE_SCALES.includes(4)&&REFERENCE_SCALES.includes(8));for(const row of rows){
 const raw=fs.readFileSync(root+row.file,'utf8');assert.equal(raw,usDetailDXF(row.id));assert.equal(fs.readFileSync(root+row.image,'utf8'),usDetailSVG(row.primitives));
 const parsed=globalThis.CAD2DDxfParser.parse(raw,{explodeInserts:true});assert.deepEqual(parsed.warnings,[]);assert.equal(parsed.unitCode,6);assert.equal(parsed.entities.length,row.primitives.length);
 const p=referencePrimitives(parsed);assert.equal(p.primitives.length,row.primitives.length);assert(p.primitives.filter(q=>q.layer==='A-DETL-PATT').length>=10);assert(p.primitives.some(q=>q.t==='text'&&q.s.includes('NOT FOR CONSTRUCTION')));
 const at=k=>referenceCard({id:'test',ref:'test',kind:row.id,scale:k},row,(e,s)=>e),a=at(4),b=at(8),length=q=>{const x=q.prims.find(p=>p.t==='line');return Math.hypot(x.b[0]-x.a[0],x.b[1]-x.a[1])};assert.equal(a.anchor,null);assert(Math.abs(length(a)-2*length(b))<1e-7);assert(a.geometryCount>100);assert.match(referenceArtwork(a),/3″ = 1′-0″/);assert.match(referenceArtwork(b),/1-1\/2″ = 1′-0″/);assert.doesNotMatch(referenceArtwork(a),/NaN|undefined/);
 console.log(row.id,parsed.entities.length,'native entities, 1:4/1:8 scale verified');
 }});
