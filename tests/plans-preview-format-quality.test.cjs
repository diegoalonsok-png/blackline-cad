'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'plans/index.html'),'utf8');
const src=html.slice(html.indexOf('function localPlanPreview('),html.indexOf('async function load(){'));
const {localPlanPreview,tracedCadPlan}=new Function('safe',src+';return {localPlanPreview,tracedCadPlan}')(s=>/^[a-z0-9_-]{1,100}$/i.test(s));
const base='/assets/plans-vectorized/v1/',id='trace-20261212-01',row={id,cat:'house',kind:'cad',files:{DXF:base+id+'.dxf'}};
test('preview format does not exclude valid CAD plans',()=>{for(const ext of ['jpg','jpeg','png','svg','webp','avif','JPG'])assert(tracedCadPlan({...row,preview:base+id+'.'+ext},base),ext);});
test('paths remain local and DXF required',()=>{for(const preview of ['https://other.test/a.jpg',base+'other.png',base+id+'.png/../a.jpg'])assert(!localPlanPreview({...row,preview},base));assert(!tracedCadPlan({...row,preview:base+id+'.png',files:{}},base));});
test('studio quality hold excludes older loose-line traces but keeps revision 08',()=>{const held=new Set(JSON.parse(html.match(/const qualityHold=new Set\((\[[^\n]*\])\);/)[1]));for(let i=1;i<=11;i++)assert(held.has('trace-20261210-'+String(i).padStart(2,'0')));const rows=JSON.parse(fs.readFileSync(path.join(root,'assets/plans-vectorized/v1/index.json'),'utf8'));assert.equal(rows.filter(x=>x.revision===8&&tracedCadPlan(x,base)&&!held.has(x.id)).length,3);});
