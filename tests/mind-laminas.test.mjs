import test from 'node:test';import assert from 'node:assert/strict';
import {asksSheets,regionIn,LETTERS} from '../axo/pedido-laminas.mjs';import {asksDetail,drawDetail,detailDXF} from '../mind/detalles.mjs';import {readFileSync} from 'node:fs';
const one=(q,o)=>asksSheets(q,o)[0]||null;
test('láminas de instalaciones pedidas conversando',()=>{
 for(const [q,k] of [['haceme la lámina de gas',['gas']],['Armá la instalación eléctrica de esta planta',['electric']],['lamina de aguas',['water']],['quiero el plano de gas y el de electricidad',['gas','electric']],['make the gas sheet',['gas']],['draw the plumbing plan for the United States',['water']],['hacé las láminas de todas las instalaciones',['electric','water','gas']],['plano de superficies, hacelo',['areas']]]){const a=one(q);assert.equal(a?.do,'instalacion',q);assert.deepEqual(a.systems,k,q);assert.ok(!a.off,q)}
 assert.equal(one('draw the plumbing plan for the United States').region,'US');assert.deepEqual(one('haceme la lámina de gas en dwg').formats,['dwg']);
 const A=one('agregale la de aguas',{open:true});assert.ok(A.add&&A.systems[0]==='water');assert.ok(one('sacá la de gas',{open:true}).off);assert.equal(asksSheets('agregale la de aguas').length,0);
});
test('letra, país y archivos sobre la lámina de la charla',()=>{
 const o={open:true};assert.deepEqual(one('poné los títulos en Cinzel',o),{do:'letra',font:'cinzel',head:true,body:false});assert.equal(one('cambiá la tipografía de los textos a roboto',o).body,true);assert.equal(one('titulos con letra artistica',o).do,'letra');assert.equal(one('ahora para Estados Unidos',o).region,'US');assert.deepEqual(one('bajala en DWG',o),{do:'bajar',formats:['dwg']});
 const S=readFileSync(new URL('../cad-sheets.js',import.meta.url),'utf8');for(const [id] of LETTERS)assert.ok(S.includes(`id:'${id}'`),id);assert.equal(regionIn('como en EEUU'),'US');
});
test('lo que no es de láminas sigue su camino',()=>{for(const q of ['qué es el gas natural','cuánto sale la luz en Argentina','hola','escribí un informe sobre agua potable','precio del gas en Europa','listá los ambientes','pasame el plano a dwg','que temperatura hay en Estados Unidos','bajame el plano en dwg','lámina técnica con cortes y vistas'])assert.equal(asksSheets(q,{open:false}).length,0,q);for(const q of ['pasame la planta a dwg','gracias','listá los ambientes','dibujá una casa de 90 m2'])assert.equal(asksSheets(q,{open:true}).length,0,q)});
test('detalles constructivos de la biblioteca en la charla',()=>{
 const f=(q,l='es')=>asksDetail(q,{lang:l});assert.match(f('mostrame un detalle de alero de Estados Unidos').found[0],/alero/);assert.equal(f('detalle de alero en USA').region,'US');assert.match(f('detalle constructivo de zapata aislada').found[0],/zapata-aislada/);assert.match(f('deck ledger detail','en').found[0],/deck-solera/);assert.match(f('detalle del dintel de ventana de ladrillo usa').found[0],/ladrillo-dintel/);assert.deepEqual(f('detalle de cumbrera en dwg').formats,['dwg']);
 for(const q of ['un detalle del baño a 1:25 en otro viewport','explicame en detalle la losa','hola','detalle del baño'])assert.equal(f(q),null,q);
 for(const [id,o] of [['ref-pro-usa-deck-solera',{region:'US',lang:'en'}],['ref-pro-zapata-aislada',{region:'AR',lang:'es'}]]){const d=drawDetail(id,o);assert.ok(d.w>60&&d.h>40&&!/NaN|undefined/.test(d.svg));assert.match(detailDXF(id,o),o.region==='US'?/\$INSUNITS\r\n70\r\n1\r\n/:/\$INSUNITS\r\n70\r\n6\r\n/)}
});
