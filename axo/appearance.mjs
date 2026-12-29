/* AXO chrome appearance: Mind's existing carátulas, colour swatches and contrast.
 * Never change spec.ink, stage, model, SVG or the paper/print palette. */
import {COVERS,image} from '../mind/covers.mjs?v=2';
export const BGS=['#101010','#1e2226','#14233a','#1d3329','#3a1f2b','#2f2350','#5a2a18','#ffffff','#f6f1e6','#e3eef6','#e6f2e8','#fbe6ec','#efe6fb','#fff3c9'];
export const ONS=['#d7d7d7','#242424','#e40303','#ff8c00','#ffd21f','#12a150','#2f6bff','#8a2be2','#ff4fa3','#33c9e0'];
const H=/^#[0-9a-f]{6}$/i,rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),hex=c=>'#'+c.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
const lum=h=>{const [r,g,b]=rgb(h).map(v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b};
export const contrast=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((a,b)=>b-a);return (x+.05)/(y+.05)};
const blend=(a,b,k)=>hex(rgb(a).map((v,i)=>v+(rgb(b)[i]-v)*k));
const readable=(bg,wanted)=>contrast(bg,wanted)>=4.5?wanted:contrast(bg,'#000000')>=contrast(bg,'#ffffff')?'#000000':'#ffffff';
export function appearance(input={}){
 const C=COVERS.find(c=>c[0]===input.cover)||COVERS.find(c=>c[0]==='light'),[key,,,dark,bg0,side0,card0,line0,fg0,muted0,on0,font]=C;
 const bg=H.test(input.bg)?input.bg.toLowerCase():bg0,custom=bg!==bg0,fg=readable(bg,fg0),card=custom?(contrast(blend(bg,fg,.06),fg)>=4.5?blend(bg,fg,.06):bg):card0,side=custom?(contrast(blend(bg,fg,.03),fg)>=4.5?blend(bg,fg,.03):bg):side0,line=custom?blend(bg,fg,.2):line0,muted=custom?[.68,.78,.88].map(x=>blend(bg,fg,x)).find(c=>contrast(bg,c)>=4.5)||fg:muted0,on=H.test(input.on)?input.on.toLowerCase():on0,ink=readable(on,lum(on)>.18?'#111315':'#ffffff');
 return {key,dark:custom?lum(bg)<.18:!!dark,bg,side,card,line,fg:readable(card,fg),muted:readable(card,muted),on,ink,font:font||'Roboto,system-ui,sans-serif'};
}
const KEY='blackline-axo-look';
export function mountAppearance(){
 const R=document.documentElement,$=id=>document.getElementById(id),B=$('axo-brush'),P=$('axo-paint'),D=$('axo-cover-box');
 if(!B||!P||!D||new URLSearchParams(location.search).get('embed')==='styles')return;
 let look={cover:'light'};try{const v=JSON.parse(localStorage.getItem(KEY)||'{}');if(v&&typeof v==='object')look=v}catch{}
 const t=(en,es)=>R.lang==='es'?es:en,el=(tag,props={})=>Object.assign(document.createElement(tag),props),btn=(label,onclick)=>el('button',{type:'button',textContent:label,onclick}),current=()=>appearance(look);
 function apply(){const a=current();R.dataset.axoTheme=a.dark?'dark':'light';R.dataset.axoCover=a.key;for(const k of ['bg','side','card','line','fg','muted','on','ink','font'])R.style.setProperty('--axo-ui-'+k,a[k]);R.style.setProperty('--axo-ui-scheme',a.dark?'dark':'light');return a}
 function save(){try{localStorage.setItem(KEY,JSON.stringify(look))}catch{}apply()}
 function wear(key){look={cover:key};save();palette();if(D.open)gallery()}
 function palette(){const a=current(),set=(k,v)=>{look[k]=v;save()};
  const dots=(id,values,k)=>{const box=$(id);box.replaceChildren(...values.map(v=>{const b=btn('',()=>{set(k,v);palette()});b.style.background=v;b.setAttribute('aria-label',v);b.setAttribute('aria-pressed',String(a[k]===v));return b}));const l=el('label',{className:'axo-any',title:t('Another colour','Otro color')}),i=el('input',{type:'color',value:a[k]});i.setAttribute('aria-label',t('Another colour: ','Otro color: ')+(k==='bg'?t('background','fondo'):t('accent','detalles')));i.oninput=()=>set(k,i.value);i.onchange=()=>palette();l.append(i);box.append(l)};
  dots('axo-paint-bg',BGS,'bg');dots('axo-paint-on',ONS,'on');
  for(const [id,key] of [['axo-look-light','light'],['axo-look-dark','search']])$(id).setAttribute('aria-pressed',String(a.key===key&&!look.bg&&!look.on));
 }
 function gallery(){const a=current();$('axo-cover-list').replaceChildren(...COVERS.map(c=>{const b=btn('',()=>wear(c[0])),i=el('i'),v=c[4]+Math.round(c[12]*255).toString(16).padStart(2,'0'),pic=image(c[0],1);i.style.cssText=pic?`background:linear-gradient(${v},${v}),${c[4]} url("${pic}") center/cover`:`background:${c[4]}`;const l=el('u');l.style.cssText=`background:${c[6]};border-color:${c[7]}`;const d=el('s');d.style.background=c[10];l.append(d);const mark=el('em',{textContent:'AXO'});mark.style.cssText=`color:${c[8]};font-family:${c[11]||'inherit'}`;i.append(mark,l);b.append(i,el('span',{textContent:t(c[1],c[2])}));b.dataset.cover=c[0];b.setAttribute('aria-pressed',String(a.key===c[0]));return b}))}
 const shut=()=>{P.hidden=true;B.setAttribute('aria-expanded','false')};B.onclick=()=>{P.hidden=!P.hidden;B.setAttribute('aria-expanded',String(!P.hidden));if(!P.hidden)palette()};addEventListener('pointerdown',e=>{if(!P.hidden&&!P.contains(e.target)&&!B.contains(e.target))shut()});P.addEventListener('keydown',e=>{if(e.key==='Escape'){shut();B.focus()}});
 $('axo-look-light').onclick=()=>wear('light');$('axo-look-dark').onclick=()=>wear('search');$('axo-paint-reset').onclick=()=>wear(current().key);$('axo-paint-covers').onclick=()=>{shut();gallery();D.showModal()};D.addEventListener('close',()=>B.focus());
 const words=()=>{B.setAttribute('aria-label',t('Change interface colours','Cambiar colores de la interfaz'));B.title=t('Interface colours and covers','Colores y carátulas de interfaz');P.setAttribute('aria-label',t('Interface colours','Colores de interfaz'));for(const [id,en,es] of [['axo-look-light','Light','Claro'],['axo-look-dark','Dark','Oscuro'],['axo-bg-label','Background','Fondo'],['axo-on-label','Accent','Detalles'],['axo-paint-reset','Colours of the cover','Colores de la carátula'],['axo-paint-covers','All covers','Todas las carátulas'],['axo-cover-title','Covers','Carátulas'],['axo-cover-note','Mind covers change the interface only. Drawing and printed sheets are unchanged. Saved in this browser.','Las carátulas de Mind cambian sólo la interfaz. El dibujo y las láminas impresas no cambian. Se guarda en este navegador.']])$(id).textContent=t(en,es);$('axo-cover-close').setAttribute('aria-label',t('Close','Cerrar'));if(!P.hidden)palette();if(D.open)gallery()};
 apply();words();B.hidden=false;new MutationObserver(words).observe(R,{attributes:true,attributeFilter:['lang']});
}
if(typeof document!=='undefined')mountAppearance();
