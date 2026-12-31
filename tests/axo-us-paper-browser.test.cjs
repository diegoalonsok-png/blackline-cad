'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const locale='es';test('browser: US architecture paper, editable regional presets and real PDF sizes', {timeout:300000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){assert.fail('Chrome not installed')}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'cad-a1-handoff-'));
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
  const handle=e=>{const m=JSON.parse(String(e.data));if(m.method==='Runtime.exceptionThrown')errors.push(m.params?.exceptionDetails?.exception?.description||m.params?.exceptionDetails?.text||'exception');if(m.method==='Runtime.consoleAPICalled'&&m.params?.type==='error'){const s=m.params.args.map(a=>a.value||a.description).join(' ');if(/shader|webglprogram/i.test(s))errors.push(s)}const r=pending.get(m.id);if(!r)return;pending.delete(m.id);clearTimeout(r.timer);m.error?r.no(Error(JSON.stringify(m.error))):r.ok(m.result)};ws.addEventListener('message',handle);
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},45000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Page.addScriptToEvaluateOnNewDocument',{source:'try{localStorage.setItem("blackline-axo-auto-set","0")}catch{}'});await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});


  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('AXO?.ready');await ev('document.querySelector("#models").click();true');await until('document.querySelector("#grid button[data-k=house]")');await ev('document.querySelector("#grid button[data-k=house]").click();true');await until('AXO?.spec?.type==="house"&&AXO.model?.parts?.some(p=>p.t==="wall")');

  await ev('document.querySelector("#sheet-auto").click();true');await until('document.querySelector("#sheets[open]")||document.querySelector("dialog.foreman[open] [data-do=go]")');
  if(await ev('!!document.querySelector("dialog.foreman[open] [data-do=go]")'))await ev('document.querySelector("dialog.foreman[open] [data-do=go]").click();true');
  await until('document.querySelector("#sheets[open]")?.sheet()?.views.length');
  const before=await ev('(()=>{const a=document.querySelector("#sheets").sheet();return [a.k,a.family,a.name,a.w,a.h]})()');
  assert.equal(await ev('[...document.querySelector("#sheet-title-template").options].map(x=>x.value).join(",")'),'auto,US,DIN,IRAM');
  await ev('document.querySelector("#sheet-region-format").click();true');
  await ev('(()=>{const e=document.querySelector("#sheet-level-region");e.value="US";e.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  const groups=await ev('[...document.querySelectorAll("#sheets select")].map(x=>[...x.querySelectorAll("optgroup")].map(o=>({label:o.label,values:[...o.querySelectorAll("option")].map(n=>+n.value)}))).find(g=>g.length===2&&g[0].values.includes(48)&&g[1].values.includes(120))');
  assert(groups,JSON.stringify(groups));assert(groups[0].values.includes(24)&&groups[0].values.includes(8));assert(groups[1].values.includes(1200));
  assert.deepEqual(await ev('(()=>{const a=document.querySelector("#sheets").sheet();return [a.k,a.family,a.name,a.w,a.h]})()'),before);
  const K=require('../cad-sheets.js');
  for(const [family,name,template,k,w,h] of [['arch','D','US',48,914.4,609.6],['arch','D','US',24,914.4,609.6],['arch','D','US',8,914.4,609.6],['ansi','D','US',120,863.6,558.8],['iso','A1','DIN',50,841,594],['iso','A1','IRAM',100,841,594]]){
    const S=K.sheet({family,name,titleTemplate:template,usResidential:family==='arch',approvalStamp:template==='US'?3.5:0,lang:'en',fields:{title:'PHYSICAL SCALE PROOF',number:'A-101'}});
    assert(Math.abs(S.w-w)<.001&&Math.abs(S.h-h)<.001);if(template==='US'){assert(S.approvalStampRect);assert(Math.abs(S.approvalStampRect.w-88.9)<.001);assert(S.room.x+S.room.w<S.block.x);assert(S.texts.some(t=>t.text==='A-101'&&t.size===9.525));}
    const q=1000/k,svg=K.svg(S,'<g><path id="proof-line" d="M '+(S.room.x+10)+' '+(S.room.y+20)+' h '+q+'" stroke="black" stroke-width=".2"/><text x="'+(S.room.x+10)+'" y="'+(S.room.y+27)+'" font-size="2.38125">'+K.scaleName(k,template==='US')+'</text></g>');
    const html='<!doctype html><style>@page{size:'+w+'mm '+h+'mm;margin:0}html,body{margin:0}svg{display:block}</style>'+svg;
    const frame=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:frame.frameTree.frame.id,html});await until('document.querySelector("svg")');
    const measured=await ev('document.querySelector("#proof-line").getTotalLength()');assert(Math.abs(measured-q)<.001);
    const pdf=Buffer.from((await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true})).data,'base64'),file=path.join(temp,'proof-'+family+'-'+name+'-'+k+'.pdf');fs.writeFileSync(file,pdf);const info=spawnSync('pdfinfo',[file],{encoding:'utf8'});assert.equal(info.status,0);const dims=/Page size:\s+([\d.]+) x ([\d.]+) pts/.exec(info.stdout);assert(dims,info.stdout);assert(Math.abs(+dims[1]-w*72/25.4)<2&&Math.abs(+dims[2]-h*72/25.4)<2,info.stdout);console.log(family,name,template,k,w,h,measured,pdf.length,info.stdout.match(/Page size:.*/)[0]);
  }
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});