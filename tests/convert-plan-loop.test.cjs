'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),T=require('../convert/plan-trace.js'),A=require('../convert/plan-architecture.js'),F=require('../convert/plan-loop.js');
require('../convert/plan-openings.js');require('../cad-dxf-parser.js');
const W=1000,H=800,k=.01,wall='A-WALL-CANDIDATE',parse=t=>CAD2DDxfParser.parse(t,{explodeInserts:true,tagBlocks:true});
function fixture({shadow=false,noise=false,thin=false}={}){
 const rgba=new Uint8Array(W*H*4).fill(255);const spans=[[100,100,900,120],[100,120,120,650],[880,120,900,650],[120,630,480,650],[570,630,880,650],[480,120,500,410],[480,500,500,630]];
 function rect(a,b,c,d){for(let y=b;y<d;y++)for(let x=a;x<c;x++){const i=(y*W+x)*4;rgba[i]=rgba[i+1]=rgba[i+2]=0}}
 if(!thin)for(const s of spans)rect(...s);
 else for(let i=0;i<30;i++)rect(120+i*20,160+(i%7)*32,126+i*20,168+(i%7)*32);
 for(const s of [[160,170,370,173],[160,247,370,250],[160,173,163,247],[367,173,370,247]])rect(...s);
 if(noise){let seed=41;for(let i=0;i<2200;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;let x=seed%W;seed=(Math.imul(seed,1664525)+1013904223)>>>0;let y=seed%H;rect(x,y,x+1,y+1)}}
 if(shadow)for(let y=0;y<H;y++)for(let x=0;x<W;x++)for(let j=0;j<3;j++){let i=(y*W+x)*4+j;rgba[i]=Math.floor(rgba[i]*(.48+.52*x/W))}
 return rgba;
}
function proposal(rgba,config){
 const r=A.rebuild(rgba,W,H,{k,...config,minArea:4,trace:T.trace,recognizeDoors:true});
 return {...r,text:T.dxf(r.paths,k,H,r.layers,{blocks:true,doors:r.doors})};
}
const normal={threshold:160,normalizeLight:true};
const run=(rgba,base=normal,more={})=>F.run({rgba,w:W,h:H,k,invert:false,base,parse,makeCandidate:c=>proposal(rgba,c),...more});
test('independent original-image audit rejects blocked aperture and invented wall even after DXF serialization',()=>{
 const rgba=fixture(),r=proposal(rgba,normal),ref=F.reference(rgba,W,H,k),before=F.auditDXF(parse(r.text),ref,r.audit,true);
 assert.ok(before.metrics.score>.94);assert.ok(before.metrics.gate);assert.equal(before.metrics.overlaps,0);
 // Replace the two supported lower wall strips by one rectangle bridging the true 0.90 m gap.
 const paths=[],layers=[];for(let i=0;i<r.paths.length;i++){const p=r.paths[i];if(r.layers[i]===wall&&p.every(q=>q[1]>=630))continue;paths.push(p);layers.push(r.layers[i])}
 paths.push([[100,630],[900,630],[900,650],[100,650]]);layers.push(wall);
 const blocked=F.auditDXF(parse(T.dxf(paths,k,H,layers,{blocks:true})),ref,r.audit,true);
 assert.ok(blocked.metrics.bridged>=1);assert.ok(blocked.metrics.score<before.metrics.score-.1);assert.equal(blocked.metrics.gate,false);assert.ok(blocked.difference.some(x=>x===2));
 const extra=[...r.paths,[[620,250],[820,250],[820,270],[620,270]]],altered=F.auditDXF(parse(T.dxf(extra,k,H,[...r.layers,wall],{blocks:true})),ref,r.audit,true);
 assert.ok(altered.metrics.unsupportedWalls>0);assert.ok(altered.metrics.score<before.metrics.score-.08);assert.equal(altered.metrics.gate,false);
 const absent=r.paths.filter((_,i)=>r.layers[i]!==wall),lost=F.auditDXF(parse(T.dxf(absent,k,H,r.layers.filter(l=>l!==wall),{blocks:true})),ref,r.audit,true);
 assert.ok(lost.metrics.structuralRecall<.2);assert.ok(lost.metrics.score<before.metrics.score-.25);assert.equal(lost.metrics.gate,false);assert.ok(lost.difference.some(x=>x===1));
});
test('three passes preserve baseline and source; candidate choice is deterministic with clean input',async()=>{
 const rgba=fixture(),snapshot=rgba.slice(),a=await run(rgba),b=await run(rgba);
 assert.ok(a.passes.length>=3&&a.passes.length<=F.MAX_PASSES);assert.equal(a.best.index,b.best.index);
 assert.deepEqual(a.passes.map(p=>p.metrics),b.passes.map(p=>p.metrics));assert.ok(a.best.metrics.gate);assert.deepEqual(rgba,snapshot);assert.ok(a.choices.some(c=>c.index===1));
});
test('shadowed and noisy source is independently scored; alternative normalization can improve a weak first candidate',async()=>{
 const rgba=fixture({shadow:true,noise:true}),a=await run(rgba,{threshold:160,normalizeLight:false});
 assert.ok(a.passes.length>=3&&a.passes.length<=F.MAX_PASSES);assert.ok(a.best.metrics.structuralRecall>.8);
 assert.ok(a.best.metrics.precision>.85);assert.ok(a.best.index!==1||a.passes[0].metrics?.score>.9);
 assert.ok(a.passes.some(p=>p.config.normalizeLight));assert.ok(a.best.metrics.score>=(a.passes[0].metrics?.score||0)-.001);
});
test('ambiguous source stops without geometry gate; cancellation never loops indefinitely',async()=>{
 const rgba=fixture({thin:true}),a=await run(rgba);
 assert.ok(a.passes.length>=3&&a.passes.length<=F.MAX_PASSES);assert.equal(a.best.metrics.gate,false);
 let cancel=false;const b=await run(fixture(),normal,{cancelled:()=>cancel,onPass:()=>{cancel=true}});
 assert.equal(b.reason,'cancelled');assert.equal(b.passes.length,1);
});
