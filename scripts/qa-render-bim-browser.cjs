'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=path.join(root,'qa-render-bim');fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'application/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.wasm':'application/wasm','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://localhost'),file=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(file,(e,b)=>{if(e)return res.writeHead(404).end();res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(b);});});
const report={commit:process.env.GITHUB_SHA||null,fixture:'examples/qa-bim-render-house.3djson',captures:[],errors:[]};
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 report.browser=browser.version();const page=await browser.newPage({viewport:{width:1600,height:1000},acceptDownloads:true});
 page.on('pageerror',e=>report.errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:'+server.address().port+'/?mode=3d',{waitUntil:'load',timeout:90000});
 await page.waitForFunction(()=>window.BlacklineCAD3D?.enabled&&document.querySelector('#cad3dLab .view canvas'),{},{timeout:60000});
 const lab=page.locator('#cad3dLab'),status=lab.locator('.cad3dStatus');
 await lab.locator('.fileInput').setInputFiles(path.join(root,'examples/qa-bim-render-house.3djson'));
 await page.waitForFunction(()=>/12 objetos 3D cargados/.test(document.querySelector('#cad3dLab .cad3dStatus')?.textContent||''),{},{timeout:60000});
 const cmd=lab.locator('#cad3dCommand');await cmd.fill('ZOOMEXTENTS');await cmd.press('Enter');
 await page.waitForTimeout(800);
 // Open the model-space context menu and float the existing navigation toolbar.
 await page.evaluate(()=>{const c=document.querySelector('#cad3dLab .view canvas'),r=c.getBoundingClientRect();c.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:0,clientX:r.left+r.width*.4,clientY:r.top+r.height*.4}));});
 await lab.locator('.cad3dContextMenu [data-context-action="toolbars"]').click();
 const toolbarMenu=lab.locator('.cad3dToolbarMenu'),toggle=toolbarMenu.locator('[data-bar-toggle="nav-extra3d"]');
 if(await toggle.getAttribute('aria-checked')==='true')await toggle.click();
 await toggle.click();
 const floating=lab.locator('[data-independent-bar="nav-extra3d"]');
 assert.equal(await floating.count(),1);
 assert.match(await floating.getAttribute('class'),/cad3dFloatingBar/);
 const before=await floating.boundingBox();assert.ok(before&&before.width>0);
 await page.keyboard.press('Escape');
 await page.screenshot({path:path.join(out,'floating-toolbar.png')});
 const grip=await floating.locator('.cad3dToolbarGrip').boundingBox(),view=await lab.locator('.view').boundingBox();
 await page.mouse.move(grip.x+grip.width/2,grip.y+grip.height/2);await page.mouse.down();
 await page.mouse.move(view.x+view.width*.55,view.y+view.height*.55,{steps:10});await page.mouse.up();
 assert.match(await floating.getAttribute('class'),/cad3dFloatingBar/);
 const pref=await page.evaluate(()=>JSON.parse(localStorage.getItem('blackline-cad3d-dock-layout-v2'))['nav-extra3d']);
 assert.equal(pref.zone,'float');assert.ok(Number.isFinite(pref.x)&&Number.isFinite(pref.y));
 report.floatingToolbar={persisted:pref,unique:true};
 // Hide the bar before the unrelated render quality checks.
 await page.evaluate(()=>{const head=document.querySelector('#cad3dLab .head'),r=head.getBoundingClientRect();head.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:r.left+20,clientY:r.top+12}));});
 await toggle.click();await page.keyboard.press('Escape');
 // Exercise the actual WebGL shadow diagnostic at three sun angles, not only source assertions.
 report.solar=[];
 for(const preset of ['morning','noon','afternoon']){
  const feedback=await page.evaluate(preset=>{const root=document.querySelector('#cad3dLab');root.querySelector('[data-sun-preset="'+preset+'"]').click();root.querySelector('[data-check-shadows]').click();return root.querySelector('.shadowFeedback').textContent;},preset);
  report.solar.push({preset,feedback});
  assert.match(feedback,/Visible cast shadows confirmed: [0-9]+ changed pixels/,preset+' did not produce visible cast shadows');
  await page.screenshot({path:path.join(out,'solar-'+preset+'.png')});
 }
 // Keep the drafting preference off so the presentation capture must enable its own sunlight.
 await page.evaluate(()=>{const input=document.querySelector('#cad3dLab [data-sun-enabled]');input.checked=false;input.dispatchEvent(new Event('change',{bubbles:true}));});
 async function download(trigger,file){const p=page.waitForEvent('download',{timeout:90000});await trigger();const d=await p;await d.saveAs(path.join(out,file));}
 await download(async()=>{await cmd.fill('IFCOUT');await cmd.press('Enter')},'house.ifc');
 await download(async()=>{await cmd.fill('JSON');await cmd.press('Enter')},'roundtrip.3djson');
 const saved=JSON.parse(fs.readFileSync(path.join(out,'roundtrip.3djson'),'utf8'));assert.equal(saved.records.length,12);assert.equal(saved.records.filter(r=>r.type==='wall').length,8);assert.equal(saved.records.flatMap(r=>r.openings||[]).length,6);
 report.native={records:saved.records.length,walls:8,openings:6,levels:[...new Set(saved.records.map(r=>r.bimLevel?.name))]};
 // Verify the compact selector controls the same state as the style gallery.
 const viewportStyle=lab.locator('.cad3dViewportStyleSelect'),cameraView=lab.locator('.cad3dViewSelect');
 const originalView=await cameraView.inputValue();
 for(const key of ['wire3d','shaded','realistic','shaded-edges']){
  await viewportStyle.selectOption(key);
  assert.equal(await viewportStyle.inputValue(),key);
  assert.equal(await lab.locator('[data-render-style="'+key+'"]').getAttribute('aria-pressed'),'true');
  assert.equal(await cameraView.inputValue(),originalView,'3D style should preserve camera');
 }
 await page.evaluate(()=>document.querySelector('#cad3dLab [data-render-style="sketch-presentation"]').click());
 assert.equal(await viewportStyle.inputValue(),'sketch-presentation');
 await viewportStyle.selectOption('shaded-edges');
 report.viewportStyleSelector={synced:true,cameraPreserved:true,styles:await viewportStyle.locator('option').count()};
 const tray=lab.locator('.sidebar > .stylePanel.cad3dStyleTray');
 assert.equal(await tray.count(),1,'existing gallery moved to sidebar');
 assert.equal(await lab.locator('.stylePanel').count(),1,'no duplicate style gallery');
 await viewportStyle.selectOption('sketch-watercolor');
 const edge=tray.locator('[data-sketch-adjust="edge"]'),wash=tray.locator('[data-sketch-adjust="wash"]');
 await edge.evaluate(e=>{e.value='40';e.dispatchEvent(new Event('change',{bubbles:true}));});
 await wash.evaluate(e=>{e.value='60';e.dispatchEvent(new Event('change',{bubbles:true}));});
 assert.equal(await edge.inputValue(),'40');assert.equal(await wash.inputValue(),'60');
 await tray.locator('[data-sketch-adjust-reset]').evaluate(e=>e.click());
 assert.equal(await edge.inputValue(),'100');assert.equal(await wash.inputValue(),'100');
 await viewportStyle.selectOption('shaded-edges');
 report.sketchTray={unique:true,adjustmentsReset:true};

 await page.screenshot({path:path.join(out,'viewport-style-selector.png')});
 // Exercise editable live model styles without opening the render panel.
 report.liveViewport=[];
 for(const style of ['shaded-edges','sketch-presentation','sketch-white-model']){
  await page.evaluate(style=>{const button=document.querySelector('#cad3dLab [data-render-style="'+style+'"]');if(!button)throw Error('Missing live style '+style);button.click();},style);
  await page.waitForFunction(style=>document.querySelector('#cad3dLab [data-render-style="'+style+'"]')?.getAttribute('aria-pressed')==='true',style);
  await page.waitForTimeout(350);
  const png=await lab.locator('.view canvas').first().screenshot({path:path.join(out,'live-'+style+'.png')});
  assert.ok(png.length>1000,'Live viewport screenshot empty');report.liveViewport.push({style,bytes:png.length});
 }
 await page.evaluate(()=>document.querySelector('#cad3dLab [data-render-style="shaded-edges"]').click());
 await page.evaluate(()=>{const input=document.querySelector('#cad3dLab [data-sun-enabled]');input.checked=false;input.dispatchEvent(new Event('change',{bubbles:true}));});
 // Use real exported PNGs, not an AI-generated illustration or a mocked renderer.
 await lab.locator('.cad3dRenderSketchLaunch').click();
 const panel=lab.locator('.cad3dSketchCapturePanel');
 const mode=panel.locator('[data-sketch-direct-mode]'),preset=panel.locator('[data-sketch-preset]');
 await panel.locator('.cad3dSketchOutputFormat').selectOption('png');
 for(const [name,engine,style] of [['daylight','presentation-daylight',null],['overcast','presentation-overcast',null],['warm','presentation-warm',null],['blue-hour','presentation-blue',null],['graphite','legacy','studio:estudio'],['watercolor','legacy','studio:acuarela']]){
  const before=Date.now();await mode.selectOption(engine);if(style)await preset.selectOption(style);
  await panel.locator('.cad3dSketchRecapture').click();
  await page.waitForFunction(()=>{const p=document.querySelector('.cad3dSketchCapturePreview'),d=document.querySelector('.cad3dSketchDownload');return p?.width>100&&p?.height>100&&!d?.disabled},{},{timeout:60000});
  const label=await panel.locator('.cad3dSketchCompare>div:last-child strong').innerText();
  const kind=await panel.getAttribute('data-capture-kind');
  assert.equal(kind,engine.startsWith('presentation')?'presentation':'geometry','Wrong actual capture path: '+label);
  await download(()=>panel.locator('.cad3dSketchDownload').click(),name+'.png');
  report.captures.push({name,mode:engine,style,label,kind,elapsedMs:Date.now()-before});
  if(name==='graphite'){
   await download(()=>panel.locator('.cad3dSketchTorchExport').click(),'blackline-gbuffer.json');
   const g=JSON.parse(fs.readFileSync(path.join(out,'blackline-gbuffer.json'),'utf8'));
   assert.equal(g.schema,'blackline-gbuffer-v1');
   assert.equal(Buffer.from(g.depth,'base64').length,g.width*g.height*4);
   assert.equal(Buffer.from(g.id,'base64').length,g.width*g.height*2);
   report.torchGeometryPasses={width:g.width,height:g.height,materials:g.materials.length};
  }

 }
 await panel.locator('.cad3dSketchClose').click();
 await download(async()=>{await cmd.fill('JSON');await cmd.press('Enter')},'after-render.3djson');
 const after=JSON.parse(fs.readFileSync(path.join(out,'after-render.3djson'),'utf8'));
 for(const key of ['records','layers','materials','lights','underlay'])assert.deepEqual(after[key],saved[key],'Render changed model '+key);
 report.modelUnchanged=true;
 await page.screenshot({path:path.join(out,'model-ui.png')});
 assert.equal(report.errors.length,0,JSON.stringify(report.errors));
}catch(e){report.failure=String(e.stack||e);console.error(report.failure);process.exitCode=1;}finally{if(browser)await browser.close();server.close();fs.writeFileSync(path.join(out,'browser-report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));}})();
