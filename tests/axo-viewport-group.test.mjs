import test from 'node:test';import assert from 'node:assert/strict';import {marqueeSelection,groupMoveAllowed} from '../axo/viewport-group.mjs';
const q=(id,x,y,w,h,locked=false)=>({id,box:{x,y,w,h},locked});
test('left-right only fully contained, right-left crossing includes partial, skips locked',()=>{
 const items=[q('a',10,10,20,10),q('b',30,10,20,10),q('lock',15,12,5,5,true)],a=[8,8],b=[34,25];
 const blue=marqueeSelection(items,a,b),green=marqueeSelection(items,b,a);assert.equal(blue.cross,false);assert.deepEqual(blue.selected,['a']);assert.deepEqual(blue.locked,['lock']);assert.equal(green.cross,true);assert.deepEqual(green.selected,['a','b']);assert.deepEqual(green.locked,['lock']);
});
test('one shared translation rejects locked, outsiders, collisions and title/paper boundary',()=>{
 const items=[q('a',10,10,15,10),q('b',30,10,15,10),q('lock',60,10,10,10,true)],frame={x:5,y:5,w:80,h:60},block={x:50,y:40,w:35,h:25};
 assert.equal(groupMoveAllowed(items,['a','b'],[0,5],frame,block),true);assert.equal(groupMoveAllowed(items,['a','lock'],[0,5],frame,block),false);assert.equal(groupMoveAllowed(items,['a','other'],[0,5],frame,block),false);assert.equal(groupMoveAllowed(items,['a','b'],[20,0],frame,block),false);assert.equal(groupMoveAllowed(items,['a','b'],[-9,0],frame,block),false);assert.equal(groupMoveAllowed(items,['a','b'],[24,33],frame,block),false);
});