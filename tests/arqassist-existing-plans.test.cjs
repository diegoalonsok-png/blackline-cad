'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{gzipSync}=require('node:zlib');
const gallery=fs.readFileSync('cad-block-browser.js','utf8'),arq=fs.readFileSync('cad-arq-pro.js','utf8');
new vm.Script(gallery);new vm.Script(arq);
const descriptor=new Function('T',gallery.slice(gallery.indexOf(' function sitePlanDescriptor('),gallery.indexOf(' // Bilingual concept matching;'))+';return sitePlanDescriptor')((en,es)=>es||en);
test('75 square meter native plan remains CAD with original DXF and DWG links',()=>{
 const id='T-2D-L-075a',base='/assets/arq-tipologias/v1/'+id;
 const p=descriptor({id,kind:'cad',name:'Casa',preview:base+'.webp',files:{DXF:base+'.dxf.gz',DWG:base+'.dwg'},area:75});
 assert.equal(p.planId,id);assert.equal(p.tipo,id);assert.equal(p.siteReference,false);assert.equal(p.dxfGz,base+'.dxf.gz');assert.equal(p.dwg,base+'.dwg');
 assert.doesNotMatch(gallery,/item\.planId=null;item\.tipo=null/);
 assert.doesNotMatch(gallery,/CAD validation failed; reference only/);
 assert.doesNotMatch(gallery,/if\(!filterSanitaryGallery\(per\)\)/);
});
const dxf='0\nSECTION\n2\nENTITIES\n0\nLINE\n8\n0\n10\n0\n20\n0\n11\n5\n21\n0\n0\nENDSEC\n0\nEOF\n';
function loader(bytes){
 return new Function('fetch',gallery.slice(gallery.indexOf(' async function readCatalogueDXF('),gallery.indexOf(' async function handleWebAction('))+';return readCatalogueDXF')(async()=>new Response(bytes));
}
test('original compressed and uncompressed DXF can be loaded; stale selection and invalid file cannot be inserted',async()=>{
 assert.equal(await loader(gzipSync(dxf))('/assets/test.dxf.gz',()=>true),dxf);
 assert.equal(await loader(dxf)('/assets/test.dxf',()=>true),dxf);
 assert.equal(await loader(dxf)('/assets/test.dxf',()=>false),null);
 await assert.rejects(loader('not CAD')('/assets/test.dxf',()=>true),/DXF no válido/);
});
test('saved native plan is placed without sanitary rejection; generated house validation remains present',async()=>{
 const source=arq.slice(arq.indexOf('async function insertCataloguePlanById('),arq.indexOf('window.CAD2D_INSERT_CATALOGUE_PLAN='));
 const plan={schema:'blackline.architecture.v1',walls:[],openings:[],blocks:[]};
 let callback,placed=false;
 const fn=new Function('S','fetch','arqCatalogueBase','arqTypologyBase','startPick','pick','CORE','applyArchitecture','let arqCommandEpoch=0;'+source+';return insertCataloguePlanById')(()=>({tool:'select',stage:[]}),async()=>Response.json(plan),'https://example.org/','https://example.org/',(n,msg,cb)=>{callback=cb},{},{schedule(){},toast(){},log(){}},p=>{assert.deepEqual(p,plan);placed=true;return 1});
 assert.equal(await fn('T-2D-L-075a'),true);callback([{x:0,y:0}]);assert.equal(placed,true);
 assert.match(arq,/function arqValidateGeneratedHouse\(/);
 assert.match(arq,/arqCheckSanitary\(plan,LIB\.library,\{preserveFixtures:true\}\)/);
});
