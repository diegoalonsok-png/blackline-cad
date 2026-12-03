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
