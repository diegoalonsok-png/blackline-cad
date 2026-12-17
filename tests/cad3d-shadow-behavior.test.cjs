const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('cad3d-lab.js','utf8');
function extract(start,end){
 const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
 assert(a>=0&&b>a,`Missing function boundaries: ${start}`);
 return source.slice(a,b);
}
function fakeLight(){
 const camera={left:0,right:0,top:0,bottom:0,near:0,far:0,updateProjectionMatrix(){this.updated=true;}};
 return {updateMatrixWorld(){},position:{set(...v){this.xyz=v;}},target:{position:{set(...v){this.xyz=v;}},updateMatrixWorld(){this.updated=true;}},shadow:{mapSize:{set(...v){this.xy=v;}},camera},castShadow:false,intensity:0};
}
function setup(){
 const meshes=[{isMesh:true,castShadow:true,receiveShadow:true},{isMesh:true,castShadow:true,receiveShadow:true}];
 const sunLight=fakeLight(), sunGround={visible:false,receiveShadow:true},sunAmbient={intensity:1.3},sunFill={intensity:.7};
 const sunSettings={enabled:true,azimuth:135,elevation:45,onGround:true,onFaces:true};
 const modelRoot={traverse(fn){meshes.forEach(fn);}};
 const renderer={shadowMap:{enabled:true,needsUpdate:false}};
 const scene={add(obj){this.lastAdded=obj;}};
 const root={querySelectorAll(){return [];},querySelector(selector){
  return {checked:false,value:0,textContent:'',setAttribute(){}};
 }};
 const ctx={cad3dHeavyViewport:false,root,sunSettings,sunGround,sunAmbient,sunFill,modelRoot,sunLight,renderer,scene,T:{Color:class{constructor(c){this.c=c}}},renderStyle:'shaded-edges',
  records:[{id:1,type:'box',x:1,y:2,z:0,w:2,d:2,h:2}],
  visibleRecord:()=>true,Math,Number,Infinity,environmentSettings:{showGround:true,clouds:'none',sky:'#8fb7d9',ground:'#7f8a6f',customSky:false,customGround:false},cloudTexture:null,cloudTextureKey:''};
 // Sólo las funciones que se prueban (el tramo intermedio del módulo creció con escaleras, cielo, etc.).
 const fn=name=>{const a=source.indexOf('\nfunction '+name+'(');assert(a>=0,'Missing '+name);const b=source.indexOf('\nfunction ',a+1);return source.slice(a,b)};
 Object.assign(ctx,{finite:(v,d)=>Number.isFinite(Number(v))?Number(v):d,cad3dStairRadial:()=>false,cad3dStairLayout:()=>'straight',underlay:null,
  cad3dSkyColor:()=>'#8fb7d9',cad3dGroundColor:()=>'#7f8a6f',cad3dMakeClouds:()=>null,fallbackCanvas:null,fallbackDraw(){},cad3dSyncCompactBars(){}});
 sunGround.material={color:{set(){}}};
 vm.runInNewContext(fn('cad3dBounds')+fn('apply3DEnvironment')+fn('applySunSettings'),ctx);
 return {ctx,meshes,sunLight,sunGround,renderer,sunSettings};
}
test('Sun actually enables real casting light, face receiving, and ground receiving',()=>{
 const {ctx,meshes,sunLight,sunGround,renderer}=setup();
 ctx.applySunSettings();
 assert.equal(sunLight.castShadow,true);
 assert.equal(sunGround.visible,true);
 assert.equal(sunGround.receiveShadow,true);
 assert(meshes.every(m=>m.castShadow&&m.receiveShadow));
 assert.deepEqual(Array.from(sunLight.shadow.mapSize.xy),[2048,2048]);
 assert(sunLight.shadow.camera.updated);
 assert(sunLight.target.updated);
 assert(renderer.shadowMap.needsUpdate);
 assert(Number.isFinite(sunLight.position.xyz[2]));
 assert(sunLight.position.xyz[2]>0);
});
test('Adaptive shadow resolution respects GPU limits and heavy scenes',()=>{
 const {ctx,renderer,sunLight}=setup();
 renderer.capabilities={maxTextureSize:8192};ctx.applySunSettings();
 // Interactive viewport stays light; the final render raises shadow detail.
 assert.deepEqual(Array.from(sunLight.shadow.mapSize.xy),[2048,2048]);
 ctx.cad3dShadowHQ=true;ctx.applySunSettings();
 assert.deepEqual(Array.from(sunLight.shadow.mapSize.xy),[4096,4096]);
 ctx.cad3dHeavyViewport=true;ctx.applySunSettings();
 assert.deepEqual(Array.from(sunLight.shadow.mapSize.xy),[2048,2048]);
 renderer.capabilities.maxTextureSize=1024;ctx.applySunSettings();
 assert.deepEqual(Array.from(sunLight.shadow.mapSize.xy),[1024,1024]);
});
test('Ground and face shadow settings are independent',()=>{
 const {ctx,meshes,sunLight,sunGround,sunSettings}=setup();
 sunSettings.onGround=false;sunSettings.onFaces=true;ctx.applySunSettings();
 // El piso es parte del entorno (showGround); el sol sólo decide si recibe sombra.
 assert.equal(sunGround.receiveShadow,false);assert(meshes.every(m=>m.receiveShadow));assert(sunLight.castShadow);
 sunSettings.onGround=true;sunSettings.onFaces=false;ctx.applySunSettings();
 assert.equal(sunGround.receiveShadow,true);assert(meshes.every(m=>!m.receiveShadow));assert(sunLight.castShadow);
});
test('Disabling Sun disables casting and receivers without deleting objects',()=>{
 const {ctx,meshes,sunLight,sunGround,sunSettings}=setup();
 sunSettings.enabled=false;ctx.applySunSettings();
 assert.equal(sunLight.castShadow,false);assert.equal(sunGround.receiveShadow,false);
 assert(meshes.every(m=>m.castShadow&&!m.receiveShadow));
 assert.equal(ctx.records.length,1);
});
test('Every CAD3D mesh is configured to cast a shadow',()=>{
 const code=extract('function addMesh(','/* Partition the wall elevation');
 const objects=[];
 const ctx={T:{MeshStandardMaterial:class{constructor(p){this.options=p}},Mesh:class{constructor(geometry,mat){this.geometry=geometry;this.material=mat;this.userData={};this.position={set(){}};objects.push(this);}},DoubleSide:2},sunSettings:{onFaces:true}};
 vm.runInNewContext(code,ctx);
 const parent={add(obj){this.object=obj;}};
 ctx.addMesh({isGeometry:true},0xffffff,4,parent);
 assert.equal(parent.object.castShadow,true);
 assert.equal(parent.object.receiveShadow,true);
});

test('Solar contrast, tight projection, and long shadows are preserved at different elevations',()=>{
 const {ctx,sunLight,sunSettings}=setup();
 ctx.applySunSettings();
 assert.equal(sunLight.intensity,2.6);
 assert.equal(ctx.sunAmbient.intensity,.52);
 assert.equal(ctx.sunFill.intensity,.12);
 assert.ok(sunLight.shadow.camera.right<7);
 const far45=sunLight.shadow.camera.far;
 sunSettings.elevation=5;ctx.applySunSettings();
 assert.ok(sunLight.shadow.camera.far>far45);
 assert.ok(sunLight.shadow.camera.near>0);
 assert.ok(sunLight.shadow.normalBias<=.025);
 sunSettings.enabled=false;ctx.applySunSettings();
 assert.equal(ctx.sunAmbient.intensity,.82);
 // With cast sunlight off the viewport switches to a brighter neutral studio fill.
 assert.equal(ctx.sunFill.intensity,1.05);
});
