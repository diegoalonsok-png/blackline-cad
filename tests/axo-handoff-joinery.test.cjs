'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
test('Dedicated carpentry schedule preserves every source type past the former 18-card limit and packs aligned accessible rows',async()=>{
 await import('../cad-plan-view.js');const {handoffJoinery,packJoinery}=await import('../axo/handoff-joinery.mjs');
 const rows=Array.from({length:23},(_,i)=>({id:'V'+(i+1),kind:'window',op:'fixed',type:'Paño fijo',leaves:1,w:.6+i*.025,h:1.2,sill:1,n:1}));
 const summary={title:'PLANILLA DE PUERTAS Y VENTANAS',w:[12,40,11,16,16,16],W:111,H:125,rows:[['Código','Tipo','Cant.','Ancho','Alto','Antep.'],...rows.map(r=>[r.id,r.type,'1',String(r.w),'1.2','1'])]};
 const tables=handoffJoinery(rows,summary,true,v=>v.toFixed(2)),lists=tables.filter(q=>q.joineryList),cards=tables.filter(q=>q.joineryCard);
 assert.equal(lists.length,2);assert.equal(cards.length,23);assert.deepEqual(cards.map(c=>c.joineryCard),rows.map(r=>r.id));assert.equal(lists.reduce((n,q)=>n+q.rows.length-1,0),23);
 assert.ok(cards.every(c=>c.title.endsWith('1:50')&&c.prims.length>10));
 const items=tables.map(T=>({T,w:T.W,h:T.H+3})),S={room:{x:10,y:10,w:1150,h:790},kind:'corner',block:{x:880,y:685,w:280,h:115}},P=packJoinery(items,S);assert.ok(P&&P.length===items.length);
 assert.ok(P.filter(p=>p.T.joineryCard).every(p=>p.y>Math.max(...P.filter(q=>q.T.joineryList).map(q=>q.y+q.h))));
 for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++){const a=P[i],b=P[j];assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y)}
 assert.equal(packJoinery(items,{room:{x:0,y:0,w:100,h:80},kind:'strip'}),null);
});

test('Handoff fallback drops only tentative automatic linked details, preserving existing manual records',async()=>{const {discardAutoDetails}=await import('../axo/handoff-joinery.mjs'),manual={id:'cut-detail-1',title:'Manual detail',source:'long'},extra={id:'cut-detail-3',title:'User detail',source:'cross'},records=[manual,{id:'cut-detail-2',source:'cross'},extra],autoIds=new Set(['cut-detail-2']);discardAutoDetails(records,autoIds);assert.deepEqual(records,[manual,extra]);assert.equal(autoIds.size,0);});
