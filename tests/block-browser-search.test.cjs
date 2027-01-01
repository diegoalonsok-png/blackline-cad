'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync('cad-block-browser.js','utf8');
const TWO=src.match(/^ const twoStoreyQuery=.*$/m)[0]+'\n';
test('block browser search: counts follow the query, widens to all collections and handles plurals',()=>{
 assert.match(src,/if\(countQuery\.q&&blockMatchRank\(it,countQuery\)<0\)continue;/);
 assert.match(src,/if\(!list\.length&&countQuery\.q&&st\.view!=='all'\)\{const wide=allItems\.filter/);
 assert.match(src,/SYN=\{casa:\['vivienda','house','planta'\]/);
 assert.match(src,/widened-note/);
 assert.doesNotThrow(()=>new Function(src));
});

test('toolbar house search matches bilingual plurals but never beds or boxes',()=>{
 const start=src.indexOf(' const normalizeTerm='),end=src.indexOf(' function blockQuery(');
 const api=new Function('const blockTerms=[];'+src.slice(start,end)+';return {nameMatchRank,isHouseBlockQuery}')();
 for(const q of ['casa','casas','vivienda','viviendas','house','houses','home','homes','dwelling']){
  assert(api.isHouseBlockQuery(q));assert(api.nameMatchRank(q,'Casa moderna')>=0);assert.equal(api.nameMatchRank(q,'Cama matrimonial'),-1);assert.equal(api.nameMatchRank(q,'Caja'),-1);
 }
});
test('house catalogue deduplicates editable floor plans, rejects raster references, and is reachable from the toolbar',()=>{
 const start=src.indexOf(' function uniqueHouseBlockRows('),end=src.indexOf(' function houseBlockRows(');
 const dedup=new Function('const editableGalleryItem=x=>!!(x.planId||x.cadUrl);const isScaleFloorPlan=x=>x.floorPlan!==false;'+src.slice(start,end)+';return uniqueHouseBlockRows')();
 assert.equal(dedup([{planId:'plan-1'},{planId:'plan-1'},{cadUrl:'a.dxf'},{cadUrl:'a.dxf'},{url:'a.jpg'},{planId:'plan-2',floorPlan:false}]).length,2);
 assert.match(src,/localHousePreviews\(query\),uploadedHousePreviews\(area,typ\)/);
 assert.match(src,/open:openBlockBrowser/);
 assert.match(src,/data-house-catalogue/);
 assert.match(src,/CAD2D_INSERT_CATALOGUE_PLAN\(item\.planId,current\)/);
});

test('real native house indexes populate the toolbar for bilingual searches',async()=>{
 const part=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)+1));
 const rows=JSON.parse(fs.readFileSync('assets/arq-catalogue/v1/index.json','utf8')).filter(x=>!['plan-901','plan-902','plan-904','plan-066'].includes(x.id));
 const ix=JSON.parse(fs.readFileSync('assets/arq-tipologias/v1/index.json','utf8'));
 const amb=JSON.parse(fs.readFileSync('assets/ambientes/v1/index.json','utf8')).items;
 const get=new Function('rows','ix','amb','const document={baseURI:"https://example.org/"};const T=(a,b)=>a;const arqTypology=()=>null,generalPlanQuery=()=>false,parseArea=()=>null,localHouseTypologyMatch=()=>true;const localGallery=async()=>rows,houseTypologyIndex=async()=>ix,ambientesHouses=async()=>amb,ucNorm=s=>String(s||\'\').toLowerCase();'+TWO+part(' async function localHousePreviews(',' // Interleave distinct')+part(' function approvedArchitecturalDrawing(',' function cadFirst(')+part(' function isScaleFloorPlan(',' const rejectedRasterUrls')+part(' function uniqueHouseBlockRows(',' function houseBlockRows(')+';return async q=>uniqueHouseBlockRows(await localHousePreviews(q))')(rows,ix,amb);
 const count=(await get('casas')).length;assert(count>1);
 for(const q of ['casa','vivienda','viviendas','house','houses','home','homes'])assert.equal((await get(q)).length,count);
});

test('la casa de dos plantas aparece primero en ArqAssist, con su DXF editable',async()=>{
 const part=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)+1));
 const amb=JSON.parse(fs.readFileSync('assets/ambientes/v1/index.json','utf8')).items;
 const get=new Function('amb','const document={baseURI:"https://example.org/"};const T=(a,b)=>b;const arqTypology=()=>null,generalPlanQuery=()=>false,parseArea=()=>null,localHouseTypologyMatch=()=>true,ucNorm=s=>String(s||"").toLowerCase();const localGallery=async()=>[],houseTypologyIndex=async()=>[],ambientesHouses=async()=>amb;'+TWO+part(' async function localHousePreviews(',' // Interleave distinct')+';return localHousePreviews')(amb);
 const all=await get('casas');assert.match(all[0].title,/dos plantas/);assert.ok(all[0].cadUrl.startsWith('https://example.org/assets/ambientes/v1/amb-casa-2p-01.dxf'));assert.equal(all[0].roomCad,true);
 const two=await get('casa de dos plantas');assert.equal(two.length,12);assert.equal(two[0].area,154);assert.deepEqual(two.map(x=>x.cadUrl.match(/amb-casa-2p-\d\d/)[0]),['amb-casa-2p-01','amb-casa-2p-02','amb-casa-2p-03','amb-casa-2p-04','amb-casa-2p-05','amb-casa-2p-06','amb-casa-2p-07','amb-casa-2p-08','amb-casa-2p-09','amb-casa-2p-10','amb-casa-2p-11','amb-casa-2p-12']);
});
