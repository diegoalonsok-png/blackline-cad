'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO MEP quantities entry, user circuit register, editable CSV and print PDF', {timeout:180000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'cad-mep-quantity-'));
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
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('window.AXO?.ready');

  const raw={type:'blank',ground:'none',levels:[{n:'PB',z:0},{n:'PA',z:3}],extra:[
    {o:'slab',x:0,y:0,z:-.2,p:{w:8,d:6,h:.2}},
    {o:'group',l:'MEP source',z:0,parts:[
     {t:'bar',k:'line',a:[0,0,.006],b:[4,0,.006],s:.012,c:2,lay:'AGUA_FRIA',mepRGB:'#123456'},
     {t:'bar',k:'line',a:[6,0,.006],b:[2,0,.006],s:.012,c:2,lay:'AGUA_FRIA'}],
     mepLabels:[{x:0,y:0,layer:'ELECTRICIDAD',s:'C1'}]},
    {o:'water',l:'AGUA_FRIA',pts:[[0,0],[3,0]],p:{w:.03,z:.3}},
    {o:'downpipe',l:'CLOACALES',p:{w:.11,h:6},x:4,y:1,z:0},
    {o:'light',p:{w:.4,d:.4},x:1,y:1,z:2.2},
    {o:'socket',x:2,y:1,z:0,p:{z:.4}},
    {o:'wc',x:3,y:1,z:0},{o:'water',p:{w:.05,z:.3},pts:[[0,2],[3,2]]}
  ]};
  await ev('AXO.put('+JSON.stringify(raw)+');AXO.ed.see("model");true');await until('document.querySelector("#mep-quantities")');
  const before=await ev('JSON.stringify(AXO.spec)');
  await ev('document.querySelector("#mep-quantities").click();true');await until('document.querySelector("#mep-quantities-report[open]")');
  const tables=await ev('[...document.querySelectorAll("#mep-quantities-report tbody")].map(t=>[...t.rows].map(r=>[...r.cells].map(c=>c.textContent)))');
  assert.ok(tables[0].some(r=>r[1]==='Agua fría'&&r[2].includes('Trazado gráfico')&&Number(r[3].replace(',','.'))===6&&r[4]==='—'));
  assert.ok(tables[0].some(r=>r[1]==='Agua fría'&&r[2].includes('Eje modelado')&&Number(r[4].replace(',','.'))===3));
  const sewer=tables[0].filter(r=>r[1]==='Cloacales');assert.equal(sewer.length,2);assert.ok(sewer.every(r=>Number(r[3].replace(',','.'))===0&&Number(r[4].replace(',','.'))===3));
  assert.ok(tables[2].some(r=>r[2]==='Luminaria'&&r[3]==='1'));assert.ok(tables[2].some(r=>r[2]==='Inodoro'&&r[1]==='Sin sistema asignado'));
  assert.equal(tables.at(-1).length,0,'no inferred circuit from C1 source tag');
  await ev(`(()=>{const d=document.querySelector('#mep-quantities-report');const set=(q,v)=>{q.value=v;q.dispatchEvent(new Event('input',{bubbles:true}));};set(d.querySelector('select[aria-label="Región"]'),'ar');set(d.querySelector('input[aria-label="Jurisdicción"]'),'Buenos Aires');[...d.querySelectorAll('button')].find(b=>b.textContent==='Agregar circuito').click();set(d.querySelector('input[aria-label="Circuito ID"]'),'C7');set(d.querySelector('input[aria-label="Nivel / planta"]'),'PB');set(d.querySelector('input[aria-label="Tipo de cable"]'),'Manual');set(d.querySelector('input[aria-label="Sección mm²"]'),'2,5');return true})()`);
  await call('Page.setDownloadBehavior',{behavior:'allow',downloadPath:temp});
  await ev(`[...document.querySelectorAll('#mep-quantities-report button')].find(b=>b.textContent==='Descargar CSV editable').click();true`);
  const csvPath=path.join(temp,'blackline-axo-mep-quantities.csv');for(let i=0;i<100&&!fs.existsSync(csvPath);i++)await sleep(100);
  assert.ok(fs.existsSync(csvPath),'CSV downloads via actual AXO save entry');const csv=fs.readFileSync(csvPath,'utf8');if(process.env.AXO_MEP_QUANTITY_CSV)fs.writeFileSync(process.env.AXO_MEP_QUANTITY_CSV,csv);assert.match(csv,/Buenos Aires/);assert.match(csv,/"C7";"PB";"";"Manual";"2.5";"";"";"";""/);assert.match(csv,/profesional habilitado/);
  // Intercept browser print only within this clean test fixture. Verify real UI sets print mode and normalized values.
  const printed=await ev(`(()=>{window.print=()=>{window.__mepPrint=document.documentElement.classList.contains('printing-mepq')};[...document.querySelectorAll('#mep-quantities-report button')].find(b=>b.textContent==='Imprimir o guardar PDF').click();return window.__mepPrint})()`);assert.equal(printed,true);
  await ev("document.documentElement.classList.add('printing-mepq');true");
  await call('Emulation.setEmulatedMedia',{media:'print'});const printLayout=await ev(`(()=>{const d=document.querySelector('#mep-quantities-report'),h=d.querySelector('.mep-q-header').getBoundingClientRect(),p=d.querySelector('.mep-warning').getBoundingClientRect();return {headingBottom:h.bottom,warningTop:p.top}})()`);assert.ok(printLayout.headingBottom<=printLayout.warningTop,'Print heading and disclaimer must not overlap');
  const pdf=await call('Page.printToPDF',{printBackground:true,preferCSSPageSize:false,paperWidth:210/25.4,paperHeight:297/25.4}),bytes=Buffer.from(pdf.data,'base64');assert.equal(bytes.subarray(0,4).toString(),'%PDF');assert.ok(bytes.length>3000);
  const pdfPath=path.join(temp,'mep-quantity.pdf');fs.writeFileSync(pdfPath,bytes);const dest=process.env.AXO_MEP_QUANTITY_PDF;if(dest)fs.writeFileSync(dest,bytes);const txt=spawnSync('pdftotext',[pdfPath,'-'],{encoding:'utf8'});if(txt.status===0){assert.match(txt.stdout,/C7/);assert.match(txt.stdout,/Buenos Aires/);assert.match(txt.stdout,/profesional habilitado/);assert.match(txt.stdout,/Cómputo|cómputo/)}const boxes=[...bytes.toString('latin1').matchAll(/\/MediaBox\s*\[0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)];assert.ok(boxes.length&&boxes.every(d=>Math.abs(+d[1]-595.28)<2&&Math.abs(+d[2]-841.89)<2),'MEP PDF user-selected A4 MediaBox');
  assert.equal(await ev('JSON.stringify(AXO.spec)'),before,'report and circuit draft do not modify model');
  console.log('MEP quantity report actual CSV bytes',csv.length,'PDF bytes',bytes.length);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
