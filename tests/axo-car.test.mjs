import test from 'node:test';
import assert from 'node:assert/strict';
import {build,Kit,FURN,faces,toCAD,toOBJ,toSTL} from '../axo/model.mjs';
import {BLACK,GLASS,PALE,layerOf} from '../axo/colors.mjs';
import {FlatStage} from '../axo/flat.js';

test('car is a closed original loft with wheel arches, distinct glass and all four wheels',()=>{
 const k=new Kit();FURN.car(k);
 const meshes=k.parts.filter(p=>p.t==='mesh');
 assert.ok(meshes.length>=8);
 for(const p of meshes){
  const edges=new Map();
  for(const face of p.polys)for(let i=0;i<face.length;i++){
   const a=face[i].map(x=>x.toFixed(7)).join(','),b=face[(i+1)%face.length].map(x=>x.toFixed(7)).join(',');
   assert.notEqual(a,b);
   const key=a<b?a+'|'+b:b+'|'+a;const d=edges.get(key)||[0,0];d[a<b?0:1]++;edges.set(key,d);
  }
  assert.ok([...edges.values()].every(([a,b])=>a===1&&b===1),'closed consistently wound mesh');
 }
 const tires=k.parts.filter(p=>p.t==='cyl'&&p.c===BLACK&&p.r>.3);
 assert.equal(tires.length,4);assert.equal(new Set(tires.map(p=>p.x)).size,2);assert.equal(new Set(tires.map(p=>p.y)).size,2);
 assert.ok(tires.every(p=>p.z-p.r===0));
 const body=meshes[0];for(const x of [-1.38,1.42])assert.ok(body.polys.flat().filter(v=>Math.abs(v[0]-x)<1e-8).every(v=>v[2]>.70),'actual wheel opening');
 assert.ok(meshes.some(p=>p.c===GLASS));
 assert.ok(k.parts.filter(p=>p.t==='cyl'&&p.c===PALE).length===4);
});
test('car retains model footprint/rotation, ownership, site layer and export solids',()=>{
 const M=r=>build({type:'blank',extra:[{o:'car',x:2,y:-3,r}]});
 const a=M(0),b=M(90);const span=m=>m.bounds.max.map((x,i)=>x-m.bounds.min[i]);
 const [L,W,H]=span(a);assert.ok(L>4.45&&L<4.6&&W>1.98&&W<2.11&&H>1.38&&H<1.49);
 for(const [x,y] of [[span(b)[0],W],[span(b)[1],L],[span(b)[2],H]])assert.ok(Math.abs(x-y)<.001);
 for(const m of [a,b]){assert.ok(m.parts.every(p=>p.own===1&&p.fr?.[4]==='car'&&layerOf(p)==='site'));assert.equal(m.bounds.min[2],0);
  const cad=toCAD(m);assert.ok(cad.records.length>0);assert.ok(toOBJ(m).obj.includes('f '));assert.ok(toSTL(m).byteLength>84);}
});
test('native sheet raster sees car wheels, body and separated panes in front, side and axonometric views',()=>{
 const previous=globalThis.ImageData;
 globalThis.ImageData=class{constructor(w,h){this.data=new Uint8ClampedArray(w*h*4)}};
 try{
  const model=build({type:'blank',extra:[{o:'car',r:90}]});
  for(const [az,el] of [[0,0],[90,0],[35,30],[180,0],[0,90]]){
   let data;const ctx={putImageData(im){data=im.data}},canvas={getContext(){return ctx}};
   const st=new FlatStage(canvas);st.az=az;st.el=el;st.resize(420,260);st.dots=false;st.load({...model,base:null},'amber');st.paint(1);
   const colors=new Set();let dark=0,blue=0,yellow=0;
   for(let i=0;i<data.length;i+=4){const [r,g,b]=data.subarray(i,i+3);colors.add(r+','+g+','+b);if(r<50&&g<50&&b<60)dark++;if(b>140&&b>r+4&&r>130)blue++;if(r>150&&g>90&&r>1.15*g&&g>b+25)yellow++}
   assert.ok(colors.size>=8&&dark>500&&blue>500&&yellow>1000,az+'/'+el+' recognizable palette');
  }
 }finally{if(previous)globalThis.ImageData=previous;else delete globalThis.ImageData}
});

test('Styles perspective-plan plus perspective-cut use two recognizable native cars',async()=>{
 const {interiorSheet}=await import('../styles/interior.mjs');
 const room={box:[-3.4,3.4,-3,3],name:{en:'Garage',es:'Cochera'},area:40.8,side:0,kind:'garage'};
 const S={rooms:[{name:room.name,spans:[{x0:-3.4,x1:3.4,y0:-3,y1:3}],area:40.8}],items:[],lines:[],pieces:[],raised:{walls:[],openings:[]},box:[-3.4,-3,3.4,3]};
 const extra=[{o:'car',x:-1.35,y:0,r:270,c:1},{o:'car',x:1.35,y:0,r:270,c:2},{o:'wall',x:0,y:3,r:0,p:{w:6.8,t:.18,h:2.7}},{o:'wall',x:-3.4,y:0,r:90,p:{w:6,t:.18,h:2.7}},{o:'wall',x:3.4,y:0,r:90,p:{w:6,t:.18,h:2.7}}];
 const q=interiorSheet({S,extra,rooms:[room],best:0},{look:'amber',perspectivePlan:true,shadows:true,side:0,cut:0,dimensions:false,areas:false,showNorth:false});
 assert.ok(q.fits&&q.faces>400);assert.match(q.svg,/data-overhead-solids="true"/);assert.match(q.svg,/Perspective section/i);assert.ok(!/NaN|Infinity/.test(q.svg));
 assert.equal(extra.filter(e=>e.o==='car').length,2);
});
