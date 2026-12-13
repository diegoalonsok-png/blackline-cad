'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('cad-block-browser.js','utf8'),html=fs.readFileSync('plans/index.html','utf8');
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
test('reference-only images cannot be inserted as CAD; typologies use native insertion',()=>{
 const descriptor=new Function('const T=(a,b)=>b;'+part(' function sitePlanDescriptor(',' function openSitePlans(')+';return sitePlanDescriptor')();
 const raster=descriptor({id:'commons-123',name:'Templo',preview:'/assets/plans-archive/v1/commons-123-preview.jpg',files:{JPG:'/assets/plans-archive/v1/commons-123.jpg'}});
 assert.equal(raster.siteReference,true);assert.equal(raster.cadUrl,null);assert.equal(raster.planId,null);
 const cad=descriptor({id:'trace-20261210-01',name:'Casa',preview:'/assets/plans-vectorized/v1/trace-20261210-01.svg',files:{DXF:'/assets/plans-vectorized/v1/trace-20261210-01.dxf'}});
 assert.equal(cad.siteReference,false);assert.equal(cad.roomCad,true);
 const native=descriptor({id:'T-2D-060a',name:'Casa',preview:'/assets/arq-tipologias/v1/T-2D-060a.webp',files:{DXF:'/assets/arq-tipologias/v1/T-2D-060a.dxf.gz',DWG:'/assets/arq-tipologias/v1/T-2D-060a.dwg'}});
 assert.equal(native.planId,'T-2D-060a');assert.equal(native.cadUrl,null);
 assert.equal(descriptor({id:'bad',preview:'https://untrusted.example/x.svg'}),null);
});
test('bridge uses the actual site catalogue and validates origin and source',()=>{
 assert.match(html,/!x\.block&&!hidden\.has\(x\.id\)&&\(x\.drawing\|\|'floor'\)==='floor'/);
 assert.match(html,/!qualityHold\.has\(x\.id\)/);
 assert.match(src,/e\.origin!==location\.origin\|\|e\.source!==frame\.contentWindow/);
});
