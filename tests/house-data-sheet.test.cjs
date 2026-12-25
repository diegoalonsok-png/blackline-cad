'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('cad-ficha.js','utf8'),html=fs.readFileSync('index.html','utf8');
function load(lang='en'){
 const st={blocks:{},layers:[],entities:[],selected:[]},EXT={commands:{}};
 // Dormitorio de 3,20 × 3,40 m con cama y una ventana; baño rotulado.
 const analysis={cell:.01,upm:1,covered:20,wallSegs:[[0,0,3.2,0],[0,3.4,3.2,3.4],[0,0,0,3.4],[3.2,0,3.2,3.4],[3.35,0,5.35,0],[3.35,0,3.35,2],[5.35,0,5.35,2],[3.35,2,5.35,2]],
  at:(x,y)=>x>0&&x<3.2&&y>0&&y<3.4?1:x>3.35&&x<5.35&&y>0&&y<2?2:-2,
  rooms:[{label:1,name:'Ambiente 1',area:10.85,width:3.2,box:{x0:0,x1:3.19,y0:0,y1:3.4},core:{x:1.6,y:1.7},openings:['V1']},{label:2,name:'Baño',area:3.98,width:2,box:{x0:3.35,x1:5.35,y0:0,y1:2},core:{x:4.3,y:1},openings:['P1']}],
  openings:[{id:7,kind:'Ventana',tag:'V1',w:1.5,cx:1.6,cy:3.45,r:.75,between:['Exterior','Ambiente 1']},{id:8,kind:'Puerta',tag:'P1',w:.8,cx:3.3,cy:1,r:.4,between:['Ambiente 1','Baño']}]};
 const CORE={state:st,houseAnalysis:()=>analysis,layerFor:e=>({name:e.l||''}),boundsEntity:e=>e.b,U:{m:1000}};
 const ctx=vm.createContext({window:{CAD2D_CORE:CORE,CAD2D_EXTENSIONS:EXT},document:{documentElement:{lang},createElement:()=>({}),getElementById:()=>null},localStorage:{getItem:()=>null,setItem(){}}});
 vm.runInContext(src,ctx);return {...ctx.window.CAD2D_HOUSE_SHEET,EXT};
}
const opt={wall:2.8,slab:.2,floor:0,door:2.1,window:1.2,sill:.9};
const list=[{id:1,type:'blockRef',blockName:'Cama Queen',b:{minX:.8,maxX:2.4,minY:1.3,maxY:3.3}},{id:7,type:'blockRef',blockName:'v',b:{minX:.8,maxX:2.3,minY:3.4,maxY:3.55}},{id:8,type:'blockRef',blockName:'p',b:{minX:3.2,maxX:3.35,minY:.6,maxY:1.4},bim:{heightM:2.05}}];
test('house sheet: exact rectangular sizes, use inferred from furniture, heights and daylight',()=>{
 const s=load(),d=s.read(list,opt);
 assert.equal(d.rooms[0].name,'Bedroom');assert.ok(Math.abs(d.rooms[0].area-10.88)<1e-9);assert.equal(d.rooms[1].name,'Baño');
 assert.ok(Math.abs(d.rooms[0].volume-10.88*2.8)<1e-9);assert.ok(Math.abs(d.rooms[0].glass-1.8)<1e-9);assert.ok(Math.abs(d.total-3)<1e-9);
 const win=d.openings[0],door=d.openings[1];assert.ok(Math.abs(win.lintel-2.1)<1e-9);assert.equal(win.given,false);assert.equal(door.h,2.05);assert.equal(door.given,true);
 const text=JSON.stringify(s.sections(d));assert.match(text,/3\.20 × 3\.40/);assert.match(text,/1\.50 × 1\.20\*/);assert.match(text,/0\.80 × 2\.05"/);
});
test('house sheet: lot setbacks and coverage only when the lot is drawn; Spanish output and CSV',()=>{
 const s=load('es');assert.equal(s.read(list,opt).lot,null);
 const d=s.read([...list,{id:9,type:'rect',l:'TERRENO',a:{x:-2,y:-5},b:{x:8,y:15}}],opt);
 assert.equal(d.lot.area,200);assert.equal(d.lot.front,5);assert.equal(d.lot.left,2);assert.ok(Math.abs(d.lot.used-.1)<1e-9);
 assert.match(s.csv(d),/"Dormitorio";"3,20 × 3,40";"10,88 m²"/);
});
test('house sheet is reachable from the command line, the ribbon and LIST; a door swing no longer reduces its room',()=>{
 const {EXT}=load();for(const c of ['FICHACASA','HOUSESHEET'])assert.equal(typeof EXT.commands[c],'function');
 assert.match(src,/ribbon\?\.add\?\.\('home','MEDIR'/);assert.match(html,/cad-ficha\.js\?v=/);assert.match(html,/data-sheet>Ficha con alturas/);assert.match(html,/if\(swing\.has\(si\)\)return/);
});
