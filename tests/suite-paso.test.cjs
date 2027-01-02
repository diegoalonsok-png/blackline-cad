'use strict';
/* Paso común entre los programas de la suite (assets/suite-paso.js), recepción en CAD2D3D (cad-paso.js) y menú «Suite». */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(f,'utf8');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
/* Los relojes largos del paso (borrar lo que nadie tomó) no deben tener vivo el proceso de pruebas. */
const later=(f,ms)=>{const t=setTimeout(f,ms);t.unref?.();return t};
function cacheStore(){const m=new Map();return {m,api:{open:async()=>({put:async(k,r)=>{m.set(k,{body:await r.blob(),headers:r.headers})},match:async k=>{const v=m.get(k);return v?new Response(v.body,{headers:v.headers}):undefined},delete:async k=>m.delete(k)})}}}
function suite({lang='es',blocked=false}={}){
 const store=cacheStore(),tabs=[],chans=[];
 class BC{constructor(n){this.n=n;this.sent=[];chans.push(this)}postMessage(m){this.sent.push(m)}close(){this.closed=true}}
 const w={document:{documentElement:{lang}},location:{origin:'https://blackline-cad.org'},caches:store.api,BroadcastChannel:BC,Blob,Response,TextDecoder,URL,console,setTimeout:later,clearTimeout,open:()=>{if(blocked)return null;const t={location:'about:blank',close(){this.closed=true}};tabs.push(t);return t}};
 w.window=w;vm.runInNewContext(read('assets/suite-paso.js'),w);return {S:w.BlacklineSuite,store,tabs,chans};
}
const DXF='  0\nSECTION\n  2\nENTITIES\n  0\nENDSEC\n  0\nEOF\n';
test('una planta DXF pasa a Axo con su nombre, y Axo la encuentra en la caché',async()=>{
 const {S,store,tabs}=suite();const r=await S.send('axo',{text:DXF,name:'Casa Pilar.dxf'});
 assert.equal(r.ok,true);assert.equal(tabs.length,1);assert.match(tabs[0].location,/^\/axo\/\?sheet=handoff&lang=es#plan=(\w{6,20})$/);
 const id=/#plan=(\w+)/.exec(tabs[0].location)[1],v=store.m.get('/axo/paso/'+id);assert.ok(v);assert.equal(decodeURIComponent(v.headers.get('x-name')),'Casa Pilar.dxf');assert.equal(await v.body.text(),DXF);
 assert.match('#plan='+id,/^#plan=(\w{6,20})$/,'el receptor de Axo acepta el id');assert.match('#plan='+id,/^#plan=(\w{6,24})$/,'y el de CAD2D3D también');
});
test('un DWG va a CAD2D3D como DWG; Mind y Styles sólo toman DXF y lo dicen sin dejar una pestaña vacía',async()=>{
 const dwg=new Blob(['AC1032'+'\0'.repeat(40)]);
 let {S,tabs,store}=suite({lang:'en'});let r=await S.send('cad',{blob:dwg,name:'plano'});
 assert.equal(r.ok,true);assert.match(tabs[0].location,/^\/\?mode=workspace&lang=en#plan=\w+$/);const v=[...store.m.values()][0];assert.equal(decodeURIComponent(v.headers.get('x-name')),'plano.dwg');
 for(const d of ['mind','styles']){({S,tabs}=suite());r=await S.send(d,{blob:dwg,name:'x.dwg'});assert.equal(r.ok,false);assert.ok(tabs[0].closed);assert.match(r.message,/DXF/)}
});
test('Styles recibe el DXF por su canal cuando avisa que está lista',async()=>{
 const {S,tabs,chans}=suite();const r=await S.send('styles',{text:DXF,name:'Planta baja'});assert.equal(r.ok,true);
 const k=/from=(cad-\w+)/.exec(tabs[0].location)[1];assert.match(k,/^cad-[a-z0-9]{6,20}$/,'Styles sólo acepta ese formato de clave');
 const ch=chans.find(c=>c.n==='blackline-styles');ch.onmessage({data:{ready:'otra'}});assert.equal(ch.sent.length,0);ch.onmessage({data:{ready:k}});assert.deepEqual(JSON.parse(JSON.stringify(ch.sent[0])),{to:k,dxf:DXF,title:'Planta baja'});
});
test('sin planta o con la pestaña bloqueada no se manda nada y se explica por qué',async()=>{
 let {S,store,tabs}=suite();let r=await S.send('axo',{text:'hola',name:'x'});assert.equal(r.ok,false);assert.equal(store.m.size,0);assert.ok(tabs[0].closed);
 r=await S.send('axo',async()=>null);assert.equal(r.ok,false);
 ({S,store}=suite({blocked:true}));r=await S.send('cad',{text:DXF,name:'x'});assert.equal(r.why,'blocked');assert.equal(store.m.size,0);
 ({S,tabs}=suite());r=await S.send('otro',{text:DXF});assert.equal(r.ok,false);assert.equal(tabs.length,0);
});
test('la planta puede tardar en leerse: la pestaña se abre en el mismo clic y después llega',async()=>{
 const {S,tabs}=suite();let opened=0;const p=S.send('axo',async()=>{opened=tabs.length;await wait(5);return {text:DXF,name:'x'}});
 const r=await p;assert.equal(opened,1,'la pestaña ya estaba abierta antes de leer la planta');assert.equal(r.ok,true);
});
test('CAD2D3D abre la planta que llega por #plan= con su nombre y borra sólo esa clave',async()=>{
 const store=cacheStore(),opened=[];let loaded=null;
 await (await store.api.open()).put('/axo/paso/abc1234567',new Response(DXF,{headers:{'x-name':encodeURIComponent('Casa Pilar.dxf')}}));
 await (await store.api.open()).put('/axo/paso/otra123456',new Response(DXF));
 const w={location:{hash:'#plan=abc1234567',pathname:'/',search:'?mode=workspace'},history:{replaceState:(a,b,u)=>{w.location.hash='';opened.push(u)}},document:{readyState:'complete',documentElement:{lang:'es'},getElementById:()=>({})},caches:store.api,File,Blob,TextDecoder,console,setTimeout:later,addEventListener(){},CAD2D_CORE:{state:{},toast(){},openDrawing:async f=>{loaded=f}}};
 w.window=w;vm.runInNewContext(read('cad-paso.js'),w);
 for(let i=0;i<50&&!loaded;i++)await wait(10);await wait(10);
 assert.ok(loaded);assert.equal(loaded.name,'Casa Pilar.dxf');assert.equal(await loaded.text(),DXF);assert.deepEqual(opened,['/?mode=workspace']);
 assert.equal(store.m.has('/axo/paso/abc1234567'),false);assert.equal(store.m.has('/axo/paso/otra123456'),true,'no toca las planta de otros');
});
test('CAD2D3D carga el receptor; Axo conserva el nombre y el tipo de lo que recibe',()=>{
 assert.match(read('index.html'),/cad-transferir\.js[^"]*"><\/script><script src="cad-paso\.js/);assert.match(read('index.html'),/openDrawing:f=>loadDrawingFile\(f\)/);
 const a=read('axo/app.js');assert.match(a,/headers\.get\('x-name'\)/);assert.doesNotMatch(a,/new File\(\[await r\.blob\(\)\],'plano\.dxf'\)/);
 assert.match(a,/async function planDXF\(/);assert.match(a,/window\.BlacklineAxoPass=/);assert.match(read('axo/menu.js'),/BlacklineAxoPass\?\.\('cad'\)[^]*BlacklineAxoPass\?\.\('styles'\)[^]*BlacklineAxoPass\?\.\('keep'\)/);
 assert.match(read('axo/index.html'),/suite-paso\.js[^]*cad-mis-plantas\.js[^]*app\.js/);
});
test('Plans, Styles y Convert ofrecen seguir en los otros programas',()=>{
 const p=read('plans/index.html');assert.match(p,/function suiteButtons\(/);assert.match(p,/else suiteButtons\(b,x,\['axo','styles'\]\)/);assert.match(p,/suite-paso\.js[^]*cad-mis-plantas\.js/);
 assert.match(read('plans/mis-plantas.js'),/BlacklineSuite\.send\(a,\{text:p\.dxf,name:p\.name\}\)/);
 const sh=read('styles/index.html'),sa=read('styles/app.mjs');for(const id of ['to-cad','to-axo'])assert.ok(sh.includes('id="'+id+'"'));assert.match(sa,/\['to-cad','cad'\],\['to-axo','axo'\]/);
 const c=read('convert/cad-transfer.js');assert.match(c,/S\.menu\(\(\)=>\(\{blob,name\}\)/);assert.doesNotMatch(c,/\bfetch\(/);
 const ci=read('convert/index.html');assert.ok(ci.indexOf('suite-paso.js')<ci.indexOf('cad-transfer.js'));
});
test('el menú «Suite» está en los programas, después del paso común, y lista páginas que existen',()=>{
 for(const f of ['axo','styles','plans','blocks','hatches','textures','convert','viewer','image-to-cad','portal','jpg-a-dwg','viewer-legacy']){const h=read(f+'/index.html');assert.ok(h.includes('/assets/suite-nav.js'),f);assert.ok(h.indexOf('suite-paso.js')>-1&&h.indexOf('suite-paso.js')<h.indexOf('suite-nav.js'),f)}
 const {S}=suite();assert.equal(new Set(S.programs.map(p=>p[0])).size,S.programs.length);
 for(const [,p] of S.programs){const f=(p.split('?')[0].replace(/^\//,'')||'')+'index.html';assert.ok(fs.existsSync(f),p)}
 assert.equal(S.href('/plans/'),'/plans/?lang=es');assert.equal(S.href('/?mode=workspace'),'/?mode=workspace&lang=es');
 assert.doesNotMatch(read('assets/suite-nav.js')+read('assets/suite-paso.js'),/beta|experimental|en desarrollo|AutoCAD|Autodesk/i);
});
test('las demás páginas reciben el menú y el pie desde el acceso a Mind, menos Blackline OS; el pie lista toda la suite',()=>{
 const m=read('assets/mind-link.js');assert.match(m,/add\('suite-paso\.js',\(\)=>add\('suite-nav\.js'\)\)/);assert.match(m,/\(os\|games\)/);
 const n=read('assets/suite-nav.js');assert.match(n,/data-suite-foot/);assert.match(n,/querySelector\('\[data-suite-nav\]'\)/,'no se duplica si la página ya lo carga');
 assert.doesNotMatch(read('index.html'),/suite-nav\.js/,'la interfaz de CAD2D3D no cambia');
 assert.match(read('axo/index.html'),/suite-nav\.js\?v=2" data-place="menu"/,'Axo no suma botones a su barra medida');assert.match(n,/dataset\.place==='menu'/);assert.match(n,/window\.BlacklineSuiteNav=/);assert.match(read('axo/menu.js'),/BlacklineSuiteNav\?/);
});
