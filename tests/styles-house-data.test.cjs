'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const rooms=[{name:{es:'Comedor, cocina',en:'Living and kitchen'},area:15,spans:[{x0:0,y0:0,x1:4.10,y1:3.65,wx:4.10,wy:3.65}]}],scene={rooms,box:[0,0,4.1,3.65],plan:[0,0,4.1,3.65]},model={levels:[{i:0,z:0,h:2.7,rooms:[{...rooms[0],area:14.97,doors:1,glass:2.4}]}],kinds:[{kind:'door',w:.85,h:2.1,sill:0,n:1},{kind:'window',w:1.6,h:1.5,sill:.9,n:1}],rooms:1,bedrooms:0,bathrooms:0,useful:14.97,covered:16.4,height:2.7,walls:15.5,wallArea:38.1,wallVolume:7.62,glass:2.4,doors:1,windows:1,volume:40.42};
const base={W:297,H:420,scale:50,fits:true,at:(x,y)=>[x*20,y*20],svg:'<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="420mm" viewBox="0 0 297 420"><rect width="297" height="420" fill="#fffefe"/><text x="20" y="20">ORIGINAL 1:50</text></svg>'};
const PAGES={a4p:[210,297],a3p:[297,420],a3l:[420,297],a2p:[420,594],a2l:[594,420],a1l:[841,594],a0l:[1189,841]};
test('Styles house data stays on the same sheet with original graphic scale and separate measured/model quantities',async()=>{
 const {withStylesHouseData,stylesHouseTables}=await import('../styles/house-data.mjs');
 const tables=stylesHouseTables(scene,{es:true,height:2.7,scope:'Comedor, cocina',model});assert.equal(tables.length,5);assert.ok(tables[0].rows.flat().includes('15,00 m²'));assert.ok(tables[1].rows.flat().includes('15,00'));assert.ok(tables[2].rows.flat().includes('14,97 m²'));assert.ok(tables[3].rows.flat().includes('0,85'));assert.ok(tables[0].rows.flat().includes('Comedor, cocina'));
 const result=withStylesHouseData(base,scene,{es:true,PAGES,page:'a3p',scope:'Comedor, cocina',model});assert.equal(result.scale,50);assert.equal(result.at,base.at);assert.equal(result.houseData.tables,5);assert.ok(['a2l','a2p','a1l'].includes(result.houseData.paper));assert.ok(result.W*result.H>297*420);assert.match(result.svg,/<g data-styles-original-drawing="" data-width-mm="297" data-height-mm="420"><svg [^>]*width="297" height="420">/);assert.ok(result.svg.includes('ORIGINAL 1:50'));assert.ok(result.svg.includes('15,00 m²')&&result.svg.includes('14,97 m²'));assert.ok(result.svg.includes('ABERTURAS')&&result.svg.includes('NOTAS DE MEDICIÓN'));assert.ok(!result.svg.includes('NaN'));assert.equal(base.W,297);assert.equal(base.H,420);assert.ok(!base.svg.includes('data-styles-house-data'));
 const en=withStylesHouseData(base,scene,{es:false,PAGES,page:'a3p',model});assert.ok(en.svg.includes('HOUSE DATA SHEET')&&en.svg.includes('15.00'));
});
test('Styles house sheet with many rooms never clips a table; absent data is honestly marked',async()=>{
 const {withStylesHouseData,stylesHouseTables}=await import('../styles/house-data.mjs');
 const long={rooms:Array.from({length:100},(_,i)=>({...rooms[0],name:{es:'Ambiente longitudinal con nombre extenso '+i,en:'Room '+i}})),box:scene.box};
 const result=withStylesHouseData(base,long,{es:true,PAGES,page:'a3p',model:null});assert.ok(result.houseData.tables>=8);let count=0;for(const m of result.svg.matchAll(/data-house-table="[^"]+" transform="translate\(([\d.]+) ([\d.]+)\)"[^>]*><rect width="([\d.]+)" height="([\d.]+)"/g)){const [x,y,w,h]=m.slice(1).map(Number);assert.ok(x+w<=result.W+.01&&y+h<=result.H+.01);assert.ok(x>=297||y>=420);count++}assert.equal(count,result.houseData.tables);
 const unknown=stylesHouseTables({rooms:[]},{es:true,model:null});assert.ok(unknown[0].rows.flat().includes('—'));assert.ok(!unknown.some(x=>x.id==='model'||x.id.startsWith('openings')));assert.ok(unknown[2].rows.flat().join(' ').includes('no vinculados'));
});
test('Actual Styles library house produces a physically larger readable data sheet without changing plan scale',async()=>{
 const fs=require('node:fs'),path=require('node:path');globalThis.window=globalThis;await import('../cad-dxf-parser.js');
 const {read,sheet,STYLES,PAGES}=await import('../styles/engine.mjs'),{withStylesHouseData}=await import('../styles/house-data.mjs');
 const raw=fs.readFileSync(path.resolve(__dirname,'../styles/example.dxf'),'utf8'),S=read(globalThis.CAD2DDxfParser.parse(raw,{explodeInserts:true,tagBlocks:true})),B=sheet(S,STYLES[0],{page:'a3p',scale:'50',es:true}),R=withStylesHouseData(B,S,{es:true,PAGES,page:'a3p'});
 assert.equal(S.rooms.length,4);assert.equal(R.scale,50);assert.equal(R.houseData.tables,5);assert.equal(R.houseData.paper,'a2l');
 const wide=sheet(S,STYLES[0],{page:'a3l',scale:'50',es:true}),large=withStylesHouseData(wide,S,{es:true,PAGES,page:'a3l',textScale:200});
 assert.equal(large.scale,50);assert.equal(large.houseData.tables,5);
 assert.ok(large.W*large.H<=841*594,'Use both margins before growing A1 to A0');
 assert.ok(R.svg.includes('62,07 m²'));assert.ok(R.svg.includes('75,18 m²'));assert.ok(!/\sdata-(?:entry|north)(?=\s|\/?>)(?!\s*=)/.test(R.svg),'packaged SVG uses valid XML attributes');
});
test('house documentation uses white or cream paper, never the palette; changes only known full-page paper',async()=>{
 const {housePaper,neutralHouseArtwork,withStylesHouseData}=await import('../styles/house-data.mjs');
 const amber={...base,svg:'<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="420mm" viewBox="0 0 297 420" fill="#17181c"><defs><rect width="297" height="420" fill="#f6b443"/></defs><rect width="297" height="420" fill="#cdcfda"/><rect x="12" y="20" width="80" height="50" fill="#f6b443"/><path d="M0 0L1 1" stroke="#17181c"/></svg>'};
 assert.equal(housePaper(), '#ffffff');assert.equal(housePaper('cream'),'#fff8e8');assert.equal(housePaper('#f6f2e8'),'#f6f2e8');assert.equal(housePaper('#f6b443'),'#ffffff');assert.equal(housePaper('#15171b'),'#ffffff');
 const r=withStylesHouseData(amber,scene,{es:true,PAGES,page:'a3p',model:null});assert.equal(r.scale,50);assert.equal(r.houseData.paperColor,'#ffffff');assert.equal(r.houseData.artPaperRetained,false);assert.match(r.svg,/<\/defs><rect width="297" height="420" fill="#ffffff"\/>/);assert.match(r.svg,/<rect x="12" y="20" width="80" height="50" fill="#f6b443"\/>/);assert.match(r.svg,/<defs><rect width="297" height="420" fill="#f6b443"\/><\/defs>/);assert.ok(r.svg.includes('data-house-paper="#ffffff"'));assert.ok(r.svg.includes('fill="#24272b"'));assert.ok(amber.svg.includes('fill="#cdcfda"'));
 const cream=withStylesHouseData(amber,scene,{PAGES,page:'a3p',model:null,paper:'cream'});assert.equal(cream.scale,50);assert.equal(cream.W,r.W);assert.equal(cream.H,r.H);assert.match(cream.svg,/<\/defs><rect width="297" height="420" fill="#fff8e8"\/>/);assert.ok(cream.svg.includes('data-house-paper="#fff8e8"'));
 const dark={...amber,svg:amber.svg.replace('fill="#17181c"','fill="#e8e6df"').replace('fill="#cdcfda"','fill="#15171b"')};
 const d=withStylesHouseData(dark,scene,{PAGES,page:'a3p',model:null,paper:'cream'});assert.ok(d.houseData.artPaperRetained);assert.match(d.svg,/<\/defs><rect width="297" height="420" fill="#15171b"\/>/);assert.ok(d.svg.includes('data-house-paper="#fff8e8"'));assert.ok(d.svg.includes('fill="#24272b"'));
 const geometry=amber.svg.replace('<rect width="297" height="420" fill="#cdcfda"/>','<rect x="12" width="297" height="420" fill="#cdcfda"/>');assert.equal(neutralHouseArtwork(geometry,297,420,'#ffffff').svg,geometry);
});
test('larger schedule type is packed before layout without resizing the original plan',async()=>{
 const {withStylesHouseData}=await import('../styles/house-data.mjs');
 const f=textScale=>withStylesHouseData(base,scene,{es:true,PAGES,page:'a3p',model,textScale});
 const initial=f(100);
 for(const pct of [115,125,150,175,200]){
  const r=f(pct);
  assert.equal(r.houseData.textScale,pct);
  assert.equal(r.scale,base.scale);assert.equal(r.houseData.baseW,base.W);assert.equal(r.houseData.baseH,base.H);
  assert.equal(r.houseData.rows,initial.houseData.rows);
  assert.ok(r.svg.includes('font-size="'+(2.9*pct/100).toFixed(3).replace(/0+$/,'').replace(/\.$/,'')+'"'));
  const blocks=[...r.svg.matchAll(/data-house-table="[^"]+" transform="translate\(([\d.]+) ([\d.]+)\)"[^>]*><rect width="([\d.]+)" height="([\d.]+)"/g)].map(x=>x.slice(1).map(Number));
  assert.equal(blocks.length,initial.houseData.tables);
  for(const [i,[x,y,w,h]] of blocks.entries()){
   assert.ok(x+w<=r.W+.01&&y+h<=r.H+.01&&(x>=base.W||y>=base.H));
   for(const [a,b,c,d] of blocks.slice(0,i))assert.ok(x>=a+c||a>=x+w||y>=b+d||b>=y+h);
  }
 }
 assert.equal(f(Infinity).svg,initial.svg);
});
