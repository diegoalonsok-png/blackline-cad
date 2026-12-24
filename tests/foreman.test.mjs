import test from 'node:test';import assert from 'node:assert/strict';import {review} from '../axo/foreman.mjs';import {roomsOf} from '../axo/rooms.mjs';
const W=(x,y,r,w,op=[])=>({x,y,r,w,t:.2,op}),door=(offset,w=.8)=>({kind:'door',offset,w,h:2.1,sill:0}),win=(offset,w=1.2)=>({kind:'window',offset,w,h:1.2,sill:.9});
const run=(walls,items=[],k={})=>review({walls,items,rooms:roomsOf(walls,items.map(q=>({x:q.x,y:q.y,n:q.name}))),...k});
// Baño de 2 × 2,6 con puerta al sur.
const box=(op)=>[W(0,-1.4,0,2.4,op),W(0,1.4,0,2.4),W(-1.1,0,90,2.8),W(1.1,0,90,2.8)],wc=(x,y,r)=>({id:'wc',name:'Toilet',x,y,r,w:.38,d:.66}),bd=(x,y,r)=>({id:'bd',name:'Bidet',x,y,r,w:.38,d:.56});
test('a house without errors is approved',()=>{assert.deepEqual(run(box([door(0)]),[wc(-.66,.6,90)]),[])});
test('toilet facing the door, off the wall or against the bidet is found and moved to a wall',()=>{
 for(const l of [[wc(0,.95,0)],[wc(-.5,.6,90)],[wc(-.66,.6,90),bd(-.71,.2,90)]]){const e=run(box([door(0)]),l);assert.equal(e.length,1);assert.ok(e[0].moves.length===l.length);const f=l.map(q=>{const m=e[0].moves.find(m=>m.id===q.id);return {...q,x:m.to[0],y:m.to[1],r:m.to[2]}});assert.deepEqual(run(box([door(0)]),f),[],'after the fix the foreman approves')}
});
test('a closed room, a bedroom through a bathroom, overlapping openings and a repeated wall',()=>{
 assert.match(run(box([]).concat(W(3,0,90,1,[door(0)])))[0].en,/no door/);
 assert.match(run([W(0,-1.4,0,2.4,[door(-.3),door(.2)]),...box([]).slice(1)])[0].en,/overlap/);
 assert.ok(run([...box([door(0)]),W(0,1.4,0,2.4)]).some(e=>/twice/.test(e.en)));
 const two=[W(2,-1.5,0,8.2,[door(-3)]),W(2,1.5,0,8.2,[win(3)]),W(-2,0,90,3.2),W(6,0,90,3.2),W(1,0,90,3,[door(0)])],items=[{id:1,name:'Toilet',x:-1.56,y:.9,r:90,w:.38,d:.66},{id:2,name:'Bed',x:4.5,y:.3,r:0,w:1.6,d:2}];
 assert.ok(run(two,items).some(e=>/Bedroom can only be reached through a bathroom/.test(e.en)));
});
test('bathroom: fixtures on the long wall away from the door, washbasin in view, door hinged on the toilet side',async()=>{
 const {ways}=await import('../axo/foreman.mjs'),op=[door(-.45,.7)];op[0].hinge='left';op[0].swing='in';
 const walls=[W(0,-1.6,0,2.2,op),W(0,1.6,0,2.2),W(-1,0,90,3.2),W(1,0,90,3.2)],items=[wc(.1,-1.14,180),bd(.6,-1.2,180),{id:'lv',name:'Washbasin',x:.67,y:.2,r:-90,w:.55,d:.45}];
 const e=run(walls,items),f=items.map(q=>{const m=e.flatMap(x=>x.moves||[]).find(m=>m.id===q.id);return m?{...q,x:m.to[0],y:m.to[1],r:m.to[2]}:q}),d=e.find(x=>x.doors).doors[0];
 assert.ok(f[0].x>.4&&f[1].x>.4&&f[0].r===-90,'toilet and bidet on the long wall opposite the door side');assert.ok(Math.abs(f[2].x+.45)<.65,'washbasin in front of the door');assert.equal(d.hinge,'right');
 Object.assign(op[0],{hinge:d.hinge,swing:d.swing});assert.deepEqual(run(walls,f),[],'approved after the fix');
 op[0].swing='out';assert.match(run(walls,f)[0].en,/opens outwards/);assert.equal(ways({walls,rooms:roomsOf(walls,f.map(q=>({x:q.x,y:q.y,n:q.name}))),items:f})[0][1].swing,'in');
});
test('the foreman network runs in C++ exactly as it was trained, and learns from the person within limits',async()=>{
 const {readFileSync}=await import('node:fs'),at=f=>readFileSync(new URL('../'+f,import.meta.url)),{eye,hints,scene,look,kindOf}=await import('../axo/eye.mjs'),N=await eye(at('axo/foreman-net.wasm')),C=JSON.parse(at('ml/foreman/check.json')),R=JSON.parse(at('ml/foreman/report.json'));
 for(const c of C)assert.ok(Math.abs(N.score(c.f)-c.p)<2e-3,`${N.score(c.f)} ${c.p}`);assert.ok(Math.abs(N.cut-R.threshold)<1e-4);
 assert.ok(R.sealed_homes.false_alarms<=.02&&R.sealed_homes.caught>=.7&&R.other_source_cross_validated.false_alarms<=.06,'measured on homes it never saw');
 // Dormitorio de 4 × 4 con la cama en el medio, girada contra la puerta.
 const walls=[W(0,-2.1,0,4.4,[door(-1.4)]),W(0,2.1,0,4.4,[win(0)]),W(-2.1,0,90,4.4),W(2.1,0,90,4.4)],L=q=>{const items=[{id:'b',name:'Double bed',w:1.6,d:2,...q}];return {walls,items,rooms:roomsOf(walls,items.map(q=>({x:q.x,y:q.y,n:q.name})))}},p=l=>{const S=scene(l);return N.score(look(S,S.items[0]))};
 assert.equal(kindOf('Double bed'),4);const good=p(L({x:.98,y:0,r:270})),bad=p(L({x:-1.1,y:-1.1,r:37}));assert.ok(good>bad&&good>N.cut,`${good} ${bad}`);
 const H=await hints(L({x:-1.1,y:-1.1,r:37}));assert.equal(H.length,1);assert.ok(H[0].moves,'a better place in the same room');const to=H[0].moves[0].to;assert.ok(p(L({x:to[0],y:to[1],r:to[2]}))>.75);
 H[0].learn(1);assert.equal((await hints(L({x:-1.1,y:-1.1,r:37}))).length,0,'what the person accepted is not asked again');
 for(let i=0;i<300;i++)N.learn(C[0].f,i%2);assert.ok(Number.isFinite(N.score(C[0].f)));N.forget();assert.ok(Math.abs(N.score(C[0].f)-C[0].p)<2e-3);
});
