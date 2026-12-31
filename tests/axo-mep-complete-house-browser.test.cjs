'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: automatic installation sheet set, full PB/PA and two actual cuts', {timeout:420000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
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
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},120000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Page.addScriptToEvaluateOnNewDocument',{source:'try{localStorage.setItem("blackline-axo-auto-set","0")}catch{}'});await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('window.AXO?.ready');

  const raw=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','axo-mep-complete-house.json'),'utf8'));
  // Source diagram endpoints reach every represented wet fixture in the schematic.
  const endpoints=[[0,2.6,4.03,['AGUA_FRIA','AGUA_CALIENTE','CLOACALES']],[0,4.95,-3,['AGUA_FRIA','CLOACALES']],[0,2.8,-3.65,['AGUA_FRIA','AGUA_CALIENTE','CLOACALES']],[0,4.88,-.7,['AGUA_FRIA','CLOACALES']],[0,4.6,.65,['AGUA_FRIA','AGUA_CALIENTE','CLOACALES']],[3.05,4.9,-.65,['AGUA_FRIA','CLOACALES']],[3.05,4.9,-1.37,['AGUA_FRIA','AGUA_CALIENTE','CLOACALES']],[3.05,4.7,-2.95,['AGUA_FRIA','AGUA_CALIENTE','CLOACALES']],[3.05,2.7,-3.65,['AGUA_FRIA','AGUA_CALIENTE','CLOACALES']]];
  for(const [z,x,y,layers] of endpoints){const q=raw.extra.find(e=>e.o==='group'&&e.z===z).parts;for(const l of layers)assert.ok(q.some(p=>p.lay===l&&[p.a,p.b].some(v=>Math.abs(v[0]-x)+Math.abs(v[1]-y)<1e-6)),'schematic endpoint '+[z,x,y,l].join(','))}
  await ev('AXO.put('+JSON.stringify(raw)+');AXO.ed.see("model");true');
  await until('AXO.model.parts.some(p=>p.lay==="AGUA_FRIA")');
  await call('Page.setDownloadBehavior',{behavior:'allow',downloadPath:temp});await ev('document.querySelector("#store").click();true');
  const nativePath=path.join(temp,'blackline-axo-blank.axo.json');for(let i=0;i<100&&!fs.existsSync(nativePath);i++)await sleep(100);assert.ok(fs.existsSync(nativePath),'actual AXO Save project');
  const native=JSON.parse(fs.readFileSync(nativePath,'utf8'));assert.equal(native.format,'BLACKLINE-AXO-1');assert.equal(native.extra.length,102);assert.deepEqual(native.levels.map(v=>v.z),[0,3.05]);if(process.env.AXO_MEP_COMPLETE_MODEL)fs.copyFileSync(nativePath,process.env.AXO_MEP_COMPLETE_MODEL);
  await ev('document.querySelector("#sheet-auto").click();true');await until('document.querySelector("#sheets[open]")?.sheet?.()');
  const source=await ev('JSON.stringify(AXO.spec)');
  await ev(`(()=>{const l=[...document.querySelectorAll('#sheets .bsForm label')].find(q=>q.textContent.trim()==='Proyecto');if(l){const i=l.querySelector('input');i.value="VIVIENDA PB + PA · EJEMPLO GRÁFICO · NO APTO PARA OBRA";i.dispatchEvent(new Event('input'))}return true})()`);
  const select=async (id,control='[data-viewport-title]')=>{
   const sel=JSON.stringify('#sheets [data-vp="'+id+'"]');await until('document.querySelector('+sel+')');
   const r=await ev('(()=>{const e=document.querySelector('+sel+');e.scrollIntoView({block:"center",inline:"center"});const b=e.getBoundingClientRect();for(const yy of [.2,.34,.66,.8,.12,.88,.5])for(const xx of [.2,.34,.66,.8,.12,.88,.5]){const x=b.x+b.width*xx,y=b.y+b.height*yy;if(document.elementFromPoint(x,y)===e)return {x,y}}return null})()');assert.ok(r,"no unobstructed actual hit point for "+id);
   await call('Input.dispatchMouseEvent',{type:'mousePressed',x:r.x,y:r.y,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:r.x,y:r.y,button:'left',clickCount:1});await until('document.querySelector('+JSON.stringify('#sheets '+control)+')');
  };
  const set=(selector,value)=>ev('(()=>{const x=document.querySelector('+JSON.stringify(selector)+');x.value='+JSON.stringify(String(value))+';x.dispatchEvent(new Event("change"));return true})()');
  const click=sel=>ev('document.querySelector('+JSON.stringify(sel)+').click();true');
  const page=async()=>ev('(()=>{const d=document.querySelector("#sheets"),s=d.sheet(),doc=new DOMParser().parseFromString(s.svg,"image/svg+xml");return {w:s.w,h:s.h,k:s.k,clash:s.clash,systems:[...doc.querySelectorAll("[data-mep-system]")].map(p=>[p.dataset.mepSystem,p.getAttribute("stroke"),p.getAttribute("d"),p.closest("[data-vp-art]")?.getAttribute("data-vp-art")]),tags:[...doc.querySelectorAll("[data-mep-tag]")].map(p=>p.textContent),reference:[...doc.querySelectorAll("[data-mep-reference]")].map(p=>p.textContent),text:doc.documentElement.textContent,cuts:[...doc.querySelectorAll("[data-cut]")].map(p=>p.getAttribute("data-cut")),grids:doc.querySelectorAll("[data-axes]").length,disclaimers:doc.querySelectorAll("[data-mep-disclaimer]").length,ids:[...doc.querySelectorAll("[data-vp-art]")].map(p=>p.dataset.vpArt)}})()');
  const go=async(label)=>ev('(()=>{const b=[...document.querySelectorAll("#sheets .vpPages button")].find(x=>x.textContent.includes('+JSON.stringify(label)+'));if(!b)throw Error("Missing tab");b.click();return true})()');
  const make=async(id,group,k)=>{await select(id);assert.equal(await ev('document.querySelector("#sheets").mepSourceAction('+JSON.stringify(id)+','+JSON.stringify(group)+','+k+')'),true);await until('document.querySelector("#sheets [data-vp-art=\\"'+id+'~mep-'+group+'~'+k+'\\"]")')};
  const modelEvidence=await ev('(()=>({parts:AXO.model.parts.length,objects:AXO.spec.extra.length,walls:AXO.model.parts.filter(p=>p.t==="wall").length,doors:AXO.model.stats.doors,windows:AXO.model.stats.windows,slabsCut:AXO.model.stairOpeningReport.slabsCut,levels:AXO.spec.levels.map(x=>x.z)}))()');assert.equal(modelEvidence.objects,102);assert.equal(modelEvidence.walls,15);assert.equal(modelEvidence.doors,8);assert.equal(modelEvidence.windows,18);assert.equal(modelEvidence.slabsCut,1);assert.deepEqual(modelEvidence.levels,[0,3.05]);assert.ok(modelEvidence.parts>500);
  const openBase=async id=>{const sel=JSON.stringify('#sheets [data-vp="'+id+'"]');if(await ev('!!document.querySelector('+sel+')'))return;const n=await ev('document.querySelectorAll("#sheets .vpPages button").length');for(let i=0;i<n;i++){await ev('document.querySelectorAll("#sheets .vpPages button")['+i+'].click();true');if(await ev('!!document.querySelector('+sel+')'))return;}throw Error("Source viewport not found: "+id)};
  const groups={sanitary:['cold','hot','sewer','storm'],electric:['electric'],gas:['gas']};
  const rows=[['plan0','sanitary',groups.sanitary],['plan1','sanitary',groups.sanitary],['long','sanitary',['cold','hot','sewer']],['cross','sanitary',groups.sanitary],['plan0','electric',groups.electric],['plan1','electric',groups.electric],['long','electric',groups.electric],['cross','electric',groups.electric],['plan0','gas',groups.gas],['cross','gas',groups.gas]];
  const evidence=[];
  const batch=async(group,k,includeNoZ=false)=>{await openBase('plan0');await select('plan0');assert.equal(await ev('document.querySelector("#sheets").mepSourceAction("plan0",'+JSON.stringify(group)+','+k+', {template:true,includeNoZ:'+includeNoZ+'})'),true);await until('document.querySelector("#sheets [data-vp-art=\\"plan0~mep-'+group+'~'+k+'\\"]")')};
  for(const group of Object.keys(groups)){
   await batch(group,50);let p=await page(),expectedKeys=rows.filter(r=>r[1]===group).map(r=>r[0]+'~mep-'+group+'~50');
   assert.deepEqual(p.ids.slice().sort(),expectedKeys.slice().sort(),'single automatic group sheet, no missing/duplicate views');
   const count=await ev('document.querySelector("#sheets").pages().length');
   if(group==='sanitary'){await batch(group,50);assert.equal(await ev('document.querySelector("#sheets").pages().length'),count,'template idempotent');assert.deepEqual((await page()).ids.slice().sort(),expectedKeys.slice().sort())}
   if(group==='gas'){await click('[data-mep-undo]');assert.equal(await ev('document.querySelector("#sheets").pages().length'),count-1,'one undo removes entire new group');await batch(group,50,true);let warned=await page();assert.ok(warned.ids.includes('long~mep-gas~50'));assert.ok(!warned.systems.some(q=>q[3]==='long~mep-gas~50'),'no fabricated gas cut');assert.match(warned.text,/cota Z|sin datos|Sin datos/);await click('[data-mep-undo]');await batch(group,50);p=await page()}
   assert.equal(p.k,50);assert.equal(p.clash,0);assert.equal(p.disclaimers,expectedKeys.length);assert.match(p.text,/profesional competente/);
   for(const [id,gname,systems] of rows.filter(r=>r[1]===group)){const key=id+'~mep-'+gname+'~50',g=p.systems.filter(q=>q[3]===key);assert.deepEqual([...new Set(g.map(q=>q[0]))].sort(),[...systems].sort(),key+' real source systems');assert.ok(g.every(q=>q[2].length>5));if(id==='long')assert.ok(p.cuts.includes('A'));if(id==='cross')assert.ok(p.cuts.includes('B'));evidence.push({key,systems:[...new Set(g.map(q=>q[0]))],sourceSegments:g.reduce((n,q)=>n+(q[2].match(/M/g)||[]).length,0),size:[p.w,p.h],tags:p.tags})}
   await select('plan0~mep-'+group+'~50','[data-mep-region]');await set('[data-mep-region]','ar');if(!await ev('!!document.querySelector("#sheets [data-mep-jurisdiction]")'))await select('plan0~mep-'+group+'~50','[data-mep-region]');await set('[data-mep-jurisdiction]','Buenos Aires');assert.match((await page()).reference.join(' '),/Argentina.*Buenos Aires/);
  }
  await batch('electric',100);assert.equal((await page()).k,100);assert.equal((await page()).ids.length,4);await click('[data-mep-undo]');await go('Electricidad');assert.equal((await page()).k,50);
  assert.equal(await ev('JSON.stringify(AXO.spec)'),source,'presentation must not modify original native house');
  const expected=await ev('document.querySelector("#sheets").pages().map(p=>[p.w,p.h])');assert.equal(expected.length,4);
  const print=await ev(`(()=>{const d=document.querySelector('#sheets');[...d.querySelectorAll('footer button')].find(b=>b.textContent==='Imprimir o guardar en PDF').click();const f=[...document.querySelectorAll('iframe[srcdoc]')].at(-1);return {html:f.srcdoc}})()`);for(const group of Object.values(groups))for(const name of group)assert.match(print.html,new RegExp('data-mep-system="'+name+'"'));for(const [id,group] of rows)assert.ok(print.html.includes(id+'~mep-'+group+'~50'),'all actual copied views printed');
  const blank=await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();await connect(blank);const documentTree=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:documentTree.frameTree.frame.id,html:print.html});const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true}),bytes=Buffer.from(pdf.data,'base64');assert.equal(bytes.subarray(0,4).toString(),'%PDF');assert.ok(bytes.length>15000);
  const pdfPath=path.join(temp,'vivienda-mep-completa.pdf');fs.writeFileSync(pdfPath,bytes);if(process.env.AXO_MEP_COMPLETE_PDF)fs.copyFileSync(pdfPath,process.env.AXO_MEP_COMPLETE_PDF);
  const txt=spawnSync('pdftotext',[pdfPath,'-'],{encoding:'utf8'});if(txt.status===0){for(const tag of ['AF-PB','AF-PA','AC-PB','AC-PA','CL-PB','CL-PA','PL-PB','PL-PA','REG-PB','G-PB','E-PB-01','E-PA-01'])assert.ok(txt.stdout.includes(tag),tag+' visible in print');assert.match(txt.stdout,/NO APTO PARA OBRA/);assert.match(txt.stdout,/profesional competente/);assert.match(txt.stdout,/Corte A|A–A|A-A/);assert.match(txt.stdout,/Corte B|B–B|B-B/)}
  const info=spawnSync('pdfinfo',['-box','-f','1','-l',String(expected.length),pdfPath],{encoding:'utf8'});if(info.status===0){const boxes=[...info.stdout.matchAll(/Page\s+\d+\s+size:\s+([\d.]+) x ([\d.]+) pts/g)].map(x=>[+x[1],+x[2]]);assert.equal(boxes.length,expected.length);for(let i=0;i<boxes.length;i++)for(let j=0;j<2;j++)assert.ok(Math.abs(boxes[i][j]*25.4/72-expected[i][j])<2,'physical MediaBox for '+(i+1))}
  const result={modelEvidence,views:evidence,printedPages:expected,pdfBytes:bytes.length};console.log(JSON.stringify(result));if(process.env.AXO_MEP_COMPLETE_REPORT)fs.writeFileSync(process.env.AXO_MEP_COMPLETE_REPORT,JSON.stringify(result,null,2));
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
