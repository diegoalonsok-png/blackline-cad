'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'plans/index.html'),'utf8'),cad=fs.readFileSync(path.join(root,'cad-block-browser.js'),'utf8');
require('../assets/plans-catalog-policy.js');
const {traceBase:base,isHeld,tracedCadPlan,visibleTraces}=globalThis.BlacklinePlansCatalog;
const id='trace-20261212-01',row={id,cat:'house',kind:'cad',files:{DXF:base+id+'.dxf'}};
const rows=JSON.parse(fs.readFileSync(path.join(root,'assets/plans-vectorized/v1/index.json'),'utf8'));
test('preview format does not exclude valid CAD plans',()=>{for(const ext of ['jpg','jpeg','png','svg','webp','avif','JPG'])assert(tracedCadPlan({...row,preview:base+id+'.'+ext}),ext);});
test('paths remain local and exact DXF required',()=>{for(const preview of ['https://other.test/a.jpg',base+'other.png',base+id+'.png/../a.jpg'])assert(!tracedCadPlan({...row,preview}));assert(!tracedCadPlan({...row,preview:base+id+'.png',files:{}}));});
test('studio quality hold is shared by both views and retains only approved traces',()=>{
 for(let i=1;i<=11;i++)assert(isHeld('trace-20261210-'+String(i).padStart(2,'0')));
 assert.deepEqual(visibleTraces(rows).filter(x=>x.revision===8).map(x=>x.id),['trace-20261212-01','trace-20261212-02','trace-20261212-03']);
 assert(visibleTraces(rows).every(x=>!isHeld(x.id)));
 assert.match(html,/BlacklinePlansCatalog\?\.isHeld/);
 assert.match(cad,/\.then\(policy\.visibleTraces\)/);
});
test('ArqAssist reuses real trace rows in suggested order and does not invent areas',async()=>{
 const start=cad.indexOf(' async function plansHousePreviews('),end=cad.indexOf(' function uniqueHouseRows(',start);
 let read=0;
 const ctx=new Function('window','fetch',`
 let plansTracePromise=null,plansTraceAt=0;
 const es=()=>true, uploadedArea=x=>typeof x.area==='number'?x.area:null;
 const houseAreaMatch=(x,t)=>!t||x.area===t, houseAreaSort=()=>0, typologyMatch=()=>false;
 `+cad.slice(start,end)+';return {plansHousePreviews,houseGallerySort};')({BlacklinePlansCatalog:globalThis.BlacklinePlansCatalog},async ()=>{read++;return {ok:true,json:async()=>rows}});
 const items=(await ctx.plansHousePreviews(null,null)).sort(ctx.houseGallerySort);
 assert.deepEqual(items.slice(0,3).map(x=>x.plansSiteId),['trace-20261212-01','trace-20261212-02','trace-20261212-03']);
 assert(items.slice(0,3).every(x=>x.area===null&&x.source.endsWith(x.plansSiteId)&&x.cadUrl.endsWith(x.plansSiteId+'.dxf')));
 assert(!(await ctx.plansHousePreviews(90,null)).some(x=>x.revision===8));
 assert.equal(read,1);
});
