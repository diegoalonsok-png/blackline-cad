'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {createLoader,files}=require('../cad3d-loader.js');
test('startup HTML contains no eager 3D dependencies, launcher remains explicit',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.match(html,/onclick="if\(window\.BlacklineCAD3DLoader\)window\.BlacklineCAD3DLoader\.open\(\);else window\.BlacklineCAD3DOpenRequested=true"/);
 assert.match(html,/<script defer src="cad3d-loader\.js/);
 for(const [url] of files)assert.ok(!html.includes('src="'+url.split('?')[0]));
 assert.ok(!html.includes('src="assets/three-cad3d'));
});
test('no loads before click, concurrent requests deduplicated, correct ordering, reopen without reload',async()=>{
 const requested=[],globals=new Set();let activations=0;
 const loader=createLoader(async url=>{requested.push(url);const key=files.find(x=>x[0]===url)[1];if(key)globals.add(key);},key=>globals.has(key),()=>++activations);
 assert.equal(requested.length,0);assert.equal(loader.loaded,false);
 const a=loader.open(),b=loader.open();assert.equal(a,b);await a;
 assert.deepEqual(requested,files.map(x=>x[0]));assert.equal(activations,1);assert.equal(loader.loaded,true);
 await loader.open();assert.equal(activations,2);assert.equal(requested.length,files.length);
});
test('network failure retries from the failed script, never activates a partial engine',async()=>{
 const requested=[],globals=new Set();let fail=true,activations=0;
 const loader=createLoader(async url=>{requested.push(url);if(url===files[2][0]&&fail){fail=false;throw Error('offline');}const key=files.find(x=>x[0]===url)[1];if(key)globals.add(key);},key=>globals.has(key),()=>++activations);
 await assert.rejects(loader.open(),/offline/);assert.equal(activations,0);assert.equal(loader.loaded,false);
 await loader.open();assert.equal(activations,1);assert.deepEqual(requested,[...files.slice(0,3).map(x=>x[0]),...files.slice(2).map(x=>x[0])]);
});
test('script with missing expected global cannot start module',async()=>{
 let opened=false;const loader=createLoader(async()=>{},()=>false,()=>{opened=true;});await assert.rejects(loader.open(),/did not initialize/);assert.equal(opened,false);
});
