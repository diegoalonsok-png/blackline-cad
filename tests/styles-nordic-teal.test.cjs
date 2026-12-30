'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
test('Nordic Teal consistent plan/3d palette and semantic presentation fills',async()=>{
 const {STYLES,styleItemFill}=await import('../styles/engine.mjs');const {LOOKS,LOOK_NAMES,ORDER}=await import('../styles/axo.mjs');
 const s=STYLES.find(q=>q.id==='nordic-teal'),L=LOOKS[s.id];assert(s&&L);
 assert.equal(s.paper,L.paper);assert.equal(s.ink,L.line);assert.equal(s.wall,L.cut);assert.equal(s.floor,L.floor[0]);assert.equal(L.floor[1],13);
 assert.equal(L.wallSide,'#dfd2bb');assert.equal(LOOK_NAMES[s.id][1],s.es);assert.equal(ORDER.filter(k=>k===s.id).length,1);
 assert.equal(STYLES.filter(q=>q.id===s.id).length,1);
 const kinds=['table','sofa','armchair','wc','fridge'].map(o=>styleItemFill(s,{o}));
 assert.deepEqual(kinds,['#806454','#8bb2b1','#b86848','#faf8f3','#a4acae']);
 for(const other of STYLES.filter(q=>q.id!==s.id)){assert.equal(styleItemFill(other,{o:'table'}),other.item);assert.equal(styleItemFill(other,{tree:true}),other.green)}
});
