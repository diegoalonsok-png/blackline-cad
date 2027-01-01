'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO CAD3D handoff exports real IFC4 with declared storeys and reimports the geometry', {timeout:300000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'cad-a1-handoff-'));
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost'),p=decodeURIComponent(u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname),file=path.resolve(root,'.'+p);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
  fs.readFile(file,(err,data)=>{if(err){res.writeHead(404).end();return}
   const T={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.wasm':'application/wasm'};
   res.setHeader('Content-Type',T[path.extname(file)]||'application/octet-stream');res.end(data)
  })
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 const browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-sandbox','--remote-allow-origins=*','--remote-debugging-port=0','--user-data-dir='+temp,'about:blank'],{stdio:['ignore','ignore','pipe']});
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
  const until=async expression=>{for(let until=Date.now()+90000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1100,height:800,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('window.AXO?.ready');


  // Actual AXO Open input: public repository fixture, not a saved user model.
  await ev('(async()=>{const f=await (await fetch("/axo/examples/vivienda-pb-pa-mep.axo.json")).blob(),dt=new DataTransfer();dt.items.add(new File([f],"house.axo.json",{type:"application/json"}));const el=document.querySelector("#project");el.files=dt.files;el.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  await until('AXO.spec.levels?.length===2&&AXO.spec.extra?.length===102');
  const source=await ev('JSON.stringify(AXO.spec)');
  const capture='(()=>{const old=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;window.__ifcAuditBlobs=[];URL.createObjectURL=function(b){const u=old.call(URL,b);if(b instanceof Blob)window.__ifcAuditBlobs.push({url:u,blob:b});return u};HTMLAnchorElement.prototype.click=function(){const e=window.__ifcAuditBlobs.find(x=>x.url===this.href);if(e){e.name=this.download;return}return click.call(this)};return true})()';
  await ev(capture);await ev('document.querySelector("#files [data-f=cad]").click();true');await until('window.__ifcAuditBlobs.some(x=>/\\.3djson$/.test(x.name||""))');
  const cad=await ev('(async()=>await window.__ifcAuditBlobs.find(x=>/\\.3djson$/.test(x.name||"")).blob.text())()');
  assert.equal(await ev('JSON.stringify(AXO.spec)'),source,'AXO export does not change source');const doc=JSON.parse(cad);
  assert.equal(doc.format,'BLACKLINE-CAD3D-1');assert.equal(doc.units,'m');
  assert.equal(doc.records.filter(r=>r.type==='wall').length,15);assert.ok(doc.records.some(r=>r.type==='slab'&&r.z===-.25&&r.bimLevel.name==='PB'));
  assert.deepEqual([...new Set(doc.records.filter(r=>r.bimLevel).map(r=>r.bimLevel.name+'@'+r.bimLevel.elevation))].sort(),['PA@3.05','PB@0']);
  // Open actual CAD3D UI and import the file emitted by AXO (no stub record insertion).
  await call('Page.navigate',{url:base+'/?mode=workspace&lang=en'});await until('window.BlacklineCAD3D&&document.querySelector("#cad3dOpen")');
  await ev('document.querySelector("#cad3dOpen").click();true');await until('window.BlacklineCAD3DCore?.modelRoot&&document.querySelector("#cad3dLab .fileInput")');
  await ev('(()=>{const dt=new DataTransfer();dt.items.add(new File(['+JSON.stringify(cad)+'],"house.3djson",{type:"application/json"}));const n=document.querySelector("#cad3dLab .fileInput");n.files=dt.files;n.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  await until('BlacklineCAD3DCore.records.length==='+doc.records.length);
  const cadLevels=await ev('BlacklineCAD3DCore.records.filter(r=>r.bimLevel).map(r=>r.bimLevel.name+"@"+r.bimLevel.elevation)');
  assert.deepEqual([...new Set(cadLevels)].sort(),['PA@3.05','PB@0']);
  assert.ok(await ev('!window.CAD2D_PLAN?.can||CAD2D_PLAN.can("bim")'),'available BIM export in the app test session; do not bypass license');
  await ev(capture);await ev('(()=>{const n=document.querySelector("#cad3dCommand");n.value="IFCEXPORT";n.form.requestSubmit();return true})()');
  await until('window.__ifcAuditBlobs.some(x=>/\\.ifc$/.test(x.name||""))');
  const ifc=await ev('(async()=>await window.__ifcAuditBlobs.find(x=>/\\.ifc$/.test(x.name||"")).blob.text())()');
  assert.ok(ifc.includes("FILE_SCHEMA(('IFC4'))"));assert.doesNotMatch(ifc,/mep-reference-2d/);
  // Independent IFC decoder in the test process; not the exporting code or browser record list.
  const vm=require('node:vm'),W=vm.runInThisContext(fs.readFileSync(path.join(root,'assets/vendor/web-ifc/web-ifc-api-iife.js'),'utf8')+'\nWebIFC');
  const api=new W.IfcAPI();api.SetWasmPath(base+'/assets/vendor/web-ifc/',true);await api.Init();const id=api.OpenModel(new TextEncoder().encode(ifc));assert.ok(id>=0);
  let details,sourceGuids;try{
   assert.equal(api.GetModelSchema(id),'IFC4');
   const list=k=>{const a=api.GetLineIDsWithType(id,W[k]);return Array.from({length:a.size()},(_,i)=>a.get(i))};
   const val=x=>x?.value,classes=['IFCWALL','IFCSLAB','IFCDOOR','IFCWINDOW','IFCOPENINGELEMENT','IFCSTAIR','IFCSTAIRFLIGHT','IFCRAILING','IFCPIPESEGMENT','IFCDUCTSEGMENT','IFCLIGHTFIXTURE','IFCOUTLET','IFCELECTRICDISTRIBUTIONBOARD','IFCFURNITURE','IFCSANITARYTERMINAL','IFCELECTRICAPPLIANCE','IFCSPACE','IFCBUILDINGELEMENTPROXY'];
   const products=Object.fromEntries(classes.map(x=>[x,list(x)]));
   assert.equal(products.IFCWALL.length,15);assert.equal(products.IFCSLAB.length,6);assert.equal(products.IFCDOOR.length,8);assert.equal(products.IFCWINDOW.length,18);assert.equal(products.IFCOPENINGELEMENT.length,26);
   assert.equal(products.IFCSTAIR.length,1);assert.equal(products.IFCPIPESEGMENT.length,33);assert.equal(products.IFCLIGHTFIXTURE.length,10);assert.equal(products.IFCOUTLET.length,10);assert.equal(products.IFCELECTRICDISTRIBUTIONBOARD.length,2);
   assert.equal(list('IFCRELVOIDSELEMENT').length,26);assert.equal(list('IFCRELFILLSELEMENT').length,26);
   const units=list('IFCSIUNIT').map(i=>api.GetLine(id,i));assert.ok(units.some(x=>val(x.UnitType)==='LENGTHUNIT'&&val(x.Name)==='METRE'&&!x.Prefix));
   const storeys=new Map(list('IFCBUILDINGSTOREY').map(i=>{const a=api.GetLine(id,i);return [i,{name:val(a.Name),z:val(a.Elevation)}]}));
   assert.deepEqual([...storeys.values()].sort((a,b)=>a.z-b.z),[{name:'PB',z:0},{name:'PA',z:3.05}]);
   const contained=new Map();for(const i of list('IFCRELCONTAINEDINSPATIALSTRUCTURE')){const r=api.GetLine(id,i),z=storeys.get(val(r.RelatingStructure));for(const e of r.RelatedElements||[])contained.set(val(e),z?.name)}
   for(const [k,pb,pa] of [['IFCWALL',7,8],['IFCSLAB',1,5],['IFCDOOR',4,4],['IFCWINDOW',9,9],['IFCPIPESEGMENT',21,12],['IFCLIGHTFIXTURE',5,5],['IFCOUTLET',5,5],['IFCELECTRICDISTRIBUTIONBOARD',1,1]])assert.deepEqual([products[k].filter(i=>contained.get(i)==='PB').length,products[k].filter(i=>contained.get(i)==='PA').length],[pb,pa],k+' storey');
   sourceGuids=new Set(Object.values(products).flat().map(i=>val(api.GetLine(id,i).GlobalId)));const guids=Object.values(products).flat().map(i=>val(api.GetLine(id,i).GlobalId));assert.ok(guids.every(x=>typeof x==='string'&&x.length===22));assert.equal(new Set(guids).size,guids.length);
   const geom=new Map();api.StreamAllMeshes(id,m=>{let n=0;for(let j=0;j<m.geometries.size();j++){const g=api.GetGeometry(id,m.geometries.get(j).geometryExpressID);n+=g.GetIndexDataSize()/3;g.delete?.()}geom.set(m.expressID,n)});
   for(const k of ['IFCWALL','IFCSLAB','IFCDOOR','IFCWINDOW','IFCSTAIRFLIGHT','IFCPIPESEGMENT','IFCLIGHTFIXTURE','IFCOUTLET','IFCELECTRICDISTRIBUTIONBOARD'])assert.ok(products[k].every(i=>geom.get(i)>0),k+' actual geometry');
   /* Familias: cada muro, losa, escalera, baranda, caño y mueble tiene su tipo; la escalera agrupa su tramo con contrahuellas reales; un mueble es uno, no uno por color. */
   const typed=new Set();for(const i of list('IFCRELDEFINESBYTYPE'))for(const q of api.GetLine(id,i).RelatedObjects)typed.add(val(q));
   for(const k of ['IFCWALL','IFCSLAB','IFCDOOR','IFCWINDOW','IFCSTAIR','IFCSTAIRFLIGHT','IFCRAILING','IFCPIPESEGMENT','IFCFURNITURE','IFCSANITARYTERMINAL'])assert.ok(products[k].length&&products[k].every(i=>typed.has(i)),k+' has a family type');
   /* Los sanitarios y los artefactos, en su clase. */assert.equal(products.IFCFURNITURE.length+products.IFCSANITARYTERMINAL.length+products.IFCELECTRICAPPLIANCE.length,29,'muebles y artefactos');assert.ok(products.IFCSANITARYTERMINAL.length>=4);const fl=api.GetLine(id,products.IFCSTAIRFLIGHT[0]);assert.equal(val(fl.NumberOfRisers),17);assert.ok(Math.abs(val(fl.RiserHeight)-.17941)<1e-4);
   assert.equal(list('IFCCIRCLEPROFILEDEF').length,33,'straight pipes are swept solids');
   details={schema:api.GetModelSchema(id),storeys:[...storeys.values()],counts:Object.fromEntries(classes.map(k=>[k,products[k].length])),withMesh:Object.fromEntries(classes.map(k=>[k,products[k].filter(i=>geom.get(i)>0).length])),guidCount:guids.length};
  }finally{api.CloseModel(id)}
  console.log('AXO full IFC independent audit',JSON.stringify(details));
  // Actual IFC import through AXO Open. Import is geometric reconstruction,
  // not a promise that source family types or systems survive. Source level names and attributable GUIDs are retained as provenance.
  await call('Page.navigate',{url:base+'/axo/?lang=en&ifc-roundtrip=1'});await until('window.AXO?.ready');
  await ev('AXO.put({type:"blank",ground:"none",extra:[]});true');
  await ev('(()=>{const dt=new DataTransfer();dt.items.add(new File(['+JSON.stringify(ifc)+'],"audit.ifc",{type:"application/x-step"}));const q=document.querySelector("#project");q.files=dt.files;q.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  await until('AXO.spec.extra?.length>20&&AXO.spec.extra?.some(e=>e.o==="wall")');
  const back=await ev('(()=>{const s=AXO.spec,counts={};for(const e of s.extra)counts[e.o]=(counts[e.o]||0)+1;return {counts,levels:s.levels||[],groups:s.extra.filter(e=>e.o==="group").flatMap(e=>e.parts.map(p=>p.k)).reduce((m,k)=>(m[k]=(m[k]||0)+1,m),{}),bounds:AXO.model.bounds,origin:s.ifcOrigin,identities:s.extra.filter(e=>e.ifcIdentity).map(e=>({kind:e.o,...e.ifcIdentity}))}})()');
  console.log('AXO roundtrip reconstruction (not semantically lossless)',JSON.stringify(back));
  assert.ok(back.counts.wall>=10&&back.counts.slab>=2&&back.counts.group>0,'actual architectural reconstruction and other meshes after import');
  assert.deepEqual(back.levels,[{n:'PB',z:.25},{n:'PA',z:3.30}]);
  assert.equal(back.origin.unitMetres,1);assert.equal(back.origin.offset[2],-.25);
  assert.deepEqual(back.origin.levels.map(q=>[q.name,q.elevation,q.worldZ,q.localZ,q.verified]),[['PB',0,0,.25,true],['PA',3.05,3.05,3.3,true]]);
  assert.ok(back.identities.length>90);assert.ok(back.identities.every(x=>sourceGuids.has(x.guid)));assert.equal(new Set(back.identities.map(x=>x.guid)).size,back.identities.length);
  assert.equal(back.identities.filter(x=>x.kind==='wall').length,15);assert.equal(back.identities.filter(x=>x.kind==='door').length,8);assert.equal(back.identities.filter(x=>x.kind==='window').length,18);
  assert.ok(Math.abs(back.bounds.min[2])<.01&&Math.abs(back.bounds.max[2]-6.35)<.03,'same local import geometry, original Z offset retained separately');
  await call('Page.reload',{});await until('AXO.spec.ifcOrigin?.levels?.length===2');
  assert.deepEqual(await ev('AXO.spec.levels'),back.levels);assert.equal(await ev('AXO.spec.extra.filter(e=>e.ifcIdentity).length'),back.identities.length);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
