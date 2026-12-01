'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../blackline-modern.js'),'utf8');
const start=src.indexOf(" // Use the browser's genuine PWA installation prompt when available.");
const end=src.indexOf(' // Install: locate the live header controls',start);
assert.ok(start>=0&&end>start);
function setup(standalone=false){
 const events={},messages=[];let opened=0;
 const window={matchMedia:()=>({matches:standalone}),addEventListener:(n,f)=>events[n]=f,alert:s=>messages.push(s),open:()=>opened++};
 vm.runInNewContext(src.slice(start,end),{window,navigator:{language:'en'},document:{documentElement:{lang:'en'}},console:{warn(){}}});
 return {window,events,messages,opened:()=>opened};
}
test('unsupported installation gives instructions in place, never opens another CAD',async()=>{
 const h=setup();await h.window.CAD2D_INSTALL_APP();
 assert.match(h.messages[0],/browser menu/);assert.equal(h.opened(),0);
});
test('standalone installation is recognized, no duplicate CAD window',async()=>{
 const h=setup(true);await h.window.CAD2D_INSTALL_APP();assert.match(h.messages[0],/already running/);assert.equal(h.opened(),0);
});
test('native prompt invoked once and acceptance recognized',async()=>{
 const h=setup();let count=0,prevented=false;
 h.events.beforeinstallprompt({preventDefault(){prevented=true},prompt:async()=>{count++},userChoice:Promise.resolve({outcome:'accepted'})});
 await Promise.all([h.window.CAD2D_INSTALL_APP(),h.window.CAD2D_INSTALL_APP()]);
 assert.equal(prevented,true);assert.equal(count,1);assert.equal(h.messages.length,0);
 await h.window.CAD2D_INSTALL_APP();assert.match(h.messages[0],/already running/);
});
test('dismissal does not claim installation',async()=>{
 const h=setup();h.events.beforeinstallprompt({preventDefault(){},prompt:async()=>{},userChoice:Promise.resolve({outcome:'dismissed'})});
 await h.window.CAD2D_INSTALL_APP();assert.equal(h.messages.length,0);
 await h.window.CAD2D_INSTALL_APP();assert.match(h.messages[0],/browser menu/);
});
test('appinstalled event is recognized even before standalone navigation',async()=>{
 const h=setup();h.events.appinstalled();await h.window.CAD2D_INSTALL_APP();assert.match(h.messages[0],/already running/);
});
