const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const src=fs.readFileSync('cad3d-lab.js','utf8');
const start=src.indexOf('function assistedPoint(p,view){');
const end=src.indexOf('function updatePlacementGuide(e){',start);
assert(start>=0&&end>start);
function setup(){
 const ctx={Math,Number,placing:'line',draftModes:{ortho:false,osnap:false,snap:false,polar:false},worldPerPixel:()=>.01,cad3dDraftProfile:[],firstPoint:{x:0,y:0},cad3dOneShotSnap:null,underlay:null,records:[],visibleRecord:()=>true,cad3dSnapSpacing:.5,cad3dPolarIncrement:90};
 vm.runInNewContext(src.slice(start,end),ctx);return ctx;
}
test('F9 planar snap rounds coordinates independently of visible grid',()=>{const c=setup();c.draftModes.snap=true;const p=c.assistedPoint({x:1.22,y:-.78},{});assert.equal(p.x,1);assert.equal(p.y,-1);});
test('F10 polar tracking projects a near-axis point without quantizing length',()=>{const c=setup();c.draftModes.polar=true;const p=c.assistedPoint({x:2.17,y:.04},{});assert.equal(p.x,2.17);assert.equal(p.y,0);});
test('Object snap takes priority over planar snap',()=>{const c=setup();c.draftModes.snap=true;c.draftModes.osnap=true;c.underlay={segments:[[1.23,1.23,4,4]]};const p=c.assistedPoint({x:1.24,y:1.24},{});assert.equal(p.x,1.23);assert.equal(p.y,1.23);assert.equal(p.snapped,true);});
