'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Styles top and open perspective dimensions are legible, toggle and export the same measured labels', {timeout:180000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'styles-perspective-dims-'));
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
  await call('Page.navigate',{url:base+'/styles/?lang=es'});
  await until('document.querySelector("#sheet svg")&&window.STYLES_APP?.scene');
  const choose=name=>ev('Array.from(document.querySelectorAll("#views button")).find(x=>x.textContent.trim()==='+JSON.stringify(name)+').click();true');
  const click=id=>ev('document.querySelector("#'+id+'").click();true');
  const labels=()=>ev('Array.from(document.querySelectorAll("#sheet [data-dims] text")).map(e=>({text:e.textContent,metres:Number(e.getAttribute("data-dim-metres")),size:Number(e.getAttribute("font-size"))}))');
  const exported=()=>ev('Array.from(new DOMParser().parseFromString(STYLES_APP.last.svg,"image/svg+xml").querySelectorAll("[data-dims] text")).map(e=>e.textContent)');
  await choose('Planta en perspectiva desde arriba');await until('document.querySelector("#sheet svg image")&&document.querySelector("#msg").textContent.includes("Planta en perspectiva desde arriba lista")');
  const first=await labels();assert.ok(first.length>=4);assert.ok(first.every(d=>d.metres>0&&d.size>=2.5&&d.text.endsWith(' m')));assert.deepEqual(await exported(),first.map(d=>d.text));
  const areaCount=await ev('document.querySelectorAll("#sheet [data-room-areas] text").length');assert.ok(areaCount>0);
  const folder=path.join(temp,'downloads');fs.mkdirSync(folder);await call('Page.setDownloadBehavior',{behavior:'allow',downloadPath:folder});
  const downloadSVG=async()=>{await click('svg');let f;for(let i=0;i<200;i++){f=fs.readdirSync(folder).find(s=>s.endsWith('.svg'));if(f)break;await sleep(50)}assert.ok(f,'SVG download missing');const name=path.join(folder,f),s=fs.readFileSync(name,'utf8');fs.unlinkSync(name);return s};
  const onSVG=await downloadSVG();assert.match(onSVG,/data-dimension-unit="m"/);for(const d of first)assert.ok(onSVG.includes('>'+d.text+'</text>'));
  await ev('document.querySelector("#styles-dimensions").click();true');assert.deepEqual(await labels(),[]);assert.deepEqual(await exported(),[]);assert.equal(await ev('document.querySelectorAll("#sheet [data-room-areas] text").length'),areaCount);
  const offSVG=await downloadSVG();assert.doesNotMatch(offSVG,/data-dim-metres=/);
  await click('styles-dimensions');assert.deepEqual(await labels(),first);assert.deepEqual(await exported(),first.map(d=>d.text));
  await ev('window.print=()=>{};true');await click('pdf');const printed=await ev('Array.from(document.querySelectorAll("#print [data-dims] text")).map(e=>e.textContent)');assert.deepEqual(printed,first.map(d=>d.text));
  const pdf=await call('Page.printToPDF',{printBackground:true,preferCSSPageSize:true});const bytes=Buffer.from(pdf.data,'base64');assert.equal(bytes.subarray(0,5).toString(),'%PDF-');assert.ok(bytes.length>1000);
  if(spawnSync('which',['pdftotext']).status===0){const f=path.join(temp,'cotas.pdf');fs.writeFileSync(f,bytes);const pd=spawnSync('pdftotext',[f,'-'],{encoding:'utf8'});assert.equal(pd.status,0);assert.match(pd.stdout,/\d,\d{2}\s*m/)}
  await choose('Casa abierta en axonometría');await until('document.querySelector("#sheet svg image")&&document.querySelector("#msg").textContent.includes("Casa abierta en axonometría lista")');
  const open=await labels();assert.ok(open.length>0);assert.deepEqual(await exported(),open.map(d=>d.text));await click('styles-dimensions');assert.deepEqual(await labels(),[]);assert.deepEqual(await exported(),[]);
  assert.deepEqual(errors.filter(s=>/styles\/app\.mjs|styles\/axo\.mjs/i.test(s)),[]);
  console.log('Styles top: '+first.length+' measured labels; actual SVG downloads ON/OFF, print source and PDF, open view '+open.length+' measured labels and toggle verified');
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
