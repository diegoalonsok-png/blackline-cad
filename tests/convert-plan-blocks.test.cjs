'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),T=require('../convert/plan-trace.js'),O=require('../convert/plan-openings.js'),A=require('../convert/plan-architecture.js');
require('../cad-dxf-parser.js');
const W=1000,H=800;
function fixture(kind='door',variant=0){
 const a=new Uint8Array(W*H*4).fill(255);
 function ink(x,y){if(x<0||y<0||x>=W||y>=H)return;const p=(y*W+x)*4;a[p]=a[p+1]=a[p+2]=0}
 function rect(x0,y0,x1,y1){for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)ink(x,y)}
 const spans=variant===0?[[100,100,900,120],[100,120,120,650],[880,120,900,650],[120,630,480,650],[570,630,880,650],[340,120,360,410],[340,500,360,630]]:
 variant===1?[[100,100,900,120],[100,120,120,650],[880,120,900,400],[600,380,880,400],[580,400,600,650],[120,630,480,650],[570,630,580,650]]:
 [[100,100,800,115],[100,115,115,700],[785,115,800,700],[115,685,785,700],[115,350,480,370],[570,350,785,370]];
 for(const s of spans)rect(...s);
 rect(170,185,350,188);rect(170,247,350,250);rect(170,188,173,247);rect(347,188,350,247);
 const cy=variant===2?350:630,cx=480,r=90;
 if(kind==='door'||kind==='arc'||kind==='attached'){
  for(let x=cx;x<cx+r+1;x++)for(let y=cy-r-1;y<=cy;y++)if(Math.abs(Math.hypot(x+.5-cx,y+.5-cy)-r)<.8)ink(x,y);
 }
 if(kind==='door'||kind==='leaf'||kind==='attached')rect(cx,cy-r,cx+1,cy);
 if(kind==='attached')rect(cx-25,cy-r-5,cx+1,cy-r+1);
 return a;
}
function run(a,recognizeDoors=true){return A.rebuild(a,W,H,{k:.01,trace:T.trace,minArea:4,recognizeDoors})}
function exportIt(r,blocks=true){return T.dxf(r.paths,.01,H,r.layers,{blocks,doors:r.doors})}
test('block references retain measured walls and exactly one evidenced 90-degree opening',()=>{
 const r=run(fixture());assert.equal(r.doors.length,1);assert.equal(r.doors[0].radius,90);assert.equal(r.audit.unsupportedPixels,0);
 const plain=CAD2DDxfParser.parse(exportIt(r)),flat=CAD2DDxfParser.parse(exportIt(r),{explodeInserts:true,tagBlocks:true});
 assert.equal(plain.unitCode,6);assert.equal(plain.entities.filter(e=>e.type==='blockRef'&&e.layer===A.WALL).length,r.wallRects.length);
 const door=plain.entities.filter(e=>e.type==='blockRef'&&e.layer===O.DOOR);assert.equal(door.length,1);assert.equal(plain.blocks[door[0].blockName].entities.length,2);
 const flatDoor=flat.entities.filter(e=>e.layer===O.DOOR);assert.equal(flatDoor.length,2);assert.equal(flatDoor.find(e=>e.type==='arc').r,.9);
 assert.ok(flat.entities.some(e=>e.layer===A.REVIEW));assert.ok(flat.entities.filter(e=>e.layer===A.WALL).every(e=>e.closed&&e.pts.length===4));
 const lw=plain.layers.find(l=>l.name===A.WALL);assert.equal(lw.width,.35);
 const alt=CAD2DDxfParser.parse(exportIt(r,false));assert.ok(!alt.entities.some(e=>e.type==='blockRef'));assert.equal(alt.entities.filter(e=>e.layer===A.WALL).length,r.wallRects.length);
 assert.deepEqual(alt.entities.filter(e=>e.layer===O.DOOR).map(e=>e.type),['line','arc']);
});
test('missing evidence, ambiguous connected symbols and disabled recognition remain review',()=>{
 for(const kind of ['arc','leaf','attached','none']){const r=run(fixture(kind));assert.equal(r.doors.length,0,kind);assert.ok(r.layers.includes(A.REVIEW))}
 assert.equal(run(fixture(),false).doors.length,0);
});
test('distinct floor footprints: L court and apartment preserve editable geometry, uncertain traces',()=>{
 for(let i=0;i<3;i++){
  const r=run(fixture('door',i)),d=CAD2DDxfParser.parse(exportIt(r));
  assert.equal(d.unitCode,6);assert.ok(d.entities.filter(e=>e.type==='blockRef'&&e.layer===A.WALL).length>=4);assert.ok(d.entities.some(e=>e.layer===A.REVIEW));
  assert.equal(r.audit.unsupportedPixels,0);assert.equal(r.doors.length,i===1?0:1);
 }
});
test('paired wall outlines with both caps and perpendicular contact; detached thin rectangles remain review',()=>{
 const w=1000,h=800,a=new Uint8Array(w*h*4).fill(255);
 const rect=(x0,y0,x1,y1)=>{for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*w+x)*4;a[i]=a[i+1]=a[i+2]=0}};
 const outlined=(x0,y0,x1,y1)=>{rect(x0,y0,x1,y0+2);rect(x0,y1-2,x1,y1);rect(x0,y0+2,x0+2,y1-2);rect(x1-2,y0+2,x1,y1-2)};
 outlined(100,100,900,120);outlined(100,120,120,650);outlined(200,400,700,420);
 const r=A.rebuild(a,w,h,{k:.01,minArea:4,trace:T.trace,recognizeDoors:true});
 const hit=(x,y)=>r.wallRects.some(([a,b,c,d])=>x>=a&&x<c&&y>=b&&y<d);
 assert.ok(hit(500,110));assert.ok(hit(110,300));assert.ok(!hit(400,410));assert.equal(r.audit.outlineBands,2);assert.ok(r.audit.outlinedArea>0);assert.ok(r.layers.includes(A.REVIEW));assert.equal(r.doors.length,0);
});
