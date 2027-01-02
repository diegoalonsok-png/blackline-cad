/* Blackline · menú «Suite» común a los programas (2 ene 2027).
   Un mismo botón, en el mismo lugar del encabezado, abre la lista de todos los programas en el mismo orden,
   marca en cuál se está y conserva el idioma al pasar de uno a otro. Desde un programa de trabajo (Axo, Styles,
   visores, sombreados, texturas) el otro se abre en una pestaña nueva, para no perder lo que se está haciendo.
   No reemplaza ni mueve nada de la página. Necesita assets/suite-paso.js (window.BlacklineSuite). */
(()=>{
'use strict';
if(window!==window.top||/[?&]embed=/.test(location.search)||document.querySelector('[data-suite-nav]'))return;
const S=window.BlacklineSuite;if(!S)return;
const here=location.pathname,T=(en,es)=>S.lang()==='es'?es:en;
const current=([k,p])=>k==='cad'?here==='/'||here==='/index.html':here.startsWith(p);
const mine=S.programs.find(current)?.[0]||'';
const WORK=new Set(['axo','styles','viewer','image','hatches','textures','reality']);
/* En un programa de trabajo con la barra de herramientas medida (Axo), el script lleva data-place="menu": no se
   agrega ningún botón al encabezado y la lista se abre desde el menú Archivo del programa (BlacklineSuiteNav.open). */
const onlyMenu=document.currentScript?.dataset.place==='menu';
const nav=onlyMenu?null:document.querySelector('header nav')||document.querySelector('nav.tabbar,body>nav,header')||null;if(!nav&&!onlyMenu)return;
const btn=document.createElement('button');btn.type='button';btn.dataset.suiteNav='';if(!document.getElementById('suite-nav'))btn.id='suite-nav';btn.setAttribute('aria-haspopup','dialog');
const sync=()=>{btn.textContent=T('Suite','Suite');btn.title=T('All the programs of the suite','Todos los programas de la suite');btn.setAttribute('aria-label',btn.title)};sync();
/* Toma el aspecto de los botones o enlaces vecinos, para no desentonar con cada encabezado. */
const near=onlyMenu?null:nav.querySelector('a[data-mind]')||nav.querySelector('a[href^="/mind/"]')||[...nav.querySelectorAll('a,button')].filter(x=>!x.hreflang&&!x.closest('dialog,[role=menu]')).at(-1);
if(near&&near.className&&!/brand|active|cta|logo/.test(near.className))btn.className=near.className;
btn.style.cursor='pointer';/* Junto a un enlace de texto, el botón se ve como un enlace más: misma letra, mismo color, sin caja. */if(near&&near.tagName==='A'&&!btn.className){const c=getComputedStyle(near);btn.style.cssText+=';background:none;border:0;box-shadow:none;margin:0;cursor:pointer;font:inherit;font-family:'+c.fontFamily+';font-size:'+c.fontSize+';font-weight:'+c.fontWeight+';letter-spacing:'+c.letterSpacing+';color:'+c.color+';padding:'+c.padding+';line-height:'+c.lineHeight+';text-transform:'+c.textTransform}
if(onlyMenu)document.documentElement.dataset.suiteNav='menu';else if(near&&near.parentElement&&nav.contains(near)){near.after(btn);if(getComputedStyle(near).display==='inline')btn.before(' ')}else nav.append(btn);
let D=null;
function make(){
 const h=document.createElement('div'),R=h.attachShadow({mode:'open'});
 R.innerHTML=`<style>:host{all:initial}dialog{font:15px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;width:min(720px,calc(100vw - 28px));max-height:calc(100vh - 40px);box-sizing:border-box;border:1px solid #353535;border-radius:18px;background:#101010;color:#d7d7d7;padding:18px 18px 14px}dialog::backdrop{background:#0009}.top{display:flex;justify-content:space-between;align-items:center;margin:0 0 12px}h2{font-size:22px;font-weight:500;letter-spacing:-.02em;margin:0}button.x{font:inherit;color:inherit;background:none;border:1px solid #353535;border-radius:16px;padding:4px 12px;cursor:pointer}ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px}a{display:block;text-decoration:none;color:inherit;border:1px solid #2a2a2a;border-radius:12px;padding:10px 12px;min-height:58px;box-sizing:border-box}a:hover,a:focus-visible{border-color:#8a8a8a;outline:none}a[aria-current]{border-color:#ffc21a}b{display:block;font-weight:600;color:#fff}small{display:block;font-size:12.5px;opacity:.72;margin-top:2px}p{margin:12px 0 0;font-size:12.5px;opacity:.65}</style><dialog aria-labelledby="t"><div class="top"><h2 id="t"></h2><button class="x" type="button"></button></div><ul></ul><p></p></dialog>`;
 document.body.append(h);
 const d=R.querySelector('dialog'),ul=R.querySelector('ul'),x=R.querySelector('.x');x.onclick=()=>d.close();d.addEventListener('click',e=>{if(e.target===d)d.close()});
 return {open(){
  R.getElementById('t').textContent=T('Blackline suite','Suite Blackline');x.textContent=T('Close','Cerrar');
  R.querySelector('p').textContent=T('Plans travel between programs with “Open in…” and “Raise in Axo”, without uploading anything: they stay in this browser.','Las plantas pasan de un programa a otro con «Abrir en…» y «Levantar en Axo», sin subir nada: quedan en este navegador.');
  ul.replaceChildren(...S.programs.map(([k,p,en,es,den,des])=>{const li=document.createElement('li'),a=document.createElement('a'),b=document.createElement('b'),s=document.createElement('small');a.href=S.href(p);b.textContent=T(en,es);s.textContent=T(den,des);a.append(b,s);a.dataset.program=k;
   if(k===mine){a.setAttribute('aria-current','page');a.onclick=e=>{e.preventDefault();d.close()}}
   else if(WORK.has(mine)){a.target='_blank';a.rel='noopener'}
   li.append(a);return li}));
  d.showModal();(ul.querySelector('[aria-current]')||ul.querySelector('a'))?.focus();
 }};
}
btn.onclick=e=>{e.preventDefault();(D||=make()).open()};
window.BlacklineSuiteNav={open:()=>(D||=make()).open()};
/* Pie común: la misma línea con todos los programas al final del pie de cada página, para que se pueda pasar de uno a otro desde cualquier lugar. */
const foot=[...document.querySelectorAll('footer')].filter(f=>!f.closest('dialog,aside,[hidden]')).at(-1);
if(foot&&!foot.querySelector('[data-suite-foot]')){const n=document.createElement('nav');n.dataset.suiteFoot='';n.style.cssText='display:flex;flex-wrap:wrap;gap:4px 14px;align-items:baseline;margin:14px 0 0;padding:10px 0 0;border-top:1px solid color-mix(in srgb,currentColor 16%,transparent);font-size:13px;line-height:1.5;flex-basis:100%;width:100%';
 const fill=()=>{n.setAttribute('aria-label',T('Blackline suite','Suite Blackline'));const h=document.createElement('strong');h.textContent=T('Blackline suite','Suite Blackline');h.style.cssText='font-weight:600;margin-right:4px';
  n.replaceChildren(h,...S.programs.map(([k,p,en,es])=>{const a=document.createElement('a');a.href=S.href(p);a.textContent=T(en,es);a.style.cssText='color:inherit;text-underline-offset:3px;opacity:.86';if(k===mine)a.setAttribute('aria-current','page');return a}))};
 fill();foot.append(n);new MutationObserver(fill).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})}
new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();
