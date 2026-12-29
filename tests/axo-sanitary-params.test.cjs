const test=require('node:test'),assert=require('node:assert/strict');
const modules=Promise.all([import('../axo/pieces.mjs'),import('../axo/model.mjs')]);
const raw=extra=>({type:'blank',ground:'none',extra});
test('native sanitary parameters change measured geometry; original WC and bidet dimensions retained',async()=>{
 const [{fresh,cleanPiece},{build,faces}]=await modules;
 for(const [o,a,b] of [['wc',{w:.36,d:.62},{w:.44,d:.78}],['bidet',{w:.35,d:.58},{w:.43,d:.72}],['basin',{w:1.25,d:.5,bowls:2},{w:1.5,d:.65,bowls:2}],['tub',{w:1.7,d:.78},{w:2.0,d:.9}],['shower',{w:.95,d:.95},{w:1.2,d:1.1}]]){
  const base=fresh(o,{x:2,y:3,z:0,r:0,p:a}),q=cleanPiece({...base,p:{...base.p,...b}});
  assert.equal(base.p.w,a.w);assert.equal(base.p.d,a.d);assert.equal(q.x,2);assert.equal(q.y,3);
  const x=build(raw([base])),y=build(raw([q]));assert.ok(y.bounds.max[0]-y.bounds.min[0]>x.bounds.max[0]-x.bounds.min[0]);assert.ok(y.bounds.max[1]-y.bounds.min[1]>x.bounds.max[1]-x.bounds.min[1]);
  if(o==='basin')assert.equal(y.spec.extra[0].p.bowls,2);
 }
 const old=fresh('wc');assert.equal(old.p.w,undefined);assert.equal(old.p.d,undefined);
});
test('WC family suspended is native raised geometry, not a second fixture or modified wall; serialization retains type',async()=>{
 const [{fresh,cleanPiece},{build}]=await modules;
 const wall=fresh('wall',{y:.4,p:{w:3,t:.15,h:2.7}}),old=fresh('wc',{p:{w:.4,d:.65,wcType:'floor'}});
 const hanging=cleanPiece({...old,p:{...old.p,wcType:'wallhung'}});
 const a=build(raw([wall,old])),b=build(raw([wall,hanging]));assert.deepEqual(a.spec.extra[0],b.spec.extra[0]);assert.equal(b.spec.extra.length,2);const pieces=b.parts.filter(p=>p.own===2);assert.ok(pieces.every(p=>p.z>=.2));assert.ok(a.parts.some(p=>p.own===2&&p.z===0));assert.equal(build(JSON.parse(JSON.stringify(b.spec))).spec.extra[1].p.wcType,'wallhung');
});
