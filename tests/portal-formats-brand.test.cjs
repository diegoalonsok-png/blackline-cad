'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=process.env.PORTAL_TEST_ROOT||path.resolve(__dirname,'..'),copy=process.env.PORTAL_COPY_DIR;const read=f=>fs.readFileSync(copy&&['portal/index.html','about.html','acerca.html','legal.html'].includes(f)?path.join(copy,path.basename(f)):path.join(root,f),'utf8');
const html=read('portal/index.html');
function registry(){const c={BC:{}};c.window=c;vm.createContext(c);const pro=read('convert/pro.js').split('/* ---- Iconos ---- */')[0]+'})(window);';vm.runInContext(pro,c);const app=read('convert/app.js');vm.runInContext(app.slice(app.indexOf('const tools=[]'),app.indexOf('const featured='))+';this.tools=tools;',c);return c.tools}
function dictionary(){const ctx={};vm.createContext(ctx);vm.runInContext(html.slice(html.indexOf('const pairs='),html.indexOf('const dict=new Map(pairs)'))+';this.pairs=pairs;',ctx);return new Map(ctx.pairs)}
test('Portal file type headline is supported by the actual import/export plus converter format registry, not the tool count',()=>{
 const t=registry();assert.equal(new Set(t.map(x=>x.id)).size,t.length);assert.equal(t.length,94);assert.match(html,/94 TOOLS/);assert.match(html,/94 HERRAMIENTAS/);
 const s=html.match(/<section class="section" id="formats">([\s\S]*?)<\/section>/)[1];const union=new Set(t.flatMap(v=>[...v.accept.split(','),...v.out.split('/')].map(x=>x.trim().replace(/^\./,'').toLowerCase()).filter(Boolean)));
 for(const [,group] of s.matchAll(/<div class="format-list">([\s\S]*?)<\/div>/g))for(const [,v] of group.matchAll(/<span>(.*?)<\/span>/g))for(const x of v.toLowerCase().replace('dxf 3d','dxf').replace('ifc4','ifc').replace('obj + mtl','obj / mtl').split('/').map(v=>v.trim()))union.add(x);
 const alias={jpeg:'jpg',jfif:'jpg',tif:'tiff',heif:'heic',stp:'step',igs:'iges',brp:'brep',wrl:'vrml',bak:'dwg',htm:'html'};const types=new Set([...union].map(x=>alias[x]||x));assert.equal(types.size,48);assert.match(s,/Around 50 file types across the Blackline ecosystem: open, save, export or convert according to the format and operation\./);
 const dict=dictionary();assert.equal(dict.get('Around 50 file types across the Blackline ecosystem: open, save, export or convert according to the format and operation.'),'Alrededor de 50 tipos de archivo en el ecosistema Blackline: abrí, guardá, exportá o convertí según el formato y la operación.');assert.equal(dict.get('Open and save DWG and DXF.'),'Abrí y guardá DWG y DXF.');assert.equal(dict.get('94 TOOLS'),'94 HERRAMIENTAS');
 assert.doesNotMatch(html,/partial compatibility|compatibilidad parcial|limited compatibility|compatibilidad limitada/i);assert.match(s,/DWG import and export covers supported entities\. Dynamic blocks and advanced objects may need conversion: check complex drawings\./);assert.match(s,/IFC4: supported subset/);
});
test('Blackline visible commercial signature leaves copyright dates, rights, legal owner and installer warning intact',()=>{
 for(const x of ['portal/index.html','about.html','acerca.html']){const page=read(x);assert.doesNotMatch(page,/Diego Kurilo/);assert.match(page,/Blackline · CAD2D3D BIM™/);assert.match(page,/© 2025–2026/);assert.match(page,/href="\/?legal(?:#marcas)?"/)}
 const legal=read('legal.html');assert.match(legal,/Titular:<\/b> Diego Kurilo/);assert.match(legal,/© 2025–2026 Diego Kurilo/);assert.match(legal,/terceros conservan sus respectivas licencias y derechos/);
 for(const x of ['The installers do not have a commercial signature yet','90 days from your first visit','desktop-v1.0.3/CAD2D3D-windows-x64.exe','SHA256SUMS.txt','€5.99','€9.99','href="/legal"'])assert.ok(html.includes(x),x);
 for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){if(!m[1].trim())continue;if(m[0].includes('application/ld+json'))JSON.parse(m[1]);else if(!m[0].includes('type="module"'))new vm.Script(m[1]);}
});
