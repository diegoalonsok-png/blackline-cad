'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const pdf=fs.readFileSync('assets/cad-pdf-import.js','utf8'),gallery=fs.readFileSync('cad-block-browser.js','utf8');
new vm.Script(pdf);new vm.Script(gallery);
const descriptor=new Function('T',gallery.slice(gallery.indexOf(' function sitePlanDescriptor('),gallery.indexOf(' // Bilingual concept matching;'))+';return sitePlanDescriptor')((en,es)=>es||en);
test('catalogue keeps genuine PDF URLs separate from CAD and does not infer a PDF from a preview',()=>{
 const row={id:'historic-1',kind:'historic',name:'Plan',preview:'/assets/a.jpg',files:{PDF:'/assets/a.pdf'}};
 const item=descriptor(row);
 assert.equal(item.pdfUrl,'/assets/a.pdf');assert.equal(item.siteReference,true);assert.equal(item.cadUrl,null);
 assert.equal(descriptor({...row,files:{JPG:'/assets/a.jpg'}}).pdfUrl,null);
 assert.equal(descriptor({...row,files:{PDF:'https://example.com/a.pdf'}}).pdfUrl,null);
 assert.equal(descriptor({...row,files:{PDF:'/assets/../a.pdf'}}).pdfUrl,null);
 assert.equal(descriptor({...row,files:{PDF:'/assets/a.pdf',DXF:'/assets/a.dxf'}}).cadUrl,'/assets/a.dxf');
 assert.match(gallery,/item\.siteReference&&item\.pdfUrl/);
 assert.match(gallery,/vectorOnly:true,isCurrent/);
});
function setup({vector=true,confirm=true,stale=false,scale=100,locked=false}={}){
 const S={unit:'m',entities:[],layers:[{id:'0',name:'0',visible:true,locked}],layerId:'0',nextId:1,selected:[],tool:'select',stage:[]};
 let history=0,updated=0,destroyed=0,raster=0,current=true;
 const C={state:S,U:{m:1000},P:(x,y)=>({x,y}),saveHistory:()=>history++,updateAll:()=>updated++,toast(){},log(){}};
 const paths=vector?Array.from({length:10},(_,i)=>({pts:[[0,i*10],[72,i*10]],closed:false})):[];
 const doc={numPages:1,getOptionalContentConfig:async()=>null,getPage:async()=>({}),destroy:async()=>destroyed++};
 const pdfjs=async()=>({getDocument:()=>({promise:Promise.resolve(doc)})});
 const extract=async()=>({paths,texts:[],w:100,h:100});
 const ask=async info=>{assert.equal(info.vectorOnly,true);assert.equal(info.vector,vector);if(stale)current=false;return confirm?{scale,layers:false,text:true}:null};
 const fn=new Function('C','pdfjs','extract','ask','window',pdf.slice(pdf.indexOf('async function importPdf('),pdf.indexOf('function pick(){'))+';return importPdf')(C,pdfjs,extract,ask,{CAD2D_IMPORT_FILE(){raster++}});
 const run=()=>fn({name:'reference.pdf',arrayBuffer:async()=>new ArrayBuffer(1)},{vectorOnly:true,isCurrent:()=>current});
 return {S,run,counts:()=>({history,updated,destroyed,raster})};
}
test('vector-only insertion creates editable lines in real model units after explicit scale confirmation',async()=>{
 const t=setup();assert.equal(await t.run(),true);assert.equal(t.S.entities.length,10);
 assert.ok(t.S.entities.every(e=>e.type==='line'&&e.layer==='0'));
 assert.ok(Math.abs(t.S.entities[0].b.x-t.S.entities[0].a.x-2.54)<1e-9);
 assert.equal(t.S.selected.length,10);assert.deepEqual(t.counts(),{history:1,updated:1,destroyed:1,raster:0});
});
test('raster, cancel, changed document, invalid scale and locked layer never mutate the drawing',async()=>{
 for(const opts of [{vector:false},{confirm:false},{stale:true},{scale:Infinity},{locked:true}]){
  const t=setup(opts);assert.equal(await t.run(),false);assert.equal(t.S.entities.length,0);
  assert.deepEqual(t.counts(),{history:0,updated:0,destroyed:1,raster:0});
 }
});
