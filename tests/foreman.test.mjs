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
