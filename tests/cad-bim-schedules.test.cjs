'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),B=require('../cad-bim.js');
const rect=(id,x,y,w,h,bim)=>({id,type:'rect',a:{x,y},b:{x:x+w,y:y+h},bim});
test('room perimeter and column volume in metres, cm and mm',()=>{
 for(const unit of [1,10,1000]){const k=1000/unit,rows=B.inventory({entities:[rect(1,0,0,4*k,5*k,{class:'Space'}),rect(2,0,0,.4*k,.4*k,{class:'Column',heightM:3})]},unit);
 assert.equal(rows[0].footprintM2,20);assert.equal(rows[0].perimeterM,18);assert.ok(Math.abs(rows[1].grossVolumeM3-.48)<1e-9);}
});
test('perimeter includes explicitly valid interior voids, unsupported curves are not measured',()=>{
 const sq=(x,y,w)=>[{x,y},{x:x+w,y},{x:x+w,y:y+w},{x,y:y+w}];
 const p={id:1,type:'polyline',closed:true,pts:sq(0,0,10),holes:[sq(2,2,2)],bim:{class:'Space'}};
 assert.equal(B.inventory({entities:[p]},1000)[0].perimeterM,48);
 assert.equal(B.inventory({entities:[{...p,holes:[sq(9,9,2)]}]},1000)[0].perimeterM,null);
 assert.equal(B.inventory({entities:[{id:2,type:'ellipse',c:{x:0,y:0},rx:3,ry:2,bim:{class:'Space'}}]},1000)[0].perimeterM,null);
});
test('opening schedule groups dimensions and level and leaves missing heights unknown',()=>{
 const base={class:'Door',code:'D01',name:'Door',material:'Wood',level:'PB',widthM:.9,openingHeightM:2.1};
 const rows=[{...base,entityIds:[1]},{...base,entityIds:[2]},{...base,level:'PA',entityIds:[3]},{...base,openingHeightM:null,entityIds:[4]},{...base,class:'Space',entityIds:[5]}];
 const g=B.scheduleOpenings(rows);assert.equal(g.length,3);const pair=g.find(x=>x.count===2);assert.deepEqual(pair.entityIds,[1,2]);assert.ok(Math.abs(pair.openingAreaM2-3.78)<1e-9);assert.equal(g.find(x=>x.heightM===null).openingAreaM2,null);
});
test('patch only changed metadata, preserve custom fields and refuse locked groups',()=>{
 const s={entities:[rect(1,0,0,4,5,{class:'Space',name:'Kitchen',level:'PB',custom:'keep'}),rect(2,0,0,3,4,{class:'Space',name:'Bedroom',level:'PA'})],selected:[1,2]};
 const before=JSON.stringify(s),p=B.preparePatch(s,{material:'Tile'},()=>false);assert.equal(JSON.stringify(s),before);assert.equal(p[0].values[0].name,'Kitchen');assert.equal(p[0].values[0].custom,'keep');assert.equal(p[1].values[0].level,'PA');assert.equal(p[1].values[0].material,'Tile');
 assert.throws(()=>B.preparePatch(s,{heightM:-1},()=>false));assert.throws(()=>B.preparePatch(s,{material:'Tile'},()=>true));
});
test('filter and room schedule preserve unknown quantities and neutralize spreadsheet formulas',()=>{
 const rows=B.inventory({entities:[rect(1,0,0,4,5,{class:'Space',name:'=CMD',level:'PB'}),{id:2,type:'line',bim:{class:'Space',name:'Unknown',level:'PA'}}]},1000);
 assert.equal(B.filterRows(rows,{level:'PB',query:'cmd'}).length,1);const g=B.scheduleSpaces(rows);assert.equal(g[1].areaM2,null);assert.equal(g[1].perimeterM,null);assert.ok(B.scheduleCSV(g,['name','areaM2']).includes("'=CMD"));
});

 test('space volume uses measured net footprint and explicit constant height, never invents missing volume',()=>{
 const sq=(x,y,w)=>[{x,y},{x:x+w,y},{x:x+w,y:y+w},{x,y:y+w}];
 const entities=[rect(1,0,0,4,5,{class:'Space',heightM:2.7}),rect(2,0,0,4,5,{class:'Space'}),{id:3,type:'polyline',closed:true,pts:sq(0,0,10),holes:[sq(2,2,2)],bim:{class:'Space',heightM:3}}];
 const g=B.scheduleSpaces(B.inventory({entities},1000));
 assert.equal(g[0].volumeM3,54);assert.equal(g[0].volumeBasis,'constant-height-prism');assert.equal(g[1].volumeM3,null);assert.equal(g[1].volumeBasis,'unmeasured');assert.equal(g[2].volumeM3,288);
 assert.equal(B.scheduleSpaces([{class:'Space',footprintM2:1e308,heightM:10}])[0].volumeM3,null);
 });
