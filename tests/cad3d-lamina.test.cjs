'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const K=require('../cad3d-lamina.js');
test('section sheet: the horizontal of the view matches the section engine',()=>{
 // right = n × up, the same product used by cad3dSectionCut
 for(const axis of ['x','y'])for(const reverse of [false,true]){const q=reverse?-1:1,n=axis==='x'?[q,0]:[0,q],right=[n[1],-n[0]],F=K.frame({axis,offset:2,reverse});
  for(const p of [{x:3,y:-1},{x:-2,y:5}])assert.equal(F.h(p)+0,right[0]*p.x+right[1]*p.y+0);
  const back=F.inv(F.h({x:3,y:7}),1);assert.equal(back[axis==='x'?1:0],axis==='x'?7:3)}
});
test('cut solids get a real lid, and the 3D window has the 2D tools',()=>{
 const lab=read('cad3d-lab.js'),v=read('cad3d-vistas.js'),w=read('workspace-upgrade.js'),i=read('index.html');
 assert.match(lab,/function cad3dSectionCaps\(\)/);assert.match(v,/ShapeUtils\.triangulateShape/);assert.match(v,/if\(on\)askLid\(\);else dropLid\(\)/);
 assert.match(w,/draw3Panel=panel\('draw3d',drawGroups\)/);assert.ok(!/is3D\)window\.BlacklineCAD3D\?\.close\(\)/.test(w));
 assert.match(i,/sheet:p=>cadSheetFrom3D\(p\)/);assert.match(read('cad3d-ventana.js'),/'sheet','sheetRoom','sheets'/);
});
