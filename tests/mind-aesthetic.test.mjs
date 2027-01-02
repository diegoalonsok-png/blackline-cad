import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {registerHooks} from 'node:module';
import vm from 'node:vm';
import {aestheticRequest,chooseLook} from '../mind/aesthetic.mjs';
import {ordered,GALLERY,pageSize} from '../styles/plan-catalogue.mjs';
import {STYLES,sheet} from '../styles/engine.mjs';
import {styleIn} from '../mind/orders.mjs';
import * as P from '../mind/plans.mjs';

const looks=GALLERY,first=['pencil','blue-sketch','ink-hatching','wash','etching','maquette'];
const active={plan:true,gallery:true};
test('Mind shows the same numbered choices as Styles in both languages',async()=>{
  const ids=ordered(looks).map(s=>s.id);
  assert.deepEqual(ids.slice(0,pageSize),first);
  assert.deepEqual(ids,(await P.styles()).map(s=>s.id));
  assert.deepEqual([...ids].sort(),STYLES.map(s=>s.id).sort());
  assert.ok(ids.length>=41);
  assert.equal(ids.length,new Set(ids).size);
  assert.equal(STYLES.some(s=>s.id==='wash'),true);
  for(const [i,id] of ids.entries()){
    const st=looks[i];
    for(const name of [st.es,st.en]){
      assert.deepEqual(aestheticRequest(name,active),{style:id},name);
      assert.equal(styleIn('PDF '+name,looks)?.id,id,name);
    }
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
  for(const [q,id] of [['ahora en Verde salvia','sage'],['en tinta y aguada','ink-wash'],['poné birome azul','blue-biro'],['grabado azul','blue-engraving'],['ahora en acuarela','wash'],['en tinta azul','blue-sketch'],['Transformá el CAD en un croquis','pencil'],['convertí la planta a pluma','ink-hatching'],['grabado','etching'],['maqueta','maquette'],['watercolor','wash'],['blue ink','blue-sketch']])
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

import {passPlan,takePlan} from '../styles/plan-transfer.mjs';
import {resolveStyle} from '../styles/plan-catalogue.mjs';
function browser(){
  const data=new Map(),storage={open:async()=>({
    put:async(key,r)=>data.set(key,r),match:async key=>data.get(key)?.clone(),delete:async key=>data.delete(key)
  })};
  let url=null;
  const host={caches:storage,open:()=>({location:{replace:s=>{url=new URL(s,'https://example.org')}},close(){}}),setTimeout(){}};
  return {data,storage,host,url:()=>url};
}
test('A plan travels between both apps with the original geometry, title, scale and edited palette',async()=>{
  const {data,storage,host,url}=browser();
  const name='Planta baja · Núñez',custom={id:'wash',wall:'#e7be71',floor:'#e9d898',ink:'url(#a)',en:'ignore',grid:''};
  await passPlan('mind',{es:true,id:'wash',custom,name,scale:75},()=>sample,host);
  assert.equal(url().pathname+url().search,'/mind/?lang=es');
  assert.match(url().hash,/^#style-plan=[a-f0-9]{24}$/);
  assert.equal(data.size,1);
  let msg;
  const take=async d=>{msg=d;return true};
  assert.equal((await takePlan(url().hash,'styles',take,storage)).status,'rejected');
  assert.equal((await takePlan(url().hash,'mind',async()=>false,storage)).status,'rejected');
  assert.equal(data.size,1);
  assert.equal((await takePlan(url().hash,'mind',take,storage)).status,'accepted');
  assert.equal(data.size,0);
  assert.equal(msg.dxf,sample);
  assert.equal(msg.name,name);
  assert.equal(msg.scale,75);
  assert.deepEqual(msg.custom,{id:'wash',wall:custom.wall,floor:custom.floor});
  const svg=(await P.figure('mine',msg.scale,true,msg.dxf,msg.id,msg)).svg;
  assert.match(svg,/#e7be71/);
  assert.equal(resolveStyle('wash',msg.custom).wall,custom.wall);
  assert.notEqual(resolveStyle('wash').wall,custom.wall);
  assert.equal(resolveStyle('blue-biro',msg.custom),resolveStyle('blue-biro'));
  assert.equal((await takePlan(url().hash,'mind',take,storage)).status,'expired');
  await passPlan('styles',msg,()=>msg.dxf,host);
  assert.equal(url().pathname+url().search,'/styles/?lang=en');
  const prev=msg;
  assert.equal((await takePlan(url().hash,'styles',take,storage)).status,'accepted');
  assert.deepEqual(msg,{...prev,target:'styles'});
});
test('Invalid or cancelled passes do not open another drawing or erase an unrelated pass',async()=>{
  const {data,storage,host,url}=browser();
  const meta={name:'Casa',id:'blue-sketch',scale:100};
  await passPlan('styles',meta,()=>sample,host);
  const first=url();
  await passPlan('styles',{...meta,id:'ink-wash'},()=>sample,host);
  await assert.rejects(passPlan('other',meta,()=>sample,host));
  await assert.rejects(passPlan('styles',{id:'unknown'},()=>sample,host));
  await assert.rejects(passPlan('styles',meta,()=>'',host));
  await assert.rejects(passPlan('styles',meta,()=>sample,{open:()=>null}),/popup/);
  assert.equal(data.size,2);
  assert.equal((await takePlan('#style-plan=bad','styles',()=>true,storage)).status,'invalid');
  const accept=expected=>async d=>d.id===expected;
  assert.equal((await takePlan(first.hash,'styles',accept('blue-sketch'),storage)).status,'accepted');
  assert.equal(data.size,1);
  assert.equal((await takePlan(url().hash,'styles',accept('ink-wash'),storage)).status,'accepted');
  assert.equal(data.size,0);
});

test('Standalone thumbnails keep trees and people as valid SVG on the L-shaped plan',async()=>{
  const drawing=gunzipSync(read('assets/arq-tipologias/v1/T-1D-L-065a.dxf.gz')).toString();
  const scene=await P.scene('mine',drawing);
  for(const st of GALLERY){
    const {svg}=sheet(scene,st,{id:'preview',viewport:{W:300,H:210},scale:'auto',
      show:{people:1,garden:1,rooms:0,texts:0,dims:0},es:true});
    assert.match(svg,/data-tree=""/,st.id);
    assert.match(svg,/data-person=""/,st.id);
    assert.doesNotMatch(svg,/\sdata-[\w-]+(?=\s|>)/,st.id);
  }
});
