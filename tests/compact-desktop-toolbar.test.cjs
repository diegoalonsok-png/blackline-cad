'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const css=fs.readFileSync('blackline-modern.css','utf8'),html=fs.readFileSync('index.html','utf8'),modern=fs.readFileSync('blackline-modern.js','utf8');
const start=html.indexOf('const CAD_RIBBON_SIZE='),end=html.indexOf('function initCadRibbonSize(){',start);
const api=new Function(html.slice(start,end)+';return {CAD_RIBBON_SIZE,cadRibbonHeight,cadReadRibbonPreference}')();
test('original Blackline toolbar geometry is the single desktop default',()=>{
 assert.equal(api.CAD_RIBBON_SIZE.defaultHeight,67);
 assert(css.includes('--bl-ribbon-h:clamp(52px,var(--ribbon-height,67px),88px)'));
 assert(css.includes('--bl-tool-h:clamp(34px,calc(var(--bl-ribbon-h) - 18px),54px)'));
 assert(css.includes('--bl-tool-icon:clamp(20px,calc(var(--bl-tool-h) - 20px),32px)'));
 assert(css.includes('width:var(--bl-tool-icon)!important;height:var(--bl-tool-icon)!important'));
 assert(!css.includes('width:61px!important;min-width:61px!important'));
 assert.equal((html.match(/style\.setProperty\('--ribbon-height'/g)||[]).length,1);
 assert.doesNotMatch(modern,/setProperty\('--ribbon-height'/);
 assert.doesNotMatch(html,/cad2d-compact-layout-v[0-9]+/);
});
test('original default migration runs once and preserves later explicit preferences',()=>{
 const data=new Map([['cad2d-ribbon-height','52']]),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 assert.equal(api.cadReadRibbonPreference(storage),67);
 const previous=new Map([['cad2d-ui-ribbon-size','57']]);const prior={getItem:k=>previous.get(k)??null,setItem:(k,v)=>previous.set(k,v)};
 assert.equal(api.cadReadRibbonPreference(prior),67);
 previous.set(api.CAD_RIBBON_SIZE.key,'57');assert.equal(api.cadReadRibbonPreference(prior),57);
 const interim=new Map([[api.CAD_RIBBON_SIZE.key,'64']]);const interimStore={getItem:k=>interim.get(k)??null,setItem:(k,v)=>interim.set(k,v)};
 assert.equal(api.cadReadRibbonPreference(interimStore),67);interim.set(api.CAD_RIBBON_SIZE.key,'64');assert.equal(api.cadReadRibbonPreference(interimStore),64);
 data.set(api.CAD_RIBBON_SIZE.key,'65');data.set('cad2d-ribbon-height','88');
 assert.equal(api.cadReadRibbonPreference(storage),65);
 assert.equal(api.cadReadRibbonPreference(storage),65);
 assert.equal(api.cadRibbonHeight('bad'),67);assert.equal(api.cadRibbonHeight(1000),88);assert.equal(api.cadRibbonHeight(-1),52);
});

test('desktop rail and quick bar maintain comfortable target sizes',()=>{
 assert.match(css,/nav\.bl-icon-rail button\{width:48px!important;height:48px!important/);
 assert.match(css,/#cadQuickBar button:not\(\.qb-handle\)\{width:43px!important;height:43px!important/);
});

test('CAD Axo launch adds one understated face without changing outline, label or link',()=>{
 const m=html.match(/<a\b[^>]*\bid="cadAxoOpen"[^>]*>([\s\S]*?)<\/a>/);
 assert.ok(m);assert.match(m[0],/href="\/axo\/" target="_blank" rel="noopener"/);
 assert.match(m[0],/aria-label="Axo · Describe it and get a 3D model"/);
 assert.match(m[1],/viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"/);
 assert.match(m[1],/aria-hidden="true" focusable="false"/);
 assert.match(m[1],/<path d="M12 3 20 7\.500 12 12 4 7\.500Z" fill="#b99a62" fill-opacity="\.7" stroke="none"\/>/);
 assert.match(m[1],/<path d="M12 3 20 7\.500v9L12 21l-8-4\.500v-9zM4 7\.500l8 4\.500 8-4\.500M12 12v9"\/>/);
 assert.match(m[1],/<span>Axo<\/span>/);
 assert.equal((html.match(/fill="#b99a62" fill-opacity="\.7"/g)||[]).length,1,'only Axo launch cube face recolored');
});
