'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const css=fs.readFileSync('blackline-modern.css','utf8'),html=fs.readFileSync('index.html','utf8'),modern=fs.readFileSync('blackline-modern.js','utf8');
const start=html.indexOf('const CAD_RIBBON_SIZE='),end=html.indexOf('function initCadRibbonSize(){',start);
const api=new Function(html.slice(start,end)+';return {CAD_RIBBON_SIZE,cadRibbonHeight,cadReadRibbonPreference}')();
test('original Blackline toolbar geometry is the single desktop default',()=>{
 assert.equal(api.CAD_RIBBON_SIZE.defaultHeight,64);
 assert(css.includes('--bl-ribbon-h:clamp(52px,var(--ribbon-height,64px),88px)'));
 assert(css.includes('--bl-tool-h:clamp(34px,calc(var(--bl-ribbon-h) - 18px),54px)'));
 assert(css.includes('--bl-tool-icon:clamp(20px,calc(var(--bl-tool-h) - 19px),32px)'));
 assert(css.includes('width:var(--bl-tool-icon)!important;height:var(--bl-tool-icon)!important'));
 assert(!css.includes('width:61px!important;min-width:61px!important'));
 assert.equal((html.match(/style\.setProperty\('--ribbon-height'/g)||[]).length,1);
 assert.doesNotMatch(modern,/setProperty\('--ribbon-height'/);
 assert.doesNotMatch(html,/cad2d-compact-layout-v[0-9]+/);
});
test('original default migration runs once and preserves later explicit preferences',()=>{
 const data=new Map([['cad2d-ribbon-height','52']]),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 assert.equal(api.cadReadRibbonPreference(storage),64);
 const previous=new Map([['cad2d-ui-ribbon-size','57']]);const prior={getItem:k=>previous.get(k)??null,setItem:(k,v)=>previous.set(k,v)};
 assert.equal(api.cadReadRibbonPreference(prior),64);
 previous.set(api.CAD_RIBBON_SIZE.key,'57');assert.equal(api.cadReadRibbonPreference(prior),57);
 data.set(api.CAD_RIBBON_SIZE.key,'65');data.set('cad2d-ribbon-height','88');
 assert.equal(api.cadReadRibbonPreference(storage),65);
 assert.equal(api.cadReadRibbonPreference(storage),65);
 assert.equal(api.cadRibbonHeight('bad'),64);assert.equal(api.cadRibbonHeight(1000),88);assert.equal(api.cadRibbonHeight(-1),52);
});

test('desktop rail and quick bar maintain comfortable target sizes',()=>{
 assert.match(css,/nav\.bl-icon-rail button\{width:46px!important;height:46px!important/);
 assert.match(css,/#cadQuickBar button:not\(\.qb-handle\)\{width:42px!important;height:42px!important/);
});
