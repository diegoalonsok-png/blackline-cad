const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http');
const root=path.resolve(__dirname,'..');const mime={'.html':'text/html','.js':'application/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.wasm':'application/wasm'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://x');const f=path.resolve(root,'.'+decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));fs.readFile(f,(e,b)=>{if(e)return res.writeHead(404).end();res.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');res.end(b);});});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const b=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const ctx=await b.newContext({viewport:{width:1400,height:900}});
const A=await ctx.newPage(),B=await ctx.newPage();for(const p of [A,B]){p.on('pageerror',e=>console.log('ERR',e.message));p.on('dialog',d=>d.dismiss());}
await A.goto(base+'/split-workspace.html',{waitUntil:'load'}).catch(()=>{});
for(const p of [A,B]){await p.goto(base+'/',{waitUntil:'load',timeout:120000});await p.waitForFunction(()=>window.CAD2D_CORE,{},{timeout:60000});}
await A.locator('#fileInput').setInputFiles(root+'/examples/plantas/vivienda-planta-baja.dxf');await A.waitForTimeout(4000);
const a=await A.evaluate(()=>{const C=window.CAD2D_CORE,st=C.state;const pick=st.entities.filter(e=>e.type==='blockRef').slice(0,6).concat(st.entities.filter(e=>e.type==='line').slice(0,20));st.selected=pick.map(e=>e.id);C.command('COPYCLIP');const s=pick.map(e=>e.type==='blockRef'?e.blockName:null).filter(Boolean);return {n:pick.length,blocks:s,firstLine:pick.find(e=>e.type==='line')};});
const r=await B.evaluate(()=>{const C=window.CAD2D_CORE,st=C.state;const before=st.entities.length;C.command('PASTEORIG');const after=st.entities.length;const refs=st.entities.filter(e=>e.type==='blockRef');return {before,after,refs:refs.map(e=>e.blockName),defs:refs.every(e=>!!st.blocks?.[e.blockName]),kids:refs.map(e=>C.blockChildren(e).length),layers:st.layers.map(l=>l.name).slice(0,30),line:st.entities.find(e=>e.type==='line')};});
console.log(JSON.stringify({a,r},null,0).slice(0,3000));await b.close();server.close();})().catch(e=>{console.error(e);process.exit(1)});
