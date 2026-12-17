'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('cad3d-lab.js','utf8'),start=src.indexOf('function cad3dBimRecordClass('),end=src.indexOf('// Session-local UCS:',start);
const records=[{id:1,type:'wall',name:'Exterior',bimLevel:{name:'PB',elevation:0},openings:[{id:11,kind:'door',styleId:'D01'},{id:12,kind:'window',styleId:'V01'}]},{id:2,type:'wall',locked:true,bimLevel:{name:'PB',elevation:0},openings:[{id:21,kind:'door'}]},{id:3,type:'box',bimClass:'Column',bimLevel:{name:'PA',elevation:3}},{id:4,type:'slab',slabKind:'roof'},{id:5,type:'wall',bimLevel:{name:'PB',elevation:3}}];
const c={records,selected:[4],selectedOpeningId:null,editableRecord:r=>!r.locked,setPlacement(){},highlight(){},renderProps(){}};
vm.runInNewContext(src.slice(start,end),c);
test('BIM browser groups native records by exact level and class and retains host IDs',()=>{
 const before=JSON.stringify(records),rows=c.cad3dBimBrowserRows(records,c.editableRecord);
 assert.equal(JSON.stringify(rows.map(r=>[r.name,r.elevation])),JSON.stringify([['PB',0],['PA',3],['PB',3],['Unassigned',null]]));
 const wall=rows[0].categories[0].items;
 assert.equal(wall[0].id,1);assert.equal(wall[0].children[1].id,12);assert.equal(wall[1].children[0].editable,false);
 assert.equal(rows[1].categories[0].name,'column');assert.equal(rows[3].categories[0].name,'roof');assert.equal(JSON.stringify(records),before);
});
test('BIM browser selection preserves host link and refuses locked or stale elements',()=>{
 assert.equal(c.cad3dBimBrowserSelect(1,12),true);assert.equal(JSON.stringify(c.selected),'[1]');assert.equal(c.selectedOpeningId,12);
 for(const args of [[2,21],[1,21],[99,null],[3,12]])assert.equal(c.cad3dBimBrowserSelect(...args),false);
 assert.equal(c.selectedOpeningId,12);assert.equal(c.cad3dBimBrowserSelect(1),true);assert.equal(c.selectedOpeningId,null);
});
test('BIM browser uses existing command registry and independent toolbar',()=>{
 assert.ok(src.includes('["BIMBROWSER","","layer"]'));assert.ok(src.includes("'BIMLEVELS','BIMBROWSER'"));
 assert.ok(src.includes('return cad3dOpenBimBrowser()'));
});
const main=fs.readFileSync('desktop/main.cjs','utf8'),python=fs.readFileSync('desktop/blender-render.py','utf8'),ctx={};
vm.runInNewContext(main.slice(main.indexOf('function sanitizeBlenderLights('),main.indexOf("ipcMain.handle('blender:render'")),ctx);
test('desktop light payload rejects invalid fixtures and bounds power, position and area',()=>{
 const light={type:'panel',x:2,y:3,z:4,power:999,length:999,color:'#abc',elevation:-900};
 const result=ctx.sanitizeBlenderLights([light,{...light,type:'invalid'},{...light,enabled:false},{...light,x:Infinity}]);
 assert.equal(result.length,1);assert.equal(result[0].power,80);assert.equal(result[0].length,12);assert.equal(result[0].elevation,-90);assert.equal(result[0].color,'#fff2dd');
 assert.equal(ctx.sanitizeBlenderLights(Array(60).fill(light)).length,48);
});
test('native Cycles handoff includes light array and sun state and preserves legacy defaults',()=>{
 assert.ok(src.includes('lights:cad3dLights.filter'));assert.ok(src.includes('sunEnabled:sunSettings.enabled'));
 assert.ok(main.includes('lights: sanitizeBlenderLights(job.camera?.lights)'));
 assert.ok(python.includes("cam.get('sunEnabled', True)"));
 assert.ok(python.includes("cam.get('lights', [])"));assert.ok(python.includes("if style == 'native':"));
});
