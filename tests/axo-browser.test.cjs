'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');

const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const findChrome=()=>['google-chrome','google-chrome-stable','chromium','chromium-browser']
 .map(bin=>spawnSync('which',[bin],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();

test('browser: ARQASSIST resize, Blocks, AXO and Foreman', {timeout:240000},async t=>{
 const chrome=findChrome();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed on the test runner');return;}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'cad2d-browser-'));
 const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  const pathname=decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname);
  const filename=path.resolve(root,'.'+pathname);
  if(filename!==root&&!filename.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  fs.readFile(filename,(err,data)=>{
   if(err){res.writeHead(404).end();return;}
   const ext=path.extname(filename).toLowerCase();
   const types={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.json':'application/json',
    '.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
   res.setHeader('Content-Type',types[ext]||'application/octet-stream');
   res.end(data);
  });
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port+'/';
 const browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-gpu','--disable-dev-shm-usage',
  '--remote-allow-origins=*','--remote-debugging-port=0','--user-data-dir='+temp,'about:blank'],{stdio:['ignore','ignore','pipe']});
 let browserErrors='';browser.stderr.on('data',chunk=>{browserErrors+=chunk.toString().slice(-2000)});
 console.log('Browser binary: '+chrome);
 let ws=null;
 try{
  const portFile=path.join(temp,'DevToolsActivePort');
  for(let i=0;i<200&&!fs.existsSync(portFile);i++)await sleep(100);
  assert.ok(fs.existsSync(portFile),'headless Chrome started; exit='+browser.exitCode+'; stderr='+browserErrors.slice(-2400));
  const port=fs.readFileSync(portFile,'utf8').split('\n')[0];
  const res=await fetch('http://127.0.0.1:'+port+'/json/new?'+encodeURIComponent('about:blank'),{method:'PUT'});
  assert.equal(res.ok,true,'Chrome DevTools target created');
  const target=await res.json();
  ws=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true})});
  let nextId=0;
  const pending=new Map();
  ws.addEventListener('message',event=>{
   const msg=JSON.parse(String(event.data));
   if(!msg.id||!pending.has(msg.id))return;
   const entry=pending.get(msg.id);pending.delete(msg.id);clearTimeout(entry.timer);
   if(msg.error)entry.reject(new Error(JSON.stringify(msg.error)));
   else entry.resolve(msg.result);
  });
  const call=(method,params={})=>new Promise((resolve,reject)=>{
   const id=++nextId;
   const timer=setTimeout(()=>{pending.delete(id);reject(new Error('DevTools timeout: '+method))},30000);
   pending.set(id,{resolve,reject,timer});
   ws.send(JSON.stringify({id,method,params}));
  });
  const evaluate=async expression=>{
   const response=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
   if(response.exceptionDetails)throw Error(response.exceptionDetails.exception?.description||expression);
   return response.result.value;
  };
  await call('Runtime.enable');
  await call('Page.enable');
  await call('Page.bringToFront');
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  // Attach CDP and configure viewport before loading the app, so startup failures are observable.
  const startupErrors=[];
  ws.addEventListener('message',event=>{const m=JSON.parse(String(event.data));if(m.method==='Runtime.exceptionThrown'&&startupErrors.length<12)startupErrors.push(m.params?.exceptionDetails?.exception?.description||m.params?.exceptionDetails?.text||'Unknown exception');});
  const until=async expression=>{
   for(let i=0;i<180;i++){
    if(await evaluate('Boolean('+expression+')').catch(()=>false))return;
    await sleep(100);
   }
   throw Error(expression+' '+startupErrors.slice(-2).join());
  };
  await call('Page.navigate',{url:url+'?mode=workspace'});
  await until('window.CAD2D_EXTENSIONS?.commands?.ARQASSIST');
  await evaluate(`localStorage.setItem('cad2d-arqbar-size-v1','[495,44]');CAD2D_EXTENSIONS.commands.ARQASSIST();true`);
  await until('document.querySelector("#cadArqInstructionBar textarea")?.offsetWidth');
  const width=await evaluate(`(()=>{
   const bar=document.querySelector('#cadArqInstructionBar'),field=bar.querySelector('textarea');
   bar.style.setProperty('max-width','495px','important');
   field.value='CASA';field.dispatchEvent(new Event('input',{bubbles:true}));
   return [field.offsetWidth,field.scrollHeight,bar.offsetWidth];
  })()`);
  assert.ok(width[0]>100&&width[1]<56&&width[2]<=495,'input and toolbar widths '+width);
  await call('Page.navigate',{url:url+'blocks/index.html?lang=es&dimension=3D&embed=cad'});
  await until('typeof all!=="undefined"&&all.some(x=>x.id==="interior-cocinal")');
  const r=await evaluate(`(async()=>{
   const a=all.filter(x=>x.id.startsWith("interior-"));
   const b=await blockPayload(a.find(x=>x.id==="interior-cocinal"));
   return [a.length,b.fmt,b.text.includes("usemtl")];
  })()`);
  assert.ok(r[0]>=46);assert.deepEqual(r.slice(1),['obj',true]);
  await call('Page.navigate',{url:url+'axo/index.html?lang=es'});
  await until('window.AXO?.ready&&document.querySelector("section.bim-palette")');
  const choices=await evaluate(`(()=>{
   const b=document.querySelector('section.bim-palette'),s=b.querySelector('.bim-category select');
   s.value='door';s.dispatchEvent(new Event('change'));
   const [op,finish]=b.querySelectorAll('.bim-filters select');
   op.value='double-pocket';finish.value='oak';finish.dispatchEvent(new Event('change'));
   const n=b.querySelectorAll('.bim-tiles button').length;
   s.value='';s.dispatchEvent(new Event('change'));return n;
  })()`);
  assert.equal(choices,7);
  const count=await evaluate(`(()=>{
   const box=document.querySelector('section.bim-palette'),q=box.querySelector('input');
   q.value='pasamanos';q.dispatchEvent(new Event('input',{bubbles:true}));
   const count=box.querySelectorAll('.bim-tiles button').length;
   box.querySelector('.bim-head button:last-child').click();
   return count;
  })()`);
  assert.ok(count>=7,'handrails in palette '+count);
  assert.ok(await evaluate(`(async()=>{
   const d=await fetch('/assets/ambientes/v1/amb-estar-09.dxf');
   return await AXO.bring(new File([await d.blob()],'planta.dxf'));
  })()`));
  assert.ok(await evaluate('AXO.spec.extra.some(e=>e.o==="ustair")'));
  assert.ok(await evaluate(`(async()=>{
   const before=JSON.stringify(AXO.spec.extra);
   await AXO.raise();
   return AXO.spec.planRaised&&before===JSON.stringify(AXO.spec.extra)&&/3D/.test(document.getElementById('say').textContent);
  })()`));
  await evaluate(`AXO.put({type:'blank',extra:[[0,-3,8,0],[0,3,8,0],[4,0,6,90],[-4,0,6,90]].map(([x,y,w,r])=>({o:'wall',x,y,p:{w,t:.2,h:2.7},r}))});void AXO.tell('Capataz, agregá una ventana de 1,2 x 1,1')`);
  await until('document.querySelector(".fmn[open] .desk-tools")');
  const canApply=await evaluate(`(()=>{
   const g=document.querySelector('.fmn .plan svg>g'),q=new DOMPoint(0,3).matrixTransform(g.getScreenCTM());
   g.dispatchEvent(new MouseEvent('click',{clientX:q.x,clientY:q.y,bubbles:true}));
   const b=document.querySelector('.fmnF .main');
   if(b.disabled)return document.querySelector('.desk-tools').innerText;
   b.click();return true;
  })()`);
  assert.equal(canApply,true);
  await until('AXO.spec.extra.some(e=>e.o==="window"&&e.p.w===1.2&&e.p.h===1.1)');
  for(const id of ['amb-bano-09','amb-cocina-09']){
   await call('Page.navigate',{url:url+'styles/index.html?lang=es&look=teal&interior='+id});
   await until('document.querySelector("#try")?.value==="'+id+'"&&document.querySelector("#sheet svg[data-view=section] [data-section] polygon")');
   assert.equal(await evaluate(`(async()=>{
    const sel=document.querySelectorAll('#axo3 select'),current=STYLES_APP.last;
    if(sel.length!==4||!current.faces)return 'missing controls or faces';
    if(!current.svg.includes('Verde petróleo'))return 'wrong initial style';
    const dims=()=>Array.from(document.querySelectorAll('#sheet text'),e=>e.textContent).filter(t=>/^\\d+,\\d+$/.test(t)).join('|');
    const cut=sel[2].value,dimensions=dims(),seen=new Set();
    const n=document.querySelectorAll('#styles button').length;
    for(let i=0;i<n;i++){
     const b=document.querySelectorAll('#styles button')[i];b.click();
     const svg=STYLES_APP.last?.svg;
     if(!svg?.includes('data-floor')||!svg.includes('data-section')||!svg.includes(b.textContent.trim()))return 'style '+b.textContent;
     if(document.querySelectorAll('#axo3 select')[2].value!==cut||!dimensions||dims()!==dimensions)return 'geometry changed';
     seen.add(svg);
    }
    if(seen.size!==n||n<25)return 'looks '+seen.size;
    const input=document.querySelectorAll('#axo3 select')[2],before=STYLES_APP.last.svg;
    input.value='50';input.dispatchEvent(new Event('change'));
    const svg=STYLES_APP.last.svg;
    if(svg===before||!svg.includes('data-floor')||!svg.includes('CORTE PERSPECTIVADO'))return 'unchanged';
    const img=new Image(),u=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
    try{img.src=u;await img.decode();return img.naturalHeight>0}finally{URL.revokeObjectURL(u)}
   })()`),true,id);
  }
 }finally{
  ws?.close();browser.kill('SIGKILL');await new Promise(resolve=>server.close(resolve));
  try{fs.rmSync(temp,{recursive:true,force:true,maxRetries:10,retryDelay:100})}catch(error){console.warn('Chrome test cleanup: '+error.message)}
 }
});
