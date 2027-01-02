import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import vm from 'node:vm';
/* El 3D de CAD2D3D arma el juego de láminas con el sistema de Axo (2 ene 2027): el modelo viaja entero y Axo dibuja plantas, vistas y planillas con rótulo. */
const R=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
function lamina({records=[],ready=false}={}){const opened=[],put=[],said=[],axo=[];
 const caches={open:async()=>({put:async(k,res)=>put.push({k,type:res.headers.get('content-type'),name:decodeURIComponent(res.headers.get('x-name')),body:await res.text()}),delete:async()=>true})};
 const g={caches,open:u=>{opened.push(u);return {close(){}}},setTimeout:()=>0,requestAnimationFrame:()=>0,console,Response,JSON,Math,Date,encodeURIComponent,decodeURIComponent,URLSearchParams,
  location:{search:''},BlacklineUILanguage:{getLanguage:()=>'es'},BlacklineTransfer:{ready:()=>ready,axo:()=>{axo.push(1);return true}},
  BlacklineCAD3DCore:{records,visible:r=>!r.hidden,text:m=>said.push(m)}};
 g.window=g;vm.createContext(g);vm.runInContext(R('cad3d-lamina.js'),g);return {S:g.BlacklineCAD3DSheet,opened,put,said,axo}}
const W=[{id:1,type:'wall',x:0,y:0,z:0,w:6,d:.2,h:2.7,rot:0,openings:[{kind:'door',offset:0,w:.9,h:2.1}]},{id:2,type:'wall',x:3,y:2,z:0,w:4,d:.2,h:2.7,rot:90},{id:3,type:'slab',x:0,y:2,z:-.2,w:6,d:4,h:.2,rot:0},{id:4,type:'box',x:9,y:9,z:0,w:1,d:1,h:1,hidden:true}];
test('con muros, el modelo visible viaja a Axo y se abre con las láminas',async()=>{const L=lamina({records:W});assert.equal(L.S.sheetSet(),true);await new Promise(r=>setImmediate(r));
 assert.match(L.opened[0],/^\/axo\/\?sheet=handoff&lang=es#plan=[a-z0-9]+$/);assert.equal(L.put.length,1);const p=L.put[0];assert.equal(p.k,'/axo/paso/'+L.opened[0].split('#plan=')[1]);assert.match(p.type,/json/);assert.match(p.name,/\.3djson$/);
 const j=JSON.parse(p.body);assert.equal(j.format,'BLACKLINE-CAD3D-1');assert.deepEqual(j.records.map(r=>r.id),[1,2,3],'lo oculto no viaja');assert.equal(L.axo.length,0)});
test('sin muros en el 3D: viaja la planta del 2D, y sin nada avisa',()=>{let L=lamina({records:[],ready:true});assert.equal(L.S.sheetSet(),true);assert.equal(L.axo.length,1);assert.equal(L.opened.length,0);
 L=lamina({records:[],ready:false});assert.equal(L.S.sheetSet(),false);assert.match(L.said.at(-1),/no hay muros/)});
test('Axo abre el modelo del 3D y le encuentra plantas por nivel, fachadas y planilla',async()=>{globalThis.window=globalThis;globalThis.localStorage={getItem:()=>null,setItem(){}};
 const F=await import('../axo/files.mjs'),M=await import('../axo/model.mjs'),S=await import('../axo/sheets.mjs'),b=readFileSync(new URL('../examples/qa-bim-render-house.3djson',import.meta.url)),r=F.readModel('m.3djson',b.buffer.slice(b.byteOffset,b.byteOffset+b.length)),spec={type:'blank',extra:r.extra},m=M.build(spec);
 assert.equal(m.parts.filter(p=>p.t==='wall').length,8);assert.equal(S.levelsOf(m,spec).length,2);const v=S.viewsOf(m,spec,(a,b)=>b,false).map(x=>x.kind||x.id);for(const k of ['plan0','plan1','front','right','back','left','axon','data'])assert.ok(v.includes(k),k)});
test('botón, menú y órdenes del 3D; Axo recibe el .3djson sin levantar nada',()=>{const lab=R('cad3d-lab.js'),vis=R('cad3d-vistas.js'),app=R('axo/app.js');
 assert.match(lab,/tool\('sheetset',cad3dLs\('Juego de láminas \(Axo\)','Sheet set \(Axo\)'\),'export'\)/);assert.match(lab,/else if\(a==='sheetset'\)\{if\(window\.BlacklineCAD3DSheet\?\.sheetSet\)/);
 assert.match(lab,/if\(\/\^\(\?:SHEETSET\|SSM\|SHEETS\|LAMINAS\|JUEGODELAMINAS\)\$\/i\.test\(raw\)\)return action\('sheetset'\);/);
 assert.match(vis,/data-sheets>\$\{L\('Juego de láminas con rótulo','Titled sheet set'\)\}/);assert.match(vis,/else if\('sheets' in b\.dataset\)global\.BlacklineCAD3DSheet\.sheetSet\(\);/);
 assert.match(app,/const js=\/json\/i\.test\(r\.headers\.get\('content-type'\)\|\|''\)\|\|\/\\\.3djson\$\/i\.test\(nm\);/);assert.match(app,/if\(js\)\{\/\* El modelo del 3D llega entero: reemplaza lo que Axo tenía abierto, no se suma. \*\/await openFile\(f,\{fresh:true\}\);if\(!model\|\|!model\.parts\.some\(p=>p\.t==='wall'\)\)return false\}else\{if\(!await openPlan\(f\)\)return false;await raise\(\)\}/);
 assert.doesNotMatch(R('cad3d-lamina.js').slice(R('cad3d-lamina.js').indexOf('function sheetSet')),/AutoCAD|Autodesk|Revit/i)});
test('el modelo del 3D reemplaza el proyecto abierto en Axo en vez de sumarse',()=>{const app=R('axo/app.js');assert.match(app,/async function openFile\(f,o=\{\}\)/);assert.match(app,/const base=spec\.type==='blank'&&!o\.fresh\?spec:\{type:'blank',ink:spec\.ink\};/)});
