'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Styles house documentation neutral white and cream paper', {timeout:240000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'styles-house-paper-'));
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
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},45000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});

  await call('Page.navigate',{url:base+'/styles/?lang=en'});
  await until('window.STYLES_APP?.last&&document.querySelector("#house-data-paper")');
  const click=()=>ev('document.querySelector("#house-data-sheet").click();true');
  const on=()=>until('STYLES_APP.last?.houseData&&document.querySelector("#sheet [data-styles-house-data]")');
  const off=()=>until('STYLES_APP.last&&!STYLES_APP.last.houseData&&!document.querySelector("#sheet [data-styles-house-data]")');
  const pickStyle=name=>ev('Array.from(document.querySelectorAll("#styles button")).find(x=>x.textContent.trim()==='+JSON.stringify(name)+').click();true');
  const choosePaper=value=>ev('(()=>{const x=document.querySelector("#house-data-paper");x.value='+JSON.stringify(value)+';x.dispatchEvent(new Event("change"));return true})()');
  const state=()=>ev('(()=>{const b=STYLES_APP.last,s=document.querySelector("#sheet > svg")||document.querySelector("#sheet svg"),art=s.querySelector("[data-styles-original-drawing] > svg")||s;return {W:b.W,H:b.H,k:b.scale??null,svg:b.svg,meta:b.houseData||null,paper:s.querySelector(":scope > rect")?.getAttribute("fill"),drawingPaper:art.querySelector(":scope > rect")?.getAttribute("fill"),ink:art.getAttribute("fill"),tables:[...s.querySelectorAll("[data-house-table]")].map(x=>({paper:x.querySelector("rect")?.getAttribute("fill"),ink:x.getAttribute("fill")})),geometry:[...art.querySelectorAll("path,polygon,line,image")].map(x=>[x.tagName,x.getAttribute("d"),x.getAttribute("points"),x.getAttribute("stroke"),x.getAttribute("fill"),x.getAttribute("href")?.slice(0,100)]).join(";"),visible:!document.querySelector("#house-data-paper-wrap").hidden}})()');
  await ev('(()=>{const p=document.querySelector("#page"),s=document.querySelector("#scale");p.value="a3p";p.dispatchEvent(new Event("change"));s.value="50";s.dispatchEvent(new Event("change"));return true})()');
  await pickStyle('Amber');await until('STYLES_APP.last');const amber=await state();assert.equal(amber.visible,false);assert.equal(amber.drawingPaper,'#cdcfda');
  await click();await on();let a=await state();assert.equal(a.visible,true);assert.equal(a.meta.paperColor,'#ffffff');assert.equal(a.paper,'#ffffff');assert.equal(a.drawingPaper,'#ffffff');assert.equal(a.k,amber.k);assert.equal(a.geometry,amber.geometry);assert.ok(a.W*a.H>amber.W*amber.H);assert.ok(a.tables.every(x=>x.paper==='#ffffff'&&x.ink==='#24272b'));
  await choosePaper('cream');await until('STYLES_APP.last?.houseData?.paperColor==="#fff8e8"');let cream=await state();assert.equal(cream.W,a.W);assert.equal(cream.H,a.H);assert.equal(cream.k,a.k);assert.equal(cream.paper,'#fff8e8');assert.equal(cream.drawingPaper,'#fff8e8');assert.ok(cream.tables.every(x=>x.paper==='#fff8e8'&&x.ink==='#24272b'));assert.equal(cream.geometry,amber.geometry);
  await click();await off();assert.equal((await state()).drawingPaper,amber.drawingPaper);assert.equal((await state()).visible,false);
  await pickStyle('Blueprint');await until('STYLES_APP.last');const dark=await state();assert.equal(dark.drawingPaper,'#1f4488');
  await click();await on();const d=await state();assert.equal(d.paper,'#fff8e8');assert.equal(d.drawingPaper,dark.drawingPaper);assert.equal(d.meta.artPaperRetained,true);assert.equal(d.ink,dark.ink);assert.equal(d.geometry,dark.geometry);assert.equal(d.k,dark.k);assert.ok(d.tables.every(x=>x.paper==='#fff8e8'&&x.ink==='#24272b'));
  const svg=await ev('(async()=>{const saved=URL.createObjectURL,old=HTMLAnchorElement.prototype.click;let blob;URL.createObjectURL=b=>{blob=b;return saved.call(URL,b)};HTMLAnchorElement.prototype.click=function(){};try{document.querySelector("#svg").click();return await blob.text()}finally{URL.createObjectURL=saved;HTMLAnchorElement.prototype.click=old}})()');assert.equal(svg,d.svg);assert.match(svg,/data-house-paper="#fff8e8"/);
  const print=await ev('(()=>{window.print=()=>{};document.querySelector("#pdf").click();return document.querySelector("#print svg").outerHTML})()');assert.ok(print.includes('data-house-paper="#fff8e8"'));const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true});assert.ok(pdf.data.length>3000);const media=Buffer.from(pdf.data,'base64').toString('latin1').match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);assert.ok(media);assert.ok(Math.abs(+media[1]-d.W*72/25.4)<3&&Math.abs(+media[2]-d.H*72/25.4)<3);
  const png=await ev('(async()=>{const saved=URL.createObjectURL,old=HTMLAnchorElement.prototype.click;try{return await new Promise((ok,no)=>{const timer=setTimeout(()=>no(Error("PNG timeout")),20000);URL.createObjectURL=b=>{if(b.type==="image/png"){clearTimeout(timer);b.arrayBuffer().then(bytes=>{const d=new DataView(bytes);ok({size:b.size,width:d.getUint32(16),height:d.getUint32(20)})},no)}return saved.call(URL,b)};HTMLAnchorElement.prototype.click=function(){};document.querySelector("#png").click()})}finally{URL.createObjectURL=saved;HTMLAnchorElement.prototype.click=old}})()');assert.ok(png.size>10000);assert.ok(Math.abs(png.width/png.height-d.W/d.H)<.002);
  await click();await off();assert.equal((await state()).drawingPaper,dark.drawingPaper);
  assert.deepEqual(errors.filter(s=>s.includes('styles/app.mjs')||s.includes('styles/house-data.mjs')),[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});