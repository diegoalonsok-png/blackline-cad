const test=require('node:test'),assert=require('node:assert/strict');
test('IFC source datum: metre/mm units, translated building, unknown unit and actual wall checks',async()=>{
 const {ifcOriginReader,resolveIfcOrigin}=await import('../axo/ifc-origin.mjs');
 for(const [scale,world,offset] of [[1,0,-.25],[1,100,99.75],[.001,-3,-3.25]]){
  const h=value=>({value}),G=i=>'0'+String(i).padStart(21,'0');
  const rows={1:{UnitsInContext:h(2),GlobalId:h(G(1))},2:{Units:[h(3)]},3:{UnitType:h('LENGTHUNIT'),Name:h('METRE'),Prefix:scale===.001?h('MILLI'):null},4:{GlobalId:h(G(4)),Name:h('PB'),Elevation:h(0),ObjectPlacement:h(10)},5:{GlobalId:h(G(5)),Name:h('PA'),Elevation:h(3.2/scale),ObjectPlacement:h(11)},10:{PlacementRelTo:h(12),RelativePlacement:h(20)},11:{PlacementRelTo:h(12),RelativePlacement:h(21)},12:{RelativePlacement:h(22)},20:{Location:h(30)},21:{Location:h(31)},22:{Location:h(32)},30:{Coordinates:[h(0),h(0),h(0)]},31:{Coordinates:[h(0),h(0),h(3.2/scale)]},32:{Coordinates:[h(0),h(0),h(world/scale)]},42:{GlobalId:h(G(42)),Name:h('Wall A')}};
  const api={GetLine:(id,i)=>rows[i],GetLineIDsWithType:(id,k)=>{const a=k===1?[1]:k===2?[4,5]:[];return {size:()=>a.length,get:i=>a[i]}},GetModelSchema:()=> 'IFC4'};
  const W={IFCPROJECT:1,IFCBUILDINGSTOREY:2},info=ifcOriginReader(api,W,0);
  assert.ok(info.rows.every((q,i)=>Math.abs(q.worldZ-(world+i*3.2))<1e-9));
  const walls=[.25,3.45].map((z,level)=>({cls:'wall',level,levelKnown:true,meshes:[{tris:[[[0,0,z],[1,0,z],[0,0,z+2]]]}]}));
  const result=resolveIfcOrigin(info,[7,8,offset],walls);
  assert.deepEqual(result.sourceLevels,[{n:'PB',z:.25},{n:'PA',z:3.45}]);assert.deepEqual(result.ifcOrigin.offset,[7,8,offset]);assert.equal(result.ifcOrigin.project,G(1));
  assert.deepEqual(info.identity(42,'IFCWALL',1),{guid:G(42),cls:'IFCWALL',name:'Wall A',storey:G(5)});
  assert.equal(resolveIfcOrigin(info,[7,8,offset],walls.map(w=>({...w,levelKnown:false}))).sourceLevels,undefined);
  rows[3].Name=h('FOOT');const unknown=resolveIfcOrigin(ifcOriginReader(api,W,0),[7,8,offset],walls);assert.equal(unknown.sourceLevels,undefined);assert.equal(unknown.ifcOrigin.levels[1].elevation,3.2/scale);
 }
});
test('AXO cleaner persists provenance only, rejects malformed fields; geometry unchanged',async()=>{
 const {clean,build}=await import('../axo/model.mjs');const guid='0'+'a'.repeat(21),identity={guid,cls:'IFCWALL',name:'Source wall'},origin={offset:[10,20,-.25],unitMetres:1,levels:[{name:'PB',elevation:0,worldZ:0,localZ:.25,verified:true}]};
 const spec={type:'blank',ground:'none',extra:[{o:'wall',x:0,y:0,z:.25,p:{w:3,h:2.7,t:.2},ifcIdentity:identity}],ifcOrigin:origin,levels:[{n:'PB',z:.25}]};
 assert.deepEqual(clean(spec).ifcOrigin,origin);assert.deepEqual(clean(spec).extra[0].ifcIdentity,identity);assert.deepEqual(build(spec).bounds,build({...spec,ifcOrigin:undefined,levels:[],extra:[{...spec.extra[0],ifcIdentity:undefined}]}).bounds);
 assert.deepEqual(clean({...spec,ifcOrigin:{offset:[0,0,0],levels:[null,false]}}).ifcOrigin.levels,[]);
 assert.equal(clean({...spec,ifcOrigin:{offset:[0,0,NaN]},extra:[{...spec.extra[0],ifcIdentity:{guid:'bad',cls:'IFCWALL'}}]}).ifcOrigin,undefined);
});
