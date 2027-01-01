import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {planOf,piecesOf} from '../axo/plan.mjs';
import {revised} from '../axo/revision.mjs';
import {build,toCAD} from '../axo/model.mjs';
import {stairData} from '../axo/tramos.mjs';
import {PIECES,fresh} from '../axo/pieces.mjs';
import {deskOf} from '../axo/mesa-axo.mjs';
import {pieceOrder} from '../axo/pedido-pieza.mjs';
import {vertex,snapOpening} from '../axo/imanes.mjs';
import {interior} from '../axo/interior.mjs';
import {catalogue} from '../axo/paleta.mjs';
const require=createRequire(import.meta.url);
const walls=[[0,3,8,0],[0,-3,8,0],[4,0,6,90],[-4,0,6,90]]
 .map(([x,y,w,r])=>({o:'wall',x,y,r,p:{w,t:.2,h:2.7}}));
const spec={type:'blank',extra:walls};
test('ARQASSIST · estar de 70 m² conserva los dos tramos, barandas y salida al deck',async()=>{
 globalThis.window=globalThis;
 await import('../cad-dxf-parser.js');
 const text=readFileSync(new URL('../assets/ambientes/v1/amb-estar-09.dxf',import.meta.url),'latin1');
 const data=CAD2DDxfParser.parse(text,{explodeInserts:true,tagBlocks:true});
 const R=revised(planOf(data)),extra=piecesOf(R,2.7,{roof:true});
 const m=build({type:'blank',extra});
 assert.equal(R.verify.left,0);
 assert.equal(extra.filter(e=>e.o==='ustair').length,1);
 assert.equal(extra.filter(e=>e.o==='bed').length,0);
 const i=extra.findIndex(e=>e.o==='ustair');
 assert.equal(extra[i].p.w,.92);assert.equal(extra[i].p.gap,.08);
 const ps=m.parts.filter(p=>p.own===i+1);
 assert.equal(ps.filter(p=>p.k==='stair').length,18);
 assert.ok(ps.some(p=>p.k==='railing'));
 const ops=m.parts.filter(p=>p.t==='wall').flatMap(p=>p.openings);
 assert.equal(ops.filter(q=>q.door).length,3);assert.equal(ops.filter(q=>!q.door).length,5);
 assert.ok(ops.some(q=>q.door&&q.st==='sliding'&&Math.abs(q.w-3.3)<.01));
});
test('Los símbolos de escalera de la herramienta de CAD conservan el recorrido',()=>{
 const gen=require('../assets/cad2d-arq-generators.js');
 const ids={'esc-recta':'stair','esc-L':'stair-l','esc-U':'ustair','esc-caracol':'stair-spiral','esc-recta-descanso':'stair-landing','esc-L-inversa':'stair-l','esc-U-ojo':'ustair','esc-compensada-L':'stair-l','esc-curva':'stair-semicircle','esc-caracol-inversa':'stair-spiral'};
 for(const [id,kind] of Object.entries(ids)){
  const {name}=gen.library.find(q=>q.id===id);
  const entities=gen.build(id).entities.map(e=>({...e,src:0,layer:'0'}));
  const parts=stairData({inserts:[{name}],entities},{at:{c:[0,0],k:1}});
  assert.deepEqual(parts.map(e=>e.o),[kind],id);
  assert.ok(build({type:'blank',extra:parts}).parts.some(p=>p.k==='stair'),id);
 }
});
test('Paleta BIM y Blocks comparten mallas utilizables, con escaleras y barandas editables en CAD3D',()=>{
 const rows=catalogue(),blocks=interior();
 assert.ok(rows.filter(q=>q.o==='wall').length>=27);
 assert.ok(rows.filter(q=>q.o==='door').length>=585);
 assert.ok(rows.filter(q=>q.o==='window').length>=303);
 assert.ok(rows.filter(q=>q.g==='roofs').length>=22);
 assert.equal(new Set(blocks.map(q=>q.id)).size,blocks.length);
 assert.ok(blocks.length>=46);
 for(const b of blocks){
  assert.ok(rows.some(q=>'interior-'+q.o.toLowerCase()===b.id),b.id);
  const {v,f,colors}=b.build();
  assert.ok(v.flat().every(Number.isFinite)&&f.length>0&&f.flat().every(i=>i>=0&&i<v.length),b.id);
  assert.equal(f.length,colors.length);assert.ok([b.w,b.d,b.h].every(n=>n>0),b.id);
 }
 const native=Object.keys(PIECES).filter(o=>PIECES[o].bim);
 assert.ok(native.filter(k=>k.startsWith('stair-')).length>=20);
 assert.ok(native.filter(k=>k.startsWith('rail-')).length>=12);
 for(const o of native){
  const {records}=toCAD(build({type:'blank',extra:[{o}]}));
  // Las de forma propia viajan con su malla exacta y los datos BIM de la pieza; el resto, como objeto paramétrico.
  if(PIECES[o].bim.nativeMesh){assert.ok(records.length>=1&&records.every(r=>r.ifcNativeProps?.NativeType===o&&['stair','railing'].includes(r.ifcClass)),o);continue}
  assert.equal(records.length,1,o);assert.equal(records[0].styleId,o);
  assert.equal(records[0].type,o.startsWith('rail-')?'railing':'stair',o);
 }
});
test('Capataz · medidas en castellano, recambio en el mismo vano y colocación reversible',()=>{
 const d=deskOf(spec),order=pieceOrder('Capataz, insertá una ventana de 1,50 × 1,20');
 assert.equal(order.p.w,1.5);assert.equal(order.p.h,1.2);
 assert.equal(pieceOrder('Capataz, arreglá las ventanas'),undefined);
 assert.equal(pieceOrder('agregar escalera en U').o,'ustair');
 assert.equal(pieceOrder('insertar ventana de baño').p.sill,1.2);
 assert.equal(pieceOrder('agregá una puerta corrediza vidriada').p.st,'pocketGlass');
 assert.ok(!d.put(0,[],order,[0,0]));
 assert.ok(d.put(0,[],order,[0,3.08]));
 assert.ok(!d.put(0,[],order,[0,3]));
 assert.ok(d.put(0,[],{o:'window',p:{st:'sliding'},swap:true},[0,3]));
 assert.equal(d.extra.at(-1).p.w,1.5);
 assert.equal(d.extra.at(-1).p.st,'sliding');
 assert.ok(d.put(0,[],{o:'door'},[4,1]));
 assert.ok(d.put(0,[],{o:'sofa'},[1,1]));
 assert.ok(d.put(0,[],{o:'chair',swap:true},[1,1]));
 assert.ok(d.put(0,[],{o:'beam'},[-4,0],[4,0]));
 assert.ok(d.put(0,[],{o:'wall'},[-4,-2],[0,-2]));
 assert.ok(d.put(0,[],{o:'column'},[-4,0]));
 assert.ok(d.put(0,[],{o:'ustair'},[-2,0]));
 d.undo();assert.equal(d.extra.at(-1).o,'column');assert.equal(spec.extra.length,4);
 assert.ok(!deskOf({...spec,lock:['walls']}).put(0,[],order,[0,3]));
});
test('Imanes · clic en extremo y colocación por pantalla sobre muro libre',()=>{
 const {parts}=build(spec),screen=(x,y)=>[x*100,y*100],e=fresh('window');
 assert.equal(vertex(parts,spec,screen,-399,302).snap,'end');
 const q=snapOpening(parts,spec,e,{x:2,y:309,screen});
 assert.ok(q);assert.equal(q.p[1],3);
 assert.equal(snapOpening(parts,{...spec,hide:['walls']},e,{x:2,y:303,screen}),undefined);
});
test('El giro de una proyectante no agranda el vano ni se interpreta como artefacto',async()=>{
 const {framesOf,fitFrames}=await import('../axo/ventanas.mjs');
 const pt=(x,y)=>({x:-y,y:x});
 const line=(layer,a,b)=>({type:'line',layer,src:0,a:pt(...a),b:pt(...b)});
 const entities=[line('muros',[0,0],[0,.15]),line('marco carp aluminio',[.56,0],[.56,.15]),
  line('0',[0,.13],[.56,.13]),line('vidrios',[.04,.06],[.52,.06]),
  line('proyecciones',[0,.13],[.28,.39]),line('proyecciones',[.28,.39],[.56,.13])];
 const d={inserts:[{name:'ABC',layer:'0'}],k:1,entities};
 const p=planOf(d),frames=framesOf(p),walls=[],ops=[];
 assert.equal(p.things.length,0);
 assert.equal(frames.length,1);assert.equal(frames[0].awning,true);
 fitFrames(frames,walls,ops);
 assert.equal(walls.length,1);assert.equal(ops.length,1);
 assert.ok(Math.abs(ops[0].w-.56)<.001);assert.equal(ops[0].sill,1.2);
 assert.equal(ops[0].st,'bl-carp3-awning-white-plain');
 const weak=planOf({...d,entities:entities.filter(e=>e.layer!=='vidrios')});
 assert.ok(!framesOf(weak).some(f=>f.awning));
 assert.equal(entities.length,6);assert.equal(entities[0].layer,'muros');
});
