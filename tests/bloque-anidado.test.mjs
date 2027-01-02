import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const H=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
test('un bloque dentro de otro conserva su nombre, y gira y escala con él',()=>{const a=H.indexOf('function blockInsertionEntities('),b=H.indexOf('\nlet autoOpeningEnabled',a),src=H.slice(a,b),clone=v=>JSON.parse(JSON.stringify(v)),P=(x,y)=>({x,y}),f=Function('clone','P','transformEntity',src+';return blockInsertionEntities')(clone,P,(e,t)=>({...clone(e),p:t(e.p)}));
 const [e]=f({name:'baño',entities:[{type:'blockRef',blockName:'bañera',p:P(2,0),scale:1,rotation:10}]},P(0,0),2,90);assert.equal(e.blockName,'bañera');assert.equal(e.scale,2);assert.equal(e.rotation,100);assert.ok(Math.abs(e.p.y-4)<1e-9)});
