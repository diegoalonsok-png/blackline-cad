import test from 'node:test';import assert from 'node:assert/strict';
import {drawingDefaults,architecturalLength,drawingQuantities} from '../axo/architecture-display.mjs';
test('regional presentation uses true inch conversions and does not relabel measurements',()=>{
 assert.deepEqual(drawingDefaults('US','es'),{mode:'ftin',lang:'en'});assert.deepEqual(drawingDefaults('AR','en'),{mode:'m',lang:'es'});assert.deepEqual(drawingDefaults('EU','es'),{mode:'m',lang:'es'});
 assert.equal(architecturalLength(.0254*8.125),'8 1/8"');assert.equal(architecturalLength(.3048*3+.0254*4.5),"3'-4 1/2\"");assert.equal(architecturalLength(.3048-.0001),"1'-0\"");
 const f=drawingQuantities('ftin',false),m=drawingQuantities('m',true);assert.equal(f.area(.09290304),'1.00');assert.equal(f.volume(.028316846592),'1.00');assert.equal(f.linear(.3048),'1.00');assert.equal(f.area(null),'–');assert.equal(m.area(12),'12,00');assert.equal(m.lengthText(.8),'0,80 m');
});