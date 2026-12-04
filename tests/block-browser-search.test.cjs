'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync('cad-block-browser.js','utf8');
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
