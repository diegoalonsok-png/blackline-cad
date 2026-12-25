'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../blackline-modern.js'),'utf8');
const start=src.indexOf(" // Use the browser's genuine PWA installation prompt when available.");
const end=src.indexOf(' // Install: locate the live header controls',start);
assert.ok(start>=0&&end>start);
/* Minimal DOM: enough for the install sheet (a dialog appended to body). */
function fakeDocument(lang){
 const byId={},sheets=[];
 const el=tag=>{const e={tagName:tag,attrs:{},children:[],listeners:{},innerHTML:'',textContent:'',
  setAttribute(k,v){this.attrs[k]=v},append(c){this.children.push(c);if(c.id)byId[c.id]=c;if(c.id==='cadInstallSheet')sheets.push(c)},
  addEventListener(n,f){this.listeners[n]=f},querySelector(){return null},remove(){delete byId[this.id]}};return e;};
 const doc={documentElement:{lang},head:el('head'),body:el('body'),createElement:el,getElementById:id=>byId[id]||null};
 Object.defineProperty(doc.head,'append',{value(c){byId[c.id]=c}});
 return {doc,sheets};
}
function setup(standalone=false,lang='en',stored={}){
 const events={};let opened=0,alerts=0;const {doc,sheets}=fakeDocument(lang);
 const window={matchMedia:()=>({matches:standalone}),addEventListener:(n,f)=>events[n]=f,alert:()=>alerts++,open:()=>opened++};
 const localStorage={getItem:k=>stored[k]??null};
 vm.runInNewContext(src.slice(start,end),{window,navigator:{language:lang},document:doc,localStorage,console:{warn(){}}});
 return {window,events,sheets,opened:()=>opened,alerts:()=>alerts,last:()=>sheets[sheets.length-1]?.innerHTML||''};
}
test('install button opens the in-app sheet, never an alert or another CAD window',async()=>{
 const h=setup();await h.window.CAD2D_INSTALL_APP();
 assert.equal(h.alerts(),0);assert.equal(h.opened(),0);
 assert.match(h.last(),/How to install CAD2D3D/);
 assert.match(h.last(),/Castellano/);assert.match(h.last(),/English/);assert.match(h.last(),/Português/);
 assert.match(h.last(),/CAD2D3D-mac-arm64\.dmg/);assert.match(h.last(),/\/descargas\.html\?lang=en/);assert.doesNotMatch(h.last(),/github\.com/);assert.match(h.last(),/8-digit code/);
});
test('sheet language follows the program language: Spanish and Portuguese',async()=>{
 const es=setup(false,'en',{'cad2d-alias-language':'es'});await es.window.CAD2D_INSTALL_APP();assert.match(es.last(),/Cómo instalar CAD2D3D/);
 const pt=setup(false,'en',{'cad2d-ui-language':'pt'});await pt.window.CAD2D_INSTALL_APP();assert.match(pt.last(),/Como instalar o CAD2D3D/);
});
test('standalone installation is recognized in the sheet',async()=>{
 const h=setup(true);await h.window.CAD2D_INSTALL_APP();assert.match(h.last(),/already running/);assert.equal(h.opened(),0);
});
test('native prompt offered as "Install now" and invoked once',async()=>{
 const h=setup();let count=0,prevented=false;
 h.events.beforeinstallprompt({preventDefault(){prevented=true},prompt:async()=>{count++},userChoice:Promise.resolve({outcome:'accepted'})});
 await h.window.CAD2D_INSTALL_APP();assert.match(h.last(),/data-now/);assert.equal(count,0);
 await Promise.all([h.window.CAD2D_INSTALL_APP(true),h.window.CAD2D_INSTALL_APP(true)]);
 assert.equal(prevented,true);assert.equal(count,1);
 await h.window.CAD2D_INSTALL_APP();assert.match(h.last(),/already running/);
});
test('dismissal does not claim installation',async()=>{
 const h=setup();h.events.beforeinstallprompt({preventDefault(){},prompt:async()=>{},userChoice:Promise.resolve({outcome:'dismissed'})});
 await h.window.CAD2D_INSTALL_APP(true);
 await h.window.CAD2D_INSTALL_APP();assert.doesNotMatch(h.last(),/already running/);assert.doesNotMatch(h.last(),/data-now/);
});
test('appinstalled event is recognized even before standalone navigation',async()=>{
 const h=setup();h.events.appinstalled();await h.window.CAD2D_INSTALL_APP();assert.match(h.last(),/already running/);
});

test('public installer links go directly to versioned files, never GitHub control pages',()=>{const root=require('node:path').join(__dirname,'..');const page=fs.readFileSync(require('node:path').join(root,'descargas.html'),'utf8');const guide=fs.readFileSync(require('node:path').join(root,'instalar-cad.html'),'utf8');const legacy=fs.readFileSync(require('node:path').join(root,'instalar.html'),'utf8');for(const name of ['CAD2D3D-windows-x64.exe','CAD2D3D-mac-arm64.dmg','CAD2D3D-mac-intel.dmg','CAD2D3D-linux-x64.AppImage','CAD2D3D-linux-x64.deb','CAD2D3D-windows-arm64.exe','SHA256SUMS.txt'])assert.ok(page.includes('/releases/download/desktop-v1.2.0/'+name));for(const html of [page,guide,legacy])assert.doesNotMatch(html,/github\.com\/[^\s"']+\/(?:actions\/|releases\/(?:latest|tag\/))/);for(const html of [guide,legacy])assert.match(html,/\/descargas(?:\.html)?[?"]/);});
