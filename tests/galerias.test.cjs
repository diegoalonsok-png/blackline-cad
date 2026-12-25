/* Galerías de estudio: mismos bloques en Blackline Blocks (DWG/DXF) y en CAD2D3D (nativos), a medida real.
 * Run: node --test tests/galerias.test.cjs */
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const R=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(R,p),'utf8'),idx=JSON.parse(read('assets/galerias/v1/index.json'));
const ctx=vm.createContext({window:{}});for(const f of ['assets/cad2d-arq-generators.js','assets/cad2d-galerias.js'])vm.runInContext(read(f),ctx,{filename:f});
const L=ctx.window.CAD2D_ARQ_LIBRARY;
test('every gallery block has its DXF, DWG and preview',()=>{assert.equal(idx.schema,'blackline-galerias-v1');assert.ok(idx.items.length>=250);
 for(const x of idx.items)for(const e of ['dxf','dwg','svg'])assert.ok(fs.statSync(path.join(R,'assets/galerias/v1',x.id+'.'+e)).size>400,x.id+'.'+e)});
test('the drawing program carries the same blocks at the same real size',()=>{assert.equal(ctx.window.CAD2D_GALERIAS.count,idx.items.length);assert.equal(new Set(L.library.map(x=>x.id)).size,L.library.length);
 for(const x of idx.items){if(['gal-norte','gal-escala-grafica'].includes(x.id))continue;const g=L.build(x.id,x.w,x.d);let w=0,d=0,a=9,b=9;
  for(const e of g.entities)for(const p of e.type==='circle'?[{x:e.c.x-e.r,y:e.c.y-e.r},{x:e.c.x+e.r,y:e.c.y+e.r}]:e.pts||[e.a,e.b]){w=Math.max(w,p.x);d=Math.max(d,p.y);a=Math.min(a,p.x);b=Math.min(b,p.y)}
  assert.ok(Math.abs(w-x.w)<.012&&Math.abs(d-x.d)<.012&&Math.abs(a)<.012&&Math.abs(b)<.012,x.id+' '+[a,b,w,d,x.w,x.d])}});
test('both sites load the collection',()=>{const h=read('index.html'),i=h.indexOf('src="assets/cad2d-galerias.js');assert.ok(i>h.indexOf('src="assets/cad2d-arq-generators.js')&&i<h.indexOf('src="cad-arq-pro.js'));assert.match(read('blocks/index.html'),/assets\/galerias\/v1\/index\.json/)});
