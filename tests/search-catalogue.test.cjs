'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const {create}=require('../search/cad-search.js');
const win={};
vm.runInNewContext(read('search/cad-data.js'),{window:win});
const data=win.BlacklineCadData,db=create(data);
const hits=(q,scope)=>db.search(q,scope).rows;
const first=(q,scope)=>hits(q,scope)[0]?.item;
test('real public index, public IDs only, gallery moderation and manual coverage',()=>{
 const hidden=JSON.parse(read('plans/catalog.json')).items;
 const holds=site=>new Set(JSON.parse(read(site+'/index.html').match(/const qualityHold=new Set\((\[.*?\])\);/)[1]));
 const planHold=holds('plans'), blockHold=holds('blocks');
 assert.ok(data.plans.length>1000&&data.blocks.length>1400&&data.commands.length>=288);
 assert.equal(new Set(data.plans.map(x=>x.id)).size,data.plans.length);
 assert.equal(new Set(data.blocks.map(x=>x.id)).size,data.blocks.length);
 assert.ok(data.plans.every(x=>!planHold.has(x.id)&&!hidden[x.id]?.hide));
 assert.ok(data.blocks.every(x=>!blockHold.has(x.id)&&!/^ent-/.test(x.id)));
 assert.ok(!data.plans.some(x=>x.id==='commons-15078307'));
 const sprite=read('search/cad-preview.svg');
 assert.doesNotMatch(sprite,/<(?:script|image|foreignObject)|\son\w+=|href=/i);
 for(const x of [...data.plans,...data.blocks]){
  assert.match(x.id,/^[a-z0-9_-]+$/i);
  if(x.image?.startsWith('#'))assert.ok(sprite.includes('id="'+x.id+'"'));
  else if(x.image)assert.match(x.image,/^\/(assets|blocks)\/[\w./-]+$/);
 }
});
test('metric area, exact counts, preferred format and typology in both languages',()=>{
 for(const q of ['casa de 90 m² con dos dormitorios y un baño en L','90m2 L-shaped house with 2 bedrooms 1 bathroom','vivienda en L 90 mts2 dos habitaciones DXF']){
   const r=hits(q);assert.equal(r[0]?.item.id,'T-2D-L-090e',q);assert.equal(r[0].delta,0);
   assert.ok(r.every(x=>x.item.beds===2&&x.item.formats.includes('DXF')));
 }
 const r=hits('planta de casa de 90 m² con 3 dormitorios');
 assert.equal(r[0].item.area,95);
 assert.equal(r[0].delta,5);
 assert.ok(r.every((x,i)=>x.item.beds===3&&Math.abs(x.delta)<=22.5&&(!i||Math.abs(x.delta)>=Math.abs(r[i-1].delta))));
 assert.equal(hits('casa de exactamente 90 m2 con 3 dormitorios').length,0);
 assert.equal(hits('casa de 9000 m² con tres dormitorios').length,0);
});
test('ranges and ceilings are limits, not a request to approximate the area',()=>{
 for(const q of ['3-bedroom house between 95 and 120 m²','casas entre 95 y 120 metros cuadrados con tres habitaciones']){
  const r=hits(q);assert.ok(r.length>3);assert.ok(r.every(x=>x.item.beds===3&&x.item.area>=95&&x.item.area<=120));
 }
 assert.ok(hits('viviendas hasta 90m²').every(x=>x.item.cat==='house'&&x.item.area>0&&x.item.area<=90));
 assert.equal(first('plano de un baño DXF').cat,'bathroom');
 assert.equal(first('planta del Panteón de Roma').view,'floor');
 assert.equal(first('corte del Panteón de Roma').view,'section');
 assert.match(first('Palladio').author,/Palladio/);
});
test('blocks never cross dimensions or claim a format that is not offered',()=>{
 for(const q of ['puerta corrediza 3D','3D sliding door','bloque de puerta corredera OBJ']){
   assert.equal(first(q).id,'bl-arch3d-sliding-door');
 }
 const windows=hits('ventanas corredizas 2d');
 assert.ok(windows.length&&windows.every(x=>x.item.dim==='2D'));
 assert.equal(first('inodoro DWG').id,'sel-inodoro');
 assert.equal(hits('ventana 3D DWG').length,0);
 assert.equal(hits('puerta corrediza 3D','plans').length,0);
 assert.equal(hits('casa de 90 m²','blocks').length,0);
 assert.equal(hits('ventana 3D','web').length,0);
 assert.equal(hits('efectos de la gravedad en la tierra').length,0);
});
test('manual lookup uses aliases, examples, shortcuts and action/object pairs',()=>{
 for(const [q,id] of Object.entries({TR:'TRIM','¿Cómo recortar una línea?':'TRIM',desfase:'OFFSET','How to trim a line':'TRIM','insertar puertas':'DOORADD','cómo importar un pdf':'PDFIMPORT','Imprimir a escala':'PLOT','Ctrl+P':'PLOT','ARQASSIST':'ARQASSIST','BIM5D':'BIM5D'})){
   assert.equal(first(q)?.id,id,q);
 }
 assert.match(first('TRIM').example,/TR/);
 assert.equal(hits('tr','plans').length,0);
});
test('related gateway and deep links are wired into the deployed applications',()=>{
 const routes=JSON.parse(read('_routes.json'));
 for(const path of ['/search/related','/search/api','/search/quantum-api'])assert.ok(routes.include.includes(path));
 const html=read('blocks/index.html');
 new vm.Script(html.match(/"use strict";[\s\S]*?(?=<\/script>)/)[0]);
 const matches=new Function('requestedBlock',html.slice(html.indexOf('function matches('),html.indexOf('const rejectedPreviews'))+';return matches')('sel-inodoro');
 assert.ok(matches({id:'sel-inodoro'},'sel-inodoro'));
 assert.equal(matches({id:'sel-inodoro-susp'},'sel-inodoro'),false);
 assert.match(read('plans/index.html'),/get\('sheet'\)/);
});
