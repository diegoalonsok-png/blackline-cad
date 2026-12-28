'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),T=require('../convert/plan-trace.js'),A=require('../convert/plan-architecture.js');
require('../cad-dxf-parser.js');
const W=1000,H=800,spans=[[100,100,900,120],[100,120,120,650],[880,120,900,650],[120,630,480,650],[570,630,880,650],[480,120,500,410],[480,500,500,630]];
function fixture(){
 const a=new Uint8Array(W*H*4).fill(255);
 function rect(x0,y0,x1,y1){for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*W+x)*4;a[i]=a[i+1]=a[i+2]=0}}
 for(const s of spans)rect(...s);
 // Furnishing outline and a diagonal: retain as review, never invent blocks.
 for(const s of [[150,160,370,163],[150,247,370,250],[150,163,153,247],[367,163,370,247]])rect(...s);
 for(let i=0;i<25;i++)rect(400+i,300+i,402+i,302+i);
 return a;
}
function hits(r,x,y){return r.wallRects.some(([a,b,c,d])=>a<=x&&x<c&&b<=y&&y<d)}
function check(r,scale=1){
 assert.ok(r.wallRects.length>=5);assert.equal(r.audit.unsupportedPixels,0);assert.ok(r.audit.contacts>=3);assert.equal(r.audit.semanticBlocksApproved,false);
 assert.ok(r.audit.thickness[0]>=.075&&r.audit.thickness[1]<=.42);
 assert.ok(hits(r,200*scale,110*scale));assert.ok(hits(r,490*scale,250*scale));
 assert.ok(!hits(r,525*scale,640*scale),'0.9m exterior gap preserved');assert.ok(!hits(r,490*scale,455*scale),'0.9m interior gap preserved');
 assert.ok(!hits(r,260*scale,161*scale),'thin furniture outline not classified as wall');
 const k=.01/scale,d=CAD2DDxfParser.parse(T.dxf(r.paths,k,H*scale,r.layers));
 assert.equal(d.unitCode,6);assert.ok(d.entities.some(e=>e.layer===A.REVIEW));
 assert.equal(d.entities.filter(e=>e.layer===A.WALL).length,r.wallRects.length);
 assert.ok(d.entities.filter(e=>e.layer===A.WALL).every(e=>e.type==='polyline'&&e.closed&&e.pts.length===4));
}
test('architectural reconstruction fits metric wall strips, contacts and two open gaps; layers editable',()=>{
 const r=A.rebuild(fixture(),W,H,{k:.01,minArea:4,trace:T.trace});check(r);assert.deepEqual(r.audit.thickness,[.2,.2]);assert.equal(r.wallRects.length,7);assert.equal(r.audit.contacts,5);
 const xs=r.wallRects.flatMap(([x0,y0,x1])=>[x0,x1]);assert.equal((Math.max(...xs)-Math.min(...xs))*.01,8);
 // Geometric coverage: exact clean wall source, no overlap; does not promote furniture.
 const union=r.wallRects.reduce((n,[a,b,c,d])=>n+(c-a)*(d-b),0),expected=spans.reduce((n,[a,b,c,d])=>n+(c-a)*(d-b),0);assert.equal(union,expected);
});
test('uneven shadow normalization recovers original wall reconstruction without filling gaps',()=>{
 const flat=fixture(),shade=flat.slice();
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)for(let j=0;j<3;j++){let i=(y*W+x)*4+j;shade[i]=Math.floor(shade[i]*(.48+.52*x/W))}
 const ref=A.rebuild(flat,W,H,{k:.01,minArea:4,trace:T.trace});
 const fixed=A.rebuild(shade,W,H,{k:.01,minArea:4,trace:T.trace});
 check(fixed);assert.deepEqual(fixed.wallRects,ref.wallRects);assert.deepEqual(fixed.paths,ref.paths);
 assert.notDeepEqual(A.rebuild(shade,W,H,{k:.01,minArea:4,trace:T.trace,normalizeLight:false}).wallRects,ref.wallRects);
});
test('noise is filtered, thin furniture remains review, inverted image works',()=>{
 let a=fixture(),u=41;for(let i=0;i<3200;i++){u=(Math.imul(u,1664525)+1013904223)>>>0;const x=u%W;u=(Math.imul(u,1664525)+1013904223)>>>0;const y=u%H;const p=(y*W+x)*4;a[p]=a[p+1]=a[p+2]=0}
 const r=A.rebuild(a,W,H,{k:.01,minArea:4,trace:T.trace});check(r);assert.ok(r.discarded>1000);assert.ok(r.paths.length<100);
 a=fixture();for(let i=0;i<a.length;i+=4)for(let j=0;j<3;j++)a[i+j]=255-a[i+j];
 check(A.rebuild(a,W,H,{k:.01,invert:true,minArea:4,trace:T.trace}));
});
test('poor resolution and thin single line drawing stays review, does not manufacture wall or door',()=>{
 const r=A.rebuild(fixture(),W,H,{k:.15,minArea:1,trace:T.trace});assert.equal(r.wallRects.length,0);assert.equal(r.possible,false);assert.ok(r.layers.every(l=>l!==A.WALL));
 assert.throws(()=>T.dxf([[[0,0],[1,0],[1,1]]],1,10,['BAD']),/settings/);
});

test('thin scanline extensions cannot erase a solid connected wall or fill a true opening',()=>{
 const a=new Uint8Array(W*H*4).fill(255);
 const rect=(x0,y0,x1,y1)=>{for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*W+x)*4;a[i]=a[i+1]=a[i+2]=0}};
 rect(100,100,600,120);rect(100,120,120,550);rect(700,100,900,120);
 for(let y=104;y<120;y+=5)rect(600,y,700,y+1); // thin CAD door/window/dimension lines
 rect(870,250,920,262); // detached short solid item, insufficient evidence as a wall
 rect(220,250,390,251);rect(220,319,390,320);rect(220,250,221,320);rect(389,250,390,320);
 const r=A.rebuild(a,W,H,{k:.01,threshold:160,normalizeLight:true,minArea:4,trace:T.trace});
 let recovered=0;for(let y=100;y<120;y++)for(let x=100;x<600;x++)recovered+=hits(r,x,y);
 assert.equal(recovered,10000,'recover full true band despite inconsistent scanline endpoints');
 assert.equal(r.audit.unsupportedPixels,0,'all recovered solid pixels observed in source');
 assert.ok(r.audit.recoveredBands>0);assert.ok(!hits(r,650,110),'door/window void remains open');
 assert.ok(!hits(r,894,254),'detached short thick object remains review');assert.ok(!hits(r,305,250),'thin furniture remains review');
 assert.equal(r.audit.semanticBlocksApproved,false);
 const parsed=CAD2DDxfParser.parse(T.dxf(r.paths,.01,H,r.layers,{blocks:true,doors:r.doors}),{explodeInserts:true});
 assert.equal(parsed.unitCode,6);assert.equal(parsed.entities.filter(e=>e.layer===A.WALL).length,r.wallRects.length);
});

test('real stock dwelling preserves source-layer walls with drawn window and furniture linework',()=>{
 const {readFileSync}=require('node:fs'),{join}=require('node:path');
 const src=CAD2DDxfParser.parse(readFileSync(join(__dirname,'../styles/example.dxf'),'utf8'),{explodeInserts:true,tagBlocks:true});
 assert.equal(src.unitCode,6);
 const walls=src.entities.filter(e=>e.layer==='MUROS'&&e.type==='hatch'),pts=walls.flatMap(e=>e.pts);
 const k=.01,x0=Math.min(...pts.map(p=>p.x))-.8,y1=Math.max(...pts.map(p=>p.y))+.8;
 const w=Math.ceil((Math.max(...pts.map(p=>p.x))-x0+.8)/k),h=Math.ceil((y1-Math.min(...pts.map(p=>p.y))+.8)/k);
 const rgba=new Uint8Array(w*h*4).fill(255),truth=new Uint8Array(w*h),pred=new Uint8Array(w*h),P=p=>[(p.x-x0)/k,(y1-p.y)/k];
 const mark=(x,y,isWall=false)=>{if(x<0||y<0||x>=w||y>=h)return;const i=y*w+x,p=i*4;rgba[p]=rgba[p+1]=rgba[p+2]=0;if(isWall)truth[i]=1};
 for(const e of walls){
  const p=e.pts.map(P),X=p.map(q=>q[0]),Y=p.map(q=>q[1]);
  // Catalogue wall hatches are axis-aligned physical rectangles.
  for(let y=Math.floor(Math.min(...Y));y<=Math.floor(Math.max(...Y));y++)for(let x=Math.floor(Math.min(...X));x<=Math.floor(Math.max(...X));x++)mark(x,y,true);
 }
 const line=(a,b)=>{const n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])*2));for(let i=0;i<=n;i++){const x=Math.floor(a[0]+(b[0]-a[0])*i/n),y=Math.floor(a[1]+(b[1]-a[1])*i/n);mark(x,y);mark(x+1,y)}};
 for(const e of src.entities){
  if(['MUROS','LOCALES','Defpoints','ROTULO'].includes(e.layer))continue;
  if(e.type==='line')line(P(e.a),P(e.b));else if(e.type==='polyline'){
   const q=e.pts.map(P);for(let i=1;i<q.length;i++)line(q[i-1],q[i]);if(e.closed&&q.length>1)line(q.at(-1),q[0]);
  }else if(e.type==='arc'||e.type==='circle'){
   const a=e.a0??0,b=e.a1??2*Math.PI,s=(b-a+2*Math.PI)%(2*Math.PI)||2*Math.PI,point=t=>P({x:e.c.x+e.r*Math.cos(t),y:e.c.y+e.r*Math.sin(t)});
   for(let i=1;i<=96;i++)line(point(a+s*(i-1)/96),point(a+s*i/96));
  }
 }
 const r=A.rebuild(rgba,w,h,{k,threshold:160,minArea:4,normalizeLight:true,trace:T.trace,recognizeDoors:true});
 for(const [a,b,c,d] of r.wallRects)for(let y=b;y<d;y++)pred.fill(1,y*w+a,y*w+c);
 let tp=0,fp=0,fn=0;for(let i=0;i<truth.length;i++){if(truth[i]&&pred[i])tp++;else if(truth[i])fn++;else if(pred[i])fp++}
 assert.ok(tp/(tp+fp+fn)>=.80&&tp/(tp+fn)>=.85&&tp/(tp+fp)>=.85,'wall overlap, recall and precision meet fixed benchmark criteria');
 assert.ok(r.audit.recoveredBands>0);assert.equal(r.audit.unsupportedPixels,0);assert.equal(r.audit.semanticBlocksApproved,false);
});
