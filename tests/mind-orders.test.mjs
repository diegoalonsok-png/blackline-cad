import test from 'node:test';import assert from 'node:assert/strict';import {order,styleIn,fit} from '../mind/orders.mjs';import {STYLES} from '../styles/engine.mjs';
const o=q=>order(q,STYLES),pick=(q,...k)=>{const r=o(q);assert.ok(r,q);return k.map(x=>r[x])};
test('mind: what is asked of a drawing is read from plain words',()=>{
 assert.deepEqual(pick('pasalo a dxf','formats'),[['dxf']]);assert.deepEqual(pick('Pasá este DWG a DXF','formats'),[['dxf']]);assert.deepEqual(pick('convertilo de dwg a pdf','formats'),[['pdf']]);assert.deepEqual(pick('convertí este plano a DWG y a PDF','formats'),[['dwg','pdf']]);
 assert.deepEqual(pick('imprimilo en A3, en escala 1:100','formats','paper','scale'),[['pdf'],'A3',100]);assert.deepEqual(pick('quiero que lo imprima en jpg','formats'),[['jpg']]);assert.deepEqual(pick('Print it on A2 at 1:50','formats','paper','scale'),[['pdf'],'A2',50]);
 assert.deepEqual(pick('cambiale la escala a 1:50','formats','scale'),[[],50]);assert.deepEqual(pick('colocale cotas a este plano','dims'),[true]);assert.deepEqual(pick('acotá el plano y pasalo a dwg','dims','formats'),[true,['dwg']]);
 assert.deepEqual(pick('cambiale el estilo a este plano','look','style'),[true,'']);assert.deepEqual(pick('ponelo en papel antiguo','style'),['old-paper']);assert.deepEqual(pick('hacelo a lápiz y dame el pdf en A3','style','formats','paper'),['pencil',['pdf'],'A3']);assert.deepEqual(pick('redibujá la planta','redraw'),[true]);
 for(const q of ['¿Qué estilo tiene este plano?','calculá los materiales','hacé un informe en pdf con la planta','levantalo en 3D','¿Cómo paso un DWG a DXF?','actualizá los bloques','contame un chiste'])assert.equal(o(q),null,q)});
test('mind: every style answers to its own name in both languages',()=>{for(const s of STYLES)for(const n of [s.es,s.en])assert.equal(styleIn('poné el estilo '+n,STYLES)?.id,s.id,n)});
test('mind: a sheet never lies about its scale',async()=>{const size=k=>({w:20000/k,h:12000/k});
 assert.deepEqual((await fit(size,{paper:'A3',scale:100})).exact,true);const r=await fit(size,{paper:'A4',scale:50});assert.equal(r.exact,false);assert.deepEqual(r.options.map(x=>[x.paper,x.scale]),[['A4',75],['A3',50]]);
 const v=await fit(k=>({w:12000/k,h:20000/k}),{paper:'A3',scale:100});assert.deepEqual(v.page,[297,420]);assert.equal((await fit(size,{paper:'A1'})).scale,25)});
