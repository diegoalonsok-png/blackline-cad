import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {registerHooks} from 'node:module';
import vm from 'node:vm';
import {aestheticRequest,chooseLook,ordered,catalogue,pageSize} from '../mind/aesthetic.mjs';
import {STYLES} from '../styles/engine.mjs';
import {styleIn} from '../mind/orders.mjs';
import * as P from '../mind/plans.mjs';

const looks=catalogue(STYLES),first=['pencil','blue-sketch','ink-hatching','wash','etching','maquette'];
const active={plan:true,gallery:true};
test('Mind shows the same numbered choices in both languages without modifying Styles',async()=>{
  const ids=ordered(looks).map(s=>s.id);
  assert.deepEqual(ids.slice(0,pageSize),first);
  assert.equal(ids.length,STYLES.length+3);
  assert.equal(ids.length,new Set(ids).size);
  assert.equal(STYLES.some(s=>s.id==='wash'),false);
  for(const [i,id] of ids.entries()){
    for(const q of ['opción '+(i+1),'use number '+(i+1)])assert.equal(chooseLook(aestheticRequest(q,active),looks),id);
  }
  assert.equal(chooseLook({number:0},looks),null);
  assert.equal(chooseLook({number:ids.length+1},looks),null);
  assert.equal(chooseLook(aestheticRequest('original',active),looks,'wash'),'');
  assert.equal(chooseLook({},looks,'wash'),'wash');
  assert.equal(styleIn('cambiá el estilo a Verde salvia',looks).id,'sage');
});
test('Mind opens samples with a drawing or on its own and interprets follow-up requests',()=>{
  for(const q of ['Aestetic','estilos Aestetics','Mostrame estilos de dibujo para esta planta.','Show Aesthetic styles for a floor plan','Comparar estilos','muestras de estilos','Show drawing styles for this plan.'])assert.deepEqual(aestheticRequest(q),{},q);
  for(const [q,id] of [['ahora en acuarela','wash'],['en tinta azul','blue-sketch'],['Transformá el CAD en un croquis','pencil'],['convertí la planta a pluma','ink-hatching'],['grabado','etching'],['maqueta','maquette'],['watercolor','wash'],['blue ink','blue-sketch']])
    assert.deepEqual(aestheticRequest(q,active),{style:id},q);
  for(const q of ['abrí Styles','open Styles','hacé una portada en acuarela','pasar un JPG a DWG','descargar en PDF','mostrame estilos de bloques','convertí el DXF en un modelo 3D','qué es un croquis','un plano de 3 dormitorios','export in SVG','guardá esta planta en Plans'])assert.equal(aestheticRequest(q,active),null,q);
  for(const q of ['2','opción 2','original','maqueta'])assert.equal(aestheticRequest(q),null);
});

const root=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,root));
registerHooks({resolve(spec,ctx,next){
  return next(spec.startsWith('/styles/')?new URL(spec.slice(1),root).href:spec,ctx);
}});
const w={console,TextDecoder,performance};w.window=w.globalThis=w;
vm.createContext(w);vm.runInContext(read('cad-dxf-parser.js').toString(),w);
globalThis.window=w;
const sample=gunzipSync(read('assets/arq-tipologias/v1/T-2D-075a.dxf.gz')).toString();
test('Every style renders the same sheet size at 1:100 from a real CAD file. Original stays intact',async()=>{
  const original=await P.figure('mine',100,true,sample);
  const scene=await P.scene('mine',sample), before=JSON.stringify([scene.rooms,scene.box,scene.notes]);
  const results=new Set();
  for(const st of ordered(await P.styles())){
    const r=await P.figure('mine',100,true,sample,st.id);
    assert.deepEqual([r.w,r.h,r.scale],[original.w,original.h,100],st.id);
    assert.match(r.svg,/Escala 1:100/);
    assert.doesNotMatch(r.svg,/NaN|undefined|Infinity/);
    if(st.id==='wash'){
      assert.match(r.svg,/<radialGradient/);
      for(const [,id] of r.svg.matchAll(/url\(#(\w+wash\d+)\)/g))assert.ok(r.svg.includes('id="'+id+'"'));
    }
    if(first.includes(st.id))results.add(r.svg.replace(/m\d+/g,'m'));
  }
  assert.equal(results.size,first.length);
  assert.equal(JSON.stringify([scene.rooms,scene.box,scene.notes]),before);
  const again=await P.figure('mine',100,true,sample);
  assert.equal(again.svg.replace(/m\d+/g,'m'),original.svg.replace(/m\d+/g,'m'));
});
test('A new file replaces the cached plan. Missing attachments cannot reuse a previous drawing',async()=>{
  const first=await P.scene('mine',sample);
  await assert.rejects(()=>P.scene('mine',''),{why:'reattach'});
  const other=await P.scene('mine',read('assets/ambientes/v1/amb-casa-2p-02.dxf').toString('latin1'));
  assert.notDeepEqual(other.box,first.box);
  assert.deepEqual((await P.scene('mine',sample)).box,first.box);
});
test('A real DWG can be styled and the three extra looks return readable DXFs and DWGs',async()=>{
  const wasm=await import('../dwg-wasm/pkg/blackline_dwg.js');
  wasm.initSync({module:read('dwg-wasm/pkg/blackline_dwg_bg.wasm')});
  const unpack=data=>{const out=wasm.dwg_to_dxf(new Uint8Array(data));return typeof out==='string'?out:new TextDecoder('windows-1252').decode(out)};
  const src=unpack(read('tests/fixtures/mind-75m2.dwg'));
  for(const id of ['wash','blue-sketch','etching']){
    const original=await P.figure('mine',50,false,src,id);
    assert.match(original.svg,/Scale 1:50/);
    const data=await P.export_('mine',src,id,{});
    assert.doesNotMatch(data,/undefined|NaN|Infinity/);
    assert.ok(w.CAD2DDxfParser.parse(data).entities.length>50);
    const dwg=wasm.dxf_to_dwg(new TextEncoder().encode(data));
    assert.ok(w.CAD2DDxfParser.parse(unpack(dwg)).entities.length>50);
  }
});
