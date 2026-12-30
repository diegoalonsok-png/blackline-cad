'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Nordic Teal in Styles plan, perspective, section, and printable PDF', {timeout:330000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'styles-color-print-'));
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost'),p=decodeURIComponent(u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname),file=path.resolve(root,'.'+p);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
  fs.readFile(file,(err,data)=>{if(err){res.writeHead(404).end();return}
   const T={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
   res.setHeader('Content-Type',T[path.extname(file)]||'application/octet-stream');res.end(data)
  })
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 const browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-webgl','--remote-allow-origins=*','--remote-debugging-port=0','--user-data-dir='+temp,'about:blank'],{stdio:['ignore','ignore','pipe']});
 let ws=null,stderr='';browser.stderr.on('data',c=>{stderr=(stderr+c).slice(-3000)});
 try{
  const portFile=path.join(temp,'DevToolsActivePort');for(let i=0;i<200&&!fs.existsSync(portFile);i++)await sleep(100);
  assert.ok(fs.existsSync(portFile),'Chrome startup: '+stderr);
  const port=fs.readFileSync(portFile,'utf8').split('\n')[0],target=await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();
  ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});
  let next=0;const pending=new Map(),errors=[];
  ws.addEventListener('message',e=>{const m=JSON.parse(String(e.data));if(m.method==='Runtime.exceptionThrown')errors.push(m.params?.exceptionDetails?.exception?.description||m.params?.exceptionDetails?.text||'exception');if(m.method==='Runtime.consoleAPICalled'&&m.params?.type==='error'){const s=m.params.args.map(a=>a.value||a.description).join(' ');if(/shader|webglprogram/i.test(s))errors.push(s)}const r=pending.get(m.id);if(!r)return;pending.delete(m.id);clearTimeout(r.timer);m.error?r.no(Error(JSON.stringify(m.error))):r.ok(m.result)});
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},method==='Page.printToPDF'?120000:45000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/styles/?lang=en&look=amber'});
  await until('STYLES_APP?.last&&document.querySelector("#sheet svg")');
  const click=id=>ev('document.querySelector("#'+id+'").click();true');
  const set=(id,v)=>ev('(()=>{const x=document.querySelector("#'+id+'");x.value='+JSON.stringify(String(v))+';x.dispatchEvent(new Event("change"));return true})()');
  const evidence=process.env.NORDIC_TEAL_EVIDENCE_DIR;if(evidence)fs.mkdirSync(evidence,{recursive:true});
  const choose=()=>ev('(()=>{const b=[...document.querySelectorAll("#styles button")].find(x=>x.textContent==="Nordic Teal");if(!b)return false;b.click();return true})()');
  const view=name=>ev('(()=>{const b=[...document.querySelectorAll("#views button")].find(x=>x.textContent==='+JSON.stringify(name)+');if(!b)return false;b.click();return true})()');
  const screenshot=async n=>{if(evidence)fs.writeFileSync(path.join(evidence,n+'.png'),Buffer.from((await call('Page.captureScreenshot',{format:'png'})).data,'base64'))};
  assert.equal(await choose(),true);await until('STYLES_APP.last.svg.includes("#747b7d")&&STYLES_APP.last.svg.includes("#e2e6e7")');
  assert.equal(await ev('document.querySelector("#styles [aria-checked=true]").textContent'),"Nordic Teal");
  const source=await ev('JSON.stringify(STYLES_APP.scene.box)');
  assert.ok(await ev('STYLES_APP.last.svg.includes("data-detail-floor")'));await screenshot('nordic-teal-plan');
  assert.equal(await view('Perspective plan + perspective section'),true);
  await until('document.querySelector("#sheet [data-section]")');
  assert.equal(await choose(),true);await until('STYLES_APP.last.svg.includes("#e2e6e7")&&STYLES_APP.last.svg.includes("#747b7d")');
  await screenshot('nordic-teal-section');assert.equal(await ev('JSON.stringify(STYLES_APP.scene.box)'),source);
  const paper=await ev('({W:STYLES_APP.last.W,H:STYLES_APP.last.H})');
  await ev('window.print=()=>{};document.querySelector("#pdf").click();true');
  await until('document.querySelector("#print>svg")');assert.ok(await ev('document.querySelector("#print>svg").outerHTML.includes("#e2e6e7")'));
  const pdf=Buffer.from((await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true})).data,'base64');assert(pdf.length>10000);
  const box=pdf.toString('latin1').match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);assert(box&&Math.abs(+box[1]-paper.W*72/25.4)<3&&Math.abs(+box[2]-paper.H*72/25.4)<3);
  if(evidence)fs.writeFileSync(path.join(evidence,'nordic-teal-section.pdf'),pdf);
  await ev('window.dispatchEvent(new Event("afterprint"));true');
  assert.equal(await view('Open house, axonometric'),true);await until('document.querySelector("#sheet svg image")');
  assert.equal(await choose(),true);await until('STYLES_APP.last.svg.includes("#e2e6e7")&&document.querySelector("#sheet svg image")');
  await screenshot('nordic-teal-axon');assert.equal(await ev('JSON.stringify(STYLES_APP.scene.box)'),source);
  const image=await ev('document.querySelector("#sheet svg image").getAttribute("href")||document.querySelector("#sheet svg image").getAttribute("xlink:href")');assert(image.startsWith('data:image/'));assert(image.length>10000);
  if(evidence)fs.writeFileSync(path.join(evidence,'nordic-teal-axon-render.png'),Buffer.from(image.slice(image.indexOf(',')+1),'base64'));
  assert.equal(await view('Plan in perspective, from above'),true);
  await until('STYLES_APP.last.svg.includes("#e2e6e7")&&document.querySelector("#sheet svg image")');
  await screenshot('nordic-teal-overhead');assert.equal(await ev('JSON.stringify(STYLES_APP.scene.box)'),source);
  await click('lang');assert.equal(await ev('document.querySelector("#styles [aria-checked=true]").textContent'),"Nórdico turquesa");
  assert.deepEqual(errors,[]);
 }finally{ws?.close();browser.kill();server.close();await sleep(300);fs.rmSync(temp,{recursive:true,force:true})}
});
