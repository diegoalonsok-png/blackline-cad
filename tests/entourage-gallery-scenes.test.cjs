const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {LIBRARY,spec}=require('../cad3d-entourage.js');
const lab=fs.readFileSync(path.join(__dirname,'../cad3d-lab.js'),'utf8');
test('original entourage catalogue contains 37 unique metric components',()=>{
 assert.equal(LIBRARY.length,37);assert.equal(new Set(LIBRARY.map(x=>x.id)).size,37);
 assert.equal(LIBRARY.filter(x=>x.kind==='person').length,14);
 for(const x of LIBRARY){assert.ok(x.w>0&&x.h>0);assert.equal(spec(x.id),x);assert.equal(x.mount,x.kind==='person'?'face':'cross');}
});
test('original illustrations are visible without misleading photorealism labels',()=>{
 const start=lab.indexOf('function cad3dGalleryQuality(spec)'),end=lab.indexOf('function cad3dBlockKind',start);
 const ctx=vm.createContext({window:{BlacklineEntourage:{}},cad3dShowProvisional:false});
 vm.runInContext(lab.slice(start,end),ctx);
 assert.equal(ctx.cad3dGalleryVisible({entourage:true}),true);
 assert.equal(ctx.cad3dGalleryVisible({}),false);
 assert.equal(ctx.cad3dGalleryVisible({legacy:true}),false);
 assert.match(ctx.cad3dGalleryQuality({entourage:true}),/no fotográfica/);
 assert.match(lab,/BlacklineEntourage\.draw\(id,192\)/);
});
test('scene names are bounded, sanitized and have a default',()=>{
 const i=lab.indexOf('function cad3dSceneName('),j=lab.indexOf('function cad3dCreateCamera(',i);
 const ctx=vm.createContext({});vm.runInContext(lab.slice(i,j),ctx);
 assert.equal(ctx.cad3dSceneName('  Fachada norte  ',3),'Fachada norte');
 assert.equal(ctx.cad3dSceneName('',3),'Cámara 3');
 assert.equal(ctx.cad3dSceneName('x'.repeat(120),3).length,80);
});
