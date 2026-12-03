'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('cad3d-lab.js','utf8');
function setup(fail=false){
 const disposed=[],original={id:'original'},enhanced={id:'studio'};
 class Vec{set(...v){this.v=v;}}
 class Scene{constructor(){this.children=[]}add(o){this.children.push(o)}}
 class Color{setRGB(...v){this.v=v;return this}}
 class Geometry{dispose(){disposed.push('geometry')}}
 class Material{constructor(o){this.options=o}dispose(){disposed.push('material')}}
 class Mesh{constructor(g,m){this.geometry=g;this.material=m;this.position=new Vec();this.scale=new Vec()}lookAt(){}}
 class Generator{fromScene(rig){assert.equal(rig.children.length,3);assert.ok(rig.children[0].position.v[2]>0);if(fail)throw Error('GPU');return {texture:enhanced,dispose(){disposed.push('environment')}}}dispose(){disposed.push('generator')}}
 const c={T:{Scene,Color,PlaneGeometry:Geometry,MeshBasicMaterial:Material,Mesh,PMREMGenerator:Generator,DoubleSide:2},renderer:{toneMappingExposure:1.12},scene:{environment:original},sunAmbient:{intensity:1.05},sunFill:{intensity:.38},text:()=>{}};
 vm.createContext(c);vm.runInContext(src.slice(src.indexOf('var cad3dPresentationSource='),src.indexOf('function cad3dSketchCapture(){')),c);
 return {c,disposed,original,enhanced};
}
test('studio environment is present only during capture and resources are released',()=>{const {c,disposed,original,enhanced}=setup();assert.equal(c.cad3dWithPresentationLight(()=>{assert.equal(c.scene.environment,enhanced);assert.ok(c.sunAmbient.intensity<1.05);assert.ok(c.renderer.toneMappingExposure<1.12)}),true);assert.equal(c.scene.environment,original);assert.equal(c.sunAmbient.intensity,1.05);assert.equal(c.sunFill.intensity,.38);assert.equal(c.renderer.toneMappingExposure,1.12);assert.equal(disposed.filter(x=>x==='material').length,3);for(const x of ['environment','generator','geometry'])assert.ok(disposed.includes(x));});
test('failure in environment creation or capture restores all original settings',()=>{for(const fail of [true,false]){const {c,disposed,original}=setup(fail);assert.equal(c.cad3dWithPresentationLight(()=>{throw Error('capture')}),false);assert.equal(c.scene.environment,original);assert.equal(c.sunAmbient.intensity,1.05);assert.equal(c.sunFill.intensity,.38);assert.equal(c.renderer.toneMappingExposure,1.12);assert.ok(disposed.includes('geometry'));}});
test('presentation is optional and export uses the presentation capture, not the NPR engine',()=>{assert.match(src,/value=\\?"legacy\\?" selected/);assert.match(src,/value=\\?"presentation\\?"/);const process=src.slice(src.indexOf('function cad3dSketchProcess('));assert.ok(process.indexOf('cad3dPresentationSource||source')<process.indexOf('var directStyle=cad3dDirectMode(panel)'));assert.match(process,/fullResolution===true\?1/);assert.match(src,/!cad3dPresentationMode\(panel\)&&cad3dDirectMode/);});

test('presentation preserves aspect and enforces GPU and pixel budget',()=>{const {c}=setup();for(const [w,h,e,m,expected] of [[1280,720,3840,8192,[3840,2160]],[720,1280,3840,8192,[2160,3840]],[1000,1000,3840,8192,[2880,2880]],[1280,720,3840,2048,[2048,1152]]])assert.deepEqual(Array.from(c.cad3dCaptureSize(w,h,1,m,e)),expected);});
test('exposure presets are temporary and bounded',()=>{const {c}=setup();for(const preset of ['studio','overcast','warm'])assert.equal(c.cad3dWithPresentationLight(()=>assert.ok(Math.abs(c.renderer.toneMappingExposure-1.12*.92*2)<1e-9),{preset,exposure:3}),true);assert.equal(c.renderer.toneMappingExposure,1.12);});
test('failed recapture cannot export a previous image',()=>{const cap=src.slice(src.indexOf('function cad3dSketchCapture(){'),src.indexOf('function cad3dSketchGeometryEdges('));assert.ok(cap.indexOf('cad3dSketchSource=null')<cap.indexOf('renderer.render(scene,camera)'));assert.match(cap,/if\(dl\)dl.disabled=true/);assert.match(cap,/cad3dSketchSource=canvas;if\(dl\)dl.disabled=false/);});
