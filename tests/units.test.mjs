import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import fs from 'node:fs';
const U=createRequire(import.meta.url)('../cad-units.js');
test('metres become feet and inches, feet or inches, to the nearest eighth',()=>{
 assert.equal(U.len(3.048,'ftin'),`10'-0"`);assert.equal(U.len(8.6,'ftin'),`28'-2 5/8"`);assert.equal(U.len(.9,'ftin'),`2'-11 3/8"`);assert.equal(U.len(.3047,'ftin'),`1'-0"`);
 assert.equal(U.len(.9144,'in'),`36"`);assert.equal(U.len(.9,'in'),`35 3/8"`);assert.equal(U.len(3.048,'ft'),'10.00 ft');assert.equal(U.len(2.7,'m'),'2.70');assert.equal(U.len(2.7,'m',true),'2,70');
 assert.equal(U.area(75.18,'ftin'),'809 sq ft');assert.equal(U.area(75.18,'m',true),'75,18 m²')});
test('scales are named the way they are read in the United States',()=>{assert.equal(U.scale(48),`1/4" = 1'-0"`);assert.equal(U.scale(96),`1/8" = 1'-0"`);assert.equal(U.scale(50),'1:50')});
test('text with an apostrophe survives the drawing export, and PDF circles use drawing coordinates',()=>{const h=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8'),esc=new Function(h.match(/function escXML\(s\)\{.*\}/)[0]+';return escXML')();assert.equal(esc(`1'-0"`),'1&#39;-0&quot;');assert.match(h,/bezierEllipse\(e\.c,rx\/o\.factor/);assert.match(h,/\] 0 d`\)/)});
