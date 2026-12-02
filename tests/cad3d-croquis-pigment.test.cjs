const test=require('node:test');
const assert=require('node:assert/strict');
const studio=require('../cad3d-croquis-studio.js');
const {scene}=require('../ml/render/gbuffer_scenes.cjs');

test('watercolour styles return a wash map; other styles do not',()=>{
 const gb=scene(1,0);
 for(const style of ['acuarela','sucio']){
  const {rgba,wash}=studio.paintLayers(gb,{style,seed:7});
  assert.equal(rgba.length,gb.w*gb.h*4);
  assert(wash instanceof Int32Array&&wash.length===gb.w*gb.h,style);
  for(let i=0;i<wash.length;i++)if(!gb.id[i])assert(wash[i]===0||wash[i]===1,'background is paper or sky wash');
  assert(wash.some((v,i)=>gb.id[i]&&v>1),'faces carry their own wash');
 }
 for(const style of ['estudio','plumilla','lineaclara'])assert.equal(studio.paintLayers(gb,{style}).wash,null,style);
});

test('paint() keeps its public result: same pixels as paintLayers().rgba',()=>{
 const gb=scene(2,1);
 for(const style of ['acuarela','estudio'])assert.deepEqual(Array.from(studio.paint(gb,{style,seed:3})),Array.from(studio.paintLayers(gb,{style,seed:3}).rgba));
});

test('pigment pass is deterministic, opaque and only darkens/pools pigment',()=>{
 const gb=scene(3,0);
 const run=()=>{const l=studio.paintLayers(gb,{style:'acuarela',seed:7});return studio.pigment(l.rgba,gb.w,gb.h,l.wash,{style:'acuarela',seed:7});};
 const a=run(),b=run();
 assert.deepEqual(Array.from(a),Array.from(b));
 for(let i=3;i<a.length;i+=4)assert.equal(a[i],255);
 const base=studio.paintLayers(gb,{style:'acuarela',seed:7}).rgba;
 let changed=0;for(let i=0;i<a.length;i++)if(a[i]!==base[i])changed++;
 assert(changed>a.length*.05,'washes are actually transformed');
 const plain=new Uint8ClampedArray(base);
 assert.equal(studio.pigment(plain,gb.w,gb.h,null,{style:'estudio'}),plain,'no wash map → untouched');
});
