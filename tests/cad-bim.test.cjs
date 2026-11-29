const {test}=require('node:test');
const assert=require('node:assert/strict');
const bim=require('../cad-bim.js');
const wall=(id,face)=>({id,type:'line',wall2d:{group:'A',face,guideA:{x:0,y:0},guideB:{x:5000,y:0},thickness:200}});
const state=()=>({entities:[wall(1,0),wall(2,1),{id:3,type:'rect',a:{x:0,y:0},b:{x:4000,y:5000},bim:{class:'Space',name:'=BAD'}}],blocks:{},selected:[1]});
test('wall faces are grouped; metric gross quantities and room area',()=>{const s=state(),plan=bim.prepare(s,{class:'Wall',heightM:'2.7',material:'Brick',level:'Ground'},()=>false);assert.equal(plan.length,1);assert.equal(plan[0].items.length,2);for(const e of plan[0].items)e.bim=plan[0].value;const rows=bim.inventory(s,1);assert.equal(rows.length,2);assert.ok(Math.abs(rows[0].grossVolumeM3-2.7)<1e-8);assert.equal(rows[1].footprintM2,20);});
test('locked wall face prevents partial metadata mutation',()=>assert.throws(()=>bim.prepare(state(),{class:'Wall'},e=>e.id===2)));
test('incomplete wall has no claimed gross volume',()=>{const s=state();s.entities.splice(1,1);s.entities[0].bim={class:'Wall',heightM:2.7};const r=bim.inventory(s,1)[0];assert.equal(r.quality,'incomplete-wall');assert.equal(r.grossVolumeM3,null);});
test('CSV neutralizes formulas',()=>assert.ok(bim.csv(bim.inventory(state(),1)).includes("'=BAD")));
test('unit conversions agree',()=>{const s=state();const row=bim.inventory(s,1)[0];assert.equal(row.lengthM,5);assert.equal(row.thicknessM,.2);});

test('reject crossed and degenerate footprints; accept concave simple polygons',()=>{
 const make=(id,pts)=>({id,type:'polyline',closed:true,pts:pts.map(([x,y])=>({x,y})),bim:{class:'Space',level:'PB'}});
 const entities=[make(1,[[0,0],[4,4],[0,4],[3,0]]),make(2,[[0,0],[1,0],[2,0]]),make(3,[[0,0],[4,0],[4,2],[2,2],[2,4],[0,4],[0,0]])];
 const rows=bim.inventory({entities},1000);
 assert.equal(rows[0].footprintM2,null);assert.equal(rows[1].footprintM2,null);assert.equal(rows[2].footprintM2,12);
 assert.equal(bim.audit(rows).length,2);
});
test('summary separates levels and classes and does not substitute zero for missing measurements',()=>{
 const s=state();for(const e of s.entities.slice(0,2))e.bim={class:'Wall',heightM:2.7,level:'PB',material:'Brick'};
 s.entities[2].bim.level='PA';
 const rows=bim.inventory(s,1),summary=bim.summarize(rows);
 const w=summary.find(x=>x.class==='Wall'),room=summary.find(x=>x.class==='Space');
 assert.equal(w.count,1);assert.equal(w.totals.lengthM,5);assert.equal(room.totals.footprintM2,20);
 assert.equal(room.totals.grossVolumeM3,undefined);assert.equal(room.unmeasured.grossVolumeM3,1);assert.equal(bim.audit(rows).length,0);
});
test('reject nonfinite conversion factor and flag missing slab thickness',()=>{
 assert.throws(()=>bim.inventory(state(),Infinity));
 const s={entities:[{id:1,type:'rect',a:{x:0,y:0},b:{x:5,y:4},bim:{class:'Slab',level:'PB',material:'Concrete'}}]};
 const rows=bim.inventory(s,1000);assert.equal(rows[0].footprintM2,20);assert.equal(rows[0].grossVolumeM3,null);
 assert.deepEqual(bim.audit(rows)[0].issues,['missing-slab-thickness']);
});

test('BIM refuses contradictory wall metadata and degenerate guide quantities',()=>{
 const s=state();
 for(const e of s.entities.slice(0,2))e.bim={class:'Wall',heightM:2.7,level:'PB',material:'Brick'};
 assert.equal(bim.inventory(s,1)[0].quality,'gross-guide');
 s.entities[1].bim.heightM=3;
 let r=bim.inventory(s,1)[0];
 assert.equal(r.quality,'conflicting-wall-metadata');assert.equal(r.grossAreaM2,null);assert.equal(r.grossVolumeM3,null);
 assert(bim.audit([r])[0].issues.includes('conflicting-wall-metadata'));
 s.entities[1].bim.heightM=2.7;s.entities[1].bim.level='PA';
 assert.equal(bim.inventory(s,1)[0].grossVolumeM3,null);
 delete s.entities[1].bim;
 assert.equal(bim.inventory(s,1)[0].quality,'gross-guide');
 for(const e of s.entities.slice(0,2))e.wall2d.guideB={x:0,y:0};
 r=bim.inventory(s,1)[0];
 assert.equal(r.quality,'invalid-wall-guide');assert.equal(r.lengthM,null);assert.equal(r.grossVolumeM3,null);
 assert(bim.audit([r])[0].issues.includes('invalid-wall-guide'));
});


test('BIM rejects overflowed and underflowed computed quantities',()=>{
 const slab={id:1,type:'rect',a:{x:0,y:0},b:{x:5,y:4},bim:{class:'Slab',level:'PB',material:'Concrete',heightM:0.2}};
 for(const units of [1e200,1e-200]){
  const row=bim.inventory({entities:[slab]},units)[0];
  assert.equal(row.footprintM2,null);assert.equal(row.grossVolumeM3,null);
  assert.equal(row.quality,'invalid-computed-quantity');
  assert(bim.audit([row])[0].issues.includes('invalid-computed-quantity'));
 }
 const s=state();for(const e of s.entities.slice(0,2))e.bim={class:'Wall',heightM:1e308,level:'PB',material:'Brick'};
 const row=bim.inventory(s,1)[0];assert.equal(row.grossAreaM2,null);assert.equal(row.grossVolumeM3,null);
 assert.equal(row.quality,'invalid-computed-quantity');
 assert.equal(bim.inventory({entities:[slab]},1000)[0].grossVolumeM3,4);
});

test('BIM measures circular and elliptical native slab footprints in drawing units',()=>{
 const tag={class:'Slab',level:'PB',material:'Concrete',heightM:.2};
 for(const unit of [1000,10,1]){
  const f=1000/unit;
  const rows=bim.inventory({entities:[{id:1,type:'circle',c:{x:0,y:0},r:2*f,bim:tag},{id:2,type:'ellipse',c:{x:0,y:0},rx:3*f,ry:2*f,rotation:.7,bim:tag}]},unit);
  assert.ok(Math.abs(rows[0].footprintM2-4*Math.PI)<1e-9);
  assert.ok(Math.abs(rows[1].footprintM2-6*Math.PI)<1e-9);
  assert.ok(Math.abs(rows[1].grossVolumeM3-1.2*Math.PI)<1e-9);
 }
});
test('unsupported curved polygon segments, holes and nonplanar vertices are not silently measured',()=>{
 const e={id:1,type:'polyline',closed:true,pts:[{x:0,y:0},{x:4,y:0},{x:4,y:4},{x:0,y:4}],bim:{class:'Slab',level:'PB',material:'Concrete',heightM:.2}};
 for(const patch of [{bulges:[0,1,0,0]},{bulge:1},{splineFit:[{x:0,y:0}]},{holes:[[{x:5,y:1},{x:6,y:1},{x:5,y:2}]]},{pts:[{x:0,y:0,z:1},...e.pts.slice(1)]}]){
  const row=bim.inventory({entities:[{...e,...patch}]},1000)[0];assert.equal(row.footprintM2,null);assert.equal(row.grossVolumeM3,null);assert.ok(bim.audit([row])[0].issues.includes('invalid-or-unsupported-footprint'));
 }
 assert.equal(bim.inventory({entities:[{...e,bulges:[0,0,0,0],holes:[]}]},1000)[0].footprintM2,16);
});

test('explicit interior holes produce separate net area and volume without changing gross fields or drawing',()=>{
 const sq=(x,y,w)=>[{x,y},{x:x+w,y},{x:x+w,y:y+w},{x,y:y+w}];
 const e={id:1,type:'polyline',closed:true,pts:sq(0,0,10),holes:[sq(1,1,2),sq(5,5,3).reverse()],bim:{class:'Slab',level:'PB',material:'Concrete',heightM:.2}};
 const before=JSON.stringify(e),row=bim.inventory({entities:[e]},1000)[0];
 assert.equal(row.quality,'net-perforated-footprint');assert.equal(row.netFootprintM2,87);assert.ok(Math.abs(row.netVolumeM3-17.4)<1e-9);
 assert.equal(row.grossVolumeM3,null);assert.equal(row.footprintM2,null);assert.equal(bim.audit([row]).length,0);assert.equal(JSON.stringify(e),before);
 assert.ok(bim.csv([row]).includes('netFootprintM2'));assert.equal(bim.summarize([row])[0].totals.netFootprintM2,87);
});
test('invalid hole sets are not double-deducted or accepted outside a concave footprint',()=>{
 const sq=(x,y,w)=>[{x,y},{x:x+w,y},{x:x+w,y:y+w},{x,y:y+w}];
 const e={id:1,type:'polyline',closed:true,pts:sq(0,0,10),bim:{class:'Slab',level:'PB',material:'Concrete',heightM:.2}};
 for(const holes of [[sq(0,1,2)],[sq(9,9,2)],[sq(1,1,3),sq(2,2,3)],[sq(1,1,4),sq(2,2,1)],[sq(1,1,2),sq(3,1,2)]]){
  const row=bim.inventory({entities:[{...e,holes}]},1000)[0];assert.equal(row.netFootprintM2,null);assert.equal(row.netVolumeM3,null);assert.ok(bim.audit([row])[0].issues.includes('invalid-or-unsupported-footprint'));
 }
 const concave=[[0,0],[8,0],[8,8],[5,8],[5,3],[3,3],[3,8],[0,8]].map(([x,y])=>({x,y}));
 const row=bim.inventory({entities:[{...e,pts:concave,holes:[[{x:2,y:5},{x:6,y:5},{x:6,y:6},{x:2,y:6}]]}]},1000)[0];assert.equal(row.netFootprintM2,null);
});
