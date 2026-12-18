/* CAD2D3D · Menú File: «Manuales» y «Exportar 3D» (18 dic 2026).
   Manuales: comandos básicos de Dibujo y Modificar con su abreviatura de teclado, atajos y un buscador
   que explica cualquier comando. Fuente única: assets/cad-command-reference.js (la misma del manual web).
   Exportar 3D: arma el modelo desde la planta y lo descarga en GLB, FBX o DAE para renderizar afuera. */
(function(){
 'use strict';
 const REF_URL='assets/cad-command-reference.js?v=20261218-manuales';
 let refPromise=null;
 const loadRef=()=>{
  if(window.CAD_COMMAND_REFERENCE)return Promise.resolve(window.CAD_COMMAND_REFERENCE);
  if(!refPromise)refPromise=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=REF_URL;s.onload=()=>window.CAD_COMMAND_REFERENCE?resolve(window.CAD_COMMAND_REFERENCE):reject(Error('Referencia vacía'));s.onerror=()=>{refPromise=null;reject(Error('No se pudo cargar la referencia de comandos'))};document.head.append(s)});
  return refPromise;
 };
 const isEN=()=>{try{return window.BlacklineUILanguage?.getLanguage?.()==='en'}catch(e){return false}};
 let enRef=null;const loadEN=()=>enRef||(enRef=fetch('assets/cad-command-reference-en.json?v=20261218').then(r=>r.ok?r.json():null).catch(()=>null));
 let EN=null;const dsc=r=>EN?.descriptions?.[r.cmd]?.en||r.desc,ctg=r=>EN?.categories?.[r.cat]||r.cat,sct=(k,t)=>EN?.shortcuts?.[k]?.en||t;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const run=cmd=>{const input=document.getElementById('command'),go=document.getElementById('runCommand');if(input&&go){input.value=cmd;go.click()}};
 const css=document.createElement('style');
 css.textContent=`
 .blm-dlg{width:min(860px,calc(100vw - 24px));max-height:calc(100vh - 24px);padding:0;border:1px solid #3b4a55;border-radius:10px;background:#14191e;color:#e7edf2;font:13px/1.45 system-ui,-apple-system,sans-serif;box-shadow:0 18px 50px #000a}
 .blm-dlg::backdrop{background:#0008}
 .blm-dlg header{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid #2a343c;position:sticky;top:0;background:#14191e;z-index:1}
 .blm-dlg header strong{flex:1;letter-spacing:.04em}
 .blm-dlg button{font:inherit;color:inherit;background:#232c34;border:1px solid #3d4b56;border-radius:6px;padding:5px 10px;cursor:pointer}
 .blm-dlg button:hover{background:#2e3a44}
 .blm-body{padding:12px 16px 16px;overflow:auto;max-height:calc(100vh - 90px)}
 .blm-search{display:flex;gap:8px;align-items:center;margin:2px 0 12px}
 .blm-search input{flex:1;min-width:0;background:#0d1115;color:#e7edf2;border:1px solid #3d4b56;border-radius:6px;padding:8px 10px;font:14px ui-monospace,Menlo,monospace}
 .blm-card{border:1px solid #3e6a52;background:#11241a;border-radius:8px;padding:10px 12px;margin-bottom:12px}
 .blm-card h3{margin:0 0 4px;font:700 15px ui-monospace,Menlo,monospace;color:#9ff0c0}
 .blm-card p{margin:4px 0}
 .blm-card small{color:#a9b8c2}
 .blm-hits{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 0}
 .blm-hits button{padding:3px 8px;font:12px ui-monospace,Menlo,monospace}
 .blm-cols{display:grid;grid-template-columns:1fr 1fr;gap:14px}
 @media(max-width:760px){.blm-cols{grid-template-columns:1fr}}
 .blm-dlg h2{font:700 12px system-ui;letter-spacing:.08em;color:#f2c56b;margin:4px 0 6px}
 .blm-dlg table{width:100%;border-collapse:collapse}
 .blm-dlg td{padding:3px 6px;border-bottom:1px solid #232c33;vertical-align:top}
 .blm-dlg td:first-child{font:600 12px ui-monospace,Menlo,monospace;white-space:nowrap;color:#cfe3f1}
 .blm-dlg td.k{font:12px ui-monospace,Menlo,monospace;color:#f2c56b;white-space:nowrap}
 .blm-dlg tr{cursor:pointer}.blm-dlg tr:hover td{background:#1c242b}
 .blm-dlg kbd{font:12px ui-monospace,Menlo,monospace;background:#0d1115;border:1px solid #3d4b56;border-radius:4px;padding:0 5px}
 .blm-exp{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
 @media(max-width:700px){.blm-exp{grid-template-columns:1fr}}
 .blm-exp article{border:1px solid #33414c;border-radius:8px;padding:12px;display:grid;gap:6px;align-content:start}
 .blm-exp article strong{font-size:15px}
 .blm-exp article button{justify-self:start;background:#f2b84b;color:#1b1406;border-color:#f2b84b;font-weight:700}
 .blm-exp small{color:#a9b8c2}
 .blm-link{color:#e7edf2;background:#232c34;border:1px solid #3d4b56;border-radius:6px;padding:7px 10px;text-decoration:none;white-space:nowrap}.blm-link:hover{background:#2e3a44}
 .blm-map{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:6px;margin-bottom:6px}.blm-map a{display:grid;gap:2px;padding:8px 10px;border:1px solid #33414c;border-radius:7px;color:#e7edf2;text-decoration:none}.blm-map a:hover{background:#1c242b;border-color:#5d7486}.blm-map small{color:#a9b8c2}
 .blm-status{margin-top:12px;min-height:1.4em;color:#cfe3f1}
 .bl-light .blm-dlg{background:#fff;color:#17222a}`;
 document.head.append(css);

 function dialog(id,title){
  let d=document.getElementById(id);if(d)return d;
  d=document.createElement('dialog');d.id=id;d.className='blm-dlg';d.setAttribute('aria-label',title);
  d.innerHTML='<header><strong>'+esc(title)+'</strong><button type="button" data-close aria-label="Cerrar">×</button></header><div class="blm-body"></div>';
  d.querySelector('[data-close]').onclick=()=>d.close();
  d.addEventListener('keydown',e=>e.stopPropagation());// las teclas no llegan al dibujo
  document.body.append(d);return d;
 }

 /* ---------- MANUALES ---------- */
 const SITE=[
  ['manual-comandos.html','Manual de comandos 2D','Todos los comandos de la A a la Z, abreviaturas y atajos'],
  ['bim-command-reference.html','Comandos 3D y BIM','Muros, losas, aberturas, perfiles, vigas, columnas, planillas e IFC'],
  ['guias-cad.html','Guías','Planos, arquitectura, XREF, cotas, bloques y render paso a paso'],
  ['plans/','Blackline Plans','Biblioteca de plantas de arquitectura en DWG'],
  ['blocks/','Blackline Blocks','Bloques CAD 2D y modelos 3D'],
  ['convert/','Blackline Convert','Conversor de archivos: DWG, DXF, PDF, imágenes y 3D'],
  ['search/','Blackline Search','Buscador con IA que no guarda nada'],
  ['portal/','Portal y descargas','CAD2D3D BIM para Windows, Mac y Linux'],
  ['novedades.html','Novedades','Qué cambió en cada versión'],
  ['/','CAD2D3D BIM','Volver al programa']
 ];
 const norm=s=>String(s||'').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
 const aliases=r=>[r.cmd,...String(r.es||'').split(','),...String(r.en||'').split(',')].map(norm).filter(Boolean);
 const abbr=r=>{const a=[...String(r.es||'').split(','),...String(r.en||'').split(',')].map(x=>x.trim()).filter(x=>x&&x.length<=4);return [...new Set(a)].join(' · ')};
 function find(ref,q){
  q=norm(q);if(!q)return {exact:null,hits:[]};
  const all=ref.commands;
  const exact=all.find(r=>aliases(r).includes(q))||null;
  const hits=all.filter(r=>r!==exact&&(aliases(r).some(a=>a.startsWith(q))||norm(dsc(r)).includes(q))).slice(0,14);
  return {exact,hits};
 }
 function card(r){
  const names=[String(r.es||'').trim(),String(r.en||'').trim()].filter(Boolean).join(' · ');
  return '<div class="blm-card" role="status"><h3>'+esc(r.cmd)+'</h3>'+(names?'<small>También: '+esc(names)+'</small>':'')+
   (r.key?'<p>Atajo: <kbd>'+esc(r.key)+'</kbd></p>':'')+'<p>'+esc(dsc(r))+'</p><small>'+(EN?'Category: ':'Categoría: ')+esc(ctg(r))+'</small><div class="blm-hits"><button type="button" data-run="'+esc(r.cmd)+'">▶ Usar '+esc(r.cmd)+'</button></div></div>';
 }
 async function openManuals(){
  const d=dialog('cadManualsDialog','MANUAL · COMANDOS Y MAPA DEL SITIO');const body=d.querySelector('.blm-body');
  if(!d.open)d.showModal();
  if(!body.dataset.ready){
   body.innerHTML='<p>Cargando comandos…</p>';
   let ref;try{ref=await loadRef()}catch(e){body.innerHTML='<p>'+esc(e.message)+'</p>';return}
   EN=isEN()?await loadEN():null;
   const table=cat=>'<table>'+ref.commands.filter(r=>r.cat===cat).sort((a,b)=>a.cmd.localeCompare(b.cmd)).map(r=>'<tr data-cmd="'+esc(r.cmd)+'" title="'+esc(dsc(r))+'"><td>'+esc(r.cmd)+'</td><td class="k">'+esc(abbr(r)||r.key||'')+'</td></tr>').join('')+'</table>';
   body.innerHTML='<div class="blm-search"><input type="search" data-q placeholder="Escribí un comando: LINE, L, RECORTAR, OFFSET…" aria-label="Buscar comando" autocomplete="off" spellcheck="false"><a class="blm-link" href="manual-comandos.html" target="_blank" rel="noopener">Manual completo</a></div><div data-result></div>'+
    '<p><small>Escribí el nombre o la abreviatura en la línea de comandos y apretá Enter. Clic en un comando para ver cómo funciona.</small></p>'+
    '<div class="blm-cols"><section><h2>1 · DIBUJO (DRAW)</h2>'+table('Dibujo')+'</section><section><h2>2 · MODIFICAR (MODIFY)</h2>'+table('Modificar')+'</section></div>'+
    '<h2 style="margin-top:14px">MAPA DEL ECOSISTEMA CAD2D3D BIM</h2><div class="blm-map">'+SITE.map(([href,t,d])=>'<a href="'+href+'" target="_blank" rel="noopener"><strong>'+esc(t)+'</strong><small>'+esc(d)+'</small></a>').join('')+'</div>'+'<h2 style="margin-top:14px">ATAJOS DE TECLADO</h2><table>'+ref.shortcuts.map(([k,t])=>'<tr><td class="k"><kbd>'+esc(k)+'</kbd></td><td>'+esc(sct(k,t))+'</td></tr>').join('')+'</table>';
   body.dataset.ready='1';
   const q=body.querySelector('[data-q]'),out=body.querySelector('[data-result]');
   const show=text=>{const {exact,hits}=find(ref,text);
    if(!norm(text)){out.innerHTML='';return}
    out.innerHTML=(exact?card(exact):'<div class="blm-card"><p>No hay un comando con ese nombre exacto.</p></div>')+(hits.length?'<div class="blm-hits">'+hits.map(r=>'<button type="button" data-cmd="'+esc(r.cmd)+'">'+esc(r.cmd)+'</button>').join('')+'</div>':'');};
   q.addEventListener('input',()=>show(q.value));
   q.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();show(q.value)}});
   body.addEventListener('click',e=>{
    const go=e.target.closest('[data-run]');if(go){d.close();run(go.dataset.run);return}
    const t=e.target.closest('[data-cmd]');if(t){q.value=t.dataset.cmd;show(t.dataset.cmd);out.scrollIntoView({block:'nearest'})}
   });
  }
  body.querySelector('[data-q]')?.focus();
 }

 /* ---------- EXPORTAR 3D ---------- */
 // Regla del dueño (AGENTS.md): sin marcas comerciales de terceros en el sitio; se nombran formatos, no programas.
 const TARGETS=[
  ['glb','GLB · glTF 2.0','Estándar abierto','Lo abre Blender (Archivo › Importar › glTF 2.0) y la mayoría de los programas 3D. Llega con nombres (Muro, Puerta, Ventana, Losa), en metros.'],
  ['fbx','FBX','Programas de render profesionales','El formato de intercambio de los programas de modelado y render 3D de estudio. Importar y renderizar con el motor que uses. También podés usar OBJ.'],
  ['dae','DAE · Collada','Programas de modelado','Para los modeladores que importan Collada (Archivo › Importar). Marcá «metros» al importar.']
 ];
 async function ensure3D(){
  if(window.BlacklineCAD3D?.exportFor)return window.BlacklineCAD3D;
  document.getElementById('cad3dOpen')?.click();
  for(let i=0;i<150&&!window.BlacklineCAD3D?.exportFor;i++)await new Promise(r=>setTimeout(r,100));
  if(!window.BlacklineCAD3D?.exportFor)throw Error('El módulo 3D no está disponible');
  return window.BlacklineCAD3D;
 }
 function openExport(){
  const d=dialog('cadExport3DDialog','EXPORTAR 3D · PARA RENDERIZAR EN OTRO PROGRAMA');const body=d.querySelector('.blm-body');
  if(!body.dataset.ready){
   body.innerHTML='<p>Se arma el modelo 3D desde la planta (muros, aberturas, losas y bloques) y se descarga listo para abrir en tu programa de render.</p><div class="blm-exp">'+
    TARGETS.map(([f,app,fmt,how])=>'<article><strong>'+esc(app)+'</strong><small>'+esc(fmt)+'</small><p>'+esc(how)+'</p><button type="button" data-fmt="'+f+'">Descargar '+esc(app.split(' ')[0])+'</button></article>').join('')+
    '</div><p><small>Otros formatos: <button type="button" data-fmt="obj">OBJ + MTL</button> <button type="button" data-fmt="3ds">3DS</button> · Para DWG en 2D usá Guardar como.</small></p><div class="blm-status" role="status"></div>';
   body.dataset.ready='1';
   const status=body.querySelector('.blm-status');
   body.addEventListener('click',async e=>{
    const b=e.target.closest('[data-fmt]');if(!b)return;
    body.querySelectorAll('[data-fmt]').forEach(x=>x.disabled=true);status.textContent='Armando el modelo 3D…';
    try{const api=await ensure3D();await api.exportFor(b.dataset.fmt);status.textContent='Listo: revisá la carpeta de descargas. El visor 3D quedó abierto con el modelo.'}
    catch(err){status.textContent=err?.message||String(err)}
    finally{body.querySelectorAll('[data-fmt]').forEach(x=>x.disabled=false)}
   });
  }
  if(!d.open)d.showModal();
 }
 window.CAD2D_MANUALS=openManuals;
 window.CAD2D_EXPORT3D_DIALOG=openExport;
})();
