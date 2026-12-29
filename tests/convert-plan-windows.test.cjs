'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),T=require('../convert/plan-trace.js'),O=require('../convert/plan-openings.js'),A=require('../convert/plan-architecture.js'),F=require('../convert/plan-loop.js');
require('../cad-dxf-parser.js');
function fixture({axis=0,kind='window',k=.01,weak=false}={}){
 const w=800,h=700,mask=new Uint8Array(w*h),wall=new Uint8Array(w*h),wm=new Uint8Array(w*h),rects=[],swap=p=>axis?[p[1],p[0]]:p,at=(u,v)=>{const [x,y]=swap([u,v]);return y*w+x};
 function rect(a,b,c,d,physical=false){for(let y=b;y<d;y++)for(let x=a;x<c;x++){let i=at(x,y);mask[i]=wm[i]=1;if(physical)wall[i]=1}if(physical)rects.push(axis?[b,a,d,c]:[a,b,c,d])}
 rect(60,250,280,280,true);if(kind!=='detached')rect(480,250,650,280,true);
 if(kind==='blocked')rect(355,250,370,280,true);
 const rails=kind==='single'?[265]:kind==='plain'?[250,279]:kind==='double'?[263,267]:kind==='unstable'?[250,263,267,279]:[250,263,267,279];
 for(const y of rails)for(let x=280;x<480;x++)if(kind!=='unstable'||x<310||x>450){const i=at(x,y);wm[i]=1;if(!weak||y!==250)mask[i]=1}
 if(kind==='filled')rect(280,250,480,280);
 const doors=kind==='door-conflict'?[{center:swap([280,265]),closed:swap([480,265]),open:swap([280,65]),radius:200,pixels:[]}]:[];
 return {w,h,k,mask,wall,rects,wm,doors};
}
test('evidenced parallel glazing rails at aligned jambs are editable; vertical and weak first face work',()=>{
 for(const q of [{},{axis:1},{weak:true}]){
  const f=fixture(q),r=O.detectWindows(f.mask,f.wall,f.w,f.h,f.k,f.rects,f.doors,f.wm);
  assert.equal(r.length,1,JSON.stringify(q));assert.equal(r[0].rails.length,4);assert.equal(r[0].width,200);
  assert.ok(r[0].pixels.every(p=>f.mask[p]&&!f.wall[p]));
 }
});
test('no semantic window for plain wall edges, one line, two unattached rails, truncated marks, blocked gap, or unresolved scale',()=>{
 for(const kind of ['single','plain','double','unstable','blocked','detached','filled','door-conflict']){
  const f=fixture({kind});assert.equal(O.detectWindows(f.mask,f.wall,f.w,f.h,f.k,f.rects,f.doors,f.wm).length,0,kind)
 }
 const f=fixture({k:.03});assert.equal(O.detectWindows(f.mask,f.wall,f.w,f.h,f.k,f.rects).length,0)
});
test('window pass preserves exact wall and door geometry, claims only source ink, and re-read DXF audit supports lines and blocks',()=>{
 const w=1000,h=650,k=.01,a=new Uint8Array(w*h*4).fill(255);function ink(x,y){const j=(y*w+x)*4;a[j]=a[j+1]=a[j+2]=0}function rect(x0,y0,x1,y1){for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)ink(x,y)}
 for(const r of [[80,100,900,130],[80,130,110,580],[870,130,900,580],[80,550,300,580],[500,550,900,580]])rect(...r);for(const y of [550,563,567,579])for(let x=300;x<500;x++)ink(x,y);
 // Another uncertain symbol away from the opening must remain review.
 rect(140,220,200,222);rect(140,280,200,282);rect(140,222,142,280);rect(198,222,200,280);
 const run=recognizeWindows=>A.rebuild(a,w,h,{k,trace:T.trace,minArea:2,recognizeDoors:true,recognizeWindows});
 const off=run(false),on=run(true);assert.deepEqual(on.wallRects,off.wallRects);assert.deepEqual(on.doors,off.doors);assert.equal(on.windows.length,1);assert.equal(off.windows.length,0);assert.equal(on.audit.unsupportedPixels,0);assert.equal(off.audit.residualInkPixels-on.audit.residualInkPixels,on.audit.windowInkPixels);assert.ok(on.audit.residualInkPixels>0);
 for(const blocks of [true,false]){
  const d=T.dxf(on.paths,k,h,on.layers,{blocks,doors:on.doors,windows:on.windows}),raw=CAD2DDxfParser.parse(d),flat=CAD2DDxfParser.parse(d,{explodeInserts:true,tagBlocks:true});
  assert.equal(raw.unitCode,6);assert.equal(raw.entities.filter(e=>e.type==='blockRef'&&e.layer===O.WINDOW).length,blocks?1:0);
  assert.equal(flat.entities.filter(e=>e.layer===O.WINDOW&&e.type==='line').length,4);assert.equal(raw.layers.find(l=>l.name===O.WINDOW).width,.18);
  const m=F.auditDXF(flat,F.reference(a,w,h,k),on.audit).metrics;assert.equal(m.windowLines,4);assert.equal(m.unsupportedWindows,0);assert.equal(m.unknown,0);assert.ok(m.windowPrecision>.99);
 }
});
