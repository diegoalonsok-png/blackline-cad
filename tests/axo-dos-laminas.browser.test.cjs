'use strict';
/* Dos láminas a la vez, pasar viewports entre hojas y dejar de imprimir uno. Usa una casa de dos plantas del repositorio. */
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
let pw=null;for(const m of ['playwright','playwright-core','/opt/npm-tools/node_modules/playwright'])try{pw=require(m);break}catch{}
const chrome=process.env.CHROME_PATH||['/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>fs.existsSync(p)),root=path.resolve(__dirname,'..');
test('browser: dos láminas, viewport que pasa de hoja, deshacer e impresión por viewport',{skip:!pw||!chrome,timeout:280000},async t=>{
 const T={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml'},server=http.createServer((q,r)=>{let p=path.join(root,decodeURIComponent(new URL(q.url,'http://x').pathname));if(!p.startsWith(root)){r.writeHead(403);return r.end()}if(fs.existsSync(p)&&fs.statSync(p).isDirectory())p=path.join(p,'index.html');fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.setHeader('Content-Type',T[path.extname(p)]||'application/octet-stream');r.end(d)})});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const b=await pw.chromium.launch({executablePath:chrome,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});t.after(async()=>{await b.close();server.close()});
 const p=await b.newPage({viewport:{width:1440,height:820}}),errors=[];p.setDefaultTimeout(200000);p.on('pageerror',e=>errors.push(e.message));
 await p.goto(`http://127.0.0.1:${server.address().port}/axo/?lang=es`);await p.waitForFunction('window.AXO?.ready');
 await p.evaluate(async t=>{localStorage.setItem('blackline-axo-auto-rooms','0');await AXO.bring(new File([t],'casa.dxf'))},fs.readFileSync(path.join(root,'assets/ambientes/v1/amb-casa-2p-05.dxf'),'latin1'));await p.waitForTimeout(2000);
 await p.evaluate(()=>{[...document.querySelectorAll('header nav button')].find(b=>/^Láminas$/.test(b.textContent)).click();setInterval(()=>{const d=[...document.querySelectorAll('dialog[open]')].find(d=>d.id!=='sheets');[...(d?.querySelectorAll('button')||[])].find(b=>/así|igual/i.test(b.textContent))?.click()},500)});
 await p.waitForFunction(()=>document.querySelector('#sheets[open] .vpPages'));await p.waitForTimeout(4000);
 const ids=()=>p.evaluate(()=>[...document.querySelectorAll('#sheets .bsView [data-vp]')].map(e=>e.dataset.vp).sort()),boxes=()=>p.evaluate(()=>Object.fromEntries([...document.querySelectorAll('#sheets .bsView [data-vp]')].map(e=>[e.dataset.vp,['x','y','width','height'].map(k=>+(+e.getAttribute(k)).toFixed(1)).join()]))),svg=()=>p.evaluate(()=>document.querySelector('#sheets').sheet().svg),clash=()=>p.evaluate(()=>document.querySelector('#sheets').sheet().clash);
 const menu=async id=>{const c=await p.evaluate(id=>{const r=document.querySelector(`#sheets .bsView [data-vp="${id}"]`).getBoundingClientRect();return [r.x+r.width*.18,r.y+r.height*.5]},id);await p.mouse.click(c[0],c[1],{button:'right'});await p.waitForTimeout(400)};
 const pick=async re=>{const h=(await p.evaluateHandle(r=>[...document.querySelectorAll('.vpContextMenu button')].find(b=>b.offsetParent&&new RegExp(r).test(b.textContent)),re)).asElement();assert.ok(h,'falta en el menú: '+re);await h.click();await p.waitForTimeout(2500)};
 const all=await ids(),was=await boxes();
 await menu('cross');await pick('^Viewport$');assert.doesNotMatch(await svg(),/data-vp-art="cross"/);assert.match(await svg(),/data-vp-art="long"/);assert.equal(await p.evaluate(()=>!!document.querySelector('#sheets .bsView [data-vp-noprint] [data-vp-art="cross"]')),true,'se sigue viendo');
 await menu('cross');await pick('^Viewport$');assert.match(await svg(),/data-vp-art="cross"/);
 assert.deepEqual(await boxes(),was,'dejar de imprimir no mueve nada');
 await menu('cross');await pick('^1:20$');assert.deepEqual(await ids(),['cross'],'lo que no entra pasa solo a otra lámina');assert.equal(await clash(),0);assert.equal(await p.evaluate(()=>document.querySelector('#sheets').classList.contains('vpTwo')),true);
 await p.keyboard.press('Control+z');await p.waitForTimeout(2500);assert.deepEqual(await ids(),all);assert.deepEqual(await boxes(),was,'deshacer deja la lámina como estaba');
 await menu('long');await pick('^Pasar a otra');await pick('Lámina nueva');assert.deepEqual(await ids(),['long']);
 assert.deepEqual(errors,[]);
});
