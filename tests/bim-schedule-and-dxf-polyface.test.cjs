'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('cad3d-lab.js','utf8');
function encoder(name,end,prefix=''){
 const start=source.indexOf('function '+name+'('),stop=source.indexOf(end,start);
 assert(start>=0&&stop>start);const c={};vm.createContext(c);vm.runInContext(prefix+source.slice(start,stop),c);return c[name];
}
const csv=encoder('cad3dScheduleCSV','function cad3dExportSchedule(');
test('schedule protects formula-looking imported names, levels and details',()=>{
 const text=csv({rows:[{cap:'Muros',item:'=1+1',level:' +1',detail:'@SUM(A1)',qty:-2.5,unit:'m²'},{cap:'-chapter',item:'\tplain',level:'\rtext',detail:'A\rB',qty:0,unit:'u'}],totals:[]});
 assert.ok(text.includes("Muros;'=1+1;' +1;'@SUM(A1);-2,5;m²"));
 assert.ok(text.includes("'-chapter;'\tplain;\"'\rtext\";\"A\rB\";0;u"));
});
test('invalid quantity is blank rather than NaN or Infinity',()=>{
 const text=csv({rows:[{cap:'Muros',item:'A',qty:NaN,unit:'m²'},{cap:'Muros',item:'B',qty:Infinity,unit:'m²'}],totals:[]});
 assert.match(text,/Muros;A;;;;m²/);assert.match(text,/Muros;B;;;;m²/);
 assert.doesNotMatch(text,/NaN|Infinity/);
});
const dxf=encoder('cad3dEncodeDXF3D','function exportIFC(',"const CAD3D_DXF_LAYERS={wall:['Muros',8]};\n");
const t=[[0,0,0],[1,0,0],[0,1,0]];
test('polyface partitions a large mesh with many shared vertices without dropping faces',()=>{
 const out=dxf([{layer:'Muros',color:[200,200,200],triangles:Array(65001).fill(t)}]);
 assert.equal(out.faces,65001);assert.equal((out.content.match(/\nPOLYLINE\n/g)||[]).length,3);
 assert.deepEqual([...out.content.matchAll(/\n70\n64\n71\n3\n72\n(\d+)\n/g)].map(m=>Number(m[1])),[32000,32000,1001]);
});
test('DXF mesh rejects nonfinite or malformed coordinates',()=>{
 for(const triangle of [[[NaN,0,0],[1,0,0],[0,1,0]],[[0,0],[1,0,0],[0,1,0]],[[0,0,0],[1,0,0]]]){
  assert.throws(()=>dxf([{layer:'Muros',color:[200,200,200],triangles:[triangle]}]),/cara o coordenada inválida/);
 }
});
