'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib');
global.window=global;require('../cad-dxf-parser.js');
test('Styles large stock floor masks bound only the projected white footprint without changing artwork',async()=>{
 const {read,PAGES}=await import('../styles/engine.mjs'),{interiorModel,interiorSheet}=await import('../styles/interior.mjs'),{withStylesHouseData}=await import('../styles/house-data.mjs');
 const W=420,H=594,mask=/<mask id="real(?:PlanFloor|SectionFloor|SectionCeiling|OverheadFloor)" maskUnits="userSpaceOnUse" x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)" mask-type="luminance"><path d="([^"]*)" fill="#ffffff"/g;
 for(const file of ['styles/example.dxf','assets/arq-tipologias/v1/T-3D-L-110a.dxf.gz','assets/ambientes/v1/amb-casa-2p-01.dxf']){
  let bytes=fs.readFileSync(file);if(file.endsWith('.gz'))bytes=zlib.gunzipSync(bytes);const scene=read(CAD2DDxfParser.parse(bytes.toString(),{explodeInserts:true,tagBlocks:true})),source=JSON.stringify(scene),M=interiorModel(scene);
  const opts={W,H,room:M.rooms.length-1,perspectivePlan:true,look:'amber',enhanced:true,sunlight:true,sunStrength:65,shadowStrength:71};
  const start=performance.now(),r=interiorSheet(M,opts),renderMs=performance.now()-start,all=Array.from(r.svg.matchAll(mask));assert.equal(all.length,4);
  let area=0;for(const m of all){const [x,y,w,h]=m.slice(1,5).map(Number);assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=W&&y+h<=H);area+=w*h;for(const q of m[5].matchAll(/(?:M|L)(-?[\d.]+),(-?[\d.]+)/g)){const px=+q[1],py=+q[2];if(px>=0&&px<=W&&py>=0&&py<=H){assert.ok(px>=x&&px<=x+w&&py>=y&&py<=y+h,'visible footprint is inside padded mask')}}}
  assert.ok(area/(4*W*H)<.5,'aggregate floor-mask allocation less than half the former page-wide mask region');
  assert.ok(r.svg.includes('data-detail-material')&&r.svg.includes('data-cast-shadows')&&r.svg.includes('data-solar-face-light'));assert.ok(!r.svg.includes('NaN'));
  const t=performance.now(),house=withStylesHouseData(r,scene,{PAGES,page:'a2p'});const houseMs=performance.now()-t;assert.ok(house.svg.includes('data-house-table'));assert.deepEqual(Array.from(house.svg.matchAll(mask),m=>m[0]),all.map(m=>m[0]));assert.equal(JSON.stringify(scene),source);assert.equal(r.svg,interiorSheet(M,opts).svg);
  console.log(file,{renderMs:Math.round(renderMs),houseMs:Math.round(houseMs),svgBytes:Buffer.byteLength(r.svg),polygons:(r.svg.match(/<polygon/g)||[]).length,maskRatio:area/(4*W*H)});
 }
});
