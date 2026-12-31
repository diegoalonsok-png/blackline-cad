'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const R=[[0,0],[8,0],[8,6],[0,6]],P=[[0,0],[8,0],[9,4],[5,7],[0,5]],eq=(a,b,tol=1e-6)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<tol,a+' != '+b);
const modules=Promise.all([import('../axo/model.mjs'),import('../axo/structural-metrics.mjs'),import('../axo/structural-metrics-ui.mjs'),import('../axo/roof-geometry.mjs'),import('../axo/colors.mjs')]);
const spec=extra=>({type:'blank',ground:'none',extra}),roof=(mode='gable',pts=R,opts={})=>({o:'roofskin',pts,z:3,mt:'rooftile',p:{mode,pitch:40,direction:90,eave:0,thick:.18},...opts}),slab=(x=0,z=3,p={})=>({o:'slab',x,z,p:{w:8,d:6,h:.2,...p}});
test('slab/roof takeoff: measured five roof profiles on rectangle and irregular pentagon, per-face area & volume',async()=>{const [{build,faces},{structuralMetrics},,,]=await modules;
 for(const pts of [R,P])for(const mode of ['shed','gable','hip','butterfly','mansard']){const m=build(spec([roof(mode,pts,{r:31,x:20,y:-7})])),q=structuralMetrics(m,faces),r=q.rows[0],A=Math.abs(pts.reduce((s,p,i)=>s+p[0]*pts[(i+1)%pts.length][1]-p[1]*pts[(i+1)%pts.length][0],0))/2;
  eq(r.projected,A);eq(r.volume,A*.18);eq(r.thickness,.18);assert.equal(r.material,'rooftile');assert.equal(r.source,'piece-parameters');assert.equal(r.facets.length,mode==='shed'?1:mode==='gable'||mode==='butterfly'?2:mode==='hip'?pts.length:pts.length*2);
  for(const f of r.facets){assert.ok(Math.abs(f.slope-40)<1e-6||mode==='mansard'&&Math.abs(f.slope-11.2)<1e-6);eq(f.surface,f.projected*Math.hypot(1,f.slope/100))}eq(r.facets.reduce((a,b)=>a+b.projected,0),A);eq(r.facets.reduce((a,b)=>a+b.surface,0),r.surface);if(mode!=='mansard')eq(r.surface,A*Math.hypot(1,.4));
 }
});
test('slab overlaps are unioned exactly (duplicates and separated levels); raised inclined prism uses geometric overlap volume',async()=>{const [{build,faces},{structuralMetrics}]=await modules,run=extra=>structuralMetrics(build(spec(extra)),faces);
 const q=run([slab(),slab(4),slab(),slab(0,6)]);assert.equal(q.duplicates,1);assert.equal(q.rows.length,2);eq(q.totals.slab.projected,120);eq(q.totals.slab.surface,120);eq(q.totals.slab.volume,24);
 const r=run([{...slab(0,3,{w:4,d:4}),p:{w:4,d:4,h:.2}},{o:'slab',x:0,z:3,p:{w:4,d:4,h:.2,drainageUse:'outdoor',fallDirection:'x+'}}]);eq(r.totals.slab.projected,16);eq(r.totals.slab.surface,16);eq(r.totals.slab.volume,16*.2+16*.02);assert.equal(r.rows[0].ambiguous,true,'overlapping inclined geometry counted once at upper envelope');
 const S=run([{...slab(),r:31},{...slab(),r:31}]);eq(S.totals.slab.volume,9.6);assert.equal(S.duplicates,1);
});
test('closed-shell requirement, unknown material, tilt/unsupported and flat-roof accessories; CSV includes numeric values',async()=>{const [{build,faces},{structuralMetrics},{metricsCSV},,C]=await modules;
 const m=build(spec([roof()])),p=m.parts.find(p=>p.k==='roof');const q=structuralMetrics({...m,parts:[{...p,polys:p.polys.slice(0,-1)}]},faces);assert.equal(q.rows[0].volume,null);assert.equal(q.totals.roof.volume,null);
 const unsupported=structuralMetrics(build(spec([{...slab(),rx:15}])),faces);assert.equal(unsupported.totals.slab.partial,true);assert.equal(unsupported.totals.slab.projected,null);
 const F=structuralMetrics(build(spec([{o:'flatroof',z:3,p:{w:8,d:6,h:.2,b:.4,v:true}}])),faces);eq(F.totals.roof.projected,48);eq(F.totals.roof.volume,9.6);assert.equal(F.rows[0].material,null);
 const a=metricsCSV(F,(en,es)=>es,C.MATS);assert.match(a,/Proyección m²/);assert.match(a,/"48";"48";"9\.6";"0\.2"/);assert.match(a,/No indicado/);assert.ok(!a.includes('NaN'));
 const conflict=structuralMetrics(build(spec([slab(),{o:'flatroof',z:3,p:{w:8,d:6,h:.2,b:0}}])),faces);eq(conflict.crossOverlap,9.6);
});
test('real stock Casa Gabriela DXF: stair opening subtracts exactly 6.2015 m² and no terrace overlap is counted twice',async()=>{const [{build,faces},{structuralMetrics}]=await modules;globalThis.window=globalThis;require('../cad-dxf-parser.js');const {planOf,piecesOf}=await import('../axo/plan.mjs'),{revised}=await import('../axo/revision.mjs'),C=await import('../axo/cubierta.mjs');
 const p=planOf(CAD2DDxfParser.parse(fs.readFileSync(require.resolve('../assets/ambientes/v1/amb-casa-2p-01.dxf'),'latin1'),{explodeInserts:true,tagBlocks:true})),R=revised(p),E=piecesOf(R,2.7,{roof:true}),extra=[...E,...C.roofFor(build(spec(E)).parts)],m=build(spec(extra)),without=build(spec(extra.filter(e=>!['stair','ustair'].includes(e.o)))),D=structuralMetrics(m,faces),N=structuralMetrics(without,faces);
 eq(m.stairOpeningReport.areaRemoved,6.2015,1e-5);eq(N.totals.slab.projected-D.totals.slab.projected,m.stairOpeningReport.areaRemoved);eq(N.totals.slab.volume-D.totals.slab.volume,m.stairOpeningReport.areaRemoved*.2);assert.ok(D.totals.slab.volume>0&&!D.rows.find(q=>q.kind==='slab').ambiguous,'slabs meet without overlapping');assert.ok(D.totals.roof.projected>0);/* Losa hasta la cara de afuera del muro más 5 cm, sin superposiciones (31 dic 2026); antes quedaba corta. */eq(D.totals.slab.projected,137.84099999999998,1e-5);
});

test('integrated concave L/T equal-slope roofs retain complete geometric takeoff',async()=>{const [{build,faces},{structuralMetrics},,G]=await modules;
 const L=[[0,0],[8,0],[8,3],[3,3],[3,6],[0,6]],T=[[0,0],[8,0],[8,3],[5,3],[5,7],[3,7],[3,3],[0,3]];for(const pts of [L,T]){const per=pts.reduce((s,p,i)=>s+Math.hypot(...p.map((v,j)=>v-pts[(i+1)%pts.length][j])),0),A=G.area2(pts)+per*.3+4*.3*.3;const m=build(spec([roof('hip',pts,{p:{mode:'hip',pitch:40,eave:.3,thick:.18}})])),q=structuralMetrics(m,faces),r=q.rows[0];eq(r.projected,A);eq(r.surface,A*Math.hypot(1,.4));eq(r.volume,A*.18);eq(r.thickness,.18);eq(r.facets.reduce((n,f)=>n+f.projected,0),A);assert.ok(!q.totals.roof.partial);}
});
