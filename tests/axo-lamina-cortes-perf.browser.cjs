'use strict';
/* Cuánto tarda «Lámina con cortes» en Axo en devolver el cursor, con varias plantas de la biblioteca.
   Mide en Chrome real: tiempo total, tareas largas del hilo principal (lo que congela el cursor) y
   las funciones que más tiempo ocupan. No compara dibujos: sólo mide. Se corre a mano o en CI:
   node tests/axo-lamina-cortes-perf.browser.cjs [planta ...] */
const http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),root=path.resolve(__dirname,'..');
const PLANS=process.argv.slice(2).length?process.argv.slice(2):['amb-casa-2p-05','amb-casa-2p-08','amb-casa-2p-01','amb-depto-01','amb-suite-03'];
(async()=>{
 const chrome=process.env.CHROME_PATH||['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome){console.log('Chrome not installed');return}
 const T={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.wasm':'application/wasm'};
 const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://x');let p=decodeURIComponent(u.pathname);if(p.endsWith('/'))p+='index.html';const file=path.resolve(root,'.'+p);if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
  fs.readFile(file,(e,d)=>{if(e){res.writeHead(404).end();return}res.setHeader('Content-Type',T[path.extname(file)]||'application/octet-stream');res.end(d)})});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'axo-perf-'));
 const browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle','--remote-allow-origins=*','--remote-debugging-port=0','--window-size=1440,900','--user-data-dir='+temp,'about:blank'],{stdio:['ignore','ignore','pipe']});
 const out=[];
 try{
  const portFile=path.join(temp,'DevToolsActivePort');for(let i=0;i<300&&!fs.existsSync(portFile);i++)await sleep(100);
  const port=fs.readFileSync(portFile,'utf8').split('\n')[0];
  for(const plan of PLANS){
   const target=await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();
   const ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});
   let next=0;const pending=new Map(),errs=[];
   ws.addEventListener('message',e=>{const m=JSON.parse(String(e.data));if(m.method==='Runtime.exceptionThrown')errs.push(m.params.exceptionDetails?.exception?.description||m.params.exceptionDetails?.text);if(m.id&&pending.has(m.id)){const q=pending.get(m.id);pending.delete(m.id);m.error?q.no(Error(m.error.message)):q.ok(m.result)}});
   const send=(method,params={})=>new Promise((ok,no)=>{const id=++next;pending.set(id,{ok,no});ws.send(JSON.stringify({id,method,params}))});
   const ev=async(expr,await_=true)=>{const r=await send('Runtime.evaluate',{expression:expr,awaitPromise:await_,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};
   await send('Runtime.enable');await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
   await send('Page.navigate',{url:base+'/axo/?lang=es'});
   for(let i=0;i<600;i++){try{if(await ev('!!window.AXO?.ready'))break}catch{}await sleep(200)}
   const dxf=fs.readFileSync(path.join(root,'assets/ambientes/v1/'+plan+'.dxf'),'latin1');
   await ev(`(async()=>{await AXO.bring(new File([${JSON.stringify(dxf)}],${JSON.stringify(plan+'.dxf')}))})()`);
   /* La planta se deja asentar: levantada, muebles y revisión de apertura. */
   const idle=async(ms)=>{let quiet=0;for(let i=0;i<900&&quiet<ms;i++){const b=await ev(`document.getElementById('say').className`);quiet=b==='busy'?0:quiet+250;await sleep(250)}};
   await idle(2500);
   await ev(`window.__lt=[];new PerformanceObserver(l=>{for(const e of l.getEntries())__lt.push([e.startTime,e.duration])}).observe({type:'longtask',buffered:false});window.__gap=0;window.__gaps=[];(()=>{let last=performance.now();const f=()=>{const n=performance.now();if(n-last>window.__gap)window.__gap=n-last;if(n-last>100)__gaps.push([last,n-last]);last=n;window.__raf=requestAnimationFrame(f)};requestAnimationFrame(f)})();setInterval(()=>{const d=[...document.querySelectorAll('dialog[open]')].find(d=>d.id!=='sheets');[...(d?.querySelectorAll('button')||[])].find(b=>/así|igual/i.test(b.textContent))?.click()},500);true`);
   await send('Profiler.enable');await send('Profiler.setSamplingInterval',{interval:500});await send('Profiler.start');
   await ev(`window.__gl=[];(()=>{const P=WebGL2RenderingContext.prototype;for(const f of ['getShaderInfoLog','getProgramParameter','getProgramInfoLog','getShaderParameter','linkProgram','compileShader','getUniformLocation','getActiveUniform','readPixels','clientWaitSync']){const o=P[f];if(!o)continue;P[f]=function(...a){const t=performance.now(),r=o.apply(this,a),d=performance.now()-t;if(d>40){let src='';try{if(f==='getShaderInfoLog'||f==='getShaderParameter'||f==='compileShader')src=this.getShaderSource(a[0])||'';else if(a[0]&&(f==='getProgramParameter'||f==='getProgramInfoLog'||f==='linkProgram'||f==='getUniformLocation'||f==='getActiveUniform'))src=(this.getAttachedShaders(a[0])||[]).map(s=>this.getShaderSource(s)||'').join('\\n#---#\\n')}catch{}const st=(new Error().stack||'').split('\\n').slice(2,9).map(x=>x.trim().replace(/https?:..[^/]+/,'').slice(0,90)).join(' < ');__gl.push({f,at:Math.round(t-(window.__t0||0)),ms:Math.round(d),len:src.length,head:src.replace(/\\s+/g,' ').slice(0,160),tail:src.replace(/\\s+/g,' ').slice(-220),st})}return r}}})();true`);
   const t0=await ev(`window.__t0=performance.now();document.getElementById('sheet-auto').click();__t0`);
   /* Listo: la lámina abierta, el aviso sin «trabajando» y un segundo sin tareas largas. */
   let done=null;for(let i=0;i<4800;i++){const s=await ev(`(()=>{const open=!!document.querySelector('#sheets[open]'),busy=document.getElementById('say').className==='busy',last=__lt.length?__lt[__lt.length-1][0]+__lt[__lt.length-1][1]:__t0,now=performance.now();return {open,busy,last,now,text:document.getElementById('say').textContent.slice(0,160)}})()`);if(s.open&&!s.busy&&s.now-s.last>1500){done=s;break}await sleep(250)}
   const prof=(await send('Profiler.stop')).profile;
   /* El dibujo tiene que salir idéntico: huella de la lámina y ninguna imagen sin codificar. */
   const sheet=done?await ev(`(async()=>{const d=document.querySelector('#sheets');const q=d?.sheet?.();if(!q?.svg)return null;const H=async x=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x)))].map(b=>b.toString(16).padStart(2,'0')).join('').slice(0,16),imgs=q.svg.match(/href="data:image[^"]*"/g)||[];return {sha:await H(q.svg),shaLines:await H(q.svg.replace(/href="data:image[^"]*"/g,'')),shaImages:await H(imgs.join('|')),len:q.svg.length,images:(q.svg.match(/<image /g)||[]).length,pending:(q.svg.match(/blackline-pending-image/g)||[]).length}})()`).catch(e=>({error:String(e)})):null;
   const r=await ev(`({lt:__lt.filter(x=>x[0]>=__t0-5),gap:__gap,gaps:__gaps.filter(x=>x[0]>=__t0-5).map(x=>[Math.round(x[0]-__t0),Math.round(x[1])]),t0:__t0})`);
   const lt=r.lt.map(([s,d])=>[Math.round(s-r.t0),Math.round(d)]),end=done?Math.round(done.last-r.t0):null;
   /* Perfil: tiempo propio y tiempo total por función. */
   const byId=new Map(prof.nodes.map(n=>[n.id,n])),parent=new Map();for(const n of prof.nodes)for(const c of n.children||[])parent.set(c,n.id);
   const key=n=>{const f=n.callFrame;return (f.functionName||'(anon)')+' '+(f.url.replace(/^https?:\/\/[^/]+/,'').replace(/\?.*$/,''))+':'+(f.lineNumber+1)+':'+(f.columnNumber+1)};
   const self=new Map(),incl=new Map();
   prof.samples.forEach((id,i)=>{const dt=(prof.timeDeltas[i+1]??0)/1000,n=byId.get(id);const k=key(n);self.set(k,(self.get(k)||0)+dt);const seen=new Set();let c=id;while(c!==undefined){const kk=key(byId.get(c));if(!seen.has(kk)){seen.add(kk);incl.set(kk,(incl.get(kk)||0)+dt)}c=parent.get(c)}});
   const top=(m,n)=>[...m].filter(([k])=>!/^\((program|idle|root|garbage collector)\)/.test(k)).sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>[Math.round(v),k]);
   const gc=Math.round([...self].filter(([k])=>/garbage/.test(k)).reduce((s,x)=>s+x[1],0));
   const gls=await ev('window.__gl||[]').catch(()=>[]);const row={gl:gls.slice(0,40),plan,variant:process.env.VARIANT||'',sheet,done:!!done,total_ms:end,longtasks:lt.length,blocked_ms:lt.reduce((s,x)=>s+x[1],0),longest_ms:Math.max(0,...lt.map(x=>x[1])),maxFrameGap_ms:Math.round(r.gap),gc_ms:gc,say:done?.text,tasks:lt.sort((a,b)=>b[1]-a[1]).slice(0,12),errors:errs.slice(0,5),self:top(self,30),inclusive:top(incl,45)};
   out.push(row);console.log('PERF '+JSON.stringify(row));
   ws.close();await fetch('http://127.0.0.1:'+port+'/json/close/'+target.id).catch(()=>{});
  }
 }finally{browser.kill();server.close()}
 console.log('SUMMARY '+JSON.stringify(out.map(r=>({plan:r.plan,variant:r.variant,sheet:r.sheet,done:r.done,total_ms:r.total_ms,blocked_ms:r.blocked_ms,longest_ms:r.longest_ms,maxFrameGap_ms:r.maxFrameGap_ms}))));
 if(process.env.PERF_OUT)fs.writeFileSync(process.env.PERF_OUT,JSON.stringify(out,null,1));
})().catch(e=>{console.error(e);process.exit(1)});
