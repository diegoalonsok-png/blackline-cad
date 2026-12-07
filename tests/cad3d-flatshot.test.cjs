const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),html=read('index.html'),js=read('cad3d-lab.js');
function setup(locked=false){
 const state={unit:'mm',layers:[{id:'0',locked,visible:true}],blocks:{},entities:[],nextId:1,selected:[]};
 let saves=0;
 const ctx=vm.createContext({state,U:{mm:1},P:(x,y)=>({x,y}),cadBlockEdit:null,saveHistory:()=>saves++,updateAll(){},zoomExtents(){},getBounds:()=>({maxX:200,minY:0})});
 const start=html.indexOf('function cadAddFlatshotFrom3D('),end=html.indexOf('window.BlacklineCAD3DBridge=Object.freeze',start);
 assert.ok(start>=0&&end>start);vm.runInContext(html.slice(start,end),ctx);
 return {state,saves:()=>saves,run:s=>ctx.cadAddFlatshotFrom3D(s)};
}
test('FLATSHOT bridge inserts one native block, deduplicates reversed edges, scales metres to millimetres and preserves existing definitions',()=>{
 const s=setup();const r=s.run([[[10,20],[12,20]],[[12,20],[10,20]],[[12,20],[12,21]]]);
 assert.equal(r.count,2);assert.equal(s.saves(),1);assert.equal(s.state.entities[0].type,'blockRef');
 assert.equal(s.state.blocks.FLATSHOT.entities[0].b.x,2000);
 assert.equal(s.state.blocks.FLATSHOT.entities[1].b.y,1000);
 assert.equal(s.run([[[0,0],[1,0]]]).name,'FLATSHOT_2');assert.equal(Object.keys(s.state.blocks).length,2);
});
test('FLATSHOT rejects malformed projections and locked output layer before history mutation',()=>{
 for(const [locked,segments] of [[true,[[[0,0],[1,0]]]],[false,[[[0,0],[Infinity,0]]]],[false,[[[0,0],[0,0]]]]]){
 const s=setup(locked);assert.equal(s.run(segments).count,0);assert.equal(s.saves(),0);assert.equal(s.state.entities.length,0);
 }
});
test('FLATSHOT has one command handler and reuses projection engine; reference is unique',()=>{
 assert.equal((js.match(/function cad3dFlatshot\(/g)||[]).length,1);
 assert.ok(js.includes('cad3dProjectedEdges({right,up,n})'));
 assert.ok(js.includes('["FLATSHOT","","view"]'));
 assert.equal((read('bim-command-reference.html').match(/data-copy="FLATSHOT"/g)||[]).length,1);
});
