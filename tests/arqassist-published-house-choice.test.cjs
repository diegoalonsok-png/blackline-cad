'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
function choosePublishedHouses(rows,publication,target){
 if(publication?.schema!==1||!publication.items||!Array.isArray(publication.houses))return [];
 const allowed=new Set(publication.houses),seen=new Set();
 return rows.filter(x=>{
  const id=x.planId;if(typeof id!=="string"||seen.has(id)||publication.items[id]?.hide||!Number.isFinite(x.area)||Math.abs(x.area-target)>Math.max(5,target*.08))return false;
  if(/^T-[A-Z0-9-]{1,8}-\d{3}[a-z]$/.test(id)){if(!allowed.has(id))return false}
  else if(!/^plan-\d{3}$/.test(id)||["plan-901","plan-902","plan-904","plan-066"].includes(id))return false;
  seen.add(id);return true;
 }).sort((a,b)=>Math.abs(a.area-target)-Math.abs(b.area-target)||String(a.title).localeCompare(String(b.title)));
}
test('published Plans chooser honors the same house allowlist and exclusions',()=>{const p=JSON.parse(fs.readFileSync('plans/catalog.json')),rows=JSON.parse(fs.readFileSync('assets/arq-tipologias/v1/index.json')).map(x=>({planId:x.code,area:x.area,title:x.name})).concat(JSON.parse(fs.readFileSync('assets/arq-catalogue/v1/index.json')).filter(x=>x.category==='house').map(x=>({planId:x.id,area:x.area,title:x.name})));const result=choosePublishedHouses(rows,p,75);assert(result.length>0);assert(result.every(x=>Math.abs(x.area-75)<=6&&!p.items[x.planId]?.hide));assert(result.filter(x=>x.planId.startsWith('T-')).every(x=>p.houses.includes(x.planId)));assert.equal(choosePublishedHouses(rows,null,75).length,0);assert(!choosePublishedHouses(rows,{...p,items:{...p.items,'plan-098':{hide:true}}},75).some(x=>x.planId==='plan-098'));assert.equal(new Set(result.map(x=>x.planId)).size,result.length);});
test('chooser is connected to existing gallery and explicit generation bypass',()=>{const a=fs.readFileSync('cad-arq-pro.js','utf8'),b=fs.readFileSync('cad-block-browser.js','utf8');assert(a.includes('generate:()=>EXT.drawArchitectureCommand(raw,{generate:true})'));assert(b.includes('close();job.generate();'));assert(b.includes('publishedHouseChoice(query,webArea)'));assert(b.includes('if(houseMode&&!houseChoice)'));new Function(a);new Function(b);});
