"use strict";
const $=id=>document.getElementById(id);let run=null,epoch=0,weights=new Map(),rows=[],learnRun=null,modelWeights=[.25,.45,.25,.05],activeAgent="none",lastResearch=false;
let lang="en";const translations={"¿Quisiste decir «":"Did you mean “","»?":"”?","Marcada en esta sesión":"Marked for this session","Preferencia aprendida en esta sesión · PyTorch":"Preference learned for this session · PyTorch","Preferencia local · IA no disponible":"Local preference · AI unavailable","Índice local · sin transmisión de consultas":"Local index · no query transmission","Modo estándar":"Standard mode","Modo Quantum solicitado · sin degradación automática":"Quantum mode requested · no automatic downgrade","Sin extracto disponible.":"No excerpt available.","Fuente útil":"Useful source","Investigación · extractos de fuentes":"Research · source excerpts","Fuente: ":"Source: ","Extractos automáticos, no una síntesis generativa ni verificación de hechos.":"Automatic excerpts, not a generative synthesis or fact-check.","Buscando…":"Searching…"," resultados · índice local":" results · local index","Sin coincidencias en el índice local.":"No matches in the local index."," resultados · ":" results · "," · modo Quantum":" · Quantum mode"," · ranking local":" · local ranking"," · IA Vitruvia":" · Vitruvia AI","No se encontraron resultados.":"No results found.","Conexión Quantum no disponible o no verificada. No se envió la consulta por el modo estándar.":"Quantum connection unavailable or unverified. Your query was not sent through standard search.","Índice local · fuentes web no disponibles":"Local index · web sources unavailable","La búsqueda demoró demasiado. Intentá nuevamente.":"Search timed out. Please try again.","No se pudo completar la búsqueda. Intentá nuevamente.":"Search could not be completed. Please try again.","Editor CAD 2D y arquitectura BIM":"2D CAD and architectural BIM editor","Biblioteca de bloques CAD 2D y 3D":"2D and 3D CAD block library","Biblioteca de plantas de arquitectura":"Architectural floor plan library","Conversor de archivos CAD y documentos":"CAD and document converter","Fotogrametría y reconstrucción 3D":"Photogrammetry and 3D reconstruction","Biblioteca digital de Vitruvio":"Vitruvius digital library"};const T=es=>lang==="es"?es:(translations[es]||es);
function el(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e}
function clean(raw){try{const u=new URL(raw);if(!["https:","http:"].includes(u.protocol)||u.username||u.password)return null;for(const k of [...u.searchParams.keys()])if(/^(utm_|fbclid$|gclid$|msclkid$|mc_cid$|mc_eid$|igshid$)/i.test(k))u.searchParams.delete(k);return u}catch{return null}}

// Adapted from Vitruvius Digital Library's lexical correction approach.
// Local vocabulary only, no network lookups or automatic resubmission.
const fold=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const vocabulary=["planta","plantas","planos","casa","cocina","baños","bloque","bloques","ventana","ventanas","puerta","puertas","corrediza","dormitorio","inodoro","mobiliario","comandos","recortar","escalera","escaleras","ArqAssist","hormigón","Panteón","Palladio","Einstein","arquitectos","architecture","window","kitchen","bedroom","Leonardo","Vinci","Vitruvio","Vitruvius","Alberti","Cesariano","Giocondo","Barbaro","Sulpizio","Perrault","Krohn","Rose","Cicerón","Lucrecio","Arquímedes","arquitectura","arquitectónico","fotogrametría","habitaciones","dormitorios","cocinas","conversor","criptografía","cuántica","inteligencia","artificial","seguridad","privacidad"];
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
 if(cadHits.length||$("quantumMode").checked)return;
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
const localIndex=[{title:"CAD2D3D BIM",url:"/",content:"Editor CAD 2D y arquitectura BIM",tags:"cad dibujo arquitectura editor cad2d3d"},{title:"Blackline Blocks",url:"/blocks/",content:"Biblioteca de bloques CAD 2D y 3D",tags:"bloques blocks dwg dxf mobiliario 2d 3d"},{title:"Blackline Plans",url:"/plans/",content:"Biblioteca de plantas de arquitectura",tags:"plantas planos arquitectura plans floor plan vivienda casa"},{title:"Blackline Convert",url:"/convert/",content:"Conversor de archivos CAD y documentos",tags:"conversor convertir convert converter pdf dxf dwg"},{title:"REALITY",url:"/reality/",content:"Fotogrametría y reconstrucción 3D",tags:"fotogrametria fotogrametría reality"},{title:"Vitruvius Digital Library",url:"https://vitruvius-digital-library.org/",content:"Biblioteca digital de Vitruvio",tags:"vitruvio vitruvius vitruvia biblioteca"}];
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

function setTheme(dark){document.documentElement.dataset.theme=dark?"dark":"light";document.body.style.removeProperty("background-color");$("color").value=dark?"#151515":"#ffffff"}
setTheme(true);
$("theme").onclick=()=>setTheme(document.documentElement.dataset.theme!=="dark");
$("paint").onclick=()=>{$("palette").hidden=!$("palette").hidden;$("paint").setAttribute("aria-expanded",String(!$("palette").hidden))};
$("color").oninput=()=>{const c=$("color").value;const v=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));setTheme(.299*v[0]+.587*v[1]+.114*v[2]<128);$("color").value=c;document.body.style.backgroundColor=c};
$("resetColor").onclick=()=>setTheme(document.documentElement.dataset.theme==="dark");
$("q").addEventListener("input",()=>$("correction").replaceChildren());
$("learn").onchange=()=>{if(!$("learn").checked){resetLearning();rows=rows.map(({features,...r})=>r)}if(rows.length)render(lastResearch)};
$("localOnly").onchange=()=>{erase();$("status").textContent=$("localOnly").checked?T("Índice local · sin transmisión de consultas"):T("Modo estándar");};
$("quantumMode").onchange=()=>{erase();$("status").textContent=$("quantumMode").checked?T("Modo Quantum solicitado · sin degradación automática"):T("Modo estándar");};
function erase(){
 window.VitruviaEntityResolver?.clearCache();clearCode();clearResults();resetLearning();
 $("form").reset();$("learn").checked=false;
 scope="all";updateScopes();
}
$("erase").onclick=()=>{erase();$("q").focus()};window.addEventListener("pagehide",erase);
// Entity-first retrieval follows Vitruvia's canonical title and redirect strategy.
function entityKey(s){return fold(s).replace(/[^\p{L}\p{N}]/gu,"")}
function simpleSubject(q){return q.trim().split(/\s+/).length<=5&&!/[?!]/.test(q)&&!/^(?:who|what|when|where|how|why|quien|que|cuando|donde|como|por que)\b/i.test(fold(q))&&!/\b(?:dwg|dxf|cad|3d|download|descargar|comprar|buy)\b/i.test(q)}
async function encyclopediaSearch(q,language,signal,skip=false){
 if(skip)return [];
 const locale=language==="es"?"es":"en",ctrl=new AbortController(),stop=()=>ctrl.abort(),timer=setTimeout(stop,4800);
 if(signal.aborted)stop();else signal.addEventListener("abort",stop,{once:true});
 const request=async(host,params)=>{
  const url=new URL("https://"+host+"/w/api.php");
  url.search=new URLSearchParams({...params,format:"json",formatversion:"2",origin:"*"});
  const res=await fetch(url,{signal:ctrl.signal,credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer"});
  if(!res.ok)throw Error("source unavailable");const data=await res.json();if(data.error)throw Error("source API error");return data;
 };
 const parse=(data,l,canonical=false)=>(Array.isArray(data.query?.pages)?data.query.pages:[]).sort((a,b)=>(a.index||0)-(b.index||0)).flatMap(x=>{
  const u=clean(x.fullurl),image=clean(x.thumbnail?.source);
  if(!u||u.hostname!==l+".wikipedia.org"||!x.title||x.missing||x.pageprops?.disambiguation!==undefined)return [];
  const text=String(x.extract||"").replace(/\s+/g," ").slice(0,1200);
  return [{url:u.href,title:String(x.title).slice(0,300),content:text,source:"Wikipedia",kind:"web",
   entity:canonical&&!!text,description:String(x.description||"").slice(0,180),
   image:image?.hostname==="upload.wikimedia.org"&&image.protocol==="https:"?image.href:null}];
 });
 const props={prop:"extracts|info|pageimages|pageprops",exintro:"1",explaintext:"1",exlimit:"8",inprop:"url",pithumbsize:"320",pilimit:"8"};
 const search=l=>request(l+".wikipedia.org",{...props,action:"query",generator:"search",gsrsearch:q,gsrlimit:"8"}).then(d=>parse(d,l));
 const lookup=l=>request(l+".wikipedia.org",{...props,action:"query",titles:q,redirects:"1"}).then(d=>parse(d,l,true));
 const resolve=async()=>{
  if(!simpleSubject(q))return [];
  const hits=await Promise.allSettled([...new Set([locale,"es","en"])].map(l=>request("www.wikidata.org",{action:"wbsearchentities",search:q,language:l,type:"item",limit:"5"})));
  const exact=hits.flatMap(h=>h.status==="fulfilled"?(h.value.search||[]):[]).find(x=>/^Q\d+$/.test(x.id)&&[x.label,x.match?.text,...(x.aliases||[])].some(n=>entityKey(n||"")===entityKey(q)));
  if(!exact)return [];
  const data=await request("www.wikidata.org",{action:"wbgetentities",ids:exact.id,props:"sitelinks|descriptions",languages:"en|es",sitefilter:"enwiki|eswiki"});
  const entity=data.entities?.[exact.id],l=entity?.sitelinks?.[locale+"wiki"]?locale:entity?.sitelinks?.eswiki?"es":"en",title=entity?.sitelinks?.[l+"wiki"]?.title;
  if(!title)return [];
  const pages=parse(await request(l+".wikipedia.org",{...props,action:"query",titles:title,redirects:"1"}),l,true);
  return pages.map(row=>({...row,description:entity.descriptions?.[locale]?.value||entity.descriptions?.[l]?.value||row.description,source:"Wikipedia / Wikidata",qid:exact.id}));
 };
 try{
  const results=await Promise.allSettled([search(locale),...(simpleSubject(q)?[lookup(locale),lookup(locale==="en"?"es":"en"),search(locale==="en"?"es":"en"),resolve()]:[])]);
  if(results.every(x=>x.status==="rejected"))throw Error("encyclopedia unavailable");
  const rows=results.flatMap(x=>x.status==="fulfilled"?x.value:[]);
  const canonical=rows.filter(x=>x.entity).sort((a,b)=>Number(!!b.qid)-Number(!!a.qid));
  const exact=rows.filter(x=>!x.entity&&x.content&&(entityKey(x.title)===entityKey(q)||(simpleSubject(q)&&typeof window!=="undefined"&&window.VitruviaEntityResolver?.fullNameMatch(q,x.title)&&window.VitruviaEntityResolver.academicCandidate(q,x))));
  return mergeResults(canonical,exact.map(x=>({...x,entity:true})),rows);
 }finally{clearTimeout(timer);signal.removeEventListener("abort",stop)}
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
const scopes=[...document.querySelectorAll("[data-scope]")];
let scope="all",catalogue=null,cadHits=[],cadQuery=null,limit=0;
const scopeName=k=>({plans:tr("Plans","Plantas"),blocks:tr("Blocks","Bloques"),commands:tr("Commands","Comandos")})[k];
const localScope=()=>["plans","blocks","commands"].includes(scope);
const examples={
 all:[["90 m² house, 2 bedrooms","Casa de 90 m², 2 dormitorios"],["Sliding door 3D","Puerta corrediza 3D"],["How to trim a line","Cómo recortar una línea"]],
 plans:[["3-bedroom house, 110 m²","Casa de 110 m², 3 dormitorios"],["Bathroom plan DXF","Planta de baño DXF"],["Pantheon floor plan","Planta del Panteón"]],
 blocks:[["Toilet DWG","Inodoro DWG"],["Sliding windows 3D","Ventanas corredizas 3D"],["Dining table 2D","Mesa de comedor 2D"]],
 commands:[["Offset","Desfase"],["Print to scale","Imprimir a escala"],["Import PDF","Importar PDF"]],
 web:[["Who designed Villa Savoye?","¿Quién diseñó la Villa Savoye?"],["Brutalist architecture","Arquitectura brutalista"]]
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
   b.disabled=(priv&&k==="web")||(quantum&&k!=="all");
 }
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
 if(oldLocal&&scope==="all"&&!$("localOnly").checked){
   clearResults();
   $("q").focus();return;
 }
 if($("q").value.trim())$("form").requestSubmit();
 else {clearResults();$("q").focus()}
};
function clearResults(){
 epoch++;run?.abort();run=null;learnRun?.abort();learnRun=null;
 cadQuery=null;cadHits=[];limit=0;
 rows=[];report=null;answer=[];relatedItems=[];lastResearch=false;
 for(const id of ["correction","results","research","catalogue","related","status"])$(id).replaceChildren();
 for(const id of ["related","catalogue","cancel","retry"])$(id).hidden=true;
 document.body.classList.remove("has-results");
}
function cadLookup(q){
 if(!window.BlacklineCadSearch||!window.BlacklineCadData)return;
 catalogue??=window.BlacklineCadSearch.create(window.BlacklineCadData);
 const {rows:matches,p}=catalogue.search(q,scope);
 cadHits=matches;cadQuery=p;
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
 return a;
}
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
 head.append(el("h2",title+" · "+cadHits.length));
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
 addBatch(limit||(localScope()||isPrivate?12:cadHits[0].type==="commands"?2:4));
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
 if(sites.size){
   const source=kind==="academic"?tr("Catalogs","Catálogos"):kind==="own-index"?tr("Site index","Índice de sitios"):"Web";
   info.push(source+" · "+rows.filter(r=>!r.local).length+" · "+sites.size+tr(" sites"," sitios"));
 }
 if(stopped)info.push(tr("Search stopped","Búsqueda detenida"));
 else if(unavailable)info.push(tr("Web service unavailable","Servicio web no disponible"));
 else if(pending)info.push(tr("Searching the web…","Buscando en la web…"));
 else if(!count&&!sites.size)info.push(tr("No matches. Try fewer terms or change the filter.","Sin coincidencias. Probá con menos palabras o cambiá el filtro."));
 if(!pending&&(count||sites.size))info.push((ms/1000).toFixed(2)+" s");
 $("status").textContent=info.join(" · ");
 $("retry").hidden=!unavailable;
}
function link(url,text){
 const a=el("a",text);
 a.href=url;a.target="_blank";a.rel="noopener noreferrer";a.referrerPolicy="no-referrer";return a;
}
let relatedItems=[];
function renderRelated(ordered,featured){
 const panel=$("related");if(!panel)return;
 panel.replaceChildren();const items=[],seen=new Set();
 if(!$("localOnly").checked&&!$("quantumMode").checked){
  for(const r of [...(featured?[featured]:[]),...ordered]){
   if(!r.image||seen.has(r.image))continue;seen.add(r.image);items.push({...r,category:"image"});
  }
  items.push(...relatedItems);
 }
 panel.hidden=!items.length;if(!items.length)return;
 panel.append(el("h2",tr("Related to your search","Relacionado con tu búsqueda")));
 for(const [kind,label] of [["image",tr("Documentary images","Imágenes documentadas")],["book",tr("Books and editions","Libros y ediciones")],["album",tr("Albums","Discos")]]){
  const group=items.filter(r=>r.category===kind).slice(0,6);if(!group.length)continue;
  panel.append(el("h3",label));const grid=el("div");grid.className="related-grid";
  for(const r of group){const a=link(r.url,"");const img=el("img");img.src=r.image;img.alt=r.title;img.loading="lazy";img.referrerPolicy="no-referrer";img.onerror=()=>{a.remove();if(!grid.children.length){grid.previousElementSibling?.remove();grid.remove();}};a.append(img,el("span",r.title),el("small",r.source||""));grid.append(a)}
  panel.append(grid);
 }
}
async function relatedSearch(q,featured,signal){
 const topic=featured?.title||q;
 const music=/\b(?:band|musician|singer|composer|music group|rock group|cantante|musico|compositor|banda|grupo musical|album|disco|discography|discografia)\b/i.test(fold((featured?.description||"")+" "+(featured?.content||"").slice(0,350)+" "+q));
 const response=await fetch("/search/related",{method:"POST",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},body:JSON.stringify({q:topic.slice(0,180),music}),signal});
 if(!response.ok)return [];
 const data=await response.json();
 return (Array.isArray(data.items)?data.items:[]).filter(r=>clean(r.url)&&clean(r.image)&&["book","album"].includes(r.category)).slice(0,12);
}

function render(research){
 lastResearch=research;
 const results=$("results"),summary=$("research");
 results.replaceChildren();summary.replaceChildren();
 const ordered=rows.map((r,i)=>({r,s:(r.entity?10:0)+(weights.get(new URL(r.url).hostname)||0)*.05-i/Math.max(1,rows.length)}))
  .sort((a,b)=>b.s-a.s).map(x=>x.r);
 const featured=ordered.find(r=>r.entity&&r.content);
 renderRelated(ordered,featured);
 if(featured){
  const card=el("article");card.className="entity-result";
  if(featured.image){const img=el("img");img.src=featured.image;img.alt=featured.title;img.loading="lazy";img.referrerPolicy="no-referrer";img.onerror=()=>img.remove();card.append(img)}
  const details=el("div");details.append(el("small",featured.source),el("h2",featured.title));if(featured.description)details.append(el("p",featured.description));details.append(el("p",featured.content),link(featured.url,tr("Read source and image attribution","Leer fuente y atribución de imagen")));card.append(details);summary.append(card);
 }else if(research&&answer.some(item=>reliableExcerpt(item,ordered))){
  summary.append(el("h2",tr("Answer from sources","Respuesta de las fuentes")));
  for(const item of answer.filter(item=>reliableExcerpt(item,ordered))){
   const i=ordered.findIndex(r=>r.url===item.url);if(i<0)continue;
   const p=el("p",item.text+" ");
   p.append(link(item.url,"["+(i+1)+"] "+new URL(item.url).hostname.replace(/^www\./,"")));
   summary.append(p);
  }
  summary.append(el("small",tr("Selected excerpts. Open each source for context.","Fragmentos seleccionados. Abrí cada fuente para leer el contexto.")));
 }
 const cards=document.createDocumentFragment();
 if(ordered.length&&cadHits.length){
   const h=el("h2",ordered.some(r=>!r.local)?tr("Sources and links","Fuentes y enlaces"):tr("More from Blackline","Más de Blackline"));
   cards.append(h);
 }
 for(const [i,r] of ordered.entries()){
  const card=el("article");card.className="result";
  const name=new URL(r.url).hostname.replace(/^www\./,"");
  const info=el("small","["+(i+1)+"] "+name+(r.source?" · "+r.source:"")+(r.kind==="academic"?tr(" · catalog"," · catálogo"):""));
  card.append(info,link(r.url,r.title||name));
  if(r.content)card.append(el("p",r.local?T(r.content):r.content));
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
$("form").addEventListener("submit",async e=>{
 e.preventDefault();
 const q=$("q").value.trim();if(!q){clearResults();$("q").focus();return}
 const started=performance.now();
 startRun();
 const ticket=epoch;
 const ctrl=new AbortController();run=ctrl;
 const timer=setTimeout(()=>ctrl.abort(),6800);
 const quantum=$("quantumMode").checked;
 const local=quantum||scope!=="all"?[]:localSearch(q).map(r=>({...r,local:true}));
 let direct=[],remote=[],serverOK=false,directOK=false;
 const paint=(pending=false)=>{
   if(ticket!==epoch)return;
   const featured=direct.filter(r=>r.entity);
   rows=mergeResults(local,featured,remote,direct);
   render(answer.length>0||featured.length>0);
   report={scope:rows.some(r=>!r.local&&(r.kind==="web"||!r.kind))?"web":remote.some(r=>r.kind==="academic")?"academic":"own-index",
     ms:performance.now()-started,pending,unavailable:!pending&&!serverOK&&!quantum};
   showCounts();
 };
 try{
  if(!quantum&&scope!=="web"){
   try{cadLookup(q);renderCatalogue()}catch{cadHits=[];$("catalogue").hidden=true}
  }
  showCorrection(q);
  if($("localOnly").checked){
   serverOK=true;paint();
   if(!catalogue)$("status").textContent=tr("CAD catalogue unavailable. Reload the page.","Catálogo CAD no disponible. Volvé a cargar la página.");
   return;
  }
  if(!quantum&&localScope()){
   serverOK=true;paint();
   if(!catalogue)$("status").textContent=tr("CAD catalogue unavailable. Reload the page.","Catálogo CAD no disponible. Volvé a cargar la página.");
   return;
  }
  const drawingSearch=(cadQuery?.catalogue&&cadHits.length>0)||cadHits[0]?.type==="commands";
  const language=/[¿ñ]|\b(planta|casa|quien|como|donde|que|cuando|del|las|los|con|arquitectura|bloques|comando)\b/.test(fold(q))?"es":lang;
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
    return u?[{url:u.href,title:String(r.title||"").slice(0,300),content:String(r.content||"").slice(0,1200),source:String(r.source||"").slice(0,60),kind:r.kind,
      ...($("learn").checked&&validVector(r.features)?{features:r.features}:{})}]:[];
   });
   answer=(Array.isArray(data.answer)?data.answer:[]).flatMap(a=>{const u=clean(a?.url);return u&&typeof a.text==="string"&&remote.some(r=>r.url===u.href&&r.content.includes(a.text))?[{url:u.href,text:a.text}]:[]}).slice(0,2);
   serverOK=true;paint(true);
  })();
  const wikiJob=quantum?Promise.resolve():encyclopediaSearch(q,language,ctrl.signal,drawingSearch).then(results=>{
   if(ticket!==epoch||ctrl.signal.aborted)return;
   directOK=true;direct=results;paint(true);
  });
  await Promise.allSettled([webJob,wikiJob]);
  if(ticket!==epoch)return;
  $("cancel").hidden=true;
  if(quantum&&!serverOK)throw Error("protected");
  paint();
  if(!quantum&&!drawingSearch&&directOK&&!ctrl.signal.aborted&&rows.some(r=>!r.local)&&simpleSubject(q)){
   const featured=rows.find(r=>r.entity);
   try{
     const items=await relatedSearch(q,featured,ctrl.signal);
     if(items.length&&ticket===epoch&&!ctrl.signal.aborted){relatedItems=items;renderRelated(rows,featured)}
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
function setLanguage(next){
 const old=lang;lang=next;document.documentElement.lang=lang;
 for(const x of localized){const n=x.node;if(x.text!==null)n.textContent=lang==="es"?n.dataset.es:x.text;
 for(const [key,attr] of [["aria","aria-label"],["placeholder","placeholder"],["title","title"]]){const v=n.dataset["es"+key[0].toUpperCase()+key.slice(1)];if(v!==undefined)n.setAttribute(attr,lang==="es"?v:x[key]);}}
 $("lang").setAttribute("aria-label",lang==="en"?"Switch language to Spanish":"Cambiar idioma a inglés");$("lang").textContent=lang==="en"?"EN / ES":"ES / EN";
 updateScopes();if(cadHits.length)renderCatalogue();if(rows.length)render(lastResearch);if(report)showCounts();
 if($("correction").childElementCount)showCorrection($("q").value);
 let status=$("status").textContent;
 if(old!==lang){const entries=Object.entries(translations).map(([es,en])=>old==="es"?[es,en]:[en,es]).sort((a,b)=>b[0].length-a[0].length);const exact=entries.find(([a])=>status===a);if(exact)status=exact[1];else if(/^\d+ /.test(status)){for(const [a,b] of entries)if(status.includes(a))status=status.replace(a,b)}$("status").textContent=status;}
}
$("lang").onclick=()=>setLanguage(lang==="en"?"es":"en");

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
async function inspectImage(file){const token=++imageEpoch;if(!file||!/^image\/(png|jpeg|webp|gif)$/.test(file.type)||file.size>15000000){$("inputStatus").textContent=tr("Choose a PNG, JPEG, WebP or GIF up to 15 MB.","Elegí una imagen PNG, JPEG, WebP o GIF de hasta 15 MB.");return;}try{const bitmap=await createImageBitmap(file);if(token!==imageEpoch){bitmap.close();return;}const w=bitmap.width,h=bitmap.height,c=document.createElement("canvas");c.width=32;c.height=32;const ctx=c.getContext("2d");ctx.drawImage(bitmap,0,0,32,32);bitmap.close();const d=ctx.getImageData(0,0,32,32).data;let sum=0;for(let i=0;i<d.length;i+=4)sum+=.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];const brightness=Math.round(sum/1024/255*100);$("inputStatus").textContent=tr("Local image analysis: ","Análisis local de imagen: ")+w+" × "+h+" px · "+tr("brightness ","luminosidad ")+brightness+"% · "+tr("No semantic recognition or upload.","Sin reconocimiento semántico ni subida.");}catch{if(token===imageEpoch)$("inputStatus").textContent=tr("Image could not be decoded.","No se pudo leer la imagen.");}}
$("attach").onclick=()=>$("imageFile").click();$("imageFile").onchange=e=>{inspectImage(e.target.files[0]);e.target.value="";};$("capture").onclick=()=>$("cameraFile").click();$("cameraFile").onchange=e=>{inspectImage(e.target.files[0]);e.target.value="";};
$("erase").addEventListener("click",()=>{imageEpoch++;speech?.abort();$("inputStatus").textContent="";});$("localOnly").addEventListener("change",()=>{speech?.abort();imageEpoch++;$("inputStatus").textContent="";});window.addEventListener("pagehide",()=>{speech?.abort();imageEpoch++;});

function syncPrivate(){const on=$("localOnly").checked;$("privateToggle").setAttribute("aria-pressed",String(on));$("privateNotice").hidden=!on;document.body.classList.toggle("private-search",on);updateScopes();$("learn").disabled=on;$("privacySettings").open=false;}
if($("privateToggle")){$("privateToggle").onclick=()=>{$("localOnly").checked=!$("localOnly").checked;$("localOnly").dispatchEvent(new Event("change"));syncPrivate();$("q").focus();};$("localOnly").addEventListener("change",syncPrivate);$("privacyOpen").onclick=()=>{const d=$("privacySettings");d.hidden=false;d.open=true;d.scrollIntoView({block:"nearest"});};syncPrivate();}

setLanguage(/^es(?:-|$)/i.test(navigator.language||"")?"es":"en");
$("q").addEventListener("keydown",e=>{
 if(e.key==="Escape"&&run){e.preventDefault();$("cancel").click()}
});
document.addEventListener("keydown",e=>{
 if(e.key==="/"&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)){
   e.preventDefault();$("q").focus();$("q").select();
 }
});
