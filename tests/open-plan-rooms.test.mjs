/* Ambientes de plantas con paños vidriados, carpintería y pasos sin cerrar: cada espacio se mide, nada se escapa al exterior.
 * Run: node --test tests/open-plan-rooms.test.mjs */
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {roomsOf,roomsIn,barsOf,strays} from '../axo/rooms.mjs';
const H=(x0,x1,y)=>({x:(x0+x1)/2,y,r:0,w:x1-x0,t:.2}),V=(x,y0,y1)=>({x,y:(y0+y1)/2,r:90,w:y1-y0,t:.2});
// Dormitorio 4 × 4 con ventanal en carpintería, estar 6 × 4 con un vano libre de 2,4 m al jardín, baño 2 × 2 compartimentado.
const walls=[H(0,10,0),H(0,1,4),H(3,4,4),H(4,5,4),H(7.4,10,4),V(0,0,4),V(4,0,1.5),V(4,2.4,4),V(10,0,1),V(10,1.9,4),H(10,12,0),H(10,12,4),V(12,0,4)];
const things=[{x:2,y:2,n:'bed'},{x:7,y:2,n:'sofa'},{x:6,y:1,n:'dining'},{x:11,y:1,n:'wc'},{x:11,y:3,n:'basin'}];
const bars=barsOf([[1.05,4,2.95,4,'vidrio'],[1.05,4.05,2.95,4.05,'CARPINTERIA'],[-3,5,14,5,'proyecciones']]);
test('open sides leak with walls alone and close with glazing and gaps',()=>{assert.ok(strays(roomsOf(walls,things),things)>1);const R=roomsIn(walls,things,[],bars);assert.equal(strays(R,things),0);assert.equal(R.length,3);
 const a=(x,y)=>R.at(x,y).area;assert.ok(Math.abs(a(2,2)-3.8*3.8)<.4,a(2,2));assert.ok(Math.abs(a(7,2)-5.8*3.8)<.5,a(7,2));assert.ok(Math.abs(a(11,2)-1.8*3.8)<.4,a(11,2))});
test('eaves and axes never close a room',()=>assert.equal(bars.length,2));
test('a plan already closed is read as before',()=>{const w=[H(0,4,0),H(0,4,4),V(0,0,4),V(4,0,4)],t=[{x:2,y:2,n:'bed'}];assert.deepEqual(roomsIn(w,t).map(r=>r.area),roomsOf(w,t).map(r=>r.area))});
test('measuring rooms in Mind does not open the 3D model',()=>{const s=fs.readFileSync(new URL('../mind/mind.js',import.meta.url),'utf8'),i=s.indexOf('U.roomsAsked(q)&&U.roomsOf(');assert.ok(i>0);assert.ok(!/axo\(/.test(s.slice(i,s.indexOf('else if',i))))});
