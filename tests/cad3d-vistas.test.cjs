'use strict';
// Vistas de proyecto en CAD3D: niveles, punto de partida del recorrido y enlaces con el módulo 3D.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),{levelsOf,entrance}=require('../cad3d-vistas.js');
const wall=(id,z,k={})=>({id,type:'wall',x:0,y:0,z,rot:0,w:6,d:.2,h:2.8,openings:[],...k}),slab=(id,z)=>({id,type:'slab',x:0,y:0,z,w:6,d:6,h:.2});
test('los niveles salen de los muros y la última losa es la cubierta',()=>{
 const l=levelsOf([slab(1,-.2),wall(2,0),slab(3,2.8),wall(4,3),slab(5,5.8)]);
 assert.deepEqual(l.map(x=>[x.elevation,x.ids]),[[0,[1,2]],[3,[3,4]],[5.8,[5]]]);assert.deepEqual(l.map(x=>x.roof),[false,false,true]);assert.deepEqual(l.map(x=>x.order),[0,1,-1]);
});
test('el nivel BIM declarado manda sobre la cota',()=>{
 const b=(n,e)=>({bimLevel:{name:n,elevation:e}}),l=levelsOf([wall(1,0,b('PB',0)),wall(2,3.1,b('Piso 1',3)),{id:3,type:'box',x:0,y:0,z:3.05,w:1,d:1,h:.8}]);
 assert.deepEqual(l.map(x=>[x.name,x.ids]),[['PB',[1]],['Piso 1',[2,3]]]);
});
test('un muro bajo o un antepecho no inventa un nivel',()=>assert.equal(levelsOf([wall(1,0),wall(2,.9,{h:.4})]).length,1));
test('el recorrido empieza afuera, frente a la puerta de entrada',()=>{
 const e=entrance([wall(1,0,{y:-4,openings:[{kind:'door',offset:-2}]}),wall(2,3,{y:-4,openings:[{kind:'door',offset:1}]})],{x:0,y:0});
 assert.equal(e.x.toFixed(2),'-2.00');assert.equal(e.y.toFixed(2),'-7.00');
 // La cámara mira en sentido contrario al vector (cos az, sen az): de afuera hacia la casa.
 assert.ok(-Math.sin(e.az)>.99);assert.equal(entrance([wall(1,0)],{x:0,y:0}),null);
});
test('el módulo se carga después del 3D y no escribe en el modelo',()=>{
 const h=fs.readFileSync(path.join(root,'index.html'),'utf8'),s=fs.readFileSync(path.join(root,'cad3d-vistas.js'),'utf8'),lab=fs.readFileSync(path.join(root,'cad3d-lab.js'),'utf8');
 assert.ok(h.indexOf("'cad3d-vistas.js?v=")>h.indexOf("'cad3d-lab.js?v="));
 assert.doesNotMatch(s,/records\.(?:push|splice|pop)|HistoryCapture/);
 assert.ok(lab.includes('hooks.command?.(raw)'));for(const k of ['redraw','walk','key','escape'])assert.ok(lab.includes('cad3dViewHooks.'+k+'?.('),k);
 assert.equal((s.match(/requestAnimationFrame\(walkFrame\)/g)||[]).length,2);
});
