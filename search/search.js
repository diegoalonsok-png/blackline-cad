"use strict";
const $=id=>document.getElementById(id);let run=null,epoch=0,weights=new Map(),rows=[],learnRun=null,modelWeights=[.25,.45,.25,.05],activeAgent="none",lastResearch=false;
let lang="en";const translations={"¿Quisiste decir «":"Did you mean “","»?":"”?","Marcada en esta sesión":"Marked for this session","Preferencia aprendida en esta sesión · PyTorch":"Preference learned for this session · PyTorch","Preferencia local · IA no disponible":"Local preference · AI unavailable","Índice local · sin transmisión de consultas":"Local index · no query transmission","Modo estándar":"Standard mode","Modo Quantum solicitado · sin degradación automática":"Quantum mode requested · no automatic downgrade","Sin extracto disponible.":"No excerpt available.","Fuente útil":"Useful source","Investigación · extractos de fuentes":"Research · source excerpts","Fuente: ":"Source: ","Extractos automáticos, no una síntesis generativa ni verificación de hechos.":"Automatic excerpts, not a generative synthesis or fact-check.","Buscando…":"Searching…"," resultados · índice local":" results · local index","Sin coincidencias en el índice local.":"No matches in the local index."," resultados · ":" results · "," · modo Quantum":" · Quantum mode"," · ranking local":" · local ranking"," · IA Vitruvia":" · Vitruvia AI","No se encontraron resultados.":"No results found.","Conexión Quantum no disponible o no verificada. No se envió la consulta por el modo estándar.":"Quantum connection unavailable or unverified. Your query was not sent through standard search.","Índice local · fuentes web no disponibles":"Local index · web sources unavailable","La búsqueda demoró demasiado. Intentá nuevamente.":"Search timed out. Please try again.","No se pudo completar la búsqueda. Intentá nuevamente.":"Search could not be completed. Please try again.","Editor CAD 2D y arquitectura BIM":"2D CAD and architectural BIM editor","Biblioteca de bloques CAD 2D y 3D":"2D and 3D CAD block library","Biblioteca de plantas de arquitectura":"Architectural floor plan library","Conversor de archivos CAD y documentos":"CAD and document converter","Fotogrametría y reconstrucción 3D":"Photogrammetry and 3D reconstruction","Biblioteca digital de Vitruvio":"Vitruvius digital library"};const T=es=>lang==="es"?es:(translations[es]||es);
function el(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e}
function clean(raw){try{const u=new URL(raw);if(!["https:","http:"].includes(u.protocol)||u.username||u.password)return null;for(const k of [...u.searchParams.keys()])if(/^(utm_|fbclid$|gclid$|msclkid$|mc_cid$|mc_eid$|igshid$)/i.test(k))u.searchParams.delete(k);return u}catch{return null}}

// Adapted from Vitruvius Digital Library's lexical correction approach.
// Local vocabulary only, no network lookups or automatic resubmission.
const fold=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const vocabulary=["planta","plantas","planos","casa","cocina","baños","bloque","bloques","ventana","ventanas","puerta","puertas","corrediza","dormitorio","inodoro","mobiliario","comandos","recortar","escalera","escaleras","ArqAssist","hormigón","Panteón","Palladio","Einstein","arquitecto","arquitecta","arquitectos","arquitectas","architecture","window","kitchen","bedroom","Leonardo","Vinci","Vitruvio","Vitruvius","Alberti","Cesariano","Giocondo","Barbaro","Sulpizio","Perrault","Krohn","Rose","Cicerón","Lucrecio","Arquímedes","arquitectura","arquitectónico","fotogrametría","habitaciones","dormitorios","cocinas","conversor","criptografía","cuántica","inteligencia","artificial","seguridad","privacidad"];
function editDistance(a,b){let prev=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(prev[j]+1,next[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=next}return prev[b.length]}
function oneEdit(a,b){
 if(a.length===b.length){
   let i=0;while(i<a.length&&a[i]===b[i])i++;
   if(i+1<a.length&&a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2))return true;
 }
 return editDistance(a,b)===1;
}
function correction(q){let changed=false;const out=q.replace(/[\p{L}]{5,}/gu,t=>{const k=fold(t);if(vocabulary.some(v=>fold(v)===k||fold(v)+"s"===k))return t;const ranked=vocabulary.map(v=>({v,k:fold(v)})).filter(v=>v.k[0]===k[0]&&Math.abs(v.k.length-k.length)<=1).map(v=>({...v,d:oneEdit(v.k,k)?1:2})).sort((a,b)=>a.d-b.d);if(ranked[0]?.d===1&&ranked[1]?.d!==1){changed=true;return ranked[0].v}return t});return changed?out:null}
function showCorrection(q){
 const panel=$("correction");panel.replaceChildren();
 if(cadHits.length||$("quantumMode").checked||reference||analysis?.constraints.active)return;
 const fix=correction(q);
 let value=fix,caption=T("¿Quisiste decir «")+fix+T("»?");
 if(!fix&&catalogue&&cadQuery?.formats.length===1&&/\b(?:dwg|dxf)\b/i.test(q)){
   const alt=q.replace(/\b(dwg|dxf)\b/i,v=>v.toLowerCase()==="dwg"?"DXF":"DWG");
   if(catalogue.search(alt,scope).rows.length){
     value=alt;
     caption=tr("Available in another format · ","Disponible en otro formato · ")+alt;
   }
 }
 if(!value)return;
 const b=el("button",caption);b.type="button";b.onclick=()=>submitText(value);panel.append(b);
}
const localIndex=[{title:"CAD2D3D BIM",url:"/",content:"Editor CAD 2D y arquitectura BIM",tags:"cad dibujo arquitectura editor cad2d3d"},{title:"Blackline Blocks",url:"/blocks/",content:"Biblioteca de bloques CAD 2D y 3D",tags:"bloques blocks dwg dxf mobiliario 2d 3d"},{title:"Blackline Hatches",url:"/hatches/",content:"Biblioteca de sombreados de arquitectura en PAT y DXF",tags:"sombreado sombreados hatch hatches trama pat ladrillo textura patron"},{title:"Blackline Textures",url:"/textures/",content:"Texturas de arquitectura para 3D con bump, normal, rugosidad y desplazamiento",tags:"textura texturas texture textures bump normal roughness pbr material render ladrillo madera marmol hormigon"},{title:"Blackline Plans",url:"/plans/",content:"Biblioteca de plantas de arquitectura",tags:"plantas planos arquitectura plans floor plan vivienda casa"},{title:"Blackline Convert",url:"/convert/",content:"Conversor de archivos CAD y documentos",tags:"conversor convertir convert converter pdf dxf dwg"},{title:"REALITY",url:"/reality/",content:"Fotogrametría y reconstrucción 3D",tags:"fotogrametria fotogrametría reality"},{title:"Vitruvius Digital Library",url:"https://vitruvius-digital-library.org/",content:"Biblioteca digital de Vitruvio",tags:"vitruvio vitruvius vitruvia biblioteca"}];
function localSearch(q){
 const terms=(fold(q).match(/[a-z0-9]+/g)||[]).filter(t=>!/^(el|los|de|del|para|a|to|the|how|do|i|como|puedo|un|una|en|por|favor)$/.test(t));
 if(!terms.length)return [];
 const transform=terms.filter(t=>["dwg","dxf","pdf"].includes(t)).join("-");
 const tools={"dwg-dxf":["dwg-a-dxf","dwg-to-dxf"],"dwg-pdf":["dwg-a-pdf","dwg-to-pdf"],"dxf-pdf":["dxf-a-pdf","dxf-to-pdf"],"pdf-dxf":["pdf-a-dxf","pdf-to-dxf"]};
 if(tools[transform]&&terms.every(t=>/^(dwg|dxf|pdf|convertir|convert|conversor|pasar|exportar|converter|archivo|file)$/.test(t))){
   const slug=tools[transform][typeof lang!=="undefined"&&lang==="en"?1:0];
   return [{title:"Blackline Convert · "+transform.toUpperCase().replace("-"," → "),url:new URL("/convert/"+slug,location.origin).href,content:"Conversor de archivos CAD y documentos"}];
 }
 return localIndex.filter(r=>terms.every(t=>fold(r.title+" "+r.tags).split(/\s+/).includes(t))).map(r=>({title:r.title,url:new URL(r.url,location.origin).href,content:r.content}))}


const validVector=v=>Array.isArray(v)&&v.length===4&&v.every(x=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=1);
const validWeights=v=>validVector(v)&&Math.abs(v.reduce((a,b)=>a+b,0)-1)<=.01;
const endpoint=()=>$("quantumMode").checked?"/search/quantum-api":"/search/api";
function resetLearning(){learnRun?.abort();learnRun=null;weights.clear();modelWeights=[.25,.45,.25,.05];activeAgent="none";}
async function learnResult(r,ordered,b){
 if(!$("learn").checked||learnRun)return;
 const host=new URL(r.url).hostname,other=ordered.find(x=>x.url!==r.url&&validVector(x.features));
 if(activeAgent!=="pytorch"||!validVector(r.features)||!other||$("localOnly").checked){weights.set(host,Math.min(3,(weights.get(host)||0)+1));b.disabled=true;b.textContent=T("Marcada en esta sesión");return;}
 const ticket=epoch,ctrl=new AbortController();learnRun=ctrl;b.disabled=true;
 const timer=setTimeout(()=>ctrl.abort(),2500);
 try{
  const response=await fetch(endpoint(),{method:"POST",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"learn",learn:true,preferred:r.features,alternative:other.features,weights:modelWeights}),signal:ctrl.signal});
  if(!response.ok)throw Error("unavailable");const data=await response.json();
  if(ticket!==epoch||learnRun!==ctrl||!$("learn").checked)return;
  if(data.agent!=="pytorch"||!validWeights(data.weights))throw Error("model");
  modelWeights=data.weights;rows.sort((a,b)=>scoreFeatures(b)-scoreFeatures(a));
  render(lastResearch);$("status").textContent=T("Preferencia aprendida en esta sesión · PyTorch");
 }catch{if(ticket===epoch&&learnRun===ctrl&&$("learn").checked){weights.set(host,Math.min(3,(weights.get(host)||0)+1));b.textContent=T("Preferencia local · IA no disponible");}}
 finally{clearTimeout(timer);if(learnRun===ctrl)learnRun=null;}
}
function scoreFeatures(r){return validVector(r.features)?r.features.reduce((s,x,i)=>s+x*modelWeights[i],0):1;}

// Aspecto: tema (claro, oscuro o el del equipo), combinación de color e imagen propia. Queda sólo en este navegador.
const BACK="blackline-search-look",PAIRS=[["#151515","#ffffff","Graphite","Grafito"],["#000000","#ffffff","Black","Negro"],["#0f2338","#e6eef8","Navy","Marino"],["#1b2a4a","#dfe7f7","Ink blue","Azul tinta"],["#12332f","#e2f0ec","Pine","Pino"],["#24361c","#eaf1e2","Olive","Oliva"],["#3b2413","#f6ece0","Copper","Cobre"],["#432018","#f9e6df","Brick","Ladrillo"],["#3d1a2c","#f8e4ec","Wine","Vino"],["#2c2145","#ece6f8","Violet","Violeta"],["#33302a","#f3efe6","Sand","Arena"],["#2a3238","#e8edf0","Steel","Acero"]];
let look={mode:"dark",pair:0,own:"",src:"",strength:45,cover:"",coverTone:false,usePicture:true},picture=null,coverModule=null;
const system=matchMedia("(prefers-color-scheme: dark)"),isDark=()=>look.mode==="dark"||look.mode==="auto"&&system.matches;
const light=c=>{const v=[1,3,5].map(i=>{const x=parseInt(c.slice(i,i+2),16)/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
function keepLook(){try{localStorage.setItem(BACK,JSON.stringify(look));return true}catch{const s=look.src;try{localStorage.setItem(BACK,JSON.stringify({...look,src:""}))}catch{}return !s}}
function paintLook(){
 const cover=coverModule?.coverById(look.cover),themed=!!cover&&look.coverTone!==false,base=themed?cover.bg:look.own||PAIRS[look.pair][isDark()?0:1],dark=themed?cover.dark:light(base)<.18,ink=dark?"#ffffff":"#101418",fg=themed?cover.fg:dark?"#dcdcdc":"#1c2126",activePhoto=picture&&look.usePicture!==false?picture:null,mix=(n,c=base)=>`color-mix(in srgb,${c} ${n}%,${ink})`,r=document.documentElement;
 r.dataset.theme=dark?"dark":"light";const plain=!look.own&&look.pair===0&&!cover;
 const palette=themed?[["--bg",base],["--fg",fg],["--card",cover.card],["--panel",cover.panel],["--border",cover.border],["--muted",cover.muted]]:[["--bg",base],["--fg",fg],["--card",mix(94)],["--panel",mix(96)],["--border",mix(dark?83:80)],["--muted",mix(activePhoto?12:dark?42:38)]];
 for(const [k,v] of palette)plain&&dark&&!activePhoto?r.style.removeProperty(k):r.style.setProperty(k,v);
 if(themed){r.style.setProperty("--button",cover.button);r.style.setProperty("--bt",cover.buttonInk)}else{r.style.removeProperty("--button");r.style.removeProperty("--bt")}
 const props=cover?coverModule.coverPresentation(cover,base,fg,themed?cover.muted:fg):null;
 const coverKeys=["--cover-font","--cover-title-font","--cover-title-weight","--cover-title-tracking","--cover-title-part","--cover-title-case","--cover-radius","--cover-gap","--cover-accent","--cover-image","--cover-veil"];
 for(const key of coverKeys)props?r.style.setProperty(key,props[key]):r.style.removeProperty(key);
 if(cover)r.dataset.searchCover=cover.id;else delete r.dataset.searchCover;
 document.body.classList.toggle("with-search-cover",!!cover);document.body.classList.toggle("with-search-cover-picture",!!cover?.wallpaper&&!activePhoto);
 document.body.classList.toggle("with-picture",!!activePhoto);$("backdrop")?.remove();if(activePhoto){const c=document.createElement("canvas");c.id="backdrop";c.setAttribute("aria-hidden","true");c.width=activePhoto.width;c.height=activePhoto.height;c.getContext("2d").drawImage(activePhoto,0,0);c.style.opacity=look.strength/100*.85;document.body.prepend(c)}
 // Preserve the original color/photo controls and add cover state to the same brush.
 const pv=$("palPreview"),k=pv.querySelector("canvas"),ctx=k.getContext("2d");pv.style.background=cover?.thumb&&!activePhoto?`linear-gradient(${props["--cover-veil"]},${props["--cover-veil"]}),${base} url("${cover.thumb}") center/cover`:base;pv.style.color=ink;ctx.clearRect(0,0,320,180);if(activePhoto){const scale=Math.max(320/activePhoto.width,180/activePhoto.height),w=activePhoto.width*scale,h=activePhoto.height*scale;ctx.globalAlpha=look.strength/100*.85;ctx.drawImage(activePhoto,(320-w)/2,(180-h)/2,w,h);ctx.globalAlpha=1}
 const colorName=look.own?look.own.toUpperCase():tr(PAIRS[look.pair][2],PAIRS[look.pair][3]);$("palName").textContent=themed?tr(cover.en,cover.es):cover?tr(cover.en,cover.es)+" · "+colorName:colorName;
 for(const b of $("palMode").children)b.setAttribute("aria-pressed",String(b.dataset.m===look.mode&&!look.own));
 [...$("swatches").children].forEach((b,i)=>{b.setAttribute("aria-pressed",String(!themed&&!look.own&&i===look.pair));b.setAttribute("aria-label",tr(PAIRS[i][2],PAIRS[i][3]));b.title=b.getAttribute("aria-label")});
 $("color").value=base;$("dropPicture").hidden=!picture;$("strengthRow").hidden=!activePhoto;$("useSavedPicture").hidden=!picture||!!activePhoto;$("pickPicture").textContent=picture?tr("Change image","Cambiar imagen"):tr("Choose an image","Elegir una imagen");$("strength").value=look.strength;
 refreshCoverGallery();
}
function refreshCoverGallery(){
 if(!coverModule)return;
 const gallery=$("coverGallery"),selected=look.cover||(!look.own&&look.pair===0?(isDark()?"search":"light"):"");
 for(const b of gallery.querySelectorAll("button[data-cover]")){const c=coverModule.coverById(b.dataset.cover);if(!c)continue;const label=tr(c.en,c.es);b.querySelector(".cover-name").textContent=label;b.setAttribute("aria-label",label);b.setAttribute("aria-pressed",String(c.id===selected))}
}
function mountCoverGallery(){
 const gallery=$("coverGallery");
 gallery.replaceChildren(...coverModule.searchCovers.map(c=>{
  const b=document.createElement("button"),sample=document.createElement("span"),title=document.createElement("strong"),word=document.createElement("b"),line=document.createElement("i"),label=document.createElement("span"),p=coverModule.coverPresentation(c);b.type="button";b.dataset.cover=c.id;b.className="cover-choice";sample.className="cover-sample";sample.setAttribute("aria-hidden","true");sample.style.background=c.thumb?`linear-gradient(${p["--cover-veil"]},${p["--cover-veil"]}),${c.bg} url("${c.thumb}") center/cover`:c.bg;sample.style.color=c.fg;title.style.fontFamily=c.titleFont;title.style.fontWeight=c.weight;title.style.letterSpacing=c.tracking;title.textContent="Blackline ";word.textContent="Search";word.style.color=c.accent;word.style.display=c.stack?"block":"inline";word.style.textTransform=c.titleCase;title.append(word);line.style.background=c.card;line.style.borderColor=c.border;line.style.borderRadius=c.radius;sample.append(title,line);label.className="cover-name";b.append(sample,label);
  b.onclick=()=>changeLook({cover:["search","light"].includes(c.id)?"":c.id,coverTone:!["search","light"].includes(c.id),mode:c.dark?"dark":"light",pair:0,own:"",usePicture:false});return b
 }));
 $("coverLoad").hidden=true;refreshCoverGallery();
}
function changeLook(o){Object.assign(look,o);paintLook();return keepLook()}
// La política de la página no admite imágenes ajenas: la propia se achica y se dibuja en un lienzo, detrás de todo.
async function backPicture(f){const i=await createImageBitmap(f),k=Math.min(1,1920/Math.max(i.width,i.height)),c=document.createElement("canvas");c.width=Math.max(1,Math.round(i.width*k));c.height=Math.max(1,Math.round(i.height*k));c.getContext("2d").drawImage(i,0,0,c.width,c.height);i.close();picture=c;return c.toDataURL("image/jpeg",.8)}
$("q").addEventListener("input",()=>$("correction").replaceChildren());
$("learn").onchange=()=>{if(!$("learn").checked){resetLearning();rows=rows.map(({features,...r})=>r)}if(rows.length)render(lastResearch)};
$("localOnly").onchange=()=>{erase();$("status").textContent=$("localOnly").checked?T("Índice local · sin transmisión de consultas"):T("Modo estándar");};
$("quantumMode").onchange=()=>{erase();$("status").textContent=$("quantumMode").checked?T("Modo Quantum solicitado · sin degradación automática"):T("Modo estándar");};
function erase(){
 talked=[];
 imageEpoch++;speech?.abort();$("inputStatus").textContent="";
 removeReference();clearCode();clearResults();resetLearning();
 $("form").reset();$("learn").checked=false;
 scope="all";updateScopes();
}
window.addEventListener("pagehide",erase);
// De qué trata la búsqueda lo decide el servidor (lib/topic.mjs), que consulta la enciclopedia en los dos idiomas.
function entityKey(s){return fold(s).replace(/[^\p{L}\p{N}]/gu,"")}
function simpleSubject(q){return q.trim().split(/\s+/).length<=5&&!/[?!]/.test(q)&&!/^(?:who|what|when|where|how|why|quien|que|cuando|donde|como|por que)\b/i.test(fold(q))&&!/\b(?:dwg|dxf|cad|3d|download|descargar|comprar|buy)\b/i.test(q)}
async function encyclopediaSearch(q,language,signal,skip=false){
 if(skip)return [];
 const focus=typeof window!=="undefined"&&window.BlacklineMeaning?.analyze(q),asked=!!focus?.question,ask=asked||focus?.constraints?.active?focus.subject||q:q;
 const res=await fetch("/search/topic",{method:"POST",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",signal,headers:{"Content-Type":"application/json"},body:JSON.stringify({q:ask,lang:language})});
 const data=res.ok?await res.json():await (await import("/lib/topic.mjs")).topic(ask,language,{signal});
 const row=(x,entity)=>{const u=clean(x?.url),image=clean(x?.image),site=clean(x?.site);if(!u||!/^(?:es|en)\.wikipedia\.org$/.test(u.hostname)||!x.title)return [];
  return [{url:u.href,title:String(x.title).slice(0,300),content:String(x.content||"").slice(0,1200),source:"Wikipedia",kind:"web",entity,names:entity&&x.names?{en:String(x.names.en||"").slice(0,200),es:String(x.names.es||"").slice(0,200)}:null,lang:x.lang,qid:x.qid,description:String(x.description||"").slice(0,180),site:site?.href||null,
   others:(Array.isArray(x.others)?x.others:[]).slice(0,4).map(o=>({title:String(o.title).slice(0,120),description:String(o.description||"").slice(0,100)})),
   image:/^(?:upload|thumb)\.wikimedia\.org$/.test(image?.hostname||"")&&image.protocol==="https:"?image.href:null}]};
 return [...(data.entity?row(data.entity,!asked):[]),...(data.related||[]).flatMap(x=>row(x,false))];
}
// Con el tema claro, un resultado que sólo comparte el nombre (un aceite Borges, un gimnasio Einstein) no compite con los que hablan de él.
const plainWords=s=>fold(s).match(/[\p{L}]{5,}/gu)||[];
function aboutTopic(topic,q){
 const name=new Set(plainWords(q)),known=new Set(plainWords(topic.title+" "+topic.description+" "+topic.content).filter(w=>!name.has(w)&&!/^(?:sobre|entre|desde|hasta|donde|cuando|tambien|which|their|there|these|other|after|being|first|known|about|where|while|would|considerado|conocido)$/.test(w))),site=topic.site?new URL(topic.site).hostname.replace(/^www\./,""):"";
 return r=>{const h=new URL(r.url).hostname.replace(/^www\./,"");if(site&&h===site)return 9;return new Set(plainWords(r.title+" "+r.content).filter(w=>known.has(w))).size};
}
function reliableExcerpt(item,rows){
 const row=rows.find(r=>r.url===item.url);if(!row)return false;
 return !/\b(?:download|descargar|stock photo|3d models|newsletter|subscri\w*|suscri\w*|buy now|b[uü]lten|arsivleri|arşivleri|boletin|free shipping)\b/i.test(item.text)&&item.text.length>=45;
}
function mergeResults(...groups){
 const found=new Map();
 for(const r of groups.flat()){const u=clean(r?.url);if(!u)continue;const key=u.hostname.replace(/^www\./,"")+u.pathname.replace(/\/$/,"")+u.search;
  if(!found.has(key))found.set(key,{...r,url:u.href});
 }
 return [...found.values()].slice(0,60);
}

let answer=[],report=null;
const tr=(en,es)=>lang==="es"?es:en;
$("swatches").replaceChildren(...PAIRS.map((p,i)=>{const b=document.createElement("button");b.type="button";b.style.background=`linear-gradient(${p[0]} 50%,${p[1]} 50%)`;b.onclick=()=>changeLook({pair:i,own:"",coverTone:false});return b}));
for(const b of $("palMode").children)b.onclick=()=>changeLook({mode:b.dataset.m,own:"",coverTone:false});
$("theme").onclick=()=>changeLook({mode:document.documentElement.dataset.theme==="dark"?"light":"dark",own:"",coverTone:false});
system.addEventListener("change",()=>{if(look.mode==="auto")paintLook()});
const openPalette=on=>{$("palette").hidden=!on;$("paint").setAttribute("aria-expanded",String(on));document.body.classList.toggle("with-palette",on);if(on)$("closePalette").focus()};
$("paint").onclick=()=>openPalette($("palette").hidden);$("closePalette").onclick=()=>{openPalette(false);$("paint").focus()};
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("palette").hidden){openPalette(false);$("paint").focus()}});
$("color").oninput=()=>changeLook({own:$("color").value,coverTone:false});
$("strength").oninput=()=>changeLook({strength:+$("strength").value});
$("pickPicture").onclick=()=>$("pictureFile").click();
$("dropPicture").onclick=()=>{picture=null;changeLook({src:"",usePicture:true})};
$("useSavedPicture").onclick=()=>changeLook({usePicture:true});
$("pictureFile").onchange=async()=>{const f=$("pictureFile").files[0];$("pictureFile").value="";if(!f)return;const say=t=>{$("pictureNote").textContent=t};try{const src=await backPicture(f);say(changeLook({src,usePicture:true})?tr("Done. It stays only in this browser.","Listo. Queda sólo en este navegador."):tr("It shows until you close the page: there is no room to save it.","Se ve hasta cerrar la página: no hay lugar para guardarla."))}catch{say(tr("That image could not be opened. Try a JPG or PNG.","No se pudo abrir esa imagen. Probá con JPG o PNG."))}};
$("resetColor").onclick=()=>{picture=null;look={mode:"dark",pair:0,own:"",src:"",strength:45,cover:"",coverTone:false,usePicture:true};try{localStorage.removeItem(BACK)}catch{}paintLook()};
try{const v=JSON.parse(localStorage.getItem(BACK)||"null");if(v&&["light","dark","auto"].includes(v.mode)&&PAIRS[v.pair]&&/^(?:#[0-9a-f]{6})?$/i.test(v.own)&&v.strength>=15&&v.strength<=100)look={mode:v.mode,pair:v.pair,own:v.own,strength:v.strength,src:/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.src||"")?v.src:"",cover:/^[a-z][a-z0-9-]{1,32}$/.test(v.cover||"")?v.cover:"",coverTone:v.coverTone!==false,usePicture:v.usePicture!==false}}catch{}
if(look.src){const raw=atob(look.src.slice(23));createImageBitmap(new Blob([Uint8Array.from(raw,c=>c.charCodeAt(0))],{type:"image/jpeg"})).then(b=>{picture=b;paintLook()}).catch(()=>{})}
paintLook();
import("./cover-themes.mjs?v=2").then(m=>{coverModule=m;if(look.cover&&!m.coverById(look.cover))look.cover="";mountCoverGallery();paintLook()}).catch(()=>{$("coverLoad").textContent=tr("Covers could not be loaded. Other appearance controls still work.","No se pudieron cargar las carátulas. Los otros controles de aspecto siguen funcionando.")});
const scopes=[...document.querySelectorAll("[data-scope]")];
let scope="all",catalogue=null,cadHits=[],cadQuery=null,limit=0;
const scopeName=k=>({plans:tr("Plans","Plantas"),blocks:tr("Blocks","Bloques"),commands:tr("Commands","Comandos")})[k];
const localScope=()=>["plans","blocks","commands"].includes(scope);
const examples={
 images:[["Villa Savoye","Villa Savoye"],["Pantheon Rome","Panteón de Roma"],["Brutalist architecture","Arquitectura brutalista"]],
 all:[["Who designed Villa Savoye?","¿Quién diseñó la Villa Savoye?"],["90 m² house, 2 bedrooms","Casa de 90 m², 2 dormitorios"],["Sliding door 3D","Puerta corrediza 3D"]],
 plans:[["3-bedroom house, 110 m²","Casa de 110 m², 3 dormitorios"],["Bathroom plan DXF","Planta de baño DXF"],["Pantheon floor plan","Planta del Panteón"]],
 blocks:[["Toilet DWG","Inodoro DWG"],["Sliding windows 3D","Ventanas corredizas 3D"],["Dining table 2D","Mesa de comedor 2D"]],
 commands:[["Offset","Desfase"],["Print to scale","Imprimir a escala"],["Import PDF","Importar PDF"]],
 web:[["Who designed Villa Savoye and where is it located?","¿Quién proyectó la Villa Savoye y dónde está?"],["CAD vs BIM","Diferencias entre CAD y BIM"],["How does photosynthesis work?","¿Cómo funciona la fotosíntesis?"]]
};
function submitText(value){
 $("q").value=value;
 $("form").requestSubmit();
}
function updateScopes(){
 const priv=$("localOnly").checked,quantum=$("quantumMode").checked;
 if((priv&&scope==="web")||(quantum&&localScope()))scope="all";
 for(const b of scopes){
   const k=b.dataset.scope;
   b.setAttribute("aria-pressed",String(k===scope));
   b.disabled=(priv&&k==="web")||(quantum&&k!=="all")||!!(reference&&["commands","web"].includes(k));
 }
 $("findByPhoto").hidden=!!reference||quantum;
 $("attach").disabled=$("capture").disabled=quantum;
 $("examples").replaceChildren();
 for(const pair of examples[scope]){
   const b=el("button",tr(...pair));b.type="button";b.onclick=()=>submitText(b.textContent);
   $("examples").append(b);
 }
}
for(const b of scopes)b.onclick=()=>{
 const next=b.dataset.scope;
 if(next===scope)return;
 const oldLocal=localScope();
 scope=next;updateScopes();
 // Changing from a local filter to All must not disclose a local query.
 if(oldLocal&&!localScope()&&!$("localOnly").checked&&!reference){
   clearResults();
   $("q").focus();return;
 }
 if(reference||$("q").value.trim())$("form").requestSubmit();
 else {clearResults();$("q").focus()}
};
function clearResults(){
 epoch++;run?.abort();run=null;learnRun?.abort();learnRun=null;
 cadQuery=null;cadHits=[];limit=0;
 rows=[];report=null;answer=[];relatedItems=[];sidePhotos=[];lastResearch=false;
 submitted="";asking=null;royal=null;firstAnswerMs=null;analysis=null;photos=[];pictureIndex=0;stopSummary();
 if($("viewer").open)$("viewer").close();
 $("picture").replaceChildren();$("photos").replaceChildren();$("photos").hidden=true;
 $("followups").replaceChildren();
 for(const id of ["correction","results","overview","research","next","catalogue","related","status"])$(id).replaceChildren();
 for(const id of ["related","catalogue","cancel","retry"])$(id).hidden=true;
 document.body.classList.remove("has-results");
}
function cadLookup(q){
 if(!window.BlacklineCadSearch||!window.BlacklineCadData)return;
 catalogue??=window.BlacklineCadSearch.create(window.BlacklineCadData);
 let {rows:matches,p}=catalogue.search(q,scope==="images"?"all":scope);
 // Sin coincidencias en la biblioteca propia, prueba la misma idea con otras palabras.
 if(!matches.length&&(localScope()||p?.catalogue)&&window.BlacklineBucle)for(const r of window.BlacklineBucle.reformular(q).slice(0,4)){const x=catalogue.search(r.q,scope==="images"?"all":scope);if(x.rows.length){matches=x.rows;break}}
 cadHits=scope==="images"?matches.filter(r=>r.type!=="commands"&&r.item.image):matches;cadQuery=p;
 if(reference){
   const allowed=q?new Set(cadHits.map(r=>r.type+"/"+r.item.id)):null;
   const distances=new Map(cadHits.map(r=>[r.type+"/"+r.item.id,r.delta]));
   cadHits=window.BlacklineVisual.rank(reference.hash,window.BlacklineCadData,window.BlacklineVisualData,scope,allowed)
     .slice(0,36).map(r=>({...r,delta:distances.get(r.type+"/"+r.item.id)}));
 }
}
function preview(x){
 const frame=el("span");frame.className="cad-preview";
 const fallback=()=>{frame.classList.add("no-preview");frame.textContent=x.dim||x.formats[0]||"CAD"};
 if(!x.image||$("localOnly").checked){fallback();return frame}
 if(/^#[a-z0-9_-]+$/i.test(x.image)){
   const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg"),use=document.createElementNS(ns,"use");
   svg.setAttribute("aria-hidden","true");use.setAttribute("href","./cad-preview.svg?v=20261213"+x.image);
   svg.append(use);frame.append(svg);
 }else if(/^\/(?:assets|blocks)\/[\w./-]+$/.test(x.image)&&!x.image.includes("..")){
   const img=el("img");img.alt="";img.loading="lazy";img.decoding="async";img.referrerPolicy="no-referrer";
   img.onerror=fallback;img.src=x.image;frame.append(img);
 }else fallback();
 return frame;
}
function cadCard({item:x,type,delta}){
 const plan=type==="plans",u=new URL(plan?"/plans/":"/blocks/",location.origin);
 u.searchParams.set(plan?"sheet":"block",x.id);
 u.searchParams.set("lang",lang);
 if(!plan){u.searchParams.set("dimension",x.dim);u.hash="results"}
 const a=link(u.href,"");a.className="cad-card";
 const title=(lang==="es"?x.es:x.en)||x.es;
 const label=el("span",title);label.className="cad-name";
 const format=x.formats.slice(0,4).join(" · ");
 const tag=el("span",plan?(x.kind==="historic"?tr("Archive","Archivo"):tr("Drawing","Lámina")):x.dim);
 const head=el("span");head.className="cad-meta";
 head.append(tag,el("span",format));
 const note=plan?[x.author,x.scheme&&!title.includes(x.scheme)?x.scheme:"",x.area&&!/m²|m2\b/i.test(title)?x.area+" m²":""].filter(Boolean).join(" · "):
   [x.w,x.d,x.h].filter(n=>n>0).map(n=>n.toLocaleString(lang,{maximumFractionDigits:3})).join(" × ");
 a.append(preview(x),head,label);
 if(note)a.append(el("small",plan?note:note+" m"));
 if(delta){
   const d=el("small",tr("Nearby size","Superficie cercana")+" · "+(delta>0?"+":"")+delta.toLocaleString(lang)+" m²");
   d.className="cad-delta";a.append(d);
 }
 const action=el("span",plan?tr("View drawing ↗","Ver lámina ↗"):tr("Open in Blocks ↗","Abrir en Bloques ↗"));
 action.className="cad-link";a.append(action);
 const files=directFiles(x);if(!files.length)return a;
 const box=el("div"),row=el("div");box.className="cad-item";row.className="cad-files";
 for(const [name,url,zipped] of files){const b=el("button",tr("Download ","Descargar ")+name);b.type="button";b.onclick=async()=>{b.disabled=true;try{const r=await fetch(url,{credentials:"omit"});if(!r.ok)throw 0;const blob=zipped&&!/gzip/.test(r.headers.get("content-encoding")||"")?await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).blob():await r.blob();save(blob,x.id+"."+name.toLowerCase())}catch{window.open(u.href,"_blank","noopener")}b.disabled=false};row.append(b)}
 box.append(a,row);return box;
}
// Láminas propias con el archivo CAD al lado de su imagen: se bajan sin salir del buscador.
function directFiles(x){const m=String(x.image||"").match(/^(\/assets\/arq-tipologias\/v1\/[\w-]+)\.webp$/);return m?[["DWG",m[1]+".dwg"],["DXF",m[1]+".dxf.gz",true]].filter(f=>x.formats.includes(f[0])):[]}
function commandRow(x){
 const card=el("article");card.className="command-match";
 const label=el("div"),details=el("div"),copy=el("button",tr("Copy command","Copiar comando"));
 label.append(el("code",x.id),el("small",x.labels[lang==="es"?0:1]));
 details.append(el("p",x[lang]));
 if(x.aliases.length)details.append(el("small",tr("Aliases and shortcuts","Alias y atajos")+" · "+x.aliases.slice(0,8).join(", ")));
 if(x.example&&lang==="es")details.append(el("code",x.example));
 const manual=(lang==="es"?"/manual-comandos":"/cad-command-reference")+"#letra-"+x.id[0];
 details.append(link(manual,tr("Command reference ↗","Manual de comandos ↗")));
 copy.type="button";
 copy.onclick=async()=>{
   try{await navigator.clipboard.writeText(x.id);copy.textContent=tr("Copied","Copiado")}
   catch{copy.textContent=tr("Select the command to copy it","Seleccioná el comando para copiarlo")}
 };
 card.append(label,details,copy);return card;
}
function renderCatalogue(){
 const box=$("catalogue");box.replaceChildren();box.hidden=!cadHits.length;
 if(!cadHits.length)return;
 const head=el("div");head.className="cad-header";
 const kinds=new Set(cadHits.map(r=>r.type));
 const title=kinds.size===1?scopeName(cadHits[0].type):tr("CAD2D3D library","Biblioteca CAD2D3D");
 head.append(el("h2",(reference?tr("Similar shapes","Formas similares"):title)+" · "+cadHits.length));
 const isPrivate=$("localOnly").checked;
 if(isPrivate)head.append(el("small",tr("Local index · private","Índice local · privado")));
 box.append(head);
 if(cadQuery.area!=null){
   const exact=cadHits.filter(r=>r.delta===0).length;
   if(exact!==cadHits.length){
     const msg=exact?tr("Exact area matches","Coincidencias de superficie exacta")+" · "+exact:
         tr("No exact area match","Sin coincidencia de superficie exacta");
     box.append(el("p",msg+" · "+tr("Alternatives within 25% of ","Alternativas dentro del 25 % de ")+cadQuery.area.toLocaleString(lang)+" m²."));
   }
 }
 const grid=el("div");grid.className="cad-grid";
 const more=el("button");more.type="button";more.className="more-cad";
 let shown=0;
 function addBatch(n){
   for(const r of cadHits.slice(shown,n))grid.append(r.type==="commands"?commandRow(r.item):cadCard(r));
   shown=Math.min(n,cadHits.length);limit=shown;
   more.hidden=shown>=cadHits.length;
   more.textContent=tr("Show more","Ver más")+" · "+shown+" / "+cadHits.length;
 }
 more.onclick=()=>{
   const index=shown;addBatch(shown+12);
   const first=grid.children[index];(first?.querySelector("a")||first)?.focus({preventScroll:true});
   first?.scrollIntoView({block:"nearest"});
 };
 box.append(grid,more);
 addBatch(limit||(localScope()||isPrivate||reference?12:cadHits[0].type==="commands"?2:4));
}
function startRun(){
 clearResults();
 document.body.classList.add("has-results");
 $("status").textContent=T("Buscando…");
 $("cancel").hidden=false;
}
function showCounts(){
 if(!report)return;
 const {scope:kind,ms,unavailable,pending,stopped}=report;
 const sites=new Set(rows.filter(r=>!r.local).map(r=>new URL(r.url).hostname.replace(/^www\./,"")));
 const count=cadHits.length+rows.filter(r=>r.local).length;
 const info=[];
 if(count)info.push("CAD2D3D · "+count);
 if(photos.length)info.push(tr("Web images","Imágenes web")+" · "+photos.length);
 if(analysis?.question&&sites.size&&!$("quantumMode").checked)info.push(tr("Semantic search","Búsqueda semántica"));
 if(reference&&!count)info.push(tr("Try removing the text filter or changing collections.","Probá quitar el filtro de texto o cambiar la colección."));
 if(sites.size){
   const source=kind==="academic"?tr("Catalogs","Catálogos"):kind==="own-index"?tr("Site index","Índice de sitios"):"Web";
   info.push(source+" · "+rows.filter(r=>!r.local).length+" · "+sites.size+tr(" sites"," sitios"));
 }
 if(stopped)info.push(tr("Search stopped","Búsqueda detenida"));
 else if(unavailable)info.push(tr("Web service unavailable","Servicio web no disponible"));
 else if(pending)info.push(firstAnswerMs==null?tr("Searching the web…","Buscando en la web…"):tr("Checking other sources…","Consultando más fuentes…"));
 else if(!count&&!sites.size&&!photos.length&&!reference&&!$("overview").childElementCount)info.push(tr("No matches. Try fewer terms or change the filter.","Sin coincidencias. Probá con menos palabras o cambiá el filtro."));
 if(firstAnswerMs!=null)info.push(tr("First answer in ","Primera respuesta en ")+Math.max(.01,firstAnswerMs/1000).toFixed(2)+" s");
 else if(!pending&&(count||sites.size||photos.length))info.push((ms/1000).toFixed(2)+" s");
 $("status").textContent=info.join(" · ");
 $("retry").hidden=!unavailable;
}
function link(url,text){
 const a=el("a",text);
 a.href=url;a.target="_blank";a.rel="noopener noreferrer";a.referrerPolicy="no-referrer";return a;
}
let relatedItems=[];
function renderRelated(){
 const panel=$("related");if(!panel)return;
 panel.replaceChildren();const off=$("localOnly").checked||$("quantumMode").checked,pics=off?[]:sidePhotos,items=off?[]:relatedItems;
 panel.hidden=!items.length&&!pics.length;if(panel.hidden)return;
 if(pics.length){
  const grid=el("div");grid.className="side-pictures";panel.append(el("h2",tr("Images","Imágenes")),grid);
  // Si una foto no carga, entra la siguiente en su lugar.
  let next=0;const put=()=>{if(next>=pics.length)return;const i=next++,r=pics[i],b=el("button"),img=el("img");b.type="button";b.title=r.title;b.setAttribute("aria-label",tr("Enlarge: ","Ampliar: ")+r.title);img.alt=r.title;img.decoding="async";img.onerror=()=>{b.remove();put()};img.src=via(r.image);b.onclick=()=>openPicture(i,pics);b.append(img);grid.append(b)};
  for(let k=0;k<7;k++)put();
  const more=el("button",tr("More images","Más imágenes"));more.type="button";more.className="side-more";more.onclick=()=>{scope="images";updateScopes();submitText(sideTerm||submitted)};panel.append(more);
 }
 for(const [kind,label] of [["book",tr("Books and editions","Libros y ediciones")],["album",tr("Albums","Discos")]]){
  const group=items.filter(r=>r.category===kind).slice(0,6);if(!group.length)continue;
  panel.append(el("h3",label));const grid=el("div");grid.className="related-grid";
  for(const r of group){const a=link(r.url,"");const img=el("img");img.src=via(r.image);img.alt=r.title;img.loading="lazy";img.referrerPolicy="no-referrer";img.onerror=()=>{a.remove();if(!grid.children.length){grid.previousElementSibling?.remove();grid.remove();}};a.append(img,el("span",r.title),el("small",r.source||""));grid.append(a)}
  panel.append(grid);
 }
}
// Fotos de lo que se busca, para cualquier tema: las del artículo si lo hay, y si no, las que llevan ese nombre.
let sideTerm="";
async function besidePhotos(q,topic,ticket,signal){
 const name=topic?topic.title.replace(/\s*\([^)]*\)$/,""):(analysis?.subject||q).replace(/^(?:recetas?|c[oó]mo (?:se )?(?:hace|hacer|preparar|cocinar)|precios? de|fotos? de|im[aá]genes de|recipes? for|how to (?:make|cook)|best|mejores?|pictures of|photos of)\s+(?:(?:de|del|la|las|el|los|un|una|an?|the)\s+)*/i,"").replace(/\s+(?:recipes?|recetas?|precios?|price|(?:19|20)\d\d)$/i,"");if(!window.BlacklineImages?.beside||name.length>90)return;
 // Una pregunta sin un tema claro no lleva fotos al costado: «muro de ladrillo» traía mapas y edificios al azar.
 if(analysis?.question&&(!topic||!topic.entity&&!fold(analysis.subject||q).includes(fold(topic.title.replace(/\s*\([^)]*\)$/,"")))))return;
 try{const rows=await window.BlacklineImages.beside({title:topic?.title,lang:topic?.lang,terms:[name],lead:topic?.image},signal);
  if(ticket!==epoch)return;sideTerm=name;sidePhotos=rows.length>1||topic?rows:[];renderRelated()}catch{}
}
async function relatedSearch(q,featured,signal){
 const topic=(featured?.title||q).replace(/\s*\([^)]*\)$/,"");
 const music=/\b(?:band|musician|singer|composer|music group|rock group|cantante|musico|compositor|banda|grupo musical|album|disco|discography|discografia)\b/i.test(fold((featured?.description||"")+" "+(featured?.content||"").slice(0,350)+" "+q));
 const response=await fetch("/search/related",{method:"POST",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},body:JSON.stringify({q:topic.slice(0,180),music}),signal});
 if(!response.ok)return [];
 const data=await response.json();
 return (Array.isArray(data.items)?data.items:[]).filter(r=>clean(r.url)&&clean(r.image)&&["book","album"].includes(r.category)).slice(0,12);
}

let firstAnswerMs=null,submitted="",analysis=null,photos=[],pictureIndex=0,reference=null,summaryRun=null;
const meaning=window.BlacklineMeaning;
const facet=k=>({
 person:analysis?.credit?tr("Authorship","Autoría"):tr("Who","Quién"),
 date:tr("Date","Fecha"),place:tr("Location","Ubicación"),compare:tr("Comparison","Comparación"),
 capital:tr("Capital","Capital"),quantity:tr("Quantity","Cantidad"),use:tr("Uses","Usos"),how:tr("Explanation","Explicación"),definition:tr("Definition","Definición")
})[k];
let shown=[],sidePhotos=[];
const via=u=>window.BlacklineImages?.via?window.BlacklineImages.via(u):u;
function openPicture(i,set){
 if(set)shown=set;const photos=shown;if(!photos.length)return;
 pictureIndex=(i+photos.length)%photos.length;
 const r=photos[pictureIndex],img=el("img"),caption=el("figcaption");
 caption.id="pictureCaption";
 img.alt=r.title;img.referrerPolicy="no-referrer";img.src=via(r.image);
 caption.append(el("strong",r.title),el("small",[r.credit,r.license].filter(Boolean).join(" · ")),
   link(r.url,tr("Original, credits and license ↗","Original, créditos y licencia ↗")));
 $("picture").replaceChildren(img,caption);
 $("pictureNumber").textContent=(pictureIndex+1)+" / "+photos.length;
 $("prevPicture").disabled=$("nextPicture").disabled=photos.length<2;
 if(!$("viewer").open)$("viewer").showModal();
}
$("prevPicture").onclick=()=>openPicture(pictureIndex-1);
$("nextPicture").onclick=()=>openPicture(pictureIndex+1);
$("closePicture").onclick=()=>$("viewer").close();
$("viewer").addEventListener("keydown",e=>{
 if(["ArrowLeft","ArrowRight"].includes(e.key)){e.preventDefault();openPicture(pictureIndex+(e.key==="ArrowLeft"?-1:1))}
});
function renderPhotos(){
 const panel=$("photos");panel.replaceChildren();panel.hidden=!photos.length;
 if(!photos.length)return;
 const grid=el("div");grid.className="image-grid";
 panel.append(el("h2",tr("Web images","Imágenes de Internet")+" · "+photos.length),grid);
 for(const [i,r] of photos.entries()){
   const card=el("article"),btn=el("button"),img=el("img");
   btn.type="button";btn.onclick=()=>openPicture(i,photos);
   img.alt="";img.loading="lazy";img.decoding="async";img.referrerPolicy="no-referrer";
   img.onerror=()=>{img.remove();btn.append(el("small",tr("Open source","Ver fuente")))};
   img.src=via(r.image);
   btn.append(img,el("span",r.title));
   card.append(btn,link(r.url,[r.credit||"Wikimedia Commons",r.license].join(" · ")+" ↗"));
   grid.append(card);
 }
 if($("viewer").open)openPicture(pictureIndex,photos);
}
function stopSummary(){
 summaryRun?.abort();summaryRun=null;
 $("localSummary").replaceChildren();
}
async function offerSummary(ordered,ticket){
 const api=window.BlacklineSummary,locale=lang;
 if(!api||$("localOnly").checked||$("quantumMode").checked||!analysis||scope==="images"||reference)return;
 const docs=ordered.filter(r=>r.kind==="web"&&r.content?.length>=55&&reliableExcerpt({text:r.content,url:r.url},ordered)).slice(0,6);
 if(!docs.length||!await api.available(locale)||ticket!==epoch||locale!==lang||$("summarize"))return;
 const button=el("button",tr("Summarize with on-device AI","Resumir con IA local"));
 button.id="summarize";button.type="button";$("followups").append(button);
 button.onclick=async()=>{
   if(summaryRun||ticket!==epoch||locale!==lang)return;
   const ctrl=new AbortController(),panel=$("localSummary");summaryRun=ctrl;
   const timer=setTimeout(()=>ctrl.abort(),18000);
   button.disabled=true;
   const cancel=el("button",tr("Stop","Detener"));cancel.type="button";cancel.onclick=()=>ctrl.abort();
   panel.replaceChildren(el("small",tr("Summarizing on this device…","Resumiendo en este dispositivo…")),cancel);
   try{
     const claims=await api.summarize(submitted,locale,docs,ctrl.signal);
     if(ticket!==epoch||summaryRun!==ctrl||ctrl.signal.aborted)return;
     if(!claims.length)throw Error("evidence");
     panel.replaceChildren(el("h2",tr("AI summary","Resumen con IA")));
     for(const claim of claims){
       const p=el("p",claim.text+" "),details=el("details");
       p.append(link(claim.url,"["+ (ordered.findIndex(x=>x.url===claim.url)+1)+"] "+new URL(claim.url).hostname));
       details.append(el("summary",tr("Supporting excerpt","Fragmento de respaldo")),el("blockquote",claim.quote));
       panel.append(p,details);
     }
     panel.append(el("small",tr("Generated on this device. Check details against the sources.","Generado en este dispositivo. Verificá los datos en las fuentes.")));
   }catch{
     if(ticket===epoch&&summaryRun===ctrl)panel.replaceChildren(el("small",tr("No supported summary. See the sources.","No se pudo respaldar el resumen. Consultá las fuentes.")));
   }finally{
     clearTimeout(timer);
     if(summaryRun===ctrl){summaryRun=null;button.disabled=false;if(ctrl.signal.aborted)panel.replaceChildren()}
   }
 };
}
function refinements(ordered){
 const wrap=$("followups");wrap.replaceChildren();
 if(!analysis||!ordered.some(r=>r.kind==="web")||$("localOnly").checked||$("quantumMode").checked||scope==="images"||reference)return;
 const {subject,intents,credit}=analysis;
 if(subject.length>90||!subject.trim())return;
 const add=(label,q,type="web")=>{
   if(fold(submitted)===fold(q)&&scope===type)return;
   const b=el("button",label);b.type="button";b.title=q;
   b.onclick=()=>{scope=type;updateScopes();submitText(q)};wrap.append(b);
 };
 if(intents.length&&fold(subject)!==fold(submitted))add(subject,subject);
 const featured=rows.find(r=>r.entity&&r.content),person=!!featured&&/\(\s*(?:c\.\s*)?\d{3,4}\s*[–−-]\s*(?:c\.\s*)?\d{3,4}\s*\)|\b(?:painter|architect|writer|polymath|sculptor|philosopher|composer|scientist|poet|novelist|engineer|pintor|pintora|arquitect[oa]|escritor|escritora|escultor|escultora|fil[oó]sofo|compositor|cient[ií]fic[oa]|poeta|novelista|ingenier[oa]|pol[ií]mata)\b/i.test(featured.description||"");
 const building=!person&&(credit||/\b(?:villa|museo|edificio|templo|puente|casa|palacio|iglesia|catedral|museum|temple|bridge|palace|cathedral|panteon|pantheon)\b/.test(fold(subject)));
 if(building){
   if(!intents.includes("place"))add(tr("Location","Ubicación"),tr("Where is ","¿Dónde está ")+subject+"?");
   if(!intents.includes("date"))add(tr("When was it built?","¿Cuándo se construyó?"),tr("When was "+subject+" built?","¿Cuándo se construyó "+subject+"?"));
   add(tr("Floor plans","Plantas"),tr(subject+" floor plans","Planos de "+subject),"all");
 }else if(person){
   // Una persona: sus obras y, si es arquitecto, sus plantas; nunca «¿Qué es…?».
   add(tr("Works","Obras"),tr("Works by ","Obras de ")+subject);
   if(/\b(?:architect|arquitect[oa]|architecte|architetto|urbanist|urbanista|engineer|ingenier[oa])\b/.test(fold(featured.description+" "+featured.content.slice(0,300))))add(tr("Floor plans","Plantas"),tr(subject+" floor plans","Planos de "+subject),"all");
 }else if(!intents.includes("definition")&&!intents.includes("person")&&!analysis.compare){
   add(tr("Definition","Definición"),tr("What is ","¿Qué es ")+subject+"?");
 }
 // Los artículos relacionados del mismo tema como búsquedas de un toque.
 for(const r of ordered.filter(r=>r.source==="Wikipedia"&&!r.entity).slice(0,3)){const t=r.title.replace(/\s*\(([^)]*)\)$/," $1").trim();const label=r.title.replace(/\s*\([^)]*\)$/,"");if(t&&fold(t)!==fold(subject)&&fold(label)!==fold(subject)&&fold(label)!==fold(submitted))add(label,t)}
 add(tr("Images","Imágenes"),subject,"images");
 if(!report?.pending&&!report?.stopped)void offerSummary(ordered,epoch);
}
function continueTopic(q){
 if(!analysis||!submitted||!["web","all"].includes(scope)||!rows.some(r=>r.kind==="web"))return q;
 const t=fold(q).replace(/[¿?!.]/g,"").trim(),s=analysis.subject;
 if(/^(?:y )?donde (?:esta|queda|se encuentra|esta ubicad[ao])$/.test(t))return "¿Dónde está "+s+"?";
 if(/^(?:y )?cuando (?:se construyo|fue construid[ao])$/.test(t))return "¿Cuándo se construyó "+s+"?";
 if(/^(?:y )?quien (?:lo |la )?(?:diseno|proyecto)$/.test(t))return "¿Quién diseñó "+s+"?";
 if(/^(?:y )?para que sirve$/.test(t))return "¿Para qué sirve "+s+"?";
 if(/^(?:and )?where is it(?: located)?$/.test(t))return "Where is "+s+"?";
 if(/^(?:and )?when was it built$/.test(t))return "When was "+s+" built?";
 if(/^(?:and )?who designed it$/.test(t))return "Who designed "+s+"?";
 return q;
}

// Orden de enciclopedia para cualquier tema: introducción, ficha a la derecha y secciones. En Egipto, además, los nombres reales con sus jeroglíficos.
let royal=null;
const ROYAL={horus:["Horus name","Nombre de Horus"],nebty:["Two Ladies name (nebty)","Nombre de las Dos Señoras (nebty)"],golden:["Golden Horus name","Nombre de Horus de Oro"],prenomen:["Throne name (nesut-bity)","Nombre de trono (nesut-bity)"],nomen:["Birth name (Sa-Ra)","Nombre de nacimiento (Sa-Ra)"],name:["Name in Egyptian","Nombre en egipcio"]};
function royalSheet(featured,card){
 const egypt=/\b(?:farao|pharaoh|egypt|egipt|egipci)/.test(fold(featured.description+" "+featured.content.slice(0,320)));
 const key=featured.qid+lang,ticket=epoch;
 if(royal?.key!==key)royal={key,job:(async()=>{
  const body={want:"card",title:featured.title,en:featured.names?.en||"",es:featured.names?.es||"",lang:featured.lang,egypt};
  const [res,signs]=await Promise.all([fetch("/search/topic",{method:"POST",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},signal:AbortSignal.timeout(9000),body:JSON.stringify(body)}),egypt?import("/search/hiero.mjs?v=1"):{}]);
  const sheet=res.ok?(await res.json()).sheet:null;return sheet&&{sheet,lay:signs.lay};
 })().catch(()=>null)};
 royal.job.then(d=>{if(d&&ticket===epoch&&card.isConnected&&!card.classList.contains("royal"))paintRoyal(featured,card,d)});
}
function glyphs(m){
 const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox",`0 -30 ${m.w} ${m.h+60}`);svg.setAttribute("class","glyphs");svg.setAttribute("aria-hidden","true");svg.style.aspectRatio=m.w+"/"+(m.h+60);
 for(const g of m.signs){const t=document.createElementNS(ns,"text");t.setAttribute("x",g.x);t.setAttribute("y",g.y);t.setAttribute("font-size",g.s);t.textContent=g.char;svg.append(t)}return svg;
}
function paintRoyal(featured,card,{sheet,lay}){
 const es=featured.lang==="es",say=(a,b)=>es?b:a,body=card.lastElementChild,image=card.querySelector(":scope>img"),side=el("aside");card.classList.add("royal");card.lang=es?"es":"en";
 side.append(el("h3",featured.title.replace(/\s*\([^)]*\)$/,"")));const kind=sheet.title||featured.description;if(kind)side.append(el("p",kind.charAt(0).toUpperCase()+kind.slice(1)));if(image)side.append(image);if(image&&sheet.caption)side.append(el("small",sheet.caption));
 if(sheet.rows.length){const list=el("dl");for(const [k,v] of sheet.rows)list.append(el("dt",k),el("dd",v));side.append(list)}
 const text=[...body.querySelectorAll(":scope>p")].find(p=>p.textContent.endsWith("…"));if(text)text.textContent=featured.content.length>=1090?featured.content.replace(/[^.]*$/,"")||featured.content:featured.content;
 if(side.childElementCount>2||image)card.append(side);
 const rest=el("div");rest.className="article";card.append(rest);const n=sheet.names;
 if(n)titulary(n,sheet,lay,say,es,rest);
 if(sheet.sections?.length){const all=el("section");all.className="article-sections";for(const [i,x] of sheet.sections.entries()){const d=el("details"),q=el("summary",x.title);d.open=i<2;d.append(q,el("p",x.text));all.append(d)}
  const note=el("small",say("Text from Wikipedia, CC BY-SA. ","Texto de Wikipedia, CC BY-SA. "));note.append(link(featured.url,say("Read the full article ↗","Leer el artículo completo ↗")));all.append(note);rest.append(all)}
}
function titulary(n,sheet,lay,say,es,rest){
 const box=el("section");box.className="titulary";box.append(el("h3",n.royal?say("The five royal names","Los cinco nombres reales"):say("Name in hieroglyphs","Nombre en jeroglíficos")));
 for(const x of n.list){const row=el("div"),forms=el("div");row.className="royal-name";row.append(el("b",say(...ROYAL[x.key])),forms);
  if(!x.forms.length)forms.append(el("p",say("Not recorded in the source","Sin registro en la fuente")));
  for(const f of x.forms){const one=el("div"),m=f.signs&&lay(f.signs);if(m){const frame=el("div");frame.className="frame"+(["prenomen","nomen"].includes(x.key)?" cartouche":x.key==="horus"?" serekh":"");frame.append(glyphs(m));one.append(frame)}
   for(const line of f.text){const p=el("p",line.t);if(line.i)p.className="translit";one.append(p)}forms.append(one)}
  box.append(row)}
 const note=el("small",(n.royal?"":say("Only kings bore the five names. ","Los cinco nombres eran exclusivos de los reyes. "))+(es?"Transliteraciones y traducciones, en inglés, tal como las cita Wikipedia":"Transliterations and translations as cited by Wikipedia")+(n.refs.length?": "+n.refs.join("; "):"")+". ");
 if(sheet.source)note.append(link("https://en.wikipedia.org/wiki/"+encodeURIComponent(sheet.source.replace(/ /g,"_")),say("Source ↗","Fuente ↗")));box.append(note);rest.append(box);
}
// Pregunta directa: el servidor la entiende aunque tenga errores, lee el artículo entero y responde con citas.
let asking=null,talked=[];
const ASK=/^(?:hola|buenas|buen dia|gracias|explic\w+|ayud\w+|calcul\w+|resolv\w+|deduc\w+|razon\w+|tengo|si |necesito saber|quiero saber|aconsej\w+|recomend\w+|escrib\w+|redact\w+|resum\w+|traduc\w+|deberia|puedo|conviene|hi\b|hello|thanks|explain|help me|calculate|solve|if |i have|should i|can i|advise|recommend|write|summari[sz]e|translate|tell me)/;
// «Haceme un PowerPoint sobre…», «dibujá una casa», «write a letter in Word».
const VERB=/\b(?:hac(?:e|er|eme|ela)|haz(?:me)?|crea\w*|gener\w+|elabor\w+|arma\w*|prepar\w+|diseñ\w+|disen\w+|dibuj\w+|escrib\w+|redact\w+|quiero|necesito|dame|make|create|generate|draw|design|write|draft|prepare|build|give me|i need|i want)\b/;
function wantsFile(q){
 const t=fold(q);if(!VERB.test(t)||/\b(?:convert\w*|pasar|comprimir|unir|dividir|merge|compress|split|download|descargar|dwg|dxf)\b/.test(t))return null;
 if(/\b(?:power ?points?|pptx?|(?<!cartas? de )presentacion(?:es)?|diapositivas?|slides?|presentation)\b/.test(t))return "pptx";if(/\b(?:word|docx?)\b/.test(t))return "docx";if(/\bpdf\b/.test(t))return "pdf";
 if(/\b(?:imagen(?:es)?|ilustracion|dibujo|pintura|acuarela|afiche|image|picture|illustration|drawing|painting|poster)\b/.test(t)||/^(?:dibuja\w*|draw)\b/.test(t))return "image";
 return /\b(?:informe|documento|carta|ensayo|monografia|report|document|letter|essay)\b/.test(t)?"docx":null;
}
const FILES=[["docx","Word"],["pptx","PowerPoint"],["pdf","PDF"]];
function save(blob,name){const u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),4000)}
async function makeFile(q,kind){
 startRun();submitted=q;const ticket=epoch,es=/[¿ñáéíóú]/i.test(q)||/\b(?:un|una|de|sobre|para|con|el|la)\b/.test(fold(q)),say=(a,b)=>lang==="es"?b:a,box=$("overview"),wait=el("p",kind==="image"?say("Drawing it…","Dibujando…"):say("Writing it…","Escribiendo…")),ctrl=new AbortController();run=ctrl;wait.className="overview-wait";box.replaceChildren(wait);let d=null,code=0;
 try{const res=await fetch("/search/make",{method:"POST",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},signal:AbortSignal.any?.([ctrl.signal,AbortSignal.timeout(60000)])||ctrl.signal,body:JSON.stringify({q,lang:es?"es":"en",what:kind==="image"?"image":"document",past:talked})});code=res.status;if(res.ok)d=await res.json()}catch{}
 if(ticket!==epoch)return;run=null;$("cancel").hidden=true;$("status").textContent="";
 if(!d||d.refused)return box.replaceChildren(el("p",d?.refused?say("That picture can’t be made here. Try describing a scene without real people, brands or known characters.","Esa imagen no se puede hacer acá. Probá describiendo una escena sin personas reales, marcas ni personajes conocidos."):code===429?say("Today’s free limit was reached. Try again tomorrow.","Se alcanzó el límite gratuito de hoy. Probá de nuevo mañana."):say("It couldn’t be made. Try again or describe it in more detail.","No se pudo hacer. Probá de nuevo o describilo con más detalle.")));
 const row=el("div");row.className="make-actions";
 if(kind==="image"){
  const bytes=Uint8Array.from(atob(d.image),c=>c.charCodeAt(0)),blob=new Blob([bytes],{type:bytes[0]===0x89?"image/png":"image/jpeg"}),bmp=await createImageBitmap(blob),c=el("canvas");if(ticket!==epoch)return;c.width=bmp.width;c.height=bmp.height;c.className="made-image";c.setAttribute("role","img");c.setAttribute("aria-label",q);c.getContext("2d").drawImage(bmp,0,0);
  const b=el("button",say("Download image","Descargar imagen"));b.type="button";b.onclick=()=>save(blob,"Blackline."+(bytes[0]===0x89?"png":"jpg"));row.append(b);box.replaceChildren(c,row,el("small",say("Image made by AI.","Imagen hecha con IA.")));return;
 }
 const page=el("article");page.className="made-page";page.lang=es?"es":"en";page.append(el("h2",d.title));if(d.subtitle)page.append(el("p",d.subtitle));for(const s of d.sections){if(s.heading)page.append(el("h3",s.heading));for(const t of s.text)page.append(el("p",t));if(s.points.length){const u=el("ul");for(const t of s.points)u.append(el("li",t));page.append(u)}}
 if(d.source){const p=el("p",es?"Fuente: ":"Source: ");p.append(link(d.source.url,"Wikipedia, "+d.source.title));page.append(p)}
 const note=el("small",d.source?say("Written by AI from the source above. Read it before you use it.","Escrito por IA a partir de la fuente indicada. Leelo antes de usarlo."):say("Written by AI. Complete what is between brackets and read it before you use it.","Escrito por IA. Completá lo que está entre corchetes y leelo antes de usarlo."));
 for(const [k,name] of [...FILES].sort((a,b)=>(b[0]===kind)-(a[0]===kind))){const b=el("button",say("Download ","Descargar ")+name);b.type="button";if(k===kind)b.className="first";b.onclick=async()=>{b.disabled=true;try{const m=await import("/search/make.mjs?v=2");save(await m.build(k,d,es),m.fileName(d.title,k))}catch{note.textContent=say("The file couldn’t be built. Try another format.","No se pudo armar el archivo. Probá con otro formato.")}b.disabled=false};row.append(b)}
 box.replaceChildren(row,page,note);
}
const wantsAnswer=q=>!!analysis?.question||!cadHits.length&&q.trim().split(/\s+/).length>4&&VERB.test(fold(q))||ASK.test(fold(q).replace(/^[^\p{L}\d]+/u,""));
async function askDirect(q,language,ticket,signal){
 const box=$("overview"),wait=el("p",tr("Reading the sources…","Leyendo las fuentes…"));wait.className="overview-wait";box.replaceChildren(el("h2",tr("Answer","Respuesta")),wait);let d=null;
 try{const res=await fetch("/search/answer",{method:"POST",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},signal,body:JSON.stringify({q,lang:language,past:talked})});if(res.ok)d=await res.json()}catch{}
 if(ticket!==epoch)return null;box.replaceChildren();const src=(d?.sources||[]).filter(x=>/^https:\/\/(?:es|en)\.wikipedia\.org\//.test(x.url));if(!d?.parts?.length||src.length!==d.sources.length)return d;
 paintAnswer(box,el("h2",tr("Answer","Respuesta")),d.parts,src);firstAnswerMs??=performance.now()-asking.at;d.done=true;if(!src.length&&d.kind==="think"&&!d.sums?.length)d.ungrounded=true;talked=[...talked,{q:String(d.query||q).slice(0,300),a:d.parts.flat().map(x=>x.text).join(" ").slice(0,900)}].slice(-3);if(d.sums?.length){const c=el("p",d.sums.join("  ·  "));c.className="answer-sums";box.querySelector("p").after(c)}if(report)showCounts();return d;
}
// Las citas llevan el mismo número que el resultado en la lista de abajo cuando todas sus fuentes están en la lista.
let shownUrls=[];
function paintAnswer(box,h,parts,src){
 box.replaceChildren(h);const used=new Set(),cited=[...new Set(parts.flat().flatMap(s=>s.ids))].filter(n=>src[n-1]),same=cited.length&&cited.every(n=>shownUrls.includes(src[n-1].url)),label=n=>same?shownUrls.indexOf(src[n-1].url)+1:n;
 for(const line of parts){const p=el("p");for(const s of line){p.append(String(s.text)+" ");for(const n of s.ids){const x=src[n-1];if(!x)continue;used.add(n);const a=link(x.url,String(label(n)));a.className="cite";a.title=x.title;p.append(a," ")}}box.append(p)}
 const list=el("div");list.className="overview-sources";for(const n of [...used].sort((a,b)=>label(a)-label(b))){const x=src[n-1],a=link(x.url,"");a.append(el("small",label(n)+" · "+new URL(x.url).hostname.replace(/^www\./,"")),el("b",x.title));list.append(a)}
 if(!used.size)return void box.append(el("small",tr("Answered by AI without consulting sources. Check anything important. You can keep asking.","Respondido por IA sin consultar fuentes. Verificá lo importante. Podés seguir preguntando.")));
 box.append(list,el("small",tr("Written by AI from these sources. It can be wrong: open them to check.","Escrito por IA a partir de estas fuentes. Puede equivocarse: abrilas para comprobar.")));
}
// Extracto como en un buscador: unas dos líneas alrededor de lo buscado, cortadas en palabra entera, con lo buscado en negrita.
const SMALLW=new Set("the and for with from that this what who how when where which are was were del las los una uno con por para que como sobre entre desde quien cual cuando donde esta este son fue les des une pour dans qui est".split(" "));
function excerptOf(text,q,max=300,title=""){
 // Fuera el índice alfabético, los botones de tienda y los menús que algunos sitios dejan en su descripción.
 const t=String(text||"").replace(/(?:\b\p{Lu}\s){6,}\p{Lu}?\b/gu," ").replace(/\b(?:añadir al carrito|agregar al carrito|add to cart|comprar ahora|buy now|ordenar por (?:precio|popularidad)[^.…]{0,40}|sort by (?:price|popularity)[^.…]{0,40}|leer más|read more|ver más|see more)\b/giu," ").replace(/\s+/g," ").replace(/^[\s…:.,;|·-]+/,"").trim(),f=fold(t),keys=[...new Set((fold(q).match(/[\p{L}\p{N}]{3,}/gu)||[]).filter(w=>!SMALLW.has(w)))];
 let a=0,b=t.length;
 if(t.length>max){
  const hits=keys.map(k=>f.indexOf(k)).filter(i=>i>=0),at=hits.length?Math.min(...hits):0;
  if(at>=max*.45){const dot=t.lastIndexOf(". ",at-1);a=dot>=0&&at-dot<max*.45?dot+2:Math.max(0,t.indexOf(" ",at-Math.round(max*.35))+1)}
  b=Math.min(t.length,a+max);if(b<t.length){const cut=t.lastIndexOf(" ",b);if(cut>a+max*.6)b=cut}
 }
 if(!t||title&&(fold(t)===fold(title)||fold(title).includes(fold(t))))return null;
 const p=el("p");p.className="snippet";if(a>0)p.append("…");
 const part=t.slice(a,b),fp=f.length===t.length?f.slice(a,b):"";
 // Negrita sólo si el texto plegado conserva las posiciones (sin letras que cambien de largo al quitar acentos).
 const marks=[];if(fp)for(const k of keys){let i=-1;while((i=fp.indexOf(k,i+1))>=0){const s0=i;let e0=i+k.length;if(s0>0&&/[\p{L}\p{N}]/u.test(fp[s0-1]))continue;while(e0<fp.length&&e0-s0<k.length+3&&/[\p{L}]/u.test(fp[e0]))e0++;if(e0<fp.length&&/[\p{L}]/u.test(fp[e0]))continue;marks.push([s0,e0])}}
 marks.sort((x,y)=>x[0]-y[0]);let pos=0;
 for(const [s0,e0] of marks){if(s0<pos)continue;if(s0>pos)p.append(part.slice(pos,s0));p.append(el("b",part.slice(s0,e0)));pos=e0}
 p.append(part.slice(pos));if(b<t.length)p.append("…");
 return p;
}
function render(research){
 lastResearch=research;
 const results=$("results"),summary=$("research");
 results.replaceChildren();summary.replaceChildren();
 const topicRow=rows.find(r=>r.entity&&r.content),theme=topicRow||analysis?.question&&asking?.about&&rows.find(r=>r.source==="Wikipedia"&&r.content&&entityKey(r.title)===entityKey(asking.about)),near=theme&&(theme===topicRow?!analysis?.question:true)?aboutTopic(theme,analysis?.question?asking.about:submitted):null;
 let ordered=rows.map((r,i)=>({r,s:(r.entity?20:0)+(near&&!r.entity&&!r.local?Math.min(9,near(r))*.12-(r.source==="Wikipedia"?.55:0):0)+(weights.get(new URL(r.url).hostname)||0)*.05+(r.quality||0)*4-i/Math.max(1,rows.length)}))
  .sort((a,b)=>b.s-a.s).map(x=>x.r);
 // Con suficientes páginas que hablan del tema, las que sólo comparten el nombre no se muestran.
 if(near){const good=ordered.filter(r=>r.entity||r.local||near(r)>=2);if(good.length>=6)ordered=good}
 // Con seis fuentes serias o más, las copias, los ensayos vendidos, los sitios de frases y las fichas de tienda no ocupan lugar.
 {const serious=ordered.filter(r=>r.local||r.entity||(r.quality||0)>-.15);if(serious.length>=6)ordered=serious}
 const featured=topicRow;
 // La ficha del tema va primero; la biblioteca de planos, enseguida después, salvo que se haya pedido un plano.
 const main=$("catalogue").parentElement;if(main){const lib=cadQuery?.catalogue||!featured;main.insertBefore($("catalogue"),lib?$("localSummary"):$("next"))}
 renderRelated();
 refinements(ordered);
 if(featured&&!analysis?.question){
  const card=el("article");card.className="entity-result";
  if(featured.image){const img=el("img");img.src=via(featured.image);img.alt=featured.title;img.referrerPolicy="no-referrer";img.onerror=()=>img.remove();card.append(img)}
  const details=el("div"),text=featured.content.length>520?featured.content.slice(0,520).replace(/[\s,;:.]+\S*$/,"")+"…":featured.content,links=el("p");links.className="entity-links";
  details.append(el("h2",featured.title));if(featured.description)details.append(el("p",featured.description.charAt(0).toUpperCase()+featured.description.slice(1)));details.append(el("p",text));
  if(featured.site)links.append(link(featured.site,tr("Official site ↗","Sitio oficial ↗")));links.append(link(featured.url,"Wikipedia ↗"));details.append(links);card.append(details);summary.append(card);royalSheet(featured,card);
  if(featured.others?.length){const row=el("div");row.className="entity-others";row.append(el("small",tr("Others with this name","Otros con ese nombre")));for(const o of featured.others){const b=el("button");b.type="button";b.append(el("b",o.title));if(o.description)b.append(el("span",o.description));b.onclick=()=>submitText(o.title.replace(/\s*\(([^)]*)\)$/," $1"));row.append(b)}summary.append(row)}
 }else if(analysis?.question&&!asking?.done){
  const supported=item=>ordered.some(r=>r.kind==="web"&&r.url===item.url&&r.content.includes(item.text))&&reliableExcerpt(item,ordered);
  const extracts=answer.filter(supported);
  const parts=analysis?.question?meaning.passages(analysis,ordered).filter(supported):[];
  const multi=analysis?.intents.length>1||analysis?.compare;
  // Prefer evidence that explicitly answers the detected intent. A generic provider
  // snippet is a fallback only for single-part questions with no intent-matched passage.
  const selected=multi||parts.length||analysis?.intents.includes("quantity")?parts:extracts;
  if(selected.length){
   summary.append(el("h2",tr("Answer from sources","Respuesta con fuentes")));
   for(const item of selected){
     const i=ordered.findIndex(r=>r.url===item.url);
     const p=el("p",item.text+" ");
     if(multi&&item.covers)p.setAttribute("data-facet",item.covers.map(facet).join(" · "));
     p.append(link(item.url,"["+(i+1)+"] "+new URL(item.url).hostname.replace(/^www\./,"")));
     summary.append(p);
   }
   const missing=multi?analysis.intents.filter(k=>!parts.some(p=>p.covers.includes(k))):[];
   if(missing.length&&!report?.pending)summary.append(el("small",tr("No clear evidence for ","Falta evidencia sobre ")+missing.map(facet).join(", ")+". "));
   summary.append(el("small",tr("Selected excerpts. Open each source for context.","Fragmentos seleccionados. Abrí cada fuente para leer el contexto.")));
  }else if(analysis?.question&&!report?.pending&&ordered.some(r=>r.kind==="web")){
   summary.append(el("small",tr("No sufficiently supported direct answer. See the related sources below.","No encontramos una respuesta directa suficientemente respaldada. Consultá las fuentes relacionadas.")));
  }
 }
 const cards=document.createDocumentFragment();
 if(featured&&!analysis?.question)ordered=ordered.filter(r=>r!==featured);
 if(ordered.length&&cadHits.length){
   const h=el("h2",ordered.some(r=>!r.local)?tr("Sources and links","Fuentes y enlaces"):tr("More from Blackline","Más de Blackline"));
   cards.append(h);
 }
 shownUrls=ordered.map(r=>r.url);
 for(const [i,r] of ordered.entries()){
  const card=el("article");card.className="result";
  const name=new URL(r.url).hostname.replace(/^www\./,"");
  const info=el("small","["+(i+1)+"] "+name+(r.kind==="academic"?tr(" · catalog"," · catálogo"):""));
  card.append(info,link(r.url,r.title||name));
  if(r.content){const x=r.local?el("p",T(r.content)):excerptOf(r.content,submitted,300,r.title);if(x)card.append(x)}
  if($("learn").checked&&!r.local){const b=el("button",T("Fuente útil"));b.onclick=()=>learnResult(r,ordered,b);card.append(b)}
  cards.append(card);
 }
 results.append(cards);
}
$("cancel").onclick=()=>{
 if(!run)return;
 epoch++;run.abort();run=null;$("cancel").hidden=true;
 report={...report,ms:report?.ms||0,stopped:true,pending:false,unavailable:false};
 showCounts();
};
$("retry").onclick=()=>{if($("q").value.trim())$("form").requestSubmit();else $("q").focus()};
// Lo que se puede calcular se responde acá mismo, sin consultar la web.
let webAnyway="";
function showInstant(q,a){
 startRun();submitted=q;$("cancel").hidden=true;$("status").textContent=tr("Answered on this device","Resuelto en este equipo");
 const box=$("research"),v=el("p",a.value),row=el("div"),web=el("button",tr("Search the web too","Buscar también en la web"));v.className="instant-value";row.className="instant-actions";
 if(a.copy){const c=el("button",tr("Copy","Copiar"));c.type="button";c.onclick=()=>navigator.clipboard?.writeText(a.copy).then(()=>{c.textContent=tr("Copied","Copiado")}).catch(()=>{});row.append(c)}
 web.type="button";web.onclick=()=>{webAnyway=q;submitText(q)};row.append(web);const label=el("p",a.label);label.className="instant-label";box.append(label,v,row);showNext(q);
}
// Un solo paso siguiente dentro de Blackline, según lo que se buscó. Va después de la respuesta y se decide en este navegador.
const NEXT=[
 [/\b(?:convert|convertir|convertidor|pasar|unir|merge|comprimir|compress|dividir|split)\b.*\b(?:pdf|word|docx|xlsx?|excel|jpe?g|png|heic|dwg|dxf|svg|ifc|obj|stl)\b|\b(?:pdf|word|docx|xlsx?|excel|jpe?g|png|heic|dwg|dxf) (?:a|to|en|into) (?:pdf|word|docx|xlsx?|excel|jpe?g|png|dwg|dxf|svg)\b/,"/convert/?utm_source=blackline-search","Convert it now, free","Convertilo ahora, gratis","Blackline Convert does it in the browser: PDF, Word, Excel, images, DWG and DXF.","Blackline Convert lo hace en el navegador: PDF, Word, Excel, imágenes, DWG y DXF.","Open Convert","Abrir Convert"],
 [/\b(?:mkv|avi|wmv|flv|subtitulos?|subtitles?|srt)\b|\b(?:reproductor|player)\b.*\b(?:video|peliculas?|movies?|films?)\b/,"/os/app/video/?utm_source=blackline-search","Play it here","Reproducilo acá","Blackline Video opens over twenty formats and lines up the subtitles by itself.","Blackline Video abre más de veinte formatos y acomoda solo los subtítulos.","Open the player","Abrir el reproductor"],
 [/\b(?:sistema operativo|operating system|linux|chromebook)\b|\b(?:pc|compu|computadora|notebook|laptop|computer|mac|macbook)\b.*\b(?:viej[ao]s?|old|lent[ao]|slow|revivir|revive)\b|\b(?:viej[ao]s?|old|slow|revivir|revive)\b.*\b(?:pc|compu|computadora|notebook|laptop|computer|mac|macbook)\b/,"/os/?utm_source=blackline-search","A light system for that computer","Un sistema liviano para esa máquina","Blackline OS starts from a USB stick without touching the disk. Free.","Blackline OS arranca desde un pendrive sin tocar el disco. Gratis.","See Blackline OS","Ver Blackline OS"],
 [/\b(?:superficies?|metros cuadrados|square (?:meters?|metres?|feet)|floor area|computo|schedule of areas)\b/,"/os/?utm_source=blackline-search#pro","Turn the rooms into a report","Convertí los locales en un informe","Areas adds up every room and makes a PDF with your studio’s name.","Superficies suma cada local y arma un PDF con el nombre de tu estudio.","See Areas","Ver Superficies"],
 [/\b(?:casas?|houses?|homes?|viviendas?|departamentos?|apartments?|monoambientes?)\b.*(?:\bm2\b|m²|metros|dormitorio|bedroom|bano|bath|plano|plan|dise|design)|\b(?:dise\w+|design|plano|floor ?plans?|planta)\b.*\b(?:casas?|houses?|homes?|viviendas?|departamentos?|apartments?)\b/,q=>"/?mode=workspace&utm_source=blackline-search#arq="+encodeURIComponent(q),"Let ArqAssist design it","Que la diseñe ArqAssist","It draws three layouts for what you asked, with real walls, doors and fixtures. Choose one and keep editing.","Dibuja tres distribuciones para lo que pediste, con muros, puertas y artefactos reales. Elegís una y la seguís editando.","See three options","Ver tres opciones"],
 [/\b(?:casas?|houses?|viviendas?|departamentos?|apartments?|planos?|plantas? (?:de|arquitect)|floor ?plans?|dormitorios?|bedrooms?|cocinas?|kitchens?|banos?|bathrooms?|bim|ifc|revit|cad|dwg|dxf|arquitect\w*|architect\w*|villa|escaleras?|staircase|puertas?|doors?|ventanas?|windows?|muebles?|furniture)\b/,"/?mode=workspace&utm_source=blackline-search","Draw yours","Dibujá el tuyo","Open CAD2D3D in the browser, with plans and blocks ready to insert. BIM is free to try for 90 days.","Abrí CAD2D3D en el navegador, con plantas y bloques listos para insertar. El BIM se prueba gratis 90 días.","Start drawing","Empezar a dibujar"]];
// Search y Mind son sitios separados que se pasan el trabajo: la pregunta viaja con las fuentes que ya se encontraron y Mind arranca solo.
/* La pestaña que abrió Mind recuerda su charla: sólo esta pestaña, y sólo si llegó con la misma pregunta. */
{try{const k=JSON.parse(localStorage.getItem("blackline-search-from-mind")||"null"),h=/^#q=(.+)$/.exec(location.hash);localStorage.removeItem("blackline-search-from-mind");if(k&&h&&Date.now()-k.at<6e4&&typeof k.chat==="string"&&decodeURIComponent(h[1]).slice(0,300)===k.q)sessionStorage.setItem("blackline-mind-chat",k.chat)}catch{}}
function fromMind(){try{const c=sessionStorage.getItem("blackline-mind-chat");return c?{chat:c}:null}catch{return null}}
function toMind(q,withSources){try{localStorage.setItem("blackline-mind-from-search",JSON.stringify({q,at:Date.now(),chat:fromMind()?.chat||null,sources:withSources?rows.filter(r=>!r.local&&/^https?:/.test(r.url||"")&&r.content?.length>40).slice(0,8).map(r=>({title:String(r.title||"").slice(0,160),url:r.url,content:String(r.content).slice(0,1200)})):[]}))}catch{}return "/mind/?lang="+tr("en","es")+"#run="+encodeURIComponent(q)}
const MIND_DOES={blocks:["Mind draws that block","Mind dibuja ese bloque","A drawn piece, in DXF and DWG, added to your blocks.","Una pieza dibujada, en DXF y DWG, sumada a tus bloques."],cover:["Mind makes that cover","Mind hace esa carátula","Motif, colours and lettering, added to your gallery.","Motivo, colores y letra, sumada a tu galería."],works:["The works, in a table","Las obras, en una tabla","Mind lists them by year with photos, and passes them to Excel.","Mind las ordena por año con fotos, y las pasa a Excel."],plans:["Find the plan and convert it","Buscar la planta y convertirla","Mind looks for freely licensed plans and turns them into DXF or DWG.","Mind busca plantas de licencia libre y las pasa a DXF o DWG."],norms:["The standards, in Mind","Las normas, en Mind","Argentina, Europe and the United States: the code that governs, the value of the cited edition and the official source.","Argentina, Europa y Estados Unidos: la norma que rige, el valor de la edición citada y la fuente oficial."],lot:["Mind places it on the lot","Mind la arma en el lote","A library plan that fits, with garage, car, garden and lot dimensions, ready for Axo.","Una planta de la biblioteca que entra, con cochera, auto, patio y cotas del lote, lista para Axo."],design:["Design it in Mind","Diseñala en Mind","First the editable list of rooms; then the plan in DWG, DXF or JPG.","Primero la lista de ambientes, editable; después la planta en DWG, DXF o JPG."]};
async function showNext(q){const n=NEXT.find(x=>x[0].test(fold(q))),box=$("next");box.replaceChildren();const ask=el("a",fromMind()?tr("Back to the conversation in Mind →","Volver a la charla en Mind →"):tr("Continue this in Mind →","Seguir esto en Mind →"));ask.className="ask-mind";ask.href="/mind/?lang="+(tr("en","es"))+"#run="+encodeURIComponent(q);ask.onclick=()=>{ask.href=toMind(q,true)};if(!n)box.append(ask);else{const t=(i)=>tr(n[i],n[i+1]),d=el("div");d.append(el("small",tr("From Blackline","De Blackline")),el("b",t(2)),el("span",t(4)));const a=el("a",t(6)+" →");a.href=typeof n[1]==="function"?n[1](q):n[1];box.append(d,a,ask)}
 // Si lo que se escribió es un trabajo que Mind sabe hacer, se ofrece eso primero.
 try{const w=(await import("/mind/explorar.mjs?v=24")).asks(q),c=w&&MIND_DOES[w.do];if(!c||fold($("q").value).trim()!==fold(q).trim())return;const d=el("div");d.append(el("small","Blackline Mind"),el("b",tr(c[0],c[1])),el("span",tr(c[2],c[3])));const a=el("a",tr("Do it in Mind","Hacerlo en Mind")+" →");a.href="/mind/?lang="+tr("en","es")+"#run="+encodeURIComponent(q);a.onclick=()=>{a.href=toMind(q,false)};box.replaceChildren(d,a)}catch(e){console.warn("MIND",e)}}
// Resumen con IA sobre los resultados ya visibles. Si no alcanza o no hay cupo, quedan los extractos citados.
// Con «ground», la respuesta ya escrita sin fuentes queda a la vista y sólo se reemplaza si los enlaces encontrados la respaldan con citas.
async function showOverview(q,ticket,signal,ground=false){
 const src=rows.filter(r=>!r.local&&(r.kind==="web"||!r.kind)&&r.content?.length>60).slice(0,5),box=$("overview");if(src.length<2)return;
 const h=el("h2",ground?tr("Answer","Respuesta"):tr("AI overview","Resumen con IA")),wait=el("p",tr("Reading the sources…","Leyendo las fuentes…"));wait.className="overview-wait";
 if(ground){const note=box.querySelector(":scope>small:last-child");if(note)note.textContent=tr("Checking it against the sources found…","Contrastándola con las fuentes encontradas…")}else box.replaceChildren(h,wait);
 let parts=[];
 try{const res=await fetch("/search/overview",{method:"POST",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},signal,body:JSON.stringify({q,lang,...(ground?{purpose:"mind-web"}:{}),sources:src.map(({title,content})=>({title,content:content.slice(0,900)}))})});if(res.ok)parts=(await res.json()).parts||[]}catch{}
 if(ticket!==epoch)return;
 if(!parts.length){if(!ground)return box.replaceChildren();const note=box.querySelector(":scope>small:last-child");if(note)note.textContent=tr("Answered by AI: the sources found do not confirm it. Check anything important. You can keep asking.","Respondido por IA: las fuentes encontradas no la confirman. Verificá lo importante. Podés seguir preguntando.");return}
 paintAnswer(box,h,parts,src);
 $("research").querySelector(":scope>small:only-child")?.remove();
}
$("form").addEventListener("submit",async e=>{
 e.preventDefault();
 const q=continueTopic($("q").value.trim());if(!q&&!reference){clearResults();$("q").focus();return}
 const file=!reference&&["all","web"].includes(scope)&&!$("localOnly").checked&&!$("quantumMode").checked&&wantsFile(q);if(file)return makeFile(q,file);
 if(!reference&&["all","web"].includes(scope)&&q!==webAnyway){const quick=window.BlacklineInstant?.answer(q,lang);if(quick)return showInstant(q,quick)}
 webAnyway="";
 const started=performance.now(),next=meaning?.analyze(q);
 // Reuse only the visible sources for an explicit same-topic follow-up.
 // No extra history. New evidence replaces older excerpts from the same URL.
 const same=next?.question&&analysis&&!next.constraints.active&&!analysis.constraints.active&&
   entityKey(next.subject)===entityKey(analysis.subject)&&["web","all"].includes(scope)&&
   !$("localOnly").checked&&!$("quantumMode").checked&&!reference;
 const previous=same?rows.filter(r=>r.kind==="web"&&!r.local).map(({url,title,content,kind,source})=>({url,title,content,kind,source})):[];
 const prior=previous.length&&meaning.passages(next,previous).length?previous:[];
 startRun();
 imageEpoch++;submitted=q;$("q").value=q;analysis=next;
 const ticket=epoch;
 const ctrl=new AbortController();run=ctrl;
 const timer=setTimeout(()=>ctrl.abort(),6800);
 const quantum=$("quantumMode").checked;
 const local=quantum||reference||scope!=="all"?[]:localSearch(q).map(r=>({...r,local:true}));
 let direct=[],remote=[],serverOK=false,directOK=false;
 const paint=(pending=false)=>{
   if(ticket!==epoch)return;
   const featured=direct.filter(r=>r.entity);
   rows=mergeResults(local,featured,remote,direct,prior);
   report={scope:rows.some(r=>!r.local&&(r.kind==="web"||!r.kind))?"web":remote.some(r=>r.kind==="academic")?"academic":"own-index",
     ms:performance.now()-started,pending,unavailable:!pending&&!serverOK&&!quantum};
   render(answer.length>0||featured.length>0);
   if($("research").querySelector("p"))firstAnswerMs??=performance.now()-started;
   showCounts();
 };
 try{
  const pureWebQuestion=analysis?.intents.some(k=>["person","date","place","capital","compare"].includes(k))&&
    scope==="all"&&!reference&&!$("localOnly").checked;
  if(!quantum&&scope!=="web"&&!pureWebQuestion&&(!analysis?.constraints.active||localScope()||reference)){
   try{cadLookup(q);renderCatalogue()}catch{cadHits=[];$("catalogue").hidden=true}
  }
  showCorrection(q);
  if($("localOnly").checked){
   serverOK=true;paint();
   if(!catalogue)$("status").textContent=tr("CAD catalogue unavailable. Reload the page.","Catálogo CAD no disponible. Volvé a cargar la página.");
   return;
  }
  if(reference||!quantum&&localScope()){
   serverOK=true;paint();
   if(!catalogue)$("status").textContent=tr("CAD catalogue unavailable. Reload the page.","Catálogo CAD no disponible. Volvé a cargar la página.");
   return;
  }
  if(!quantum&&analysis&&(scope==="images"||scope==="all"&&analysis?.images&&!analysis.constraints.active)){
   paint(true);
   try{
     const hits=await window.BlacklineImages.search(analysis,ctrl.signal);
     if(ticket!==epoch)return;
     if(ctrl.signal.aborted)throw Error("timeout");
     photos=hits;serverOK=true;renderPhotos();
   }catch{if(ticket!==epoch)return}
   paint();return;
  }
  const drawingSearch=(analysis?.constraints.sites.length&&!analysis.constraints.sites.some(s=>s.endsWith("wikipedia.org")))||analysis?.constraints.formats.length||(cadQuery?.catalogue&&cadHits.length>0)||cadHits[0]?.type==="commands";
  const language=/\b(?:what|where|which|who|how|when|why)\b/i.test(q)?"en":/[¿ñ]|\b(planta|casa|quien|como|donde|que|cuando|del|las|los|con|arquitectura|bloques|comando)\b/.test(fold(q))?"es":lang;
  // Las preguntas se responden en paralelo con la búsqueda, sin esperar a que lleguen los enlaces.
  if(!quantum&&analysis&&wantsAnswer(q)&&["all","web"].includes(scope)&&!analysis.constraints.active&&!drawingSearch){asking={at:started};asking.job=askDirect(q,language,ticket,AbortSignal.timeout(20000))}
  paint(true);
  const webJob=(async()=>{
   const res=await fetch(endpoint(),{method:"POST",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",
    headers:{"Content-Type":"application/json"},signal:ctrl.signal,
    body:JSON.stringify({q,lang:language,category:"general",research:true,learn:$("learn").checked,...($("learn").checked?{weights:modelWeights}:{})})});
   if(!res.ok)throw Error("unavailable");
   const data=await res.json();if(ticket!==epoch||ctrl.signal.aborted)return;
   if(!Array.isArray(data.results))throw Error("format");
   activeAgent=data.agent;
   remote=data.results.slice(0,60).flatMap(r=>{
    const u=clean(r?.url);
    return u?[{url:u.href,title:String(r.title||"").slice(0,300),content:String(r.content||"").slice(0,1200),source:String(r.source||"").slice(0,60),kind:r.kind,quality:Math.max(-.5,Math.min(.5,+r.quality||0)),
      ...($("learn").checked&&validVector(r.features)?{features:r.features}:{})}]:[];
   });
   answer=(Array.isArray(data.answer)?data.answer:[]).flatMap(a=>{const u=clean(a?.url);return u&&typeof a.text==="string"&&remote.some(r=>r.url===u.href&&r.content.includes(a.text))?[{url:u.href,text:a.text}]:[]}).slice(0,3);
   serverOK=true;paint(true);
  })();
  const wikiJob=quantum?Promise.resolve():encyclopediaSearch(q,language,ctrl.signal,drawingSearch).then(results=>{
   if(ticket!==epoch||ctrl.signal.aborted)return;
   directOK=true;if(!drawingSearch)void besidePhotos(q,results.find(r=>r.entity)||(analysis?.question?results[0]:null),ticket,AbortSignal.timeout(9000));
   direct=mergeResults(results.filter(r=>!analysis||meaning.accepts(analysis.constraints,r)),direct);paint(true);
  });
  await Promise.allSettled([webJob,wikiJob]);
  if(ticket!==epoch)return;
  // Un nombre suelto trae homónimos. Con el tema resuelto, se busca una vez más por su nombre completo y su descripción.
  const theme=!quantum&&!analysis?.question&&!analysis?.constraints.active&&direct.find(r=>r.entity);
  if(theme&&!ctrl.signal.aborted){
   const near=aboutTopic(theme,q);
   if(remote.filter(r=>near(r)>=2).length<6)try{
    const name=theme.title.replace(/\s*\([^)]*\)$/,""),full=(name+" "+theme.description.replace(/\([^)]*\)/g,"")).replace(/\s+/g," ").trim().slice(0,110);
    const res=await fetch(endpoint(),{method:"POST",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},signal:ctrl.signal,body:JSON.stringify({q:full,lang:theme.lang||language,category:"general",research:true})});
    if(res.ok){const data=await res.json();if(ticket!==epoch)return;remote=mergeResults((data.results||[]).slice(0,30).flatMap(r=>{const u=clean(r?.url);return u?[{url:u.href,title:String(r.title||"").slice(0,300),content:String(r.content||"").slice(0,1200),source:String(r.source||"").slice(0,60),kind:r.kind,quality:Math.max(-.5,Math.min(.5,+r.quality||0))}]:[]}),remote)}
   }catch{}
   if(ticket!==epoch)return;
  }
  $("cancel").hidden=true;
  if(quantum&&!serverOK)throw Error("protected");
  paint();if(!quantum)showNext(q);
  const told=asking?.job?await asking.job:null;if(ticket!==epoch)return;
  if(told?.done){asking.done=true;asking.about=typeof told.subject==="string"?told.subject:"";paint()}
  // Con pocos enlaces, se busca otra vez con la pregunta ya corregida.
  if(typeof told?.query==="string"&&remote.length<4&&fold(told.query)!==fold(q))try{
   const res=await fetch(endpoint(),{method:"POST",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},signal:AbortSignal.timeout(6000),body:JSON.stringify({q:told.query,lang:language,category:"general",research:true})});
   if(res.ok){const data=await res.json();if(ticket!==epoch)return;remote=mergeResults((data.results||[]).slice(0,30).flatMap(r=>{const u=clean(r?.url);return u?[{url:u.href,title:String(r.title||"").slice(0,300),content:String(r.content||"").slice(0,1200),source:String(r.source||"").slice(0,60),kind:r.kind,quality:Math.max(-.5,Math.min(.5,+r.quality||0))}]:[]}),remote);serverOK=true;paint()}
  }catch{}
  if(ticket!==epoch)return;
  // Si los enlaces no hablan de todo lo que se preguntó, reformula y busca de nuevo; entra sólo lo que mejora.
  if(!quantum&&window.BlacklineBucle&&!analysis?.constraints.active&&!drawingSearch&&["all","web"].includes(scope)&&q.trim().split(/\s+/).length>1&&!ctrl.signal.aborted)try{
   const B=window.BlacklineBucle,parse=data=>(data.results||[]).slice(0,30).flatMap(r=>{const u=clean(r?.url);return u?[{url:u.href,title:String(r.title||"").slice(0,300),content:String(r.content||"").slice(0,1200),source:String(r.source||"").slice(0,60),kind:r.kind,quality:Math.max(-.5,Math.min(.5,+r.quality||0))}]:[]});
   await B.mejorar({q,rows:remote,vigente:()=>ticket===epoch&&!ctrl.signal.aborted,unir:(a,b)=>mergeResults(a,b),
    buscar:async x=>{const res=await fetch(endpoint(),{method:"POST",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},signal:AbortSignal.any?.([ctrl.signal,AbortSignal.timeout(6000)])||ctrl.signal,body:JSON.stringify({q:x,lang:language,category:"general",research:true})});return res.ok?parse(await res.json()):[]},
    alMejorar:r=>{remote=r;serverOK=true;paint()}});
  }catch{}
  if(ticket!==epoch)return;
  if(!quantum&&!$("localOnly").checked&&["all","web"].includes(scope)&&(analysis?.question||!theme&&q.trim().split(/\s+/).length>1)&&!analysis?.constraints.active&&!drawingSearch&&(!told?.done||told.ungrounded))showOverview(q,ticket,AbortSignal.timeout(20000),!!told?.ungrounded);
  if(!quantum&&!analysis?.constraints.active&&!drawingSearch&&directOK&&!ctrl.signal.aborted&&rows.some(r=>!r.local)&&simpleSubject(q)){
   const featured=rows.find(r=>r.entity);
   try{
     const items=await relatedSearch(q,featured,ctrl.signal);
     if(items.length&&ticket===epoch&&!ctrl.signal.aborted){relatedItems=items;renderRelated()}
   }catch{}
  }
 }catch{
  if(ticket!==epoch)return;
  if(quantum){report=null;$("status").textContent=T("Conexión Quantum no disponible o no verificada. No se envió la consulta por el modo estándar.");return}
  $("status").textContent=ctrl.signal.aborted?T("La búsqueda demoró demasiado. Intentá nuevamente."):T("No se pudo completar la búsqueda. Intentá nuevamente.");
  $("retry").hidden=false;
 }finally{
   clearTimeout(timer);
   if(ticket===epoch){run=null;$("cancel").hidden=true}
 }
});
function showQuantum(show){$("quantum").hidden=!show;$("premium").setAttribute("aria-expanded",String(show));if(show){$("quantum").scrollIntoView({block:"nearest"});$("closeQuantum").focus()}else $("premium").focus()}
$("premium").onclick=()=>showQuantum($("quantum").hidden);$("closeQuantum").onclick=()=>showQuantum(false);



const localized=[...document.querySelectorAll("[data-es],[data-es-aria],[data-es-placeholder],[data-es-title]")].map(node=>({node,text:node.hasAttribute("data-es")?node.textContent:null,aria:node.getAttribute("aria-label"),placeholder:node.getAttribute("placeholder"),title:node.getAttribute("title")}));
function setLanguage(next,updateLink=true){
 const old=lang;lang=next;document.documentElement.lang=lang;
 for(const x of localized){const n=x.node;if(x.text!==null)n.textContent=lang==="es"?n.dataset.es:x.text;
 for(const [key,attr] of [["aria","aria-label"],["placeholder","placeholder"],["title","title"]]){const v=n.dataset["es"+key[0].toUpperCase()+key.slice(1)];if(v!==undefined)n.setAttribute(attr,lang==="es"?v:x[key]);}}
 const target=$("langTarget");
 target.textContent=tr("Español","English");
 target.lang=tr("es","en");
 $("lang").setAttribute("aria-label",tr("Español · Switch to Spanish","English · Cambiar a inglés"));
 $("searchGuide").setAttribute("href",tr("/search/guide","/search/guia"));
 // Only the current link remembers the choice. Never put the search box in the address.
 if(updateLink){
  try{
   const url=new URL(location.href);
   if(lang==="es")url.searchParams.set("lang","es");
   else url.searchParams.delete("lang");
   history.replaceState(history.state,"",url);
  }catch{/* The interface still works when history access is restricted. */}
 }
 paintLook();updateScopes();window.BlacklineHome?.paint();if(cadHits.length)renderCatalogue();if(old!==lang)stopSummary();if(photos.length)renderPhotos();if(rows.length)render(lastResearch);if(report)showCounts();
 if($("correction").childElementCount)showCorrection($("q").value);
 let status=$("status").textContent;
 if(old!==lang){const entries=Object.entries(translations).map(([es,en])=>old==="es"?[es,en]:[en,es]).sort((a,b)=>b[0].length-a[0].length);const exact=entries.find(([a])=>status===a);if(exact)status=exact[1];else if(/^\d+ /.test(status)){for(const [a,b] of entries)if(status.includes(a))status=status.replace(a,b)}$("status").textContent=status;}
}
$("lang").onclick=()=>setLanguage(tr("es","en"));

const codeEditor=$("codeText"),codePanel=$("codePanel");
function clearCode(){codeEditor.value="";$("codeStatus").textContent="";}
function showCode(show){codePanel.hidden=!show;$("codeToggle").setAttribute("aria-expanded",String(show));document.body.classList.toggle("code-open",show);if(show)codeEditor.focus();else $("codeToggle").focus()}
$("codeToggle").onclick=()=>showCode(codePanel.hidden);
$("codeClose").onclick=()=>showCode(false);
$("codeCopy").onclick=async()=>{try{await navigator.clipboard.writeText(codeEditor.value);$("codeStatus").textContent=lang==="es"?"Copiado":"Copied"}catch{$("codeStatus").textContent=lang==="es"?"Seleccioná el código y copialo manualmente.":"Select the code and copy it manually.";codeEditor.focus();codeEditor.select()}};
$("codeDownload").onclick=()=>{const ext=["py","js","html","css","sql","txt"][$("codeLanguage").selectedIndex]||"txt";const url=URL.createObjectURL(new Blob([codeEditor.value],{type:"text/plain;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="blackline-code."+ext;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
codeEditor.addEventListener("input",()=>$("codeStatus").textContent="");

// Optional input tools; images remain in browser memory.
let speech=null,imageEpoch=0;

$("mic").onclick=()=>{if(speech){speech.stop();return;}const R=window.SpeechRecognition||window.webkitSpeechRecognition;if(!R){$("inputStatus").textContent=tr("Voice recognition is unavailable in this browser.","Reconocimiento de voz no disponible en este navegador.");return;}if($("localOnly").checked){$("inputStatus").textContent=tr("Voice disabled in local-only mode: browser speech may use a remote service.","Voz desactivada en modo local: el navegador puede usar un servicio remoto.");return;}speech=new R();speech.lang=lang==="es"?"es-AR":"en-US";speech.onresult=e=>{$("q").value=e.results[0][0].transcript;};speech.onerror=()=>{$("inputStatus").textContent=tr("Microphone unavailable or permission denied.","Micrófono no disponible o permiso denegado.");};speech.onend=()=>{speech=null;$("mic").setAttribute("aria-pressed","false");};try{speech.start();$("mic").setAttribute("aria-pressed","true");}catch{speech=null;}};
function removeReference(){
 imageEpoch++;reference=null;photo=null;
 $("reference").hidden=true;$("referencePreview").replaceChildren();
 $("inputStatus").textContent="";updateScopes();
}
async function inspectImage(file){
 if(!file)return;
 removeReference();clearResults();
 const token=imageEpoch;
 $("inputStatus").textContent=tr("Comparing shapes…","Comparando formas…");
 try{
   const result=await window.BlacklineReference.inspect(file);
   if(token!==imageEpoch)return;
   reference=result;photo=file;$("lookPhoto").hidden=$("localOnly").checked;
   $("referencePreview").append(result.canvas);$("reference").hidden=false;
   $("inputStatus").textContent="";
   if(!["blocks","plans"].includes(scope))scope="images";
   $("q").value="";updateScopes();$("form").requestSubmit();
 }catch(error){
   if(token===imageEpoch)$("inputStatus").textContent=window.BlacklineReference.message(error,lang==="es");
 }
}
let photo=null;
// La foto sale del equipo sólo al tocar este botón, achicada y sin sus datos de cámara o ubicación.
$("lookPhoto").onclick=async()=>{
 if(!photo)return;const token=imageEpoch,b=$("lookPhoto"),say=t=>{$("inputStatus").textContent=t};b.disabled=true;say(tr("Looking at the photo…","Mirando la foto…"));
 try{
  const i=await createImageBitmap(photo),k=Math.min(1,896/Math.max(i.width,i.height)),c=document.createElement("canvas");c.width=Math.max(1,Math.round(i.width*k));c.height=Math.max(1,Math.round(i.height*k));const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(i,0,0,c.width,c.height);i.close();
  const res=await fetch("/search/look",{method:"POST",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},signal:AbortSignal.timeout(25000),body:JSON.stringify({lang,image:c.toDataURL("image/jpeg",.82)})});
  if(token!==imageEpoch)return;if(!res.ok)throw Error(res.status===429?"quota":"");const d=await res.json();if(token!==imageEpoch)return;
  removeReference();scope="all";updateScopes();submitText(d.query);say(d.what||"");
 }catch(e){if(token===imageEpoch)say(e.message==="quota"?tr("Today’s photo searches are used up. Describe it in words, or try tomorrow.","Se acabaron las búsquedas por foto de hoy. Describila con palabras o probá mañana."):tr("The photo could not be identified. Try a closer or clearer one.","No se pudo identificar la foto. Probá con una más cercana o nítida."))}
 finally{b.disabled=false}
};
$("findByPhoto").onclick=()=>$("imageFile").click();
$("removePhoto").onclick=()=>{removeReference();clearResults();$("q").focus()};
$("form").addEventListener("dragover",e=>{if(e.dataTransfer?.types.includes("Files"))e.preventDefault()});
$("form").addEventListener("drop",e=>{
 if(e.dataTransfer?.files?.length){e.preventDefault();inspectImage(e.dataTransfer.files[0])}
});
$("q").addEventListener("paste",e=>{
 const file=e.clipboardData?.files?.[0];if(file?.type.startsWith("image/")){e.preventDefault();inspectImage(file)}
});
$("attach").onclick=()=>$("imageFile").click();$("imageFile").onchange=e=>{inspectImage(e.target.files[0]);e.target.value="";};$("capture").onclick=()=>$("cameraFile").click();$("cameraFile").onchange=e=>{inspectImage(e.target.files[0]);e.target.value="";};
$("localOnly").addEventListener("change",()=>{speech?.abort();imageEpoch++;$("inputStatus").textContent="";});window.addEventListener("pagehide",()=>{speech?.abort();imageEpoch++;});

function syncPrivate(){const on=$("localOnly").checked;$("privateToggle").setAttribute("aria-pressed",String(on));$("privateNotice").hidden=!on;document.body.classList.toggle("private-search",on);updateScopes();$("learn").disabled=on;$("privacySettings").open=false;}
if($("privateToggle")){$("privateToggle").onclick=()=>{$("localOnly").checked=!$("localOnly").checked;$("localOnly").dispatchEvent(new Event("change"));syncPrivate();$("q").focus();};$("localOnly").addEventListener("change",syncPrivate);$("privacyOpen").onclick=()=>{const d=$("privacySettings");d.hidden=false;d.open=true;d.scrollIntoView({block:"nearest"});};syncPrivate();}

// Prepare the static CAD index off the first keystroke on supporting devices.
if(typeof window.requestIdleCallback==="function"){
 window.requestIdleCallback(()=>{
   if(window.BlacklineCadSearch&&window.BlacklineCadData)catalogue??=window.BlacklineCadSearch.create(window.BlacklineCadData);
 });
}
// A fresh visit always starts in English, even with an older saved preference.
setLanguage(new URLSearchParams(location.search).get("lang")==="es"?"es":"en",false);
$("q").addEventListener("keydown",e=>{
 if(e.key==="Escape"&&run){e.preventDefault();$("cancel").click()}
});
document.addEventListener("keydown",e=>{
 if(e.key==="/"&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)){
   e.preventDefault();$("q").focus();$("q").select();
 }
});

// Una pregunta que llega desde el CAD viene después del «#», que el navegador no envía al servidor.
// Una dirección con ?q= (la de los motores de búsqueda del navegador) se pasa al «#» y se borra de la barra antes de buscar, para que la pregunta no quede en el historial del servidor.
{const sp=new URLSearchParams(location.search),v=sp.get("q");if(v&&!location.hash){sp.delete("q");history.replaceState(null,"",location.pathname+(sp.toString()?"?"+sp:"")+"#q="+encodeURIComponent(v.slice(0,300)))}}
{const m=/^#q=(.+)$/.exec(location.hash);if(m){let q="";if(new URLSearchParams(location.search).get("scope")==="images"){scope="images";updateScopes()}try{q=decodeURIComponent(m[1]).slice(0,300)}catch{}history.replaceState(null,"",location.pathname+location.search);if(q){$("q").value=q;$("q").dispatchEvent(new Event("input",{bubbles:true}));addEventListener("load",()=>setTimeout(()=>$("form").requestSubmit(),50))}}}
