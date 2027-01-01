import test from 'node:test';import assert from 'node:assert/strict';
import {asks,asksDesign,asksWorks,asksPlans,asksUse} from '../mind/explorar.mjs';
import {programOf,sentence,asksProgram,covered,names} from '../axo/programa.mjs';
import {pick,gather,rankPlans} from '../functions/mind/open.js';
const P=[{},{},{}];
test('planta nueva: dormitorios, baños, toilette, superficie y formatos',()=>{
 const d=asksDesign('Armá una planta con 3 habitaciones, 2 baños, living y toalette y pasala a dwg');assert.deepEqual([d.beds,d.baths,d.toil,d.area,d.formats],[3,2,1,null,['dwg']]);
 assert.match(sentence(programOf(d)),/^casa de \d+ m2 con 3 dormitorios y 2 baños y toilette$/);
 const e=asksDesign('dibujame una casa de 120 m2 con cuatro dormitorios y un baño en jpg');assert.deepEqual([e.beds,e.baths,e.toil,e.area,e.formats],[4,1,0,120,['jpg']]);
 const f=asksDesign('Draw a house plan with 2 bedrooms, 1 bathroom, living room and powder room in DXF');assert.deepEqual([f.beds,f.baths,f.toil,f.formats],[2,1,1,['dxf']]);
 const g=asksDesign('haceme un plano de 2 dormitorios, baño, lavadero y cochera');assert.deepEqual([g.beds,g.baths,g.extra],[2,1,['laundry','garage']]);
 for(const q of ['¿Cuánto cuesta una casa de 3 dormitorios?','buscá plantas de 3 dormitorios en la biblioteca','agregá un baño','que es una planta'])assert.equal(asksDesign(q),null,q)});
test('obras por autor, con lugar y años',()=>{
 for(const [q,n,p='',a=null,b=null] of [['Listá las obras de Clorindo Testa','Clorindo Testa'],['obras de arquitectura de le corbusier','le corbusier'],['¿Qué obras hizo Amancio Williams?','Amancio Williams'],['Obras de Clorindo Testa en Buenos Aires entre 1960 y 1980','Clorindo Testa','Buenos Aires',1960,1980],['buildings by Zaha Hadid in London','Zaha Hadid','London'],['Listar edificios del arquitecto Francisco Salamone','Francisco Salamone'],['works by Andrea Palladio','Andrea Palladio']]){const r=asksWorks(q);assert.ok(r,q);assert.deepEqual([r.name,r.place,r.from,r.to],[n,p,a,b],q)}
 assert.equal(asksWorks('Listar obras de arquitectura según autor').name,null);
 for(const q of ['costo de obras de remodelación','obras de arte','permiso de obras de 120 m2','casas de 3 dormitorios','planos de obras'])assert.equal(asksWorks(q),null,q)});
test('plantas en internet, con conversión',()=>{
 const a=asksPlans('Buscá en internet la planta de la Villa Savoye y pasala a DWG');assert.deepEqual([a.q,a.formats],['Villa Savoye',['dwg']]);
 assert.equal(asksPlans('buscá plantas de hospitales en internet').q,'hospitales');assert.equal(asksPlans('planos de la Casa Curutchet').q,'Casa Curutchet');assert.equal(asksPlans('mostrame planos de la Casa Curutchet').q,'Casa Curutchet');
 assert.equal(asksPlans('Find the floor plan of Fallingwater and turn it into DXF').q,'Fallingwater');assert.ok(asksPlans('buscá en internet una planta de la Rotonda y convertila con styles').paint);
 for(const q of ['convertí el plano a dwg','planta de una casa de 90 m2','dame la planta de gas','pasá la planta a dxf'])assert.equal(asksPlans(q),null,q)});
test('elegir una de las encontradas',()=>{assert.deepEqual(asksUse('pasá la 2 a DWG',P),{do:'use',i:1,formats:['dwg'],paint:false,open:null});assert.equal(asksUse('la primera a color con Styles',P).paint,true);assert.equal(asksUse('abrí la última en cad',P).i,2);assert.equal(asksUse('pasá la 9 a dwg',P),null);assert.equal(asksUse('pasá el plano a dwg',P),null)});
test('con una planta: medidas, planilla y deshacer',()=>{const o={plan:true,prev:true};assert.equal(asks('agrandá la cocina 50 cm',o).do,'resize');assert.equal(asks('data sheet completo',o).do,'sheet');assert.equal(asks('quiero cambiar el tamaño de las habitaciones',o).do,'table');assert.equal(asks('deshacé el último cambio',o).do,'undo');assert.equal(asks('agrandá la cocina 50 cm'),null);assert.equal(asks('hola',o),null)});
test('entre homónimos gana el que proyecta; las filas se reúnen por obra',()=>{
 const E=(id,label,jobs,links,desc='')=>({id,labels:{es:{value:label}},descriptions:desc?{es:{value:desc}}:{},sitelinks:Object.fromEntries(Array.from({length:links},(_,i)=>[i,1])),claims:{P106:jobs.map(j=>({mainsnak:{datavalue:{value:{id:j}}}}))}});
 assert.equal(pick('Norman Foster',[E('Q1','Norman Foster',['Q33999'],40),E('Q2','Norman Foster',['Q42973'],20)]).id,'Q2');assert.equal(pick('Jorge Borges',[E('Q1','Jorge Borges',['Q36180'],90)]),null);
 const r=(w,l,d,p)=>({w:{value:'http://www.wikidata.org/entity/'+w},wLabel:{value:l},...(d?{d:{value:d+'-01-01T00:00:00Z'}}:{}),...(p?{pLabel:{value:p}}:{})});assert.deepEqual(gather([r('Q9','Casa','1950','La Plata'),r('Q9','Casa','1948'),r('Q8','Q8','1900'),r('Q7','Torre')]).map(x=>[x.name,x.year,x.place]),[['Casa',1948,'La Plata'],['Torre',null,'']]);
 assert.deepEqual(rankPlans([{name:'Villa Savoye photo'},{name:'Villa Savoye floor plan'},{name:'City map of Poissy'}],'Villa Savoye').map(x=>x.name),['Villa Savoye floor plan'])});

test('el programa se corrige escribiendo y recién después se arma',()=>{const P=programOf(asksDesign('armá una planta de 120 m2 con 3 dormitorios, 2 baños y toilette'));assert.ok(Math.abs(covered(P)-120)<4);assert.equal(names(P,true).join(),'Estar comedor,Cocina,Dormitorio principal,Dormitorio 2,Dormitorio 3,Baño 1,Baño 2,Toilette');
 const a=asksProgram('agregá un lavadero',P);assert.equal(a.do,'program');assert.ok(a.P.rooms.some(r=>r.k==='laundry'));const b=asksProgram('el living de 30 m²',P);assert.deepEqual(b.P.rooms.filter(r=>r.set).map(r=>[r.k,r.m2]),[['living',30]]);const c=asksProgram('sacá el toilette',P);assert.ok(!c.P.rooms.some(r=>r.k==='toil'));
 const d=asksProgram('armala en dxf',P);assert.equal(d.do,'build');assert.deepEqual(d.P.formats,['dxf']);assert.equal(asksProgram('dale',P).do,'build');assert.equal(asksProgram('dormitorio 2 de 12 m2',P).P.rooms.filter(r=>r.k==='bed')[1].m2,12);
 for(const q of ['¿qué hora es?','obras de Clorindo Testa','hacé un informe de la obra'])assert.equal(asksProgram(q,P),null,q);assert.equal(P.rooms.length,8)});
test('las funciones nuevas de Mind están habilitadas en producción',async()=>{const {readFileSync}=await import('node:fs'),R=JSON.parse(readFileSync(new URL('../_routes.json',import.meta.url),'utf8')).include;for(const r of ['/mind/open','/mind/bloque'])assert.ok(R.includes(r),r)});
