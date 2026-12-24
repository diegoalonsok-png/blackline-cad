const test=require('node:test'),assert=require('node:assert/strict'),s=require('node:fs').readFileSync('cad3d-lab.js','utf8');
test('árboles y personas 2.5D proyectan sombra, y las personas la proyectan de cara al sol',()=>{
 const sun=s.slice(s.indexOf('function applySunSettings(){'),s.indexOf('function renderDraftModes(){'));
 assert.ok(!/cadCutout\)?o?\.?.*castShadow=false/.test(sun));assert.match(s,/if\(face\)mesh\.onBeforeShadow=function/);assert.match(s,/if\(cutout&&\(whiteModel\|\|/);
});
