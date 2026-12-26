'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('cad-block-browser.js','utf8'),html=fs.readFileSync('plans/index.html','utf8');
const TWO=src.match(/^ const twoStoreyQuery=.*$/m)[0]+'\n';
const part=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
test('plan gallery scripts parse and four sheets are arranged in one row',()=>{
 new vm.Script(src);
 new vm.Script(html.slice(html.lastIndexOf('<script>')+8,html.lastIndexOf('</script>')));
 assert.match(src,/cols=houseMode\?4:3/);
 assert.match(src,/grid-template-rows:minmax\(0,1fr\)/);
 assert.match(src,/background:#b5b9bd/);
});
test('page navigation clamps at ends and advances four cards',()=>{
 const result=new Function('let houseMode=true,liveRefs=false,el={classList:{contains:()=>false}},webItems=Array(10),searchPage=0,houseSlide=0,selectionEpoch=0,paints=0;function paintWeb(){paints++};'+part(' function moveHousePage(',' function installHouseSwipe(')+';return [moveHousePage(-1),moveHousePage(1),searchPage,moveHousePage(1),searchPage,moveHousePage(1),moveHousePage(-1),searchPage,paints]')();
 assert.deepEqual(result,[false,true,1,true,2,false,true,1,3]);
});
test('reference-only images cannot be inserted as CAD; typologies insert their Capataz DXF, with DXF and DWG downloads',()=>{
 const descriptor=new Function('const T=(a,b)=>b;'+part(' function sitePlanDescriptor(',' function openSitePlans(')+';return sitePlanDescriptor')();
 const raster=descriptor({id:'commons-123',name:'Templo',preview:'/assets/plans-archive/v1/commons-123-preview.jpg',files:{JPG:'/assets/plans-archive/v1/commons-123.jpg'}});
 assert.equal(raster.siteReference,true);assert.equal(raster.cadUrl,null);assert.equal(raster.planId,null);
 const cad=descriptor({id:'trace-20261210-01',name:'Casa',preview:'/assets/plans-vectorized/v1/trace-20261210-01.svg',files:{DXF:'/assets/plans-vectorized/v1/trace-20261210-01.dxf'}});
 assert.equal(cad.siteReference,false);assert.equal(cad.roomCad,true);
 const native=descriptor({id:'T-2D-060a',name:'Casa',preview:'/assets/arq-tipologias/v1/T-2D-060a.webp',files:{DXF:'/assets/arq-tipologias/v1/T-2D-060a.dxf.gz',DWG:'/assets/arq-tipologias/v1/T-2D-060a.dwg'}});
 assert.equal(native.planId,null);assert.equal(native.cadUrl,'/assets/arq-tipologias/v1/T-2D-060a.dxf.gz');assert.equal(native.roomCad,true);assert.equal(native.siteReference,false);assert.equal(native.tipo,'T-2D-060a');assert.equal(native.dxfGz,native.cadUrl);assert.equal(native.dwg,'/assets/arq-tipologias/v1/T-2D-060a.dwg');
 assert.equal(descriptor({id:'bad',preview:'https://untrusted.example/x.svg'}),null);
});
test('bridge uses the actual site catalogue and validates origin and source',()=>{
 assert.match(html,/!x\.block&&!hidden\.has\(x\.id\)&&\(x\.drawing\|\|'floor'\)==='floor'/);
 assert.match(html,/!qualityHold\.has\(x\.id\)/);
 assert.match(src,/e\.origin!==location\.origin\|\|e\.source!==frame\.contentWindow/);
});

test('ArqAssist sources and plan filters occupy one independently scrollable row',()=>{
 const markup=part('<div class="arq-filter-strip"','<div class="main">');
 assert.match(markup,/arq-filter-strip[\s\S]*arq-source-tabs[\s\S]*web-links[\s\S]*area-links[\s\S]*<\/div><\/div><div class="arq-ref-filters"/);
 assert.match(src,/\.arq-filter-strip\{display:flex;[^}]*overflow-x:auto;overflow-y:hidden/);
 assert.match(src,/\.arq-filter-strip :is\(\.arq-source-tabs,\.web-links,\.area-links\)\{[^}]*flex-wrap:nowrap/);
 assert.match(src,/\.arq-filter-strip button\{flex:none;white-space:nowrap\}/);
 const install=new Function(part(' function installFilterStrip(',' function installHouseSwipe(')+';return installFilterStrip')();
 const events={},strip={clientWidth:400,scrollWidth:1400,scrollLeft:0,addEventListener:(name,fn)=>events[name]=fn};
 install(strip);
 let prevented=0;
 events.wheel({deltaX:50,deltaY:0,deltaMode:0,preventDefault:()=>prevented++});
 assert.equal(strip.scrollLeft,50);assert.equal(prevented,1);
 events.wheel({deltaX:0,deltaY:30,deltaMode:0,ctrlKey:true,preventDefault:()=>prevented++});
 assert.equal(strip.scrollLeft,50);
 events.keydown({target:strip,key:'ArrowRight',preventDefault:()=>{},stopPropagation:()=>{}});
 assert.equal(strip.scrollLeft,290);
 events.keydown({target:{},key:'ArrowRight',preventDefault:()=>{},stopPropagation:()=>{}});
 assert.equal(strip.scrollLeft,290);
});

const GALLERY=src.match(/^ function isPlanGalleryQuery\(raw\)\{.*\}$/m)[0];
test('site catalogue search includes graphic H-shaped houses and architectural references',()=>{
 const match=new Function("const ucNorm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]+/g,' ').trim();const houseAreaMatch=(x,a)=>!a||Number.isFinite(x.area)&&Math.abs(x.area-a)<=Math.max(5,a*.08);"+GALLERY+TWO+part(' function sitePlanMatches(',' function openSitePlans(')+';return sitePlanMatches')();
 const h={category:'house',searchText:'Vivienda en H con garaje doble y patio H-shaped house',area:90};
 const l={category:'house',searchText:'Casa en L',area:90};
 assert.equal(match(h,'casas en forma de H',null),true);
 assert.equal(match(h,'H-shaped houses',null),true);
 assert.equal(match(l,'casas en forma de H',null),false);
 assert.equal(match(h,'casa de 90 m²',90),true);
 assert.equal(match(h,'casa de 150 m²',150),false);
 assert.equal(match({category:'museum',searchText:'Museo de arte'},'plantas de museos',null),true);
 assert.equal(match({category:'religious',searchText:'Catedral'},'plantas de arquitectura',null),true);
 assert.match(src,/function openHouses\(term='Casas',editableOnly=false,onGenerate=null\)\{if\(!editableOnly\)return openSitePlans\(term,onGenerate\)/);
});

test('R08 and all editable site houses remain searchable in both galleries without inventing area',()=>{
 const fixture=JSON.parse(fs.readFileSync('assets/plans-vectorized/v1/index.json','utf8')).find(x=>x.id==='trace-20261212-01');
 assert.ok(fixture);
 const run=new Function("const T=(a,b)=>b;const ucNorm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/[^a-z0-9 ]+/g,' ').trim();const houseAreaMatch=(x,a)=>!a||Number.isFinite(x.area)&&Math.abs(x.area-a)<=Math.max(5,a*.08);const editableGalleryItem=x=>!!(x.planId||x.cadUrl);"+GALLERY+TWO+part(' function sitePlanDescriptor(',' function openSitePlans(')+';return {sitePlanDescriptor,sitePlanMatches,sharedResidentialPlans,mergeSharedHousePlans}')();
 const row=run.sitePlanDescriptor(fixture);
 assert.equal(row.cadUrl,fixture.files.DXF);assert.equal(row.area,null);
 assert.equal(run.sitePlanMatches(row,'vivienda lineal 2 dormitorios',null),true);
 assert.equal(run.sitePlanMatches(row,'casa con dos dormitorios CAD',null),true);
 assert.equal(run.sitePlanMatches(row,'casa 12 dormitorios',null),false);
 assert.equal(run.sitePlanMatches(row,'casa 100 m²',100),false);
 assert.equal(run.sharedResidentialPlans([fixture],'casa 100 m²',100,true)[0].siteId,fixture.id);
 assert.equal(run.mergeSharedHousePlans([row],[{cadUrl:'https://blackline-cad.org'+row.cadUrl}]).length,1);
 assert.match(src,/readSitePlans\(\)\.then\(d=>sharedResidentialPlans\(d\.rows,raw,webArea,true\)\)/);
});

test('the «2-storey houses» tag shows only houses on two floors, in Spanish and English',()=>{
 const run=new Function("const T=(a,b)=>b;const ucNorm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/[_-]+/g,' ').replace(/[^a-z0-9 ]+/g,' ').trim();const houseAreaMatch=(x,a)=>!a||Number.isFinite(x.area)&&Math.abs(x.area-a)<=Math.max(5,a*.08);"+GALLERY+TWO+part(' function sitePlanMatches(',' function openSitePlans(')+';return sitePlanMatches')();
 const two={category:'house',title:'Casa en dos plantas con cochera para dos autos',searchText:'amb-casa-2p-01 Two-storey house with double carport',area:154},one={category:'house',title:'Vivienda 75 m² · 2 dormitorios · 2 baños',searchText:'T-2D2B-075a 2 dormitorios 2 bedrooms',area:75};
 for(const q of ['casa de 2 plantas','Casas de 2 plantas','casas de dos plantas','2-storey houses','two storey house','duplex']){assert.equal(run(two,q,null),true,q);assert.equal(run(one,q,null),false,q)}
 assert.ok(src.includes('data-web="two-storey"'),'the tag sits next to the area filters');
});
