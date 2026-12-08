'use strict';
// Local browser benchmark. Never sends load traffic to the public deployment.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),os=require('node:os');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.wasm':'application/wasm','.png':'image/png','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');const p=path.resolve(root,'.'+decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));if(!p.startsWith(root+path.sep)){res.writeHead(403).end();return;}fs.readFile(p,(e,b)=>{if(e){res.writeHead(404).end();return;}res.setHeader('Content-Type',types[path.extname(p)]||'application/octet-stream');res.end(b);});});
const sizes=[1000,5000,10000];const out=process.env.CAD_BENCH_OUT||'cad-browser-performance.json';
const report={date:new Date().toISOString(),commit:process.env.GITHUB_SHA||null,environment:{platform:process.platform,cpu:os.cpus()[0]?.model,logicalCpus:os.cpus().length,memoryGiB:Math.round(os.totalmem()/1073741824*10)/10,viewport:[1440,900],headless:true},scope:'Synthetic mixed 2D geometry; local Chromium, no guarantee for real projects or other browsers',targets:{p95FrameIntervalMs:33.4,p95FullDrawMs:33.4,importMs:5000,dxfExportMs:5000},cases:[]};
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{browser=await chromium.launch({headless:true});report.environment.browser=browser.version();
for(const count of sizes){const page=await browser.newPage({viewport:{width:1440,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.dismiss());await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'load',timeout:60000});await page.waitForFunction(()=>window.CAD2D_CORE&&window.CAD2DDxfParser);
const result=await page.evaluate(async count=>{
 const C=window.CAD2D_CORE,S=C.state;const wait=()=>new Promise(r=>requestAnimationFrame(r));const pct=(a,p)=>{const b=a.slice().sort((x,y)=>x-y);return b.length?b[Math.ceil(b.length*p)-1]:null};
 S.unit='m';S.selected=[];S.entities=[];S.blocks={};S.history=[];S.future=[];S.nextId=1;
 const layer=S.layers.find(x=>x.id==='0')||S.layers[0];if(!layer)throw Error('No drawing layer');
 const common=()=>({id:S.nextId++,layer:layer.id,color:layer.color||'#ffffff',lineweight:.25});
 for(let i=0;i<count;i++){const x=(i%100)*2,y=Math.floor(i/100)*2;const b=common();
 switch(i%5){case 0:S.entities.push({...b,type:'line',a:{x,y},b:{x:x+1.4,y:y+.8}});break;
 case 1:S.entities.push({...b,type:'polyline',pts:[{x,y},{x:x+1.5,y},{x:x+1.5,y:y+1.2},{x,y:y+1.2}],closed:true});break;
 case 2:S.entities.push({...b,type:'circle',c:{x:x+.65,y:y+.65},r:.55});break;
 case 3:S.entities.push({...b,type:'rect',a:{x,y},b:{x:x+1.3,y:y+1.3}});break;
 default:S.entities.push({...b,type:'line',a:{x,y:y+1.2},b:{x:x+1.4,y}});}}
 C.updateAll();C.zoomExtents();await wait();await wait();
 let t=performance.now();const dxf=C.dxf.build(S.entities,'benchmark',S.layers),exportMs=performance.now()-t;
 t=performance.now();const parsed=window.CAD2DDxfParser.parse(dxf),importMs=performance.now()-t;
 if(parsed.entities.length!==count||parsed.warnings.length)throw Error('DXF fidelity: '+JSON.stringify({expected:count,actual:parsed.entities.length,warnings:parsed.warnings}));
 const initial={...S.view},frames=[];let prev=await wait();
 for(let i=0;i<90;i++){const z=1+0.4*Math.sin(i/12);S.view.scale=initial.scale*z;S.view.ox=initial.ox+80*Math.sin(i/10);S.view.oy=initial.oy+55*Math.cos(i/10);C.schedule();const now=await wait();frames.push(now-prev);prev=now;}
 await wait();const draws=C.perfFrames().slice(-90);
 return {count,entitiesAfterRoundtrip:parsed.entities.length,warnings:parsed.warnings,unitCode:parsed.unitCode,dxfBytes:new TextEncoder().encode(dxf).length,exportMs,importMs,p95FrameIntervalMs:pct(frames,.95),medianFrameIntervalMs:pct(frames,.5),p95FullDrawMs:pct(draws,.95),fullDrawSamples:draws.length,frameSamples:frames.length,heapBytes:performance.memory?.usedJSHeapSize??null};
},count);
result.pageErrors=errors;result.targetMet=result.unitCode===6&&result.pageErrors.length===0&&result.fullDrawSamples>0&&result.p95FrameIntervalMs<=report.targets.p95FrameIntervalMs&&result.p95FullDrawMs<=report.targets.p95FullDrawMs&&result.importMs<=report.targets.importMs&&result.exportMs<=report.targets.dxfExportMs;report.cases.push(result);console.log(JSON.stringify(result));await page.close();}
}catch(e){report.error=String(e.stack||e);process.exitCode=1;}finally{if(browser)await browser.close();server.close();fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');}
if(report.cases.length!==sizes.length)process.exitCode=1;
if(process.env.CAD_BENCH_STRICT==='1'&&report.cases.filter(c=>c.count===5000).some(c=>!c.targetMet))process.exitCode=1;
})();
