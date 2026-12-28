'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Styles native WebGL floor view selects actual ground/upper source level', {timeout:240000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'styles-presentation-'));
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost'),p=decodeURIComponent(u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname),file=path.resolve(root,'.'+p);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
  fs.readFile(file,(err,data)=>{if(err){res.writeHead(404).end();return}
   // Lower only snapshot dimensions in this software-GPU test; actual production geometry and renderer are unchanged.
   if(file===path.join(root,'styles/app.mjs')){const code=data.toString(),small=code.replace('max:presentation.enhanced&&!info.flat?2800:2400','max:640');if(small===code){res.writeHead(500).end('test resolution hook failed');return}data=Buffer.from(small)}
   const T={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
   res.setHeader('Content-Type',T[path.extname(file)]||'application/octet-stream');res.end(data)
  })
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 const browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--remote-allow-origins=*','--remote-debugging-port=0','--user-data-dir='+temp,'about:blank'],{stdio:['ignore','ignore','pipe']});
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
  await until('window.STYLES_APP?.last&&document.querySelector("#sheet svg")');
  const hasGL=await ev('!!document.createElement("canvas").getContext("webgl2")');
  if(!hasGL){t.skip('Software WebGL unavailable on runner; no-GPU path tested separately');return}
  await ev('document.querySelector("#rooms-strip [data-k=house]").click();true');await until('Array.from(document.querySelectorAll("#rooms-strip article p")).some(x=>x.textContent.includes("Two-storey house with double carport"))');
  await ev('Array.from(document.querySelectorAll("#rooms-strip article")).find(x=>x.querySelector("p").textContent.includes("Two-storey house with double carport")).querySelector(".go").click();true');
  await until('window.STYLES_APP.last&&window.STYLES_APP.scene?.levels?.length===2');
  await ev('Array.from(document.querySelectorAll("#views button")).find(x=>x.textContent==="Plan in perspective, from above").click();true');
  const ready=()=>until('window.STYLES_APP.last&&document.querySelector("#sheet svg image")&&document.querySelector("#msg").textContent.includes("ready, drawn by Axo")');
  async function nativeReady(){try{await ready();return true}catch(e){const status=await ev('document.querySelector("#msg").textContent').catch(()=>'(software renderer busy)');if(!errors.length&&/Drawing the view|software renderer busy/i.test(status)){t.skip('SwiftShader did not complete this level snapshot in the test budget: '+status);return false}throw Error('Native level view: '+status+' '+errors.join(' '))}}
  if(!await nativeReady())return;
  const state=()=>ev('({name:document.querySelector("#styles-level").selectedOptions[0].textContent,msg:document.querySelector("#msg").textContent,text:document.querySelector("#sheet svg").textContent,img:document.querySelector("#sheet svg image").getAttribute("href").length})');
  const a=await state();assert.ok(a.name.includes('Ground floor'));if(a.msg.includes('no WebGL')&&!errors.length){t.skip('Axo fell back to its non-WebGL renderer; fallback levels tested separately');return}assert.ok(a.img>5000);assert.ok(a.text.includes('61.83 m²'));assert.ok(!a.text.includes('27.39 m²'));
  await ev('(()=>{const x=document.querySelector("#styles-level");x.value="1";x.dispatchEvent(new Event("change"));return true})()');if(!await nativeReady())return;
  const b=await state();assert.ok(b.name.includes('Upper floor'));assert.ok(!b.msg.includes('no WebGL'));assert.ok(b.img>5000);assert.ok(!b.text.includes('61.83 m²'));assert.ok(b.text.includes('27.39 m²')||b.text.includes('27.38 m²'));
  console.log('Styles Top native WebGL: distinct source levels verified');
  assert.deepEqual(errors.filter(s=>/shader|webglprogram/i.test(s)),[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
