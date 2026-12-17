const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const s=fs.readFileSync('cad3d-lab.js','utf8');
function fn(name){const i=s.indexOf('function '+name+'(');const j=s.indexOf('\nfunction ',i+10);return s.slice(i,j);}
const ctx={clamp:(v,a,b)=>Math.min(b,Math.max(a,v)),cad3dSpacesFromCAD2D:()=>[],archStyle:()=>null};vm.createContext(ctx);
vm.runInContext(fn('cad3DOpeningDefaults')+fn('cad3DOpeningConfig')+fn('cad3dHouseAnalysis'),ctx);
const W=(id,x,y,w,d,rot,openings)=>({id,type:'wall',x,y,z:0,w,d,h:2.8,rot,bimLevel:{name:'PB',elevation:0},openings:openings||[]});
test('LIST vivienda: rooms, covered and useful area, and which rooms each door joins',()=>{
 const walls=[W(1,0,-3,8,.2,0,[{id:9,kind:'window',offset:-2,w:1.2,h:1.2,sill:.9}]),W(2,0,3,8,.2,0),W(3,-4,0,6,.2,90,[{id:8,kind:'door',offset:0,w:1,h:2.1}]),W(4,4,0,6,.2,90),
  W(5,1,0,5.8,.1,90,[{id:7,kind:'door',offset:0,w:.8,h:2.05}])];
 const [L]=ctx.cad3dHouseAnalysis(walls);
 assert.equal(L.rooms.length,2);
 assert.ok(Math.abs(L.covered-8.2*6.2)<.05,'covered '+L.covered);
 assert.ok(Math.abs(L.useful-(7.8*5.8-.1*5.8))<.05,'useful '+L.useful);
 assert.ok(Math.abs(L.rooms[0].area-4.85*5.8)<.05&&Math.abs(L.rooms[1].area-2.85*5.8)<.05);
 const inner=L.openings.find(o=>o.tag==='P2'),outer=L.openings.find(o=>o.tag==='P1'),win=L.openings.find(o=>o.kind==='Ventana');
 assert.deepEqual([...inner.between].sort(),['Ambiente 1','Ambiente 2']);
 assert.ok(outer.between.includes('Exterior'));assert.ok(win.between.includes('Exterior'));
});
