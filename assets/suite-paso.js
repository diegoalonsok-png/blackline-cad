/* Blackline · un solo paso entre los programas de la suite (2 ene 2027).
   Cualquier programa que tenga una planta (DXF o DWG) la manda a CAD2D3D, Axo, Styles o Mind con la misma llamada,
   sin servidor: el archivo queda un momento en este navegador y la pestaña de destino lo toma y lo borra.
   Protocolos que ya usaban los programas y que se respetan tal cual:
   · Axo y Mind leen «#plan=<id>» de la caché «blackline-paso» (clave /axo/paso/<id>).
   · CAD2D3D lee lo mismo desde esta versión (cad-paso.js).
   · Styles pide el dibujo por BroadcastChannel «blackline-styles» con «?from=cad-<id>».
   window.BlacklineSuite = {send, menu, programs, lang, href}. */
(function(g){
'use strict';
if(g.BlacklineSuite)return;
const BOX='blackline-paso',KEY='/axo/paso/',MAX=100*1024*1024,LIFE=10*60*1000;
const lang=()=>/^es/i.test(document.documentElement.lang||'')?'es':'en',T=(en,es)=>lang()==='es'?es:en;
const token=()=>(Date.now().toString(36)+Math.random().toString(36).slice(2,9)).slice(0,18);
const clean=s=>String(s||'').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_').replace(/\s+/g,' ').trim().slice(0,120);
/** Nombre con su extensión real: el destino decide por ella si es DWG o DXF. */
function fileName(name,kind){const base=clean(name).replace(/\.(dxf|dwg)$/i,'')||T('plan','planta');return base+'.'+kind}
/** DXF en texto, o DWG/DXF en bytes. Devuelve {body, kind} o null si no es una planta CAD. */
async function normal(x){
 if(typeof x?.text==='string'){if(!/\bSECTION\b/.test(x.text.slice(0,4096))||x.text.length>MAX)return null;return {body:x.text,kind:'dxf'}}
 const b=x?.blob;if(!(b instanceof Blob)||!b.size||b.size>MAX)return null;
 const head=new TextDecoder('latin1').decode(new Uint8Array(await b.slice(0,6).arrayBuffer()));
 if(/^AC10\d\d$/.test(head))return {body:b,kind:'dwg'};
 const t=(await b.slice(0,65536).text()).replace(/^\uFEFF/,'');if(/^\s*0\s*[\r\n]+\s*SECTION\b/.test(t)||/^\s*999[\r\n]/.test(t)&&/\bSECTION\b/.test(t))return {body:b,kind:'dxf'};
 return null;
}
async function put(id,body,name,kind){
 const c=await caches.open(BOX);
 await c.put(KEY+id,new Response(body,{headers:{'Content-Type':kind==='dwg'?'application/acad':'application/dxf','x-name':encodeURIComponent(name)}}));
 /* Si nadie la toma (la pestaña se cerró), se borra sola: sólo esta clave, nunca la caché entera. */
 setTimeout(()=>caches.open(BOX).then(c=>c.delete(KEY+id)).catch(()=>{}),LIFE);
}
const page={
 cad:id=>'/?mode=workspace&lang='+lang()+'#plan='+id,
 axo:id=>'/axo/?sheet=handoff&lang='+lang()+'#plan='+id,
 mind:id=>'/mind/?lang='+lang()+'#plan='+id
};
/** Manda la planta. x es {text|blob, name}, o una función que la devuelve (también async).
    La pestaña se abre antes de esperar nada, si no el navegador la bloquea. */
function send(dest,x){
 if(!['cad','axo','styles','mind'].includes(dest))return Promise.resolve({ok:false,why:'dest'});
 const id=token(),w=g.open('about:blank','_blank');
 if(!w)return Promise.resolve({ok:false,why:'blocked',message:T('The browser blocked the new tab. Allow pop-ups for this site and try again.','El navegador bloqueó la pestaña nueva. Permití las ventanas emergentes de este sitio y probá de nuevo.')});
 return (async()=>{
  try{
   if(typeof x==='function')x=await x();
   const n=await normal(x);if(!n)throw Object.assign(Error('plan'),{why:'plan'});
   const name=fileName(x.name,n.kind);
   if(dest==='styles'){
    if(n.kind!=='dxf'||!('BroadcastChannel' in g))throw Object.assign(Error('styles'),{why:'styles'});
    const dxf=typeof n.body==='string'?n.body:await n.body.text(),k='cad-'+id,ch=new BroadcastChannel('blackline-styles'),end=setTimeout(()=>ch.close(),90000);
    ch.onmessage=e=>{if(e.data?.ready!==k)return;ch.postMessage({to:k,dxf,title:name.replace(/\.dxf$/i,'').slice(0,40)});clearTimeout(end);setTimeout(()=>ch.close(),600)};
    w.location='/styles/?lang='+lang()+'&from='+k;return {ok:true,dest,id}
   }
   if(dest==='mind'&&n.kind!=='dxf')throw Object.assign(Error('mind'),{why:'mind'});
   await put(id,n.body,name,n.kind);w.location=page[dest](id);return {ok:true,dest,id};
  }catch(e){
   try{w.close()}catch{}
   const m={plan:T('There is no CAD plan to send.','No hay una planta CAD para mandar.'),styles:T('Styles takes DXF plans. Save it as DXF first.','Styles toma plantas en DXF. Guardala antes en DXF.'),mind:T('Mind takes DXF plans here. Save it as DXF first.','Mind toma acá plantas en DXF. Guardala antes en DXF.')}[e?.why];
   console.warn('SUITE',e);return {ok:false,why:e?.why||'error',message:m||T('The plan could not be sent. Save it and open it there.','No se pudo mandar la planta. Guardala y abrila allá.')};
  }
 })();
}
/* Programas de la suite, siempre en el mismo orden y con el mismo nombre. */
const programs=[
 ['cad','/?mode=workspace','CAD2D3D BIM','CAD2D3D BIM','Draw in 2D, model in 3D and BIM','Dibujo 2D, modelado 3D y BIM'],
 ['axo','/axo/','Axo','Axo','3D, sections and sheets from a plan','3D, cortes y láminas desde una planta'],
 ['styles','/styles/','Styles','Styles','Colour plans and presentation views','Plantas a color y vistas de presentación'],
 ['plans','/plans/','Plans','Plans','Library of architectural plans','Biblioteca de plantas de arquitectura'],
 ['blocks','/blocks/','Blocks','Blocks','2D and 3D CAD blocks','Bloques CAD 2D y 3D'],
 ['hatches','/hatches/','Hatches','Sombreados','Hatch patterns','Patrones de sombreado'],
 ['textures','/textures/','Textures','Texturas','Materials and textures','Materiales y texturas'],
 ['convert','/convert/','Convert','Convert','Convert files and formats','Conversión de archivos y formatos'],
 ['image','/image-to-cad/','Image to CAD','Imagen a CAD','A picture of a plan into DXF and DWG','Una imagen de planta a DXF y DWG'],
 ['viewer','/viewer/','Viewer','Visor','Open and print DWG and DXF','Abrir e imprimir DWG y DXF'],
 ['reality','/reality/','Reality','Reality','Photogrammetry','Fotogrametría'],
 ['search','/search/','Search','Search','Web search','Buscador en la web'],
 ['mind','/mind/','Mind','Mind','AI assistant for the suite','Asistente de IA de la suite'],
 ['portal','/portal/','Portal','Portal','The suite and downloads','La suite y las descargas']
];
/** Dirección de un programa que conserva el idioma en que se está trabajando. */
function href(path){const u=new URL(path,location.origin);if(!u.searchParams.has('lang'))u.searchParams.set('lang',lang());return u.pathname+u.search+u.hash}
/** Botones «Abrir en …» para una planta. get() devuelve {text|blob, name} o null. */
function menu(get,{dests=['cad','axo','styles','mind'],className='',onResult}={}){
 const box=document.createElement('div');box.className='bl-suite-open'+(className?' '+className:'');box.setAttribute('role','group');box.setAttribute('aria-label',T('Open in the suite','Abrir en la suite'));
 const label={cad:T('Open in CAD2D3D','Abrir en CAD2D3D'),axo:T('Raise in Axo','Levantar en Axo'),styles:T('Colour in Styles','Colorear en Styles'),mind:T('Ask Mind','Consultar a Mind')};
 for(const d of dests){const b=document.createElement('button');b.type='button';b.dataset.suite=d;b.textContent=label[d];
  /* send() abre la pestaña en el mismo clic y después espera a get(), que puede tardar en leer el archivo. */
  b.onclick=async()=>{if(b.disabled)return;b.disabled=true;const r=await send(d,()=>get(d));b.disabled=false;onResult?.(r,d)};
  box.append(b)}
 return box;
}
g.BlacklineSuite=Object.freeze({send,menu,programs,lang,href,normal,fileName});
})(window);
