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

test('browser: combined PL, LINE, WALL, ArqAssist, Simple, Voice Guide, site and BIM workflow', {timeout:240000},async t=>{
 const chrome=findChrome();
 if(!chrome){t.skip('Chrome not installed on the test runner');return;}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'cad2d-browser-'));
 const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  const pathname=decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname);
  const filename=path.resolve(root,'.'+pathname);
  if(filename!==root&&!filename.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  fs.readFile(filename,(err,data)=>{
   if(err){res.writeHead(404).end();return;}
   const ext=path.extname(filename).toLowerCase();
   const types={'.html':'text/html','.js':'application/javascript','.json':'application/json',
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
   const timer=setTimeout(()=>{pending.delete(id);reject(new Error('DevTools timeout: '+method))},8000);
   pending.set(id,{resolve,reject,timer});
   ws.send(JSON.stringify({id,method,params}));
  });
  const evaluate=async expression=>{
   const response=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
   if(response.exceptionDetails)throw Error('Browser JavaScript error: '+expression);
   return response.result.value;
  };
  await call('Runtime.enable');
  await call('Page.enable');
  await call('Page.bringToFront');
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  // Attach CDP and configure viewport before loading the app, so startup failures are observable.
  const startupErrors=[];
  ws.addEventListener('message',event=>{const m=JSON.parse(String(event.data));if(m.method==='Runtime.exceptionThrown'&&startupErrors.length<12)startupErrors.push(m.params?.exceptionDetails?.exception?.description||m.params?.exceptionDetails?.text||'Unknown exception');});
  await call('Page.navigate',{url});
  const startupState=()=>evaluate("(()=>({ready:document.readyState,core:!!window.CAD2D_CORE,library:!!window.CAD2D_ARQ_LIBRARY,arq:!!window.CAD2D_ARQ_SOLVE_PREVIEW,calcopy:!!window.CAD2D_EXTENSIONS?.commands?.CALCOPY,canvas:!!document.getElementById('cadCanvas')}))()");
  let ready=false;
  for(let i=0;i<180;i++){
   ready=await evaluate("Boolean(window.CAD2D_CORE && document.getElementById('cadCanvas'))");
   if(ready)break;
   await sleep(100);
  }
  assert.ok(ready,'CAD engine initialized'+(ready?'':' · '+JSON.stringify(await startupState())+' · '+startupErrors.join(' | ')));

  // Verify compact desktop controls, then exercise the actual size controls.
  let layout=null;
  for(let i=0;i<60;i++){
   layout=await evaluate(`(()=>{const app=document.querySelector('.app.blackline-modern'),tabs=document.querySelector('.tabbar'),ribbon=document.querySelector('#ribbon'),tool=ribbon?.querySelector('.group .tool'),side=document.querySelector('.workspace>.sidebar.rightside'),tab3d=[...(tabs?.querySelectorAll('button,.tab')||[])].find(e=>e.textContent.trim()==='3D');if(!app||!tabs||!ribbon||!tool||!tab3d||!side)return null;const rect=e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,width:r.width,height:r.height}};return {tabs:rect(tabs),tab3d:rect(tab3d),ribbon:rect(ribbon),tool:rect(tool),side:rect(side)}})()`);
   if(layout&&layout.tool.width===49&&layout.side.width>=325)break;
   await sleep(100);
  }
  assert.ok(layout,'Modern CAD desktop toolbar geometry available');
  assert.ok(layout.tool.width===49&&layout.tool.height===49,'Compact ribbon control size: '+JSON.stringify(layout));
  assert.ok(layout.side.width>=325,'Right gallery width: '+JSON.stringify(layout.side));
  assert.ok(layout.tab3d.top>=layout.tabs.top-1&&layout.tab3d.bottom<=layout.ribbon.top+1,'3D tab fits above ribbon: '+JSON.stringify(layout));

  // Startup contract: catch an HTML shell that renders while CAD initialization has failed.
  const boot=await evaluate(`(()=>{const s=CAD2D_CORE.state;return {layers:s.layers.length,rendered:Number(document.getElementById('layerCount').textContent),active:s.layers.some(l=>l.id===s.layerId),commands:typeof CAD2D_CORE.command==='function',extensions:!!window.CAD2D_EXTENSIONS?.commands,canvas:document.getElementById('cadCanvas').getBoundingClientRect().width}})()`);
  assert.ok(boot.layers>0&&boot.active&&boot.commands&&boot.extensions&&boot.canvas>0,'Complete CAD startup: '+JSON.stringify(boot));
  assert.equal(boot.rendered,boot.layers,'Layer panel must reflect the initialized drawing');
  // Visit every native ribbon tab; ensure that controls are generated and wired.
  const tabs=await evaluate(`(()=>{const out=[];for(const tab of document.querySelectorAll('#tabs [data-tab]')){tab.click();const buttons=[...document.querySelectorAll('#ribbon button[data-tool]')];out.push({tab:tab.dataset.tab,count:buttons.length,unwired:buttons.filter(b=>typeof b.onclick!=='function').map(b=>b.dataset.tool)})}document.querySelector('#tabs [data-tab="home"]').click();return out})()`);
  for(const tab of ['home','draw','modify','annotate','view','output']){
   const found=tabs.find(t=>t.tab===tab);assert.ok(found&&found.count>0&&found.unwired.length===0,'Ribbon tab must contain wired tools: '+JSON.stringify(found||{tab}));
  }

  // Exercise the real desktop +/- controls, restoring the initial height afterward.
  const ribbonMetrics=()=>evaluate(`(()=>{const app=document.querySelector('.app'),tool=document.querySelector('#ribbon .group .tool'),svg=tool.querySelector('svg'),shell=document.getElementById('ribbonShell');return {height:parseFloat(getComputedStyle(app).getPropertyValue('--ribbon-height')),tool:tool.getBoundingClientRect().width,icon:svg.getBoundingClientRect().width,shell:shell.getBoundingClientRect().height}})()`);
  const compact=await ribbonMetrics();
  assert.equal(compact.height,67,'User requested 25% larger ribbon');assert.equal(compact.tool,49);assert.equal(compact.icon,29);
  let sideSizes;
  for(let i=0;i<60;i++){
   sideSizes=await evaluate(`(()=>{const rail=document.querySelector('nav.bl-icon-rail button'),quick=document.querySelector('#cadQuickBar button:not(.qb-handle)');return {rail:rail?.getBoundingClientRect().width,quick:quick?.getBoundingClientRect().width}})()`);
   if(sideSizes.rail===48&&sideSizes.quick===43)break;
   await sleep(100);
  }
  assert.deepEqual(sideSizes,{rail:48,quick:43},'Lateral and floating controls also enlarged');
  await evaluate("document.getElementById('cadRibbonMore').click()");
  await sleep(150);
  const larger=await ribbonMetrics();
  assert.ok(larger.height>compact.height&&larger.tool>compact.tool&&larger.icon>compact.icon&&larger.shell>compact.shell,'Plus increases actual button, icon and ribbon dimensions: '+JSON.stringify({compact,larger}));
  // Reload with the changed preference and wait for the new document, not old DOM.
  await call('Page.reload',{ignoreCache:true});
  let persisted=null;
  for(let i=0;i<180;i++){await sleep(100);try{persisted=await ribbonMetrics();if(persisted?.height===larger.height&&persisted.tool===larger.tool&&persisted.icon===larger.icon&&await evaluate("document.querySelector('.app')?.dataset.ribbonSizeReady==='1' && document.readyState==='complete'"))break;}catch(e){}}
  assert.deepEqual(persisted,larger,'Ribbon preference and rendered geometry survive reload');
  await evaluate("document.getElementById('cadRibbonLess').click()");
  await sleep(150);
  const restored=await ribbonMetrics();
  assert.equal(restored.height,compact.height);assert.equal(restored.tool,compact.tool);assert.equal(restored.icon,compact.icon);
  const key=async name=>{
   const character=name.length===1;
   const code=character?(/[0-9]/.test(name)?'Digit':'Key')+name.toUpperCase():name;
   const virtual=character?name.toUpperCase().charCodeAt(0):name==='Enter'?13:27;
   const params={key:name,code,windowsVirtualKeyCode:virtual,nativeVirtualKeyCode:virtual};
   await call('Input.dispatchKeyEvent',{type:'keyDown',...params,...(character?{text:name}:{} )});
   await call('Input.dispatchKeyEvent',{type:'keyUp',...params});
  };
  const type=async value=>{for(const char of value)await key(char)};
  const click=async (x,y)=>{
   await call('Input.dispatchMouseEvent',{type:'mouseMoved',x,y,button:'none'});
   await call('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
   await call('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});
  };
  await evaluate("document.getElementById('cadCanvas').focus()");
  const environment=await evaluate("(()=>({focus:document.activeElement?.id,dialogs:[...document.querySelectorAll('dialog[open],[role=dialog]:not([hidden])')].map(e=>({id:e.id,display:getComputedStyle(e).display,hidden:e.hidden,ariaModal:e.getAttribute('aria-modal'),containsCanvas:e.contains(document.getElementById('cadCanvas'))})),canvas:document.getElementById('cadCanvas').tagName,command:document.getElementById('command').disabled}))()");
  console.log('CAD keyboard environment: '+JSON.stringify(environment));
  await type('pl');
  const entered=await evaluate("document.getElementById('command').value");
  if(entered.toUpperCase()!=='PL'){
   const diagnose=await evaluate("(()=>({focus:document.activeElement?.id,command:document.getElementById('command').value,tool:window.CAD2D_CORE.state.tool}))()");
   console.log('CAD typing diagnostic: '+JSON.stringify(diagnose));
  }
  assert.equal(entered.toUpperCase(),'PL');
  await key('Enter');
  assert.equal(await evaluate("window.CAD2D_CORE.state.tool"),'polyline');
  await key('Escape');
  await evaluate("document.getElementById('cadCanvas').focus()");
  await type('l');await key('Enter');
  assert.equal(await evaluate("window.CAD2D_CORE.state.tool"),'line');
  const box=await evaluate("(()=>{const b=document.getElementById('cadCanvas').getBoundingClientRect();return {x:b.left,y:b.top,w:b.width,h:b.height}})()");
  const x=Math.round(box.x+box.w*.35),y=Math.round(box.y+box.h*.35);
  await click(x,y);
  assert.equal(await evaluate("window.CAD2D_CORE.state.stage.length"),1);
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:x+130,y,button:'none'});
  await type('5');await key('Enter');
  const line=await evaluate("(()=>{const e=window.CAD2D_CORE.state.entities.filter(e=>e.type==='line'&&!e.wall2d).at(-1);return e?Math.hypot(e.b.x-e.a.x,e.b.y-e.a.y):null})()");
  assert.ok(line!==null&&Math.abs(line-5)<1e-5,'LINE 5 + Enter creates 5 meters, got '+line);
  await key('Escape');
  await evaluate("document.getElementById('cadCanvas').focus()");
  await type('wall');await key('Enter');
  assert.equal(await evaluate("window.CAD2D_CORE.state.tool"),'wall2d');
  await type('j');await key('Enter');
  await type('c');await key('Enter');
  assert.equal(await evaluate("document.getElementById('cadWallJustification').value"),'center');
  const wx=Math.round(box.x+box.w*.62),wy=Math.round(box.y+box.h*.64);
  await click(wx,wy);
  assert.equal(await evaluate("window.CAD2D_CORE.state.stage.length"),1);
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:wx+120,y:wy,button:'none'});
  await type('5');await key('Enter');
  const wall=await evaluate("(()=>{const e=window.CAD2D_CORE.state.entities.filter(e=>e.wall2d).at(-1);return e?Math.hypot(e.wall2d.guideB.x-e.wall2d.guideA.x,e.wall2d.guideB.y-e.wall2d.guideA.y):null})()");
  assert.ok(wall!==null&&Math.abs(wall-5)<1e-5,'WALL 5 + Enter creates 5 meters, got '+wall);

  await key('Escape');
  for(let i=0;i<180&&!await evaluate("Boolean(window.CAD2D_ARQ_SOLVE_PREVIEW && window.CAD2D_EXTENSIONS?.commands?.ARQASSIST)");i++)await sleep(100);
  assert.equal(await evaluate("Boolean(window.CAD2D_ARQ_SOLVE_PREVIEW)"),true,'ArqAssist initialized · '+JSON.stringify(await startupState())+' · '+startupErrors.join(' | '));
  const suiteText='habitación de 4x3 + baño';
  const summary=await evaluate('window.CAD2D_ARQ_SOLVE_PREVIEW('+JSON.stringify(suiteText)+')');
  assert.equal(summary.rooms,2);assert.equal(summary.openings,4);
  await evaluate("window.confirm=()=>true;window.CAD2D_EXTENSIONS.commands.ARQASSIST()");
  const beforeSuite=await evaluate("window.CAD2D_CORE.state.entities.length");
  await evaluate("(()=>{const el=document.querySelector('#cadArqInstructionBar [data-arq-text]');el.value="+JSON.stringify(suiteText)+";el.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#cadArqInstructionBar [data-arq-run]').click();})()");
  let armed=false;for(let i=0;i<100;i++){armed=await evaluate("document.getElementById('statusHint')?.textContent?.includes('click origin')");if(armed)break;await sleep(100);}
  assert.ok(armed,'suite must reach placement mode');
  await click(Math.round(box.x+box.w*.35),Math.round(box.y+box.h*.35));
  const suite=await evaluate("(()=>{const st=window.CAD2D_CORE.state,es=st.entities.filter(e=>e.arqBatch);return {total:st.entities.length,rooms:es.find(e=>e.arqPlan)?.arqPlan.rooms?.length,doors:es.filter(e=>e.type==='blockRef'&&st.blocks[e.blockName]?.parametric?.kind==='swing-door').length,windows:es.filter(e=>e.type==='blockRef'&&st.blocks[e.blockName]?.parametric?.kind==='framed-window').length}})()");
  assert.ok(suite.total>beforeSuite,JSON.stringify(suite));assert.equal(suite.rooms,2);assert.equal(suite.doors,2);assert.equal(suite.windows,2);

  // Inject deterministic speech recognition events; no microphone hardware or external service in CI.
  await evaluate("(()=>{window.SpeechRecognition=class {start(){window.__arqRecognition=this}abort(){this.onend?.()}};document.querySelector('#cadArqInstructionBar [data-arq-voice]').click()})()");
  const dictationBefore=await evaluate("CAD2D_CORE.state.entities.length");
  await evaluate("(()=>{const r=window.__arqRecognition;r.onresult({results:[Object.assign([{transcript:'casa con 3 dormitorios'}],{isFinal:true})]});r.onend()})()");
  assert.equal(await evaluate("document.querySelector('#cadArqInstructionBar [data-arq-text]').value"),'casa con 3 dormitorios');
  assert.equal(await evaluate("CAD2D_CORE.state.entities.length"),dictationBefore,'dictation must not draw before confirmation');
  assert.equal(await evaluate("document.querySelector('#cadArqInstructionBar [data-arq-voice]').getAttribute('aria-pressed')"),'false');
  assert.equal(await evaluate("CAD2D_ARQ_ROUTE(document.querySelector('#cadArqInstructionBar [data-arq-text]').value).kind"),'draw');

  // Verify generated openings are real, independently selectable block references.
  const integrity=await evaluate("(()=>{const s=CAD2D_CORE.state,refs=s.entities.filter(e=>e.arqBatch&&e.type==='blockRef'&&['swing-door','framed-window'].includes(s.blocks[e.blockName]?.parametric?.kind));return {count:refs.length,unique:new Set(refs.map(e=>e.id)).size,defined:refs.every(e=>!!s.blocks[e.blockName]),kinds:[...new Set(refs.map(e=>s.blocks[e.blockName].parametric.kind))].sort()}})()");
  assert.equal(integrity.count,4);
  assert.equal(integrity.unique,4,'each opening must have an independent entity ID');
  assert.equal(integrity.defined,true,'every opening must resolve to a block definition');
  assert.deepEqual(integrity.kinds,['framed-window','swing-door']);

  // Real UI residential requests: route, submit, click origin, inspect newly inserted geometry.
  for(const [brief,beds,baths] of [['haceme una casa',2,1],['casa con 3 dormitorios',3,1],['hacer casa con 4 piezas y 2 baños',4,2],['casa con baño de servicio',2,2],['crear departamento',2,1]]){
   await key('Escape');
   assert.equal(await evaluate('CAD2D_ARQ_ROUTE('+JSON.stringify(brief)+').kind'),'draw',brief);
   const prior=await evaluate('CAD2D_CORE.state.entities.map(e=>e.id)');
   await evaluate("CAD2D_EXTENSIONS.commands.ARQASSIST()");
   await evaluate("(()=>{const el=document.querySelector('#cadArqInstructionBar [data-arq-text]');el.value="+JSON.stringify(brief)+";el.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#cadArqInstructionBar [data-arq-run]').click()})()");
   let placed=false;for(let i=0;i<150;i++){placed=await evaluate("document.getElementById('statusHint')?.textContent?.includes('click origin')");if(placed)break;await sleep(100);}
   assert.ok(placed,'placement mode: '+brief+' · '+await evaluate("document.getElementById('statusHint')?.textContent"));
   await click(Math.round(box.x+box.w*.45),Math.round(box.y+box.h*.45));
   const result=await evaluate("(()=>{const old=new Set("+JSON.stringify(prior)+"),st=CAD2D_CORE.state,es=st.entities.filter(e=>!old.has(e.id)),p=es.find(e=>e.arqPlan)?.arqPlan;return {entities:es.length,rooms:p?.rooms?.map(r=>r.kind)||[],walls:es.filter(e=>e.wall2d).length,doors:es.filter(e=>e.type==='blockRef'&&st.blocks[e.blockName]?.parametric?.kind==='swing-door').length,windows:es.filter(e=>e.type==='blockRef'&&st.blocks[e.blockName]?.parametric?.kind==='framed-window').length}})()");
   console.log('ARQ_UI '+JSON.stringify({brief,...result}));
   assert.ok(result.entities>0&&result.walls>0&&result.doors>0&&result.windows>0,brief);
   for(const [kind,n] of [['bedroom',beds],['bathroom',baths],['kitchen',1],['living',1]])assert.equal(result.rooms.filter(k=>k===kind).length,n,brief+' '+kind);
  }

  // XREF manager uses a real imported DXF fixture and the production layer controls.
  const xrefFixture=await evaluate(`(async()=>{const f=new File(['0\\nSECTION\\n2\\nENTITIES\\n0\\nLINE\\n8\\nSTRUCTURE\\n10\\n0\\n20\\n0\\n11\\n100\\n21\\n100\\n0\\nENDSEC\\n0\\nEOF\\n'],'xref-manager-fixture.dxf');await CAD2D_XREF.attachFile(f,null);return Object.entries(CAD2D_CORE.state.blocks).find(([k,d])=>k==='REFX:xref-manager-fixture'&&d.xref)?.[0]||null})()`);
  assert.ok(xrefFixture,'reference attached');
  await evaluate("CAD2D_EXTENSIONS.commands.XREFMANAGER()");
  assert.equal(await evaluate("document.getElementById('cadXrefManager').open"),true);
  const layer=await evaluate("(()=>{const el=document.querySelector('#cadXrefManager input[data-layer]');const id=el.dataset.layer;el.click();return {id,visible:CAD2D_CORE.state.layers.find(l=>l.id===id).visible}})()");
  assert.equal(layer.visible,false);
  await evaluate("document.querySelector('#cadXrefManager input[data-layer]').click()");
  assert.equal(await evaluate("CAD2D_CORE.state.layers.find(l=>l.id==="+JSON.stringify(layer.id)+").visible"),true);
  await evaluate("document.querySelector('#cadXrefManager button[data-action=close]').click()");
  assert.equal(await evaluate("Boolean(document.getElementById('cadXrefManager')?.open)"),false);

  // Same live document: toggle the minimalist workspace, open help and return.
  for(let i=0;i<80&&!await evaluate("Boolean(window.CAD2D_SIMPLE_WORKSPACE && document.querySelector('#cadQuickBar [data-qb=voiceGuide]'))");i++)await sleep(100);
  assert.equal(await evaluate("Boolean(window.CAD2D_SIMPLE_WORKSPACE && document.querySelector('#cadQuickBar [data-qb=voiceGuide]'))"),true);
  const snapshot=()=>evaluate("JSON.stringify({entities:CAD2D_CORE.state.entities,blocks:CAD2D_CORE.state.blocks,unit:CAD2D_CORE.state.unit})");
  const beforeSimple=await snapshot();
  const chord=async()=>{const p={key:'0',code:'Digit0',windowsVirtualKeyCode:48,nativeVirtualKeyCode:48,modifiers:2};await call('Input.dispatchKeyEvent',{type:'keyDown',...p});await call('Input.dispatchKeyEvent',{type:'keyUp',...p});};
  await evaluate("document.getElementById('cadCanvas').focus()");
  await chord();await sleep(150);
  assert.equal(await evaluate("window.CAD2D_SIMPLE_WORKSPACE.active()"),true);
  const chromeState=await evaluate("(()=>{const visible=e=>!!e?.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';return {brand:visible(document.querySelector('.brandbar')),cmd:visible(document.querySelector('.cmd')),status:visible(document.querySelector('.status')),quick:visible(document.getElementById('cadQuickBar')),canvas:visible(document.getElementById('cadCanvas'))}})()");
  assert.deepEqual(chromeState,{brand:false,cmd:false,status:false,quick:true,canvas:true});
  await evaluate("document.querySelector('#cadQuickBar [data-qb=voiceGuide]').click()");
  assert.equal(await evaluate("document.getElementById('cadVoiceGuide').open"),true);
  assert.equal(await evaluate("document.querySelector('#cadVoiceGuide [data-guide=command]').options.length"),27);
  await evaluate("(()=>{const d=document.getElementById('cadVoiceGuide'),l=d.querySelector('[data-guide=language]');l.value='es-AR';l.dispatchEvent(new Event('change'));})()");
  assert.match(await evaluate("document.querySelector('#cadVoiceGuide [data-guide=lesson]').textContent"),/Dibuja/);
  await evaluate("document.querySelector('#cadVoiceGuide [data-guide=close]').click()");
  await chord();await sleep(150);
  assert.equal(await evaluate("window.CAD2D_SIMPLE_WORKSPACE.active()"),false);
  assert.equal(await snapshot(),beforeSimple,'workspace and help must not modify the architectural drawing');

  // Add a deterministic CAD test fixture in the same live model, in drawing units.
  const fixture=await evaluate("(()=>{const c=CAD2D_CORE,s=c.state,k=1000/c.U[s.unit],p=(x,y)=>({x:x*k,y:y*k}),e={id:c.nextId(),type:'polyline',closed:true,layer:s.layerId,pts:[p(100,100),p(120,100),p(120,130),p(100,130)],bim:{class:'Space',level:'PB',name:'Integration terrain fixture'}};s.entities.push(e);s.selected=[e.id];c.updateAll();return e.id})()");
  const beforeSite=await snapshot();
  await evaluate("CAD2D_EXTENSIONS.commands.SITEANALYZE()");
  assert.equal(await evaluate("Boolean(window.BlacklineSiteIntelligence?.parcelFromCad)"),true,'site engine lazy-loaded through registered command');
  const siteBim=await evaluate("(()=>{const c=CAD2D_CORE,s=c.state,e=s.entities.find(e=>e.id==="+JSON.stringify(fixture)+"),site=BlacklineSiteIntelligence.parcelFromCad(e,c.U[s.unit]),row=BlacklineBIM.inventory(s,c.U[s.unit]).find(r=>r.entityIds.includes(e.id));return {siteArea:site.area,bimArea:row.footprintM2,vertices:site.vertices.length}})()");
  assert.equal(siteBim.vertices,4);
  assert.ok(Math.abs(siteBim.siteArea-600)<1e-6);
  assert.ok(Math.abs(siteBim.bimArea-siteBim.siteArea)<1e-6,'site and native BIM must agree on area and units');
  assert.equal(await snapshot(),beforeSite,'site analysis and BIM inventory must not edit drawing');

  // Invalid selection must be harmless, and the Spanish alias must remain usable afterwards.
  await evaluate("CAD2D_CORE.state.selected=[]");
  await evaluate("CAD2D_EXTENSIONS.commands.SITEANALYZE()");
  assert.equal(await snapshot(),beforeSite,'empty selection must not edit drawing');
  assert.deepEqual(await evaluate("CAD2D_CORE.state.selected"),[]);
  await evaluate("CAD2D_CORE.state.selected=["+JSON.stringify(fixture)+"]");
  await evaluate("CAD2D_EXTENSIONS.commands.ANALIZARTERRENO()");
  assert.equal(await snapshot(),beforeSite,'Spanish alias must preserve drawing');
  assert.deepEqual(await evaluate("CAD2D_CORE.state.selected"),[fixture]);
  // Returning to Simple after analysis must retain the entire architectural/BIM document.
  await evaluate("document.getElementById('cadCanvas').focus()");
  await chord();await sleep(150);
  assert.equal(await evaluate("CAD2D_SIMPLE_WORKSPACE.active()"),true);
  await chord();await sleep(150);
  assert.equal(await evaluate("CAD2D_SIMPLE_WORKSPACE.active()"),false);
  assert.equal(await snapshot(),beforeSite,'repeated workspace toggle must preserve terrain and BIM model');

 }finally{
  ws?.close();browser.kill('SIGKILL');await new Promise(resolve=>server.close(resolve));
  try{fs.rmSync(temp,{recursive:true,force:true,maxRetries:10,retryDelay:100})}catch(error){console.warn('Chrome test cleanup: '+error.message)}
 }
});
