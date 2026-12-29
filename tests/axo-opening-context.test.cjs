const test=require('node:test'),assert=require('node:assert/strict');
const modules=Promise.all([import('../axo/opening-host.mjs'),import('../axo/model.mjs'),import('../axo/pieces.mjs'),import('../axo/openings.js')]);
test('native host guard rejects overlarge, clipped or moving opening; compatible dimension and style retain wall and anchor',async()=>{
 const [{preservesOpeningHosts},{build},{cleanPiece}, {openingAt,restyle}]=await modules;
 const m=build({type:'blank',extra:[{o:'wall',p:{w:6,h:2.7,t:.2}},{o:'door',x:-1.5,p:{w:.9,h:2.1}},{o:'window',x:1.3,p:{w:1.2,h:1.2,sill:.9}}]});
 const replace=p=>m.spec.extra.map((e,i)=>i===1?cleanPiece({...e,p:{...e.p,...p}}):e);
 assert.ok(preservesOpeningHosts(m.spec,m,replace({w:1.0}),[2]));
 assert.equal(preservesOpeningHosts(m.spec,m,replace({w:4.8}),[2]),false);
 assert.equal(preservesOpeningHosts(m.spec,m,replace({h:3}),[2]),false);
 const hit=openingAt(m.parts,[-1.5,0,1.1]),after=restyle(m.spec.extra,hit,'panel',false);assert.ok(preservesOpeningHosts(m.spec,m,after,[2]));
 const b=build({...m.spec,extra:after}),o=b.parts.find(p=>p.t==='wall').openings.find(q=>q.own===2);assert.equal(o.at,hit.o.at);assert.equal(o.w,hit.o.w);assert.equal(o.h,hit.o.h);
});
test('already clipped source can change only style without further clipping; repeated native opening validates every host',async()=>{
 const [{preservesOpeningHosts},{build},{cleanPiece}]=await modules;
 const m=build({type:'blank',extra:[{o:'wall',p:{w:6,h:2,t:.2}},{o:'window',p:{w:1.2,h:1.3,sill:.9}}]});
 const e=m.spec.extra[1],after=[m.spec.extra[0],cleanPiece({...e,p:{...e.p,st:'fixed'}})];assert.ok(preservesOpeningHosts(m.spec,m,after,[2]));
 const q=build({type:'blank',extra:[{o:'wall',p:{w:6,h:2.8,t:.2}},{o:'window',x:-1.5,rep:{n:2,x:3,y:0,z:0,a:0},p:{w:1.2,h:1.2,sill:.9}}]});
 const r=q.spec.extra[1];assert.ok(preservesOpeningHosts(q.spec,q,[q.spec.extra[0],cleanPiece({...r,p:{...r.p,w:1.3}})],[2]));assert.equal(preservesOpeningHosts(q.spec,q,[q.spec.extra[0],cleanPiece({...r,p:{...r.p,w:4}})],[2]),false);
});
