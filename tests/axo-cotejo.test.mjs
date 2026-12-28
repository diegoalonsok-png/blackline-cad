import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {stockDXF} from '../assets/stock-layers.mjs';
import {planOf,piecesOf,wallsOf} from '../axo/plan.mjs';
import {revised,checksFor,unresolved} from '../axo/revision.mjs';
import {review3D} from '../axo/revision-3d.mjs';
import {build} from '../axo/model.mjs';
import {placedOpenings} from '../axo/ventanas.mjs';
import {read} from '../styles/engine.mjs';
import {interiorModel,interiorSheet} from '../styles/interior.mjs';
import {ORDER} from '../styles/axo.mjs';
globalThis.window=globalThis;
await import('../cad-dxf-parser.js');

function drawing(id){
 const cat=id.startsWith('T-')?'arq-tipologias':id.startsWith('amb')?'ambientes':id.startsWith('sel')?'seleccion':'plans-vectorized';
 const url='/assets/'+cat+'/v1/'+id+'.dxf'+(id.startsWith('T-')?'.gz':'');
 const data=readFileSync(new URL('..'+url,import.meta.url));
 const raw=url.endsWith('.gz')?gunzipSync(data).toString():data.toString('latin1'),text=stockDXF(raw,url);
 assert.equal(stockDXF(text,url),text,id+' idempotent layers');
 assert.equal(stockDXF(raw,'mi-archivo.dxf'),raw);
 return {raw,text,d:CAD2DDxfParser.parse(text,{explodeInserts:true,tagBlocks:true})};
}
function raise(id){
 const {d}=drawing(id),R=revised(planOf(d)),m=build({type:'blank',extra:piecesOf(R),checks:checksFor(R)});
 return {R,m};
}
test('stock DXF separates fixture types without changing original coordinates',()=>{
 const {raw,text}=drawing('T-2D-B-080a');
 for(const lay of ['HATCH_MUROS','COCINA_BACHAS','COCINA_HELADERAS','SANITARIOS_INODOROS','SANITARIOS_BIDET','LAVADERO_LAVARROPAS','MOBILIARIO_CAMAS'])assert.ok(text.includes(lay),lay);
 const noLayers=t=>t.split(/\r?\nENTITIES\r?\n/)[1].replace(/(?:^|\n) *8\r?\n[^\n]+/g,'');
 assert.equal(noLayers(raw),noLayers(text));
});
test('double door with conflicting window: both built, conflict retained after correction',()=>{
 const {R,m}=raise('T-2D-H-095a'),A=placedOpenings(m);
 assert.deepEqual([A.filter(a=>a.o==='door').length,A.filter(a=>a.o==='window').length],[5,8]);
 assert.ok(checksFor(R).some(q=>q.k==='windowConflict'));
 assert.equal(unresolved(R,A).length,0);
 assert.equal(unresolved({openings:[A[0],A[0]]},A.slice(0,1)).length,1);
 const a=review3D(m,{repair:true}),b=review3D(a.model,{repair:true});
 assert.ok(b.left.some(q=>q.es.includes('superpone')));
 assert.equal(b.fixed,0);
});
test('all nine stock plans with stairs and the spiral stair block make 3D flights and rails',()=>{
 for(const [id,n] of Object.entries({'amb-estar-09':1,'amb-casa-2p-01':1,'trace-20261211-06':2,'trace-20261211-07':1,'trace-20261211-09':2,'trace-20261211-11':1,'trace-20261212-01':1,'trace-20261213-03':3,'trace-20261213-05':2,'sel-escalera-caracol':1})){
  const {m}=raise(id),stairs=m.spec.extra.filter(q=>/stair/.test(q.o));
  assert.equal(stairs.length,n,id);
  assert.ok(m.parts.some(p=>p.k==='railing'),id);
  assert.ok(stairs.every(q=>q.p.h>0),id);
  if(id.startsWith('amb')){
   assert.equal(stairs[0].o,'ustair');
   assert.ok(Math.abs(stairs[0].p.h-(id==='amb-estar-09'?3.06:3.2))<.005);
  }
  if(id.startsWith('sel'))assert.equal(stairs[0].o,'stair-spiral');
 }
 assert.equal(raise('T-2D-B-080a').m.spec.extra.filter(q=>/stair/.test(q.o)).length,0);
});
test('open kitchens: choose a real back wall and keep fittings out of the walls',()=>{
 const single=[[0,0,4,0],[0,.15,4,.15],[0,0,0,3],[.15,0,.15,3],[0,3,4,3],[0,2.85,4,2.85],[4,0,4,3],[3.85,0,3.85,3]];
 assert.deepEqual(wallsOf(single.map(q=>[...q,'Piso 1'])),wallsOf(single.map(q=>[...q,'0'])));
 for(const id of ['amb-cocina-01','amb-cocina-03','amb-cocina-04','amb-cocina-19']){
  const S=read(drawing(id).d),data=interiorModel(S);
  const sheet=interiorSheet(data,{cut:35});
  assert.ok(sheet.faces&&sheet.back,id);
  if(id==='amb-cocina-19'){
   assert.ok(S.named);
   assert.equal(S.raised.walls.length,2,'two arms of the L');
  }
 }
});
test('Styles: room plan and perspective section share geometry and cut control across looks',()=>{
 for(const id of ['amb-bano-09','amb-cocina-09']){
  const S=read(drawing(id).d),data=interiorModel(S);
  const a=interiorSheet(data,{es:true,cut:35,title:'<x&>'}),b=interiorSheet(data,{es:true,cut:50});
  assert.ok(a.back&&a.faces>50&&b.faces>0);
  assert.match(a.svg,/&lt;x&amp;&gt;/);
  assert.match(a.svg,/CORTE PERSPECTIVADO/);
  const floor=r=>r.svg.match(/<g data-floor="true".*?<\/g>/)[0];
  assert.equal(floor(a),floor(b));assert.notEqual(a.svg.split('data-section')[1],b.svg.split('data-section')[1]);
  const plans=new Set(),sections=new Set();
  for(const [i,look] of ORDER.entries()){
   const sheet=interiorSheet(data,{look,cut:35});
   plans.add(floor(sheet));sections.add(sheet.svg.split('data-section')[1].split('</g>')[0]);
   const q=interiorSheet(data,{side:i%4,look,cut:30,height:2.6,W:210,H:297});
   assert.doesNotMatch(q.svg,/NaN|Infinity|undefined/);
   assert.match(q.svg,/PERSPECTIVE SECTION/);
  }
  assert.equal(plans.size,ORDER.length);assert.equal(sections.size,ORDER.length);
 }
});
