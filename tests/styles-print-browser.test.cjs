'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: direct Styles print preserves shaded section and house data with isolated vector definitions', {timeout:330000},async t=>{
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
  await set('try','T-3D-L-110a');await until('STYLES_APP.last&&STYLES_APP.scene.box[3]-STYLES_APP.scene.box[1]>16');
  await ev('Array.from(document.querySelectorAll("#views button")).find(x=>x.textContent==="Perspective plan + perspective section").click();true');
  await until('document.querySelector("#sheet [data-section]")');
  if(!await ev('document.querySelector("#enhance-view").getAttribute("aria-pressed")==="true"'))await click('enhance-view');
  await until('document.querySelector("#sheet [data-detail-material]")');
  assert.equal(await ev('document.querySelector("#styles-shadows").checked'),true);
  await click('styles-sun');await set('styles-sun-strength',65);await set('styles-sun-color','#ffcc88');
  // Retain the original artwork; House Data toggles must not regenerate it.
  await ev('window.__baseArt=STYLES_APP.last;true');
  await click('house-data-sheet');await until('!!document.querySelector("#sheet [data-styles-house-data]")');
  await click('house-data-sheet');assert.equal(await ev('STYLES_APP.last===window.__baseArt'),true,'removing house data restores cached original artwork without geometry generation');
  const perf=await ev('(()=>{const t=performance.now();document.querySelector("#house-data-sheet").click();const cached=performance.now()-t,art=STYLES_APP.last.svg,p=document.querySelector("#page"),u=performance.now();p.dispatchEvent(new Event("change"));const fresh=performance.now()-u;return {cached,fresh,same:art===STYLES_APP.last.svg}})()');assert.ok(perf.same,'cache composes exactly the same final artwork as a full redraw');console.log('House Data cache vs full redraw (DOM update incl. ms)',perf.cached,perf.fresh);await ev('delete window.__baseArt;true');
  const capture=async()=>{
   const original=await ev('({svg:STYLES_APP.last.svg,W:STYLES_APP.last.W,H:STYLES_APP.last.H,baseW:STYLES_APP.last.houseData.baseW,baseH:STYLES_APP.last.houseData.baseH})');
  assert.match(original.svg,/data-cast-shadows="true"/);assert.ok(original.svg.includes('section-detail-g')&&original.svg.includes('data-house-table'));
   // Click the actual Styles PDF command, replacing only the native modal in the
   // test. Chromium printToPDF uses the same print DOM and CSS as that modal.
   const printed=await ev('(()=>{window.print=()=>{};document.querySelector("#pdf").click();const a=document.querySelector("#sheet>svg"),b=document.querySelector("#print>svg"),ids=x=>Array.from(x.querySelectorAll("[id]"),i=>i.id),A=ids(a),B=ids(b);return {n:A.length,m:B.length,duplicates:A.filter(id=>B.includes(id)),refs:Array.from(b.querySelectorAll("[fill],[mask],[clip-path],[stroke]")).flatMap(e=>Array.from(e.attributes).flatMap(a=>Array.from(a.value.matchAll(/url\\(#([^)]*)\\)/g),m=>m[1]))).filter(id=>!B.includes(id)),copy:b.outerHTML,html:document.querySelector("#print").innerHTML}})()');
  assert.ok(printed.n>10&&printed.n===printed.m);assert.deepEqual(printed.duplicates,[]);assert.deepEqual(printed.refs,[]);
  assert.equal(await ev('(()=>{const q=document.querySelector("#print>svg").cloneNode(true);for(const e of [q,...q.querySelectorAll("*")])for(const a of Array.from(e.attributes))if(/styles-print-/.test(a.value))e.setAttribute(a.name,a.value.replaceAll("styles-print-",""));const t=document.createElement("div");t.innerHTML=STYLES_APP.last.svg;return q.outerHTML===t.firstElementChild.outerHTML})()'),true,'print copy is precisely current artwork, including colour/shadow/gradient geometry');
   return original;
  };
  const deep=await capture();console.log('Deep L SVG print resource and artwork checks passed',deep.W,deep.H);await ev('window.dispatchEvent(new Event("afterprint"));true');
  // Standard two-bedroom stock: direct in-colour perspective and cut, same
  // sunlight, enhanced material fills, cast shadows and House Data as above.
  await set('try','');await until('STYLES_APP.last&&STYLES_APP.scene.box[3]-STYLES_APP.scene.box[1]<10&&document.querySelector("#sheet [data-section]")');
  const original=await capture();console.log('Printing standard inhabited house',original.W,original.H);
  const actual=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true});assert.ok(actual.data.length>10000);console.log('Actual Styles PDF generated',actual.data.length);
  const pdf=Buffer.from(actual.data,'base64'),box=pdf.toString('latin1').match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);
  assert.ok(box&&Math.abs(+box[1]-original.W*72/25.4)<3&&Math.abs(+box[2]-original.H*72/25.4)<3,'print page size matches visible sheet');
  assert.equal(await ev('window.dispatchEvent(new Event("afterprint"));!document.querySelector("#print")'),true,'cleanup only after print');
  // Render the exact visible SVG alone on an otherwise empty document as a
  // collision-free PDF reference. Compare actual printed section RGB pixels.
  // Restore only the former paper-wide floor masks for an independent visual
  // reference of the pre-optimization print; all path data stays identical.
  const former=original.svg.replace(/(<mask id="real(?:PlanFloor|SectionFloor|SectionCeiling|OverheadFloor)" maskUnits="userSpaceOnUse") x="[^"]+" y="[^"]+" width="[^"]+" height="[^"]+"/g,'$1 x="0" y="0" width="'+original.baseW+'" height="'+original.baseH+'"');
  assert.notEqual(former,original.svg);
  // Chromium's own SVG decoder at 48dpi checks actual pixels even if the
  // runner has no external PDF rasterizer installed.
  const pixelArt=await ev('(async()=>{const w='+Math.ceil(original.W*48/25.4)+',h='+Math.ceil(original.H*48/25.4)+',artW='+Math.floor(original.baseW*48/25.4)+',artH='+Math.floor(original.baseH*48/25.4)+',render=async svg=>{const u=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml"}));try{const im=new Image();im.src=u;await im.decode();const c=document.createElement("canvas");c.width=w;c.height=h;const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,w,h);ctx.drawImage(im,0,0,w,h);return ctx.getImageData(0,0,w,h).data}finally{URL.revokeObjectURL(u)}};const A=await render('+JSON.stringify(original.svg)+'),B=await render('+JSON.stringify(former)+');let sum=0,diff=0,n=0;for(let y=0;y<artH;y++)for(let x=0;x<artW;x++){const i=(y*w+x)*4,d=Math.max(Math.abs(A[i]-B[i]),Math.abs(A[i+1]-B[i+1]),Math.abs(A[i+2]-B[i+2]));sum+=d;diff+=d>=28;n++}return {mean:sum/n,changed:diff/n,pixels:n}})()');console.log('Chromium SVG pixels vs former full-page masks',pixelArt);assert.ok(pixelArt.mean<3&&pixelArt.changed<.025,'actual preview artwork unchanged near former mask extents');
  await call('Page.navigate',{url:'about:blank'});const tree=await call('Page.getFrameTree'),css='<style>@page{size:'+original.W+'mm '+original.H+'mm;margin:0}html,body{margin:0;padding:0;width:'+original.W+'mm;height:'+original.H+'mm}svg{display:block;width:'+original.W+'mm;height:'+original.H+'mm}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}</style>';
  await call('Page.setDocumentContent',{frameId:tree.frameTree.frame.id,html:'<!doctype html><html><head>'+css+'</head><body>'+former+'</body></html>'});
  const reference=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true});console.log('Full-page mask reference PDF generated',reference.data.length,'optimized ratio',actual.data.length/reference.data.length);
  const have=spawnSync('which',['pdftoppm'],{encoding:'utf8'});if(have.status===0){
   const P=path.join(temp,'actual.pdf'),R=path.join(temp,'reference.pdf');fs.writeFileSync(P,pdf);fs.writeFileSync(R,Buffer.from(reference.data,'base64'));
   const ppm=file=>{const b=spawnSync('pdftoppm',['-r','48','-f','1','-l','1','-singlefile',file],{maxBuffer:64e6});assert.equal(b.status,0,b.stderr?.toString());const m=b.stdout.subarray(0,100).toString('latin1').match(/^P6\s+(\d+)\s+(\d+)\s+255\s/);assert.ok(m,'PPM header');return {w:+m[1],h:+m[2],data:b.stdout.subarray(m[0].length)}};
   const a=ppm(P),b=ppm(R);assert.ok(Math.abs(a.w-b.w)<=1&&Math.abs(a.h-b.h)<=1);const w=Math.min(a.w,b.w),h=Math.min(a.h,b.h),xMax=Math.floor(w*original.baseW/original.W*.96),yMin=Math.floor(h*original.baseH/original.H*.65),yMax=Math.floor(h*original.baseH/original.H*.92);
   let colored=0,preserved=0,total=0,difference=0;for(let y=yMin;y<yMax;y++)for(let x=0;x<xMax;x++){const i=(y*a.w+x)*3,j=(y*b.w+x)*3,p=b.data.subarray(j,j+3),q=a.data.subarray(i,i+3),delta=Math.max(...p.map((v,k)=>Math.abs(v-q[k])));if(Math.max(...p)-Math.min(...p)>16&&Math.min(...p)<230){colored++;if(delta<28)preserved++}difference+=delta;total++}
   let artDifference=0,artCount=0,artDiffPixels=0;for(let y=0;y<Math.floor(h*original.baseH/original.H);y++)for(let x=0;x<xMax;x++){const i=(y*a.w+x)*3,j=(y*b.w+x)*3,delta=Math.max(Math.abs(a.data[i]-b.data[j]),Math.abs(a.data[i+1]-b.data[j+1]),Math.abs(a.data[i+2]-b.data[j+2]));artDifference+=delta;artCount++;if(delta>=28)artDiffPixels++}
   console.log('Whole artwork vs full-page masks',artDifference/artCount,artDiffPixels/artCount);assert.ok(artDifference/artCount<12&&artDiffPixels/artCount<.10,'floor/ceiling mask edges retain former artwork');
   console.log('Printed section RGB parity',preserved,colored,difference/total);assert.ok(colored>100,'reference has rendered colour in section');assert.ok(preserved/colored>.88&&difference/total<12,'printed section preserves reference colours: '+preserved+'/'+colored+' error '+difference/total);
  }
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
