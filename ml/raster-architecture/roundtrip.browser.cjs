/* Research artifacts only: actual local DWG worker round-trip for compiled
 proposal (clearly NOT APPROVED), not site publication or symbol validation. */
'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
require('../../cad-dxf-parser.js');
async function main(){
 const dir=process.argv[2],names=(await fs.readdir(dir)).filter(n=>n.endsWith('-proposal-NOT-APPROVED.dxf')).sort();
 if(!names.length){console.log('NO PROPOSAL DXF: cannot claim learned roundtrip');return;}
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const report=[];try{
  const page=await browser.newPage();await page.goto('http://127.0.0.1:8765/convert/plan-vectorize.html',{waitUntil:'load'});
  for(const name of names.slice(0,2)){
   const src=await fs.readFile(path.join(dir,name),'utf8');
   const result=await page.evaluate(async text=>{
    function convert(buf,direction){return new Promise((ok,no)=>{const w=new Worker('/cad-dwg-local-worker.js',{type:'module'}),timer=setTimeout(()=>{w.terminate();no(Error('worker timeout '+direction))},180000);w.onmessage=e=>{clearTimeout(timer);w.terminate();e.data.error?no(Error(e.data.error)):ok(e.data.output)};w.onerror=e=>{clearTimeout(timer);w.terminate();no(Error(e.message))};w.postMessage({bytes:buf,direction,allowPartial:false},[buf])})}
    const dwg=await convert(new TextEncoder().encode(text).buffer,'dxf-dwg'),head=new TextDecoder().decode(dwg.slice(0,6)),data=Array.from(new Uint8Array(dwg)),dxf=await convert(dwg,'dwg-dxf');
    return {head,data,dxf:new TextDecoder().decode(dxf)};
   },src);
   assert.match(result.head,/^AC10\d{2}$/);
   const rawA=CAD2DDxfParser.parse(src),rawB=CAD2DDxfParser.parse(result.dxf),A=CAD2DDxfParser.parse(src,{explodeInserts:true}),B=CAD2DDxfParser.parse(result.dxf,{explodeInserts:true});assert.equal(B.unitCode,6);
   for(const l of ['A-WALL-CANDIDATE','A-DOOR-CANDIDATE','A-WINDOW-CANDIDATE'])assert.equal(rawB.entities.filter(e=>e.layer===l&&e.type==='blockRef').length,rawA.entities.filter(e=>e.layer===l&&e.type==='blockRef').length,l);
   const pt=p=>[+p.x.toFixed(4),+p.y.toFixed(4)],doors=m=>m.entities.filter(e=>e.layer==='A-DOOR-CANDIDATE'&&['line','arc'].includes(e.type)).map(e=>e.type==='line'?JSON.stringify(['line',...[pt(e.a),pt(e.b)].sort()]):JSON.stringify(['arc',pt(e.c),+e.r.toFixed(4),...[e.a0,e.a1].map(t=>pt({x:e.c.x+e.r*Math.cos(t),y:e.c.y+e.r*Math.sin(t)})).sort()])).sort();
   assert.deepEqual(doors(B),doors(A),'editable door LINE and ARC geometry retained');
   await fs.writeFile(path.join(dir,name.replace('.dxf','.dwg')),Buffer.from(result.data));await fs.writeFile(path.join(dir,name.replace('.dxf','-roundtrip.dxf')),result.dxf);
   report.push({name,header:result.head,doors:doors(B).length/2,reviewOnly:true});
  }
  console.log('RESEARCH DWG ROUNDTRIP '+JSON.stringify(report));await fs.writeFile(path.join(dir,'roundtrip.json'),JSON.stringify(report,null,2));
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
