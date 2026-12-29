'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
test('native diagonal section is a true metric intersection through asymmetric walls and an opening, not an axis projection',async()=>{
 const {build}=await import('../axo/model.mjs'),{cutPath,pathIntersections,pathProfileSVG,pathPlanSVG}=await import('../axo/section-path.mjs');
 const B={min:[-4,-4,0],max:[4,4,3]},m=build({type:'blank',ground:'none',extra:[{o:'wall',x:0,y:0,p:{w:7,t:.2,h:3}},{o:'window',x:0,y:0,p:{w:1.5,h:1.2,sill:.9}},{o:'column',x:2.2,y:2.2,p:{w:.35,d:.4,h:3}},{o:'column',x:2.2,y:-2.2,p:{w:.35,d:.4,h:2.8}}]});
 const before=JSON.stringify(m.spec),p=cutPath(B,'diagonal',{angle:45,shift:50}),g=pathIntersections(m,p,B);
 assert.ok(Math.abs(p.max-p.min-8*Math.SQRT2)<1e-8);assert.equal(p.segments.length,1);assert.equal(p.seams.length,0);
 assert.ok(g.groups.some(q=>q.kind==='window'),'the window itself is intersected');
 assert.ok(g.groups.some(q=>q.source===3));assert.ok(!g.groups.some(q=>q.source===4),'asymmetric non-intersecting column omitted');
 for(const q of g.groups.filter(q=>q.kind==='wall'))for(const l of q.polys){const lo=Math.min(...l.map(v=>v[1])),hi=Math.max(...l.map(v=>v[1]));assert.ok(hi<=.901||lo>=2.099,'wall must not fill the opening');}
 const other=pathIntersections(m,cutPath(B,'diagonal',{angle:135,shift:50}),B);
 assert.ok(other.groups.some(q=>q.source===4));assert.ok(!other.groups.some(q=>q.source===3));
 const t=(e,s)=>s,svg=pathProfileSVG(g,{id:'diag',u:20,t}),plan=pathPlanSVG(p,q=>q,t);
 assert.match(svg,/data-path-profile="diagonal"/);assert.match(svg,/data-path-part="window"/);assert.match(svg,/patternUnits="userSpaceOnUse"/);assert.doesNotMatch(svg,/NaN|Infinity/);assert.match(plan,/data-path-plan-segment="0"/);
 assert.equal(JSON.stringify(m.spec),before);
});
test('offset section uses three mutually exclusive projected segments, respects roof and never counts off-strip geometry',async()=>{
 const {build}=await import('../axo/model.mjs'),{cutPath,pathIntersections,pathProfileSVG,pathPlanSVG,normalisePath}=await import('../axo/section-path.mjs');
 const B={min:[-5,-4,0],max:[5,4,3.4]},w=(x,y,h)=>({o:'wall',x,y,r:90,p:{w:1.4,t:.2,h}}),m=build({type:'blank',ground:'none',extra:[w(-3,-2,2.3),w(0,2,2.7),w(3,0,3),w(0,-2,1.5),{o:'slab',x:0,y:0,z:3.05,p:{w:10,d:8,h:.2}}]});
 const p=cutPath(B,'offset',{angle:0,first:25,middle:75,last:50,break1:30,break2:70}),g=pathIntersections(m,p,B);
 assert.equal(p.max-p.min,10);assert.equal(p.segments.length,3);assert.equal(p.seams.length,2);assert.ok(p.segments.every(q=>q.hi>q.lo));assert.equal(p.segments[0].hi,p.segments[1].lo);assert.equal(p.segments[1].hi,p.segments[2].lo);
 for(const [source,index] of [[1,0],[2,1],[3,2]]){const q=g.groups.filter(q=>q.source===source);assert.ok(q.length);assert.ok(q.every(q=>q.segment===index));}
 assert.ok(!g.groups.some(q=>q.source===4),'crossing the infinite plane outside its active strip is excluded');
 assert.equal(new Set(g.groups.filter(q=>q.source===5).map(q=>q.segment)).size,3);
 const t=(e,s)=>s,svg=pathProfileSVG(g,{id:'s',u:20,t}),plan=pathPlanSVG(p,q=>q,t);assert.equal((svg.match(/data-path-segment=/g)||[]).length,3);assert.equal((svg.match(/data-path-seam=/g)||[]).length,2);assert.equal((svg.match(/<clipPath/g)||[]).length,3);assert.equal((plan.match(/data-path-plan-jog=/g)||[]).length,2);assert.doesNotMatch(svg,/NaN|Infinity/);
 const changed=pathIntersections(m,cutPath(B,'offset',{...p.state,middle:25}),B);assert.ok(changed.groups.some(q=>q.source===4&&q.segment===1));assert.ok(!changed.groups.some(q=>q.source===2));
 assert.ok(normalisePath('offset',{break1:99,break2:5}).break2>normalisePath('offset',{break1:99,break2:5}).break1);
 const turn=cutPath(B,'offset',{...p.state,angle:90});assert.ok(Math.abs(turn.max-turn.min-8)<1e-8);assert.ok(Math.abs(turn.n[0]+1)<1e-8);
});
