/* Lo que el plano dice sin escribirlo: plegables, antepecho de cocina, alero dibujado. */
import test from 'node:test';import assert from 'node:assert/strict';
globalThis.window=globalThis;const {raiseOf,piecesOf}=await import('../axo/plan.mjs'),{stacks}=await import('../axo/vanos.mjs');
const rect=(x0,y0,x1,y1,l)=>[[x0,y0,x1,y0,l],[x1,y0,x1,y1,l],[x1,y1,x0,y1,l],[x0,y1,x0,y0,l]];
const wall=(a,b,c,d)=>rect(a,b,c,d,'muros');
/* Casa de 8 × 6 con un hueco de 3 m abajo. */
const house=()=>[...wall(0,0,.2,6),...wall(7.8,0,8,6),...wall(0,5.8,8,6),...wall(0,0,2,.2),...wall(5,0,8,.2)];
const pile=()=>Array.from({length:5},(_,i)=>[...rect(2.05+i*.07,.2,2.08+i*.07,.75,'vidrio')]).flat();
test('una pila de hojas junto al hueco es una puerta plegable vidriada',()=>{const R=raiseOf({segs:[...house(),...pile()],arcs:[],things:[],cols:[]}),d=R.openings.find(o=>o.st==='folding');assert.ok(d);assert.equal(d.o,'door');assert.ok(Math.abs(d.w-3)<.1);assert.ok(piecesOf(R).some(e=>e.o==='door'&&e.p.st==='folding'&&e.p.h>2))});
test('sin hueco al lado, la pila no inventa nada',()=>{const S=[...wall(0,0,.2,6),...wall(7.8,0,8,6),...wall(0,5.8,8,6),...wall(0,0,8,.2)],P=pile().map(s=>[s[0]+1,s[1]+2.4,s[2]+1,s[3]+2.4,s[4]]),R=raiseOf({segs:[...S,...P],arcs:[],things:[],cols:[]});assert.ok(!R.openings.some(o=>o.st==='folding'))});
test('una escalera no se confunde con hojas plegadas',()=>{const S=Array.from({length:12},(_,i)=>[0,i*.27,1,i*.27,'carpinteria']);assert.equal(stacks(S).length,0)});
test('el alero dibujado manda sobre el techo',()=>{const R=raiseOf({segs:[...house(),...pile(),...rect(-1.2,-1.2,9.2,7.2,'proyecciones')],arcs:[],things:[],cols:[]});assert.ok(R.roofs.length);const x=R.roofs.flatMap(r=>[r[0],r[2]]);assert.ok(Math.min(...x)<-1.1&&Math.max(...x)>9.1);assert.ok(piecesOf(R,2.7,{roof:true}).some(e=>e.o==='flatroof'));assert.ok(!piecesOf(R).some(e=>e.o==='flatroof'))});
