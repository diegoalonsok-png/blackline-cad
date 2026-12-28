'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
test('plan presentation overlays are independent of palette, preserve defaults and never infer terrain or windows',async()=>{
 const {STYLES,planEffectState,styleWithPlanEffects,read,sheet}=await import('../styles/engine.mjs');
 const text=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');globalThis.window=globalThis;vm.runInThisContext(text('cad-dxf-parser.js'));
 const S=read(CAD2DDxfParser.parse(text('styles/example.dxf'),{explodeInserts:true,tagBlocks:true}));assert.ok(S.ok&&S.wins.length);
 const st=id=>STYLES.find(x=>x.id===id),render=(id,effects,show)=>sheet(S,st(id),{effects,show}).svg;
 for(const s of STYLES.filter(s=>!s.flat)){
  const out=render(s.id,{topographic:true,warmLight:true});assert.match(out,/data-topographic-contours="true"><path/);assert.match(out,/data-plan-long-shadow="true"/);assert.match(out,/data-plan-warm-light="true"/);assert.match(out,/radialGradient id="bswl"/);
  const p=styleWithPlanEffects(s,{topographic:true,warmLight:true});for(const k of ['wall','paper','floor','ink','item','shade'])assert.equal(p[k],s[k],s.id+' '+k);
 }
 for(const s of STYLES.filter(s=>s.flat)){assert.deepEqual(planEffectState(s,{topographic:true,warmLight:true}),{topographic:false,warmLight:false});assert.doesNotMatch(render(s.id,{topographic:true,warmLight:true}),/data-topographic-contours|data-plan-warm-light/)}
 assert.deepEqual(planEffectState(st('topographic')),{topographic:true,warmLight:false});assert.deepEqual(planEffectState(st('warm-light')),{topographic:false,warmLight:true});
 assert.doesNotMatch(render('graphite',{topographic:true,warmLight:true},{shadow:false}),/data-plan-long-shadow/);assert.match(render('graphite',{topographic:true,warmLight:true},{shadow:false}),/data-plan-warm-light/);
 assert.doesNotMatch(render('topographic',{topographic:false}),/data-topographic-contours|data-plan-long-shadow/);assert.doesNotMatch(render('warm-light',{warmLight:false}),/data-plan-warm-light/);
 assert.match(render('pencil',{warmLight:true}),/pattern id="bsw"/);assert.match(render('pencil',{warmLight:true}),/radialGradient id="bswl"/);
 assert.doesNotMatch(sheet({...S,wins:[]},st('graphite'),{effects:{warmLight:true}}).svg,/data-plan-warm-light|radialGradient id="bswl"/);
});
