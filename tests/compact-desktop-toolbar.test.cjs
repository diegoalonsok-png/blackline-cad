'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const css=fs.readFileSync('blackline-modern.css','utf8'),html=fs.readFileSync('index.html','utf8');
test('desktop toolbar honors the adjustable compact scale',()=>{
 assert(css.includes('--bl-ribbon-h:clamp(52px,var(--ribbon-row-height,var(--ribbon-height,52px)),88px)'));
 assert(css.includes('--bl-tool-h:clamp(34px,calc(var(--bl-ribbon-h) - 18px),52px)'));
 assert(css.includes('width:var(--bl-tool-icon)!important;height:var(--bl-tool-icon)!important'));
 assert(!css.includes('width:61px!important;min-width:61px!important'));
 assert(css.includes('top:calc(var(--bl-header-h) + var(--bl-tabs-h) + var(--bl-ribbon-h) - 3px)'));
 assert(html.includes("cad2d-compact-layout-v3"));
 assert(html.includes("update(read()-8)"));
 assert(html.includes("update(read()+8)"));
 assert(html.includes('blackline-modern.css?v=20261204-compact-toolbar-v1'));
});
