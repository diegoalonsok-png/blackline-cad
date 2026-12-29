'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const f=n=>String(n);
test('section graphic treatments reuse existing LOOKS with contrasting hatch ink',async()=>{
 const {LOOKS}=await import('../axo/looks.js'),{SECTION_GRAPHICS,sectionGraphics}=await import('../axo/section-look.mjs');
 assert.equal(SECTION_GRAPHICS.length,4);assert.equal(sectionGraphics('material','warmstudy'),null);assert.equal(sectionGraphics('invalid','warmstudy'),null);
 for(const k of Object.keys(LOOKS)){
  const p=sectionGraphics('palette',k);assert.equal(p.fills.neutral,LOOKS[k].cut||LOOKS[k].shade);
  for(const c of Object.values(p.fills))assert.match(c,/^#[0-9a-f]{6}$/i);
  assert.ok(new Set(Object.values(p.fills)).size>1);
  const solid=sectionGraphics('poche',k);assert.deepEqual([...new Set(Object.values(solid.fills))],[LOOKS[k].line]);
  assert.deepEqual([...new Set(Object.values(sectionGraphics('white',k).fills))],['#ffffff']);
 }
 assert.equal(sectionGraphics('poche','maquette').hatches.neutral,'#ffffff');
 assert.notDeepEqual(sectionGraphics('palette','warmstudy').fills,sectionGraphics('palette','blueline').fills);
});
test('orthogonal and path treatments change actual vector fills but not source geometry',async()=>{
 const {sectionGraphics}=await import('../axo/section-look.mjs'),{cutMaterialArt}=await import('../axo/technical-section.mjs'),{pathProfileSVG}=await import('../axo/section-path.mjs');
 const G={concrete:['M0 1L4 1L4 3Z'],masonry:['M5 1L7 1L7 3Z']},p=sectionGraphics('palette','terracotta'),a=cutMaterialArt(G,'h1',f),b=cutMaterialArt(G,'h1',f,1,true,p);
 const d=s=>[...s.matchAll(/<path d="(M[057] [13]L[^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(d(a),d(b));assert.match(b,/data-section-graphic="palette"/);assert.ok(b.includes(p.fills.concrete));assert.ok(b.includes('patternTransform="rotate(45)"'));assert.ok(!cutMaterialArt(G,'h1',f,1,false,p).includes('<pattern'));
 const profile={path:{kind:'diagonal',min:0,max:4,segments:[{index:0,lo:0,hi:4}],seams:[]},minZ:0,maxZ:3,groups:[{segment:0,source:19,kind:'wall',material:'concrete',polys:[[[0,0],[2,0],[2,3],[0,3]]]}]};
 const opt={id:'d1',t:(en)=>en,u:10},original=pathProfileSVG(profile,opt),variant=pathProfileSVG(profile,{...opt,graphics:p});
 const geom=s=>s.match(/data-path-source="19"[^>]* d="([^"]+)"/)?.[1];assert.ok(geom(original));assert.equal(geom(original),geom(variant));assert.match(variant,/data-section-palette="terracotta"/);assert.ok(variant.includes(p.fills.concrete));assert.ok(variant.includes('url(#path-cut-d1-hatch-concrete)'));assert.ok(!pathProfileSVG(profile,{...opt,graphics:p,hatch:false}).includes('<pattern'));
});
