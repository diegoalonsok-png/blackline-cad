'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const s=fs.readFileSync('cad3d-lab.js','utf8');
function block(a,b){const i=s.indexOf(a),j=s.indexOf(b,i+1);assert(i>=0&&j>i);return s.slice(i,j);}
function setup(){
 const messages=[],c={orbit:{az:0,el:.5,dist:20},target:{x:1,y:2,z:3},viewMode:'perspective',activeView:'perspective',camera:{position:{x:7,y:8,z:9}},text:s=>messages.push(s),cad3dStopContinuous(){},cad3dEndZoom(){},setPlacement(v){c.placing=v;},syncViewControls(){},applyViewCamera(){},cad3dGiroSelect(v){c.nav=v;}};
 vm.createContext(c);vm.runInContext(block('function cad3dCaptureView(){','function cad3dStopContinuous(){'),c);return {c,messages};
}
test('3D angle is spatial, handles opposite and degenerate vectors',()=>{
 const {c}=setup(),p=(x,y,z)=>({x,y,z}),o=p(0,0,0);
 assert.equal(c.cad3dMeasureAngle(p(1,0,0),o,p(0,0,1)),90);
 assert.equal(c.cad3dMeasureAngle(p(1,0,0),o,p(-1,0,0)),180);
 assert.equal(c.cad3dMeasureAngle(o,o,p(0,1,0)),null);
 assert.ok(Math.abs(c.cad3dMeasureAngle(p(1,0,1),o,p(0,0,1))-45)<1e-8);
});
test('position camera, look around and previous view preserve original camera state',()=>{
 const {c}=setup();c.cad3dPositionCamera({x:4,y:5});
 assert.equal(c.viewMode,'walk');assert.deepEqual(c.target,{x:4,y:5,z:1.65});assert.equal(c.nav,'free');
 c.cad3dLookAround();assert.deepEqual(c.target,{x:4,y:5,z:1.65});
 c.cad3dPreviousView();assert.equal(c.viewMode,'perspective');assert.deepEqual(c.target,{x:1,y:2,z:3});assert.equal(c.orbit.dist,20);
});
test('section commands use existing section state and clipping function',()=>{
 let updates=0;const c={cad3dSection:{enabled:false,showPlane:true},cad3dSectionApply(){updates++;},text(){}};
 vm.createContext(c);vm.runInContext(block('function action(a,presetId){','function download(filename,content,type){'),c);
 assert.equal(c.action('sectioncut'),true);assert.equal(c.cad3dSection.enabled,true);
 assert.equal(c.action('sectiondisplay'),true);assert.equal(c.cad3dSection.showPlane,false);
 assert.equal(c.action('sectioncut'),true);assert.equal(c.cad3dSection.enabled,false);assert.equal(updates,3);
});
test('new commands documented once in independent bars and use existing shared dispatch',()=>{
 const ref=fs.readFileSync('bim-command-reference.html','utf8');
 for(const cmd of ['MEASUREANGLE','POSITIONCAMERA','LOOKAROUND','VIEWPREVIOUS','SECTIONCUT','SECTIONDISPLAY'])assert.ok(ref.includes('data-copy="'+cmd+'"'));
 assert.match(s,/cad3dAnglePoints=\[\]/);assert.match(s,/cad3dMeasureAngle\(\.\.\.cad3dAnglePoints\)/);
});
