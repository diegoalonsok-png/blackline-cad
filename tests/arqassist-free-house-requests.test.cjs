// ArqAssist: pedidos libres de vivienda («casa de 75 m2 con 2 baños») se dibujan completos,
// con los sanitarios verificados, y la carátula / bibliotecas quedan conectadas al CAD.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const A=require('../architecture/blackline-engine.js');
const src=fs.readFileSync(path.join(root,'cad-arq-pro.js'),'utf8');
const s0=src.indexOf('function arqCheckSanitary('),s1=src.indexOf('\nasync function insertCataloguePlanById',s0);
const check=new Function(src.slice(s0,s1)+';return arqCheckSanitary;')();
const L=new Function('window',fs.readFileSync(path.join(root,'assets/cad2d-arq-generators.js'),'utf8')+';return window.CAD2D_ARQ_LIBRARY;')({}).library;
const passes=p=>[p,...(p.alternates||[])].some(x=>!check(x,L,{preserveFixtures:true}).issues.length);
const count=(p,k)=>p.rooms.filter(r=>r.kind===k).length;

test('casa de 75 m2 con 2 baños: dos baños completos que pasan el control sanitario',()=>{
 const p=A.run('diseñá una casa de 75 m2 con 2 baños');
 assert.equal(count(p,'bathroom'),2);assert.ok(count(p,'bedroom')>=1);assert.ok(passes(p));
 assert.ok(Math.abs(p.areaFit.estimatedCoveredArea-75)/75<=.05);
});
test('todas las superficies de 45 a 160 m2 con 1 a 3 baños tienen una propuesta sanitaria válida',()=>{
 const fail=[];
 for(let a=45;a<=160;a+=5)for(const b of [1,2,3])for(const d of [null,1,2,3,4]){
  const q='casa de '+a+' m2'+(d?' con '+d+' dormitorios':'')+' con '+b+' baños';
  try{if(!passes(A.run(q)))fail.push(q)}catch(e){fail.push(q+': '+e.message)}
 }
 assert.deepEqual(fail,[]);
});
for(const [q,want] of [
 ['casa de setenta y cinco metros con dos baños',{bathroom:2}],
 ['departamento de 50 m2 con 1 dormitorio',{bedroom:1,bathroom:1,kitchen:1}],
 ['monoambiente de 35 m2',{bathroom:1,living:1}],
 ['casa de 75 m2 con un baño y un toilette',{bathroom:2}],
 ['casa de 75 m2 con estudio',{office:1}],
 ['casa de 120 m2 con 3 dormitorios, uno en suite, y 2 baños',{bedroom:3,bathroom:2}],
 ['casa de 75m2, 2 dorm, 2 baños',{bedroom:2,bathroom:2}]
])test('se entiende: '+q,()=>{const p=A.run(q);for(const [k,n] of Object.entries(want))assert.equal(count(p,k),n,k);assert.ok(passes(p))});
test('suite por superficie: el dormitorio principal tiene cama y la superficie ajusta',()=>{
 const p=A.run('casa de 75 m2 con baño en suite');
 assert.ok(!p.assumptions.some(a=>/revisar[^;]*\bbed\b/.test(a)));
 assert.ok(p.areaFit.withinTolerance);
});
test('lo que todavía no se dibuja se avisa, nunca se omite en silencio',()=>{
 for(const [extra,label] of [['garage','garage'],['patio','patio'],['quincho','quincho'],['planta alta','planta alta']]){
  const p=A.run('casa de 90 m2 con 2 dormitorios y 2 baños y '+extra);
  assert.match(p.warning,new RegExp('No incluido en este dibujo: [^.]*'+label),extra);
  assert.equal(count(p,'bathroom'),2);
 }
});
test('el programa elige una alternativa sanitaria válida y no reduce el programa',()=>{
 assert.match(src,/function arqValidateGeneratedHouse\(plan\)\{[\s\S]*?alternates[\s\S]*?arqValidateOneHouse/);
});
test('carátula y bibliotecas cargadas en el CAD',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),g=fs.readFileSync(path.join(root,'cad-arq-guide.js'),'utf8');
 assert.match(html,/<script src="cad-arq-guide\.js\?v=[^"]+"><\/script>/);
 assert.match(g,/data-arq-help/);assert.match(g,/\/plans\/'/);assert.match(g,/\/blocks\/'/);assert.match(g,/embed:'cad'/);
 assert.match(g,/blackline-block-transfer/);
});
test('Blocks y Plans dentro del CAD: modo embed sin publicidad',()=>{
 for(const page of ['blocks/index.html','plans/index.html']){
  const h=fs.readFileSync(path.join(root,page),'utf8');
  assert.match(h,/classList\.add\('bl-embed-cad'\)/,page);
  assert.match(h,/\.bl-embed-cad [^{]*\.publisher-band[^{]*\{display:none!important\}/,page);
 }
 // El anuncio tampoco se pide dentro de un marco.
 assert.match(fs.readFileSync(path.join(root,'assets/gallery-publisher.js'),'utf8'),/window\.top !== window\.self/);
});
test('el mismo pedido propone distribuciones distintas (Otros 3) y todas pasan el control sanitario',()=>{
 const sig=p=>p.rooms.filter(r=>r.id.startsWith('v0-')).map(r=>r.kind+r.clearBounds.slice(0,2).map(v=>v.toFixed(1)).join(',')).sort().join(' ');
 const seen=new Set();
 for(let k=0;k<12;k++){const p=A.run('casa de 75 m2 con 2 baños',{variant:k});assert.ok(passes(p),'propuesta '+k);seen.add(sig(p));}
 assert.ok(seen.size>=10,'distintas: '+seen.size);
});
test('pedidos de vivienda muestran tres modelos para elegir',()=>{
 assert.match(src,/function arqShowHouseModels\(/);assert.match(src,/ELEGÍ UN MODELO/);assert.match(src,/data-more>'\+arqL\('Otros 3'/);
 assert.match(src,/if\(route\.kind==='house-first'\)\{EXT\.drawArchitectureCommand\(raw,true\);return;\}/);
 assert.match(src,/worker\.postMessage\(\{id,text,brief,semantic,variant\}\)/);
});
