'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const gallery=fs.readFileSync('cad-block-browser.js','utf8'),plans=fs.readFileSync('plans/index.html','utf8');
test('ten individually rejected houses are excluded by normalized exact title in both galleries',()=>{
 const list=gallery.match(/const rejectedUserCadTitles=new Set\((\[[^\]]+\])\)/);
 const normalization=gallery.match(/const ucNorm=([^;]+);/);
 assert.ok(list&&normalization);
 const titles=new Function('return '+list[1])();
 const normalize=new Function('return '+normalization[1])();
 for(const title of ['CASA-F824638467','CASA-6AE7CA8B21','CASA-F3DD905CC3','CASA-7A316F1103','CASA-52D75D7D0B','CASA-E4BB3511F2','CASA-29CF7B4BBB','Casa angular with two cocheras and terraza','Casa with two patios and garaje triple','Casa en V con terraza y sala integrada']){
  assert.ok(titles.includes(normalize(title)),title);
  assert.ok(plans.includes("'"+normalize(title)+"'"),title);
 }
 assert.ok(!titles.includes(normalize('CASA-F3DD905CC4')));
 assert.match(gallery,/!rejectedUserCadTitles\.has\(ucNorm\(x\.name\|\|x\.title\)\)/);
 assert.match(plans,/includes\(norm\(nm\)\.replace\(\/\[_-\]\+\/g,' '\)\.trim\(\)\)/);
});
