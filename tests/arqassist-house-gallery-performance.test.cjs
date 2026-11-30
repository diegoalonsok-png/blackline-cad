const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','cad-block-browser.js'),'utf8');
test('ArqAssist validates four house cards, replaces rejected cards, and reuses earlier results',async()=>{
 const a=src.indexOf('const sanitaryGalleryResults=new Map()'),b=src.indexOf(' function paintWeb()',a);
 assert.ok(a>=0&&b>a);
 const run=new Function('assert',`return (async()=>{
  let webItems=Array.from({length:195},(_,i)=>({planId:'p'+i})),webEpoch=1,searchPage=0,houseMode=true,webMode=true,webStatus='',calls=[];
  const T=(a,b)=>a,paintWeb=()=>{};
  const window={CAD2D_SANITARY_PREVIEW:async id=>{calls.push(id);return id==='p1'?{issues:['invalid'],preview:null}:{issues:[],preview:'svg'};}};
  ${src.slice(a,b)}
  const settle=async()=>{for(let i=0;i<30;i++)await Promise.resolve()};
  assert.equal(filterSanitaryGallery(4),false);await settle();assert.equal(calls.length,4);
  assert.equal(filterSanitaryGallery(4),false);await settle();assert.equal(filterSanitaryGallery(4),true);
  assert.equal(calls.length,5);assert.ok(!webItems.some(x=>x.planId==='p1'));
  searchPage=1;assert.equal(filterSanitaryGallery(4),false);await settle();assert.equal(filterSanitaryGallery(4),true);assert.equal(calls.length,9);
  searchPage=0;assert.equal(filterSanitaryGallery(4),true);assert.equal(calls.length,9);
 })()`);
 await run(assert);
});
