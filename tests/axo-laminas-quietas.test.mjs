import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {toWalls,sameHouse} from '../axo/muebles-pared.mjs';
import {roofOf} from '../axo/pendientes.mjs';
import {levelsOf} from '../axo/sheets.mjs';
import {build} from '../axo/model.mjs';
const wall=(x,y,w,r=0,z=0)=>({o:'wall',x,y,z,r,p:{w,h:2.7,t:.2}}),shell=(w,d,z=0)=>[wall(0,-d/2,w,0,z),wall(0,d/2,w,0,z),wall(-w/2,0,d,90,z),wall(w/2,0,d,90,z)];
const put=(o,x,y,w,d,r=0,z=0)=>({o,x,y,z,r,p:{w,d,h:.8}});

test('Un mueble de pared a unos centímetros del muro se arrima a su cara, en las dos orientaciones y en planta alta',()=>{
 for(const z of [0,3]){const E=[...shell(8,6,z),put('wardrobe',3.35,0,2.4,.6,90,z),put('bed',0,1.7,1.5,2,0,z)],M=toWalls(E);
  assert.equal(M[4].x,3.6);assert.equal(M[4].y,0);assert.equal(M[5].y,1.9);assert.equal(E[4].x,3.35);assert.equal(toWalls(M),M)}
});
test('Lo que va suelto, lo girado, lo lejano y lo que ya apoya queda donde está',()=>{
 const E=[...shell(8,6),put('dining',2.9,0,1,1.8),put('sofa',3.3,0,2,.9,60),put('sofa',2,0,2,.9,90),put('wardrobe',3.6,-1,2.4,.6,90),put('wardrobe',3.3,1,1,.6,90,3)];assert.equal(toWalls(E),E);
});
test('No se arrima si pisaría otro mueble',()=>{const E=[...shell(8,6),put('wardrobe',3.35,0,2.4,.6,90),put('dining',3.78,0,.2,.6)];assert.equal(toWalls(E)[4].x,3.35)});
test('Una edición conserva lo que decidió el dibujante; una casa abierta de nuevo se corrige',()=>{
 const a=[...shell(8,6),put('sofa',0,0,2,.9)],b=a.map((e,i)=>i===4?{...e,x:1}:e);assert.equal(sameHouse(a,b),true);assert.equal(sameHouse(null,b),false);assert.equal(sameHouse(a,shell(12,9)),false);
});
test('Losa plana: una sola pendiente hasta 12 m de ancho; dos aguas recién en plantas más anchas',()=>{
 const roof=(w,d)=>{const m=build({type:'blank',extra:[...shell(w,d),{o:'flatroof',x:0,y:0,z:2.7,p:{w,d,h:.2}}]});return roofOf(m,levelsOf(m,m.spec))};
 for(const [w,d] of [[8.4,14.4],[9,15],[11.5,16]]){const R=roof(w,d);assert.equal(R.two,false);assert.equal(R.ridge,null);const v=R.arrows.map(q=>Math.sign((q.b[0]-q.a[0])+(q.b[1]-q.a[1])));assert.ok(v.length&&v.every(s=>s===v[0]));assert.ok(R.gutters.length===1&&R.drains.length>=1)}
 assert.equal(roof(14,20).two,true);
});
test('Láminas: editar una vista no reacomoda las demás salvo que se pida',()=>{
 const s=readFileSync(new URL('../axo/sheets.mjs',import.meta.url),'utf8');
 assert.match(s,/tidyViews=\(\)=>\{try\{return localStorage\.getItem\(VIEWS_KEY\)==='1'\}catch\{return false\}\}/);
 assert.match(s,/tidy:\(\)=>tidyViews\(\)\?settle\(\):say/);assert.match(s,/if\(!tidyViews\(\)\)\{/);
});
