'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Styles-clone composed native DWG two 125m² plans, elevations and section actual PDFs', {timeout:420000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'styles-presentation-'));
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
  await call('Page.navigate',{url:base+'/viewer-next/?lang=en'});await until('window.VIEWER_STYLES_APP&&VIEWER_STYLES_APP.last&&document.documentElement.lang==="en"');
 const set=(id,v)=>ev('(()=>{const e=document.getElementById('+JSON.stringify(id)+');e.value='+JSON.stringify(String(v))+';e.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
 const click=sel=>ev('document.querySelector('+JSON.stringify(sel)+').click();true');
  // Original synthetic drawing-set stress fixture, not a private project or construction design:
  // two separate 125m² floor outlines, two facades, section, source border and tile/cladding line segments.
  const layers=[['PB',7],['PA',7],['PARTITIONS',7],['TILES',8],['DOORS',3],['WINDOWS',4],['ELEVATIONS',7],['CLADDING',8],['SECTION',7],['SECTION_HATCH',8],['FRAME',7],['TITLES',7]];
  const d=['0','SECTION','2','HEADER','9','$ACADVER','1','AC1015','9','$INSUNITS','70','6','0','ENDSEC','0','SECTION','2','TABLES','0','TABLE','2','LAYER','70',String(layers.length)];for(const [l,c] of layers)d.push('0','LAYER','2',l,'70','0','62',String(c),'6','CONTINUOUS');d.push('0','ENDTAB','0','ENDSEC','0','SECTION','2','ENTITIES');
  const line=(l,x,y,X,Y)=>d.push('0','LINE','8',l,'10',String(x),'20',String(y),'11',String(X),'21',String(Y)),rect=(l,x,y,X,Y)=>{d.push('0','LWPOLYLINE','8',l,'90','4','70','1');for(const [a,b] of [[x,y],[X,y],[X,Y],[x,Y]])d.push('10',String(a),'20',String(b))},label=(l,x,y,s)=>d.push('0','TEXT','8',l,'10',String(x),'20',String(y),'40','.28','1',s);
  for(const [layer,x,name] of [['PB',0,'GROUND FLOOR 125 m2'],['PA',16,'UPPER FLOOR 125 m2']]){rect(layer,x,0,x+12.5,10);rect(layer,x+.18,.18,x+12.32,9.82);label('TITLES',x+.3,10.45,name);for(const [a,b,c,e] of [[4,0,4,4],[4,5,4,10],[8.5,0,8.5,4],[8.5,5,8.5,10],[0,5,4,5],[8.5,5,12.5,5]])line('PARTITIONS',x+a,b,x+c,e);for(const u of [4,8.5]){line('DOORS',x+u,4,x+u+.8,4);d.push('0','ARC','8','DOORS','10',String(x+u),'20','4','40','.8','50','0','51','90')}for(const u of [1,6,10]){line('WINDOWS',x+u,10,x+u+1.6,10);line('WINDOWS',x+u,9.85,x+u+1.6,9.85)}
   // unique tile-edge segments instead of duplicated perimeter objects, explicit source graphic only.
   for(let j=0;j<=20;j++)for(let i=0;i<25;i++)line('TILES',x+i*.5,j*.5,x+(i+1)*.5,j*.5);
   for(let i=0;i<=25;i++)for(let j=0;j<20;j++)line('TILES',x+i*.5,j*.5,x+i*.5,(j+1)*.5);
  }
  for(const [y,name] of [[4,'EAST ELEVATION'],[-3,'WEST ELEVATION']]){rect('ELEVATIONS',34,y,46.5,y+3);label('TITLES',34,y+3.45,name);for(let i=0;i<125;i++){const x=34+i*.1;line('CLADDING',x,y,x,y+3)}for(let j=1;j<15;j++)line('CLADDING',34,y+j*.2,46.5,y+j*.2);for(const x of [35,39,43])rect('WINDOWS',x,y+.9,x+1.5,y+2.1)}
  rect('SECTION',34,-12,46.5,-6);label('TITLES',34,-5.55,'SECTION A-A');for(const y of [-12,-9,-6]){line('SECTION',34,y,46.5,y);line('SECTION',34,y+.15,46.5,y+.15);for(let i=0;i<83;i++)line('SECTION_HATCH',34+i*.15,y,34+i*.15+.12,y+.15)}for(const x of [34,38,42,46.5])line('SECTION',x,-12,x,-6);rect('FRAME',-1,-14,48,11.5);label('FRAME',30,-13.4,'ORIGINAL COMPOSED BORDER');d.push('0','ENDSEC','0','EOF');
  const sourceDxf=d.join('\n')+'\n',sha=require('node:crypto').createHash('sha256').update(sourceDxf).digest('hex');

 const native=await ev('(async()=>{const b=new TextEncoder().encode('+JSON.stringify(sourceDxf)+').buffer,w=new Worker("/cad-dwg-local-worker.js?v=20261123-wasm-v4",{type:"module"});const d=await new Promise((ok,no)=>{w.onmessage=e=>{w.terminate();e.data.error?no(Error(e.data.error)):ok(e.data.output)};w.onerror=e=>{w.terminate();no(Error(e.message))};w.postMessage({bytes:b,direction:"dxf-dwg"},[b])});const dr=d.slice(0);const back=await new Promise((ok,no)=>{const w=new Worker("/cad-dwg-local-worker.js?v=20261123-wasm-v4",{type:"module"});w.onmessage=e=>{w.terminate();e.data.error?no(Error(e.data.error)):ok(e.data.output)};w.onerror=e=>{w.terminate();no(Error(e.message))};w.postMessage({bytes:dr,direction:"dwg-dxf",allowPartial:false},[dr])});const p=CAD2DDxfParser.parse(new TextDecoder().decode(back),{explodeInserts:true,tagBlocks:true});const dt=new DataTransfer();dt.items.add(new File([d],"composed-two-floors.dwg",{type:"application/acad"}));const el=document.querySelector("#file");el.files=dt.files;el.dispatchEvent(new Event("change",{bubbles:true}));return {header:new TextDecoder().decode(new Uint8Array(d,0,6)),bytes:d.byteLength,count:p.entities.length,units:p.unitCode,types:p.entities.reduce((o,e)=>(o[e.type]=(o[e.type]||0)+1,o),{})}})()');assert.match(native.header,/^AC10/);assert.equal(native.count,2679);assert.equal(native.units,6);
 await until('VIEWER_STYLES_APP.parsed?.entities.length===2679&&VIEWER_STYLES_APP.last&&VIEWER_STYLES_APP.scene.fullDrawing');
 const before=await ev('JSON.stringify(VIEWER_STYLES_APP.parsed)'),actual=await ev('(()=>{const p=VIEWER_STYLES_APP.parsed;return {count:p.entities.length,units:p.unitCode,types:p.entities.reduce((o,e)=>(o[e.type]=(o[e.type]||0)+1,o),{})}})()');assert.deepEqual(actual,{count:native.count,units:native.units,types:native.types});
 const areas=await ev('(async()=>{const G=await import("/viewer/geometry.mjs?v=10"),p=VIEWER_STYLES_APP.parsed;return ["PB","PA"].map(l=>Math.max(...p.entities.filter(e=>e.layer===l).map(e=>G.areaOf(e)?.area||0)))})()');assert.deepEqual(areas,[125,125]);
 const sheet=()=>ev('(()=>{const s=VIEWER_STYLES_APP.last,a=s.at(0,0),b=s.at(10,0);return {W:s.W,H:s.H,scale:s.scale,fits:s.fits,ten:Math.abs(b[0]-a[0]),svg:s.svg}})()');
 await set('page','a3l');await set('scale','100');assert.equal(await ev('VIEWER_STYLES_APP.last.fits'),false);assert.equal(await ev('document.querySelector("#viewer-print-top").disabled'),true);await set('page','a2l');await until('VIEWER_STYLES_APP.last?.fits');const q=await sheet();assert.equal(q.scale,100);assert.ok(Math.abs(q.ten-100)<.02);assert.deepEqual([q.W,q.H],[594,420]);
 const proof=process.env.BLACKLINE_VIEWER_EVIDENCE;await ev('window.print=()=>{};true');
 for(const [i,name,paper] of [[1,'amber',[205,207,218]],[5,'blueprint',[31,68,136]]]){
  await click('#styles button:nth-child('+i+')');await until('VIEWER_STYLES_APP.last?.fits');const s=await sheet();assert.equal(s.scale,100);assert.ok(Math.abs(s.ten-100)<.02);for(const v of ['GROUND FLOOR 125 m2','UPPER FLOOR 125 m2','EAST ELEVATION','WEST ELEVATION','SECTION A-A'])assert.ok(s.svg.includes(v),v+' preserved in actual sheet');
  if(proof){const shot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(proof,'clone-composed-'+name+'.png'),Buffer.from(shot.data,'base64'))}
  await click('#viewer-print-top');await until('document.querySelector("#print svg")');const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true}),bytes=Buffer.from(pdf.data,'base64'),out=path.join(temp,'clone-composed-'+name+'.pdf');assert.equal(bytes.subarray(0,4).toString(),'%PDF');fs.writeFileSync(out,bytes);if(proof)fs.copyFileSync(out,path.join(proof,'clone-composed-'+name+'.pdf'));const m=spawnSync('pdfinfo',[out],{encoding:'utf8'}),t=spawnSync('pdftotext',[out,'-'],{encoding:'utf8'});assert.equal(m.status,0);assert.equal(t.status,0);const box=/Page size:\s+([\d.]+) x ([\d.]+) pts/.exec(m.stdout);assert.ok(box&&Math.abs(+box[1]*25.4/72-594)<2&&Math.abs(+box[2]*25.4/72-420)<2,m.stdout);console.log('Actual clone composed PDF physical page',name,box?.[1],box?.[2]);for(const v of ['GROUND FLOOR 125 m2','UPPER FLOOR 125 m2','EAST ELEVATION','WEST ELEVATION','SECTION A-A'])assert.ok(t.stdout.includes(v),v+' preserved in PDF');
  const pix=spawnSync('pdftoppm',['-r','36','-f','1','-l','1','-singlefile',out],{maxBuffer:32e6});assert.equal(pix.status,0);const R=pix.stdout,head=/^P6\s+(\d+)\s+(\d+)\s+255\s/.exec(R.subarray(0,100).toString('latin1'));assert.ok(head);let color=0;for(let j=head[0].length;j<R.length-2;j+=3)if(paper.every((v,k)=>Math.abs(v-R[j+k])<4))color++;assert.ok(color>10000,name+' actual paper colour');await ev('window.dispatchEvent(new Event("afterprint"));true');
 }
 assert.equal(await ev('VIEWER_STYLES_APP.view'),'plan');assert.equal(await ev('JSON.stringify(VIEWER_STYLES_APP.parsed)'),before);assert.equal(require('node:crypto').createHash('sha256').update(sourceDxf).digest('hex'),sha);
 console.log('Clone actual composed synthetic source',JSON.stringify({entities:actual.count,areas,physicalScale:q.scale,paper:[q.W,q.H],sourceUnchanged:true}));
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
