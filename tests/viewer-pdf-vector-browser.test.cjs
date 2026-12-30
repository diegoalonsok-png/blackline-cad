'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// An original two-page PDF: 100 mm red vector segment, contour, Bézier and text;
// another page contains a bitmap and OCR-like text but no editable vector linework.
const buildPdf=()=>{const objs=[],add=s=>objs.push(s),stream=(s,dict='')=>'<< '+dict+' /Length '+Buffer.byteLength(s,'ascii')+' >>\nstream\n'+s+'\nendstream';
 add('<< /Type /Catalog /Pages 2 0 R >>');
 add('<< /Type /Pages /Count 2 /Kids [3 0 R 4 0 R] >>');
 add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.275590551 841.88976378] /Resources << /Font << /F1 7 0 R >> >> /Contents 5 0 R >>');
 add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.275590551 841.88976378] /Resources << /Font << /F1 7 0 R >> /XObject << /Im0 8 0 R >> >> /Contents 6 0 R >>');
 add(stream('1 0 0 RG 1 w 40 100 m 323.4645669291 100 l S\n0 0 0 RG 40 180 50 30 re S\n90 240 m 110 270 130 270 150 240 c S\nBT /F1 12 Tf 40 60 Td (SOURCE VECTOR) Tj ET'));
 add(stream('q 100 0 0 100 30 30 cm /Im0 Do Q\nBT /F1 12 Tf 40 60 Td (OCR ONLY) Tj ET'));
 add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
 add(stream('00>','/Type /XObject /Subtype /Image /Width 1 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /ASCIIHexDecode'));
 let s='%PDF-1.4\n',offset=[0];for(let i=0;i<objs.length;i++){offset.push(Buffer.byteLength(s,'ascii'));s+=(i+1)+' 0 obj\n'+objs[i]+'\nendobj\n'}
 const start=Buffer.byteLength(s,'ascii');s+='xref\n0 '+offset.length+'\n0000000000 65535 f \n'+offset.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offset.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n';return Buffer.from(s,'ascii')};

test('browser: vector PDF page, explicit model scale/reference, editable DXF and DWG actual roundtrip, scan rejected', {timeout:420000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'viewer-pdf-vector-'));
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
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},method==='Page.printToPDF'?120000:45000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/viewer-legacy/?lang=es'});await until('window.BLACKLINE_VIEWER&&document.querySelector("#drawing-file")');assert.equal(await ev('document.documentElement.dataset.theme'),'dark');await ev('document.querySelector("#theme").click();true');assert.equal(await ev('document.documentElement.dataset.theme'),'light');
  const click=id=>ev('document.querySelector("#'+id+'").click();true'),set=(id,value)=>ev('(()=>{const x=document.querySelector("#'+id+'");x.value='+JSON.stringify(String(value))+';x.dispatchEvent(new Event("change",{bubbles:true}));return true})()');

  const pdf=buildPdf(),upload=(bytes,name,mime)=>ev('(()=>{const src=Uint8Array.from(atob('+JSON.stringify(bytes.toString('base64'))+'),c=>c.charCodeAt(0)),dt=new DataTransfer();dt.items.add(new File([src],'+JSON.stringify(name)+',{type:'+JSON.stringify(mime)+'}));const x=document.querySelector("#drawing-file");x.files=dt.files;x.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  await upload(pdf,'original-vector.pdf','application/pdf');await until('BLACKLINE_VIEWER.pdf?.pages===2&&!BLACKLINE_VIEWER.pdf.busy');
  assert.equal(await ev('BLACKLINE_VIEWER.pdf.page'),null);assert.equal(await ev('BLACKLINE_VIEWER.parsed'),null);assert.equal(await ev('document.querySelector("#pdf-save-dxf").disabled'),true);assert.equal(await ev('document.querySelector("#pdf-load-page").disabled'),true);
  await set('pdf-page',1);await click('pdf-load-page');await until('BLACKLINE_VIEWER.pdf?.page===1&&!BLACKLINE_VIEWER.pdf.busy&&BLACKLINE_VIEWER.parsed');
  const paper=await ev('BLACKLINE_VIEWER.pdf.info');assert.ok(Math.abs(paper.widthMm-210)<.01&&Math.abs(paper.heightMm-297)<.01);assert.ok(paper.curvePaths>=1);assert.equal(await ev('BLACKLINE_VIEWER.unitCode'),0);assert.equal(await ev('document.querySelector("#units").disabled'),true);assert.equal(await ev('document.querySelector("#print-pdf").disabled'),true);assert.equal(await ev('document.querySelector("#pdf-save-dwg").disabled'),true);
  const measure=()=>ev('(()=>{const e=BLACKLINE_VIEWER.parsed.entities.find(e=>e.type==="line"&&(e.color||"").toLowerCase()==="#ff0000");return {id:e.id,length:Math.hypot(e.b.x-e.a.x,e.b.y-e.a.y),a:e.a,b:e.b,text:BLACKLINE_VIEWER.parsed.entities.some(e=>e.type==="text"&&e.text.includes("SOURCE VECTOR")),polylines:BLACKLINE_VIEWER.parsed.entities.filter(e=>e.type==="polyline").length}})()');
  const pre=await measure();assert.ok(Math.abs(pre.length-100)<.001);assert.ok(pre.text&&pre.polylines>=2);
  // Explicit source paper scale first; model measurement and CAD export remain gated until confirmation.
  await set('pdf-scale',100);await ev('document.querySelector("#pdf-scale").dispatchEvent(new Event("input",{bubbles:true}));true');await click('pdf-apply-scale');await until('!BLACKLINE_VIEWER.pdf.busy&&BLACKLINE_VIEWER.pdf?.ratio===100&&BLACKLINE_VIEWER.unitCode===6');
  assert.equal(await ev('BLACKLINE_VIEWER.pdf.scaleKind'),'scale');assert.ok(Math.abs((await measure()).length-10)<.001);
  // Calibrate independently using the actual selected red vector and its known 10m length.
  const q=await ev('(()=>{const e=BLACKLINE_VIEWER.parsed.entities.find(e=>e.type==="line"&&(e.color||"").toLowerCase()==="#ff0000"),s=BLACKLINE_VIEWER.sheet,v=s.T({x:(e.a.x+e.b.x)/2,y:(e.a.y+e.b.y)/2}),g=document.querySelector("#sheet svg"),p=new DOMPoint(v.x,v.y).matrixTransform(g.getScreenCTM());return {x:p.x,y:p.y,id:e.id}})()');
  await call('Input.dispatchMouseEvent',{type:'mousePressed',x:q.x,y:q.y,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:q.x,y:q.y,button:'left',clickCount:1});await until('BLACKLINE_VIEWER.selected==='+q.id);
  await set('pdf-reference',10);await ev('document.querySelector("#pdf-reference").dispatchEvent(new Event("input",{bubbles:true}));true');await click('pdf-calibrate');await until('BLACKLINE_VIEWER.pdf?.scaleKind==="reference"&&!BLACKLINE_VIEWER.pdf.busy');
  const calibrated=await measure();assert.ok(Math.abs(calibrated.length-10)<.001);assert.ok(calibrated.text&&calibrated.polylines>=2);assert.equal(await ev('BLACKLINE_VIEWER.source'),'original-vector.pdf');assert.match(await ev('document.querySelector("#warnings").textContent'),/curvos aproximados/);
  await click('theme');assert.equal(await ev('document.documentElement.dataset.theme'),'dark');assert.equal(await ev('document.querySelector("#print-pdf").disabled'),false);
  const downloads=path.join(temp,'downloads');fs.mkdirSync(downloads);await call('Page.setDownloadBehavior',{behavior:'allow',downloadPath:downloads});
  const waitFile=async name=>{const file=path.join(downloads,name);for(let i=0;i<300;i++){if(fs.existsSync(file)&&fs.statSync(file).size>0)return fs.readFileSync(file);await sleep(150)}throw Error('No browser download '+name)};
  await set('viewer-look','blueprint');assert.match(await ev('BLACKLINE_VIEWER.sheet.svg'),/#1f4488/);assert.match(await ev('BLACKLINE_VIEWER.sheet.svg'),/#f2f6ff/);assert.ok(Math.abs((await measure()).length-10)<.001);await click('pdf-save-dxf');const dxf=await waitFile('original-vector-p1.dxf');assert.match(dxf.toString('utf8'),/\$ACADVER\r?\n1\r?\nAC1015/);require('../cad-dxf-parser.js');const parsed=CAD2DDxfParser.parse(dxf.toString('utf8'),{explodeInserts:true});assert.equal(parsed.unitCode,6);const dl=parsed.entities.find(e=>e.type==='line'&&(e.color||"").toLowerCase()==='#ff0000');assert.ok(dl&&Math.abs(Math.hypot(dl.b.x-dl.a.x,dl.b.y-dl.a.y)-10)<.001);assert.ok(parsed.entities.some(e=>e.type==='text'&&e.text.includes('SOURCE VECTOR')));assert.ok(parsed.entities.some(e=>e.type==='polyline'&&e.closed));
  assert.equal(await ev('document.querySelector("#pdf-open-cad").disabled'),true);await click('pdf-save-dwg');const dwg=await waitFile('original-vector-p1.dwg');assert.match(dwg.subarray(0,6).toString(),/^AC10/);assert.ok(dwg.length>1000);
  const evidence=process.env.BLACKLINE_VIEWER_EVIDENCE;if(evidence){fs.writeFileSync(path.join(evidence,'pdf-vector-original.pdf'),pdf);fs.writeFileSync(path.join(evidence,'pdf-vector-export.dxf'),dxf);fs.writeFileSync(path.join(evidence,'pdf-vector-export.dwg'),dwg);const shot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(evidence,'pdf-vector-viewer.png'),Buffer.from(shot.data,'base64'))}
  // Actual native CAD2D3D receiver in a NEW tab, including an independent already-open drawing.
  assert.equal(await ev('document.querySelector("#pdf-open-cad").disabled'),false);
  const viewerTarget=target,oldCAD=await(await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();await connect(oldCAD);await call('Page.navigate',{url:base+'/?mode=workspace'});await until('window.BlacklineCAD3DBridge&&document.querySelector("#fileInput")');
  const oldDXF=fs.readFileSync(path.join(root,'viewer/example.dxf')).toString('base64');await ev('(()=>{const b=Uint8Array.from(atob('+JSON.stringify(oldDXF)+'),x=>x.charCodeAt(0)),dt=new DataTransfer();dt.items.add(new File([b],"existing-drawing.dxf",{type:"application/dxf"}));const el=document.querySelector("#fileInput");el.files=dt.files;el.dispatchEvent(new Event("change",{bubbles:true}));return true})()');await until('BlacklineCAD3DBridge.snapshot().entities.length>10');
  const oldSnapshot=await ev('JSON.stringify(BlacklineCAD3DBridge.snapshot())');
  await connect(viewerTarget);const preceding=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();const ids=new Set(preceding.map(x=>x.id));await click('pdf-open-cad');
  let cadTarget;for(let i=0;i<200&&!cadTarget;i++){const ts=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();cadTarget=ts.find(x=>x.type==='page'&&!ids.has(x.id)&&x.url.startsWith(base+'/'));if(!cadTarget)await sleep(150)}assert.ok(cadTarget,'new actual CAD tab opened');
  await connect(cadTarget);await until('window.BlacklineCAD3DBridge&&BlacklineCAD3DBridge.snapshot().entities.some(e=>e.type==="line"&&Math.abs(Math.hypot(e.b.x-e.a.x,e.b.y-e.a.y)-10)<.001)');
  const cad=await ev('(()=>{const s=BlacklineCAD3DBridge.snapshot();return {unit:s.unit,entities:s.entities.length,line:s.entities.filter(e=>e.type==="line").map(e=>Math.hypot(e.b.x-e.a.x,e.b.y-e.a.y)),opener:window.opener===null,consumed:!new URLSearchParams(location.search).has("convertFile")}})()');assert.equal(cad.unit,'m');assert.ok(cad.entities>=3&&cad.line.some(d=>Math.abs(d-10)<.001));assert.equal(cad.opener,true);assert.equal(cad.consumed,true);
  if(evidence){const shot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(evidence,'viewer-open-cad-native.png'),Buffer.from(shot.data,'base64'))}
  await connect(oldCAD);assert.equal(await ev('JSON.stringify(BlacklineCAD3DBridge.snapshot())'),oldSnapshot,'already-open CAD drawing must be untouched');
  await connect(viewerTarget);await until('document.querySelector("#pdf-handoff-status").textContent.includes("entregado")');assert.equal(await ev('BLACKLINE_VIEWER.source'),'original-vector.pdf');console.log(JSON.stringify({nativeCadHandoff:cad,previousCadUnchanged:true}));
  // Select the raster/OCR-only page. It cannot produce CAD, even though PDF.js extracts text.
  await set('pdf-page',2);assert.equal(await ev('document.querySelector("#pdf-save-dwg").disabled'),true);assert.equal(await ev('document.querySelector("#pdf-open-cad").disabled'),true);await click('pdf-load-page');await until('BLACKLINE_VIEWER.pdf?.page===2&&!BLACKLINE_VIEWER.pdf.busy&&document.querySelector("#pdf-status").className==="error"');assert.equal(await ev('BLACKLINE_VIEWER.parsed'),null);assert.equal(await ev('document.querySelector("#pdf-save-dxf").disabled'),true);assert.equal(await ev('document.querySelector("#pdf-save-dwg").disabled'),true);assert.match(await ev('document.querySelector("#pdf-status").textContent'),/escaneo|vectorial/i);assert.ok((await ev('BLACKLINE_VIEWER.pdf.info')).images>=1);
  // Real native DWG output reopens through the existing local WASM worker and independent parser.
  await upload(dwg,'roundtrip.dwg','application/acad');await until('BLACKLINE_VIEWER.source==="roundtrip.dwg"&&BLACKLINE_VIEWER.parsed');assert.equal(await ev('BLACKLINE_VIEWER.pdf'),null);assert.equal(await ev('BLACKLINE_VIEWER.unitCode'),6);const native=await measure();assert.ok(Math.abs(native.length-10)<.001);assert.ok(native.text&&native.polylines>=2);assert.equal(await ev('document.querySelector("#pdf-panel").hidden'),true);assert.equal(await ev('document.querySelector("#units").disabled'),false);
  console.log(JSON.stringify({paper,originalPDFBytes:pdf.length,sourcePaperSegmentMm:pre.length,modelSegmentM:calibrated.length,reimportNativeSegmentM:native.length,dxfBytes:dxf.length,dwgBytes:dwg.length,roundtripEntities:await ev('BLACKLINE_VIEWER.parsed.entities.length')}));
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
