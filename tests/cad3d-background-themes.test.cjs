'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('cad3d-lab.js','utf8');
const match=src.match(/var CAD3D_ENV_THEMES=(\{[\s\S]*?\n\});/);
assert(match,'theme palette must be declared');
const themes=vm.runInNewContext('('+match[1]+')');
test('medium neutral gray is the default and six named palettes are available',()=>{
 assert.deepEqual(Object.keys(themes).sort(),['gray-dark','gray-light','gray-medium','revit','sketchup','white'].sort());
 assert.equal(themes['gray-medium'].sky,'#444444');assert.equal(themes['gray-medium'].ground,'#5a5a5a');
 for(const key of ['sky','ground','grid','axis'])assert.match(themes['gray-medium'][key],/^#[0-9a-f]{6}$/i);
 assert.match(src,/var MODEL_BACKGROUND='#444444', MODEL_GRID='#777777', MODEL_GROUND='#5a5a5a'/);
});
test('theme picker is visible beside quick views and includes neutral, SketchUp and Revit choices',()=>{
 assert.match(src,/class="cad3dQuickViews"[^\n]*aria-label="Vistas, brújula BIM y tema del visor"/);
 for(const value of ['gray-medium','gray-dark','gray-light','white','sketchup','revit','custom'])assert(src.includes('<option value="'+value+'"'));
 assert.match(src,/data-environment-theme aria-label="Tema de fondo del visor 3D"/);
});
test('saved user theme persists and legacy preferences migrate to neutral medium gray',()=>{
 const a=src.indexOf('function read3DEnvironment()'),b=src.indexOf('function save3DEnvironment()',a);
 assert(a>=0&&b>a);
 const ctx={MODEL_BACKGROUND:'#444444',MODEL_GROUND:'#5a5a5a',CAD3D_ENV_THEMES:themes,localStorage:{value:null,getItem(){return this.value}}};
 vm.createContext(ctx);vm.runInContext(src.slice(a,b)+';this.read=read3DEnvironment;',ctx);
 assert.equal(ctx.read().theme,'gray-medium');
 ctx.localStorage.value=JSON.stringify({sky:'#fff000',ground:'#fff000',customSky:true,customGround:true});
 const migrated=ctx.read();assert.equal(migrated.theme,'gray-medium');assert.equal(migrated.customSky,false);assert.equal(migrated.sky,'#444444');
 ctx.localStorage.value=JSON.stringify({theme:'sketchup',sky:'#dce8ef',ground:'#c8cbc8'});
 assert.equal(ctx.read().theme,'sketchup');
 ctx.localStorage.value=JSON.stringify({theme:'custom',sky:'#123456',ground:'#654321',customSky:true,customGround:true});
 assert.equal(ctx.read().theme,'custom');assert.equal(ctx.read().sky,'#123456');
});
test('ground color is not washed out by lighting and shadows remain a separate layer',()=>{
 assert.match(src,/new T\.MeshStandardMaterial\(\{color:MODEL_GROUND,roughness:\.98,metalness:0,side:T\.DoubleSide\}\)/);
 assert.match(src,/sunGround\.material\.color\.set\(groundAlbedo\)/);
 assert.match(src,/groundValue>>shift/);
 assert.match(src,/sunGround\.receiveShadow=sunSettings\.enabled&&sunSettings\.onGround/);
 assert.match(src,/function cad3dGroundMaterialColor\(\)/);
});
test('grid and compatibility renderer react to the chosen theme',()=>{
 assert.match(src,/gridHelper\.material\[0\]\.color\.set\(cad3dGridAxisColor\(\)\)/);
 assert.match(src,/gridHelper\.material\[1\]\.color\.set\(cad3dGridColor\(\)\)/);
 assert.match(src,/ctx\.strokeStyle=cad3dGridColor\(\)/);
 assert.match(src,/bg\.addColorStop\(1,cad3dGroundColor\(\)\)/);
 assert.match(src,/localStorage\.setItem\('blackline-cad3d-environment-v1'/);
 assert.doesNotThrow(()=>new vm.Script(src));
});
