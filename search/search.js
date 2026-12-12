"use strict";
const $=id=>document.getElementById(id);let run=null,epoch=0,weights=new Map(),rows=[],learnRun=null,modelWeights=[.25,.45,.25,.05],activeAgent="none",lastResearch=false;
let lang="en";const translations={"¿Quisiste decir «":"Did you mean “","»?":"”?","Marcada en esta sesión":"Marked for this session","Preferencia aprendida en esta sesión · PyTorch":"Preference learned for this session · PyTorch","Preferencia local · IA no disponible":"Local preference · AI unavailable","Índice local · sin transmisión de consultas":"Local index · no query transmission","Modo estándar":"Standard mode","Modo Quantum solicitado · sin degradación automática":"Quantum mode requested · no automatic downgrade","Sin extracto disponible.":"No excerpt available.","Fuente útil":"Useful source","Investigación · extractos de fuentes":"Research · source excerpts","Fuente: ":"Source: ","Extractos automáticos, no una síntesis generativa ni verificación de hechos.":"Automatic excerpts, not a generative synthesis or fact-check.","Buscando…":"Searching…"," resultados · índice local":" results · local index","Sin coincidencias en el índice local.":"No matches in the local index."," resultados · ":" results · "," · modo Quantum":" · Quantum mode"," · ranking local":" · local ranking"," · IA Vitruvia":" · Vitruvia AI","No se encontraron resultados.":"No results found.","Conexión Quantum no disponible o no verificada. No se envió la consulta por el modo estándar.":"Quantum connection unavailable or unverified. Your query was not sent through standard search.","Índice local · fuentes web no disponibles":"Local index · web sources unavailable","La búsqueda demoró demasiado. Intentá nuevamente.":"Search timed out. Please try again.","No se pudo completar la búsqueda. Intentá nuevamente.":"Search could not be completed. Please try again.","Editor CAD 2D y arquitectura BIM":"2D CAD and architectural BIM editor","Biblioteca de bloques CAD 2D y 3D":"2D and 3D CAD block library","Biblioteca de plantas de arquitectura":"Architectural floor plan library","Conversor de archivos CAD y documentos":"CAD and document converter","Fotogrametría y reconstrucción 3D":"Photogrammetry and 3D reconstruction","Biblioteca digital de Vitruvio":"Vitruvius digital library"};const T=es=>lang==="es"?es:(translations[es]||es);
function el(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e}
function clean(raw){try{const u=new URL(raw);if(!["https:","http:"].includes(u.protocol)||u.username||u.password)return null;for(const k of [...u.searchParams.keys()])if(/^(utm_|fbclid$|gclid$|msclkid$|mc_cid$|mc_eid$|igshid$)/i.test(k))u.searchParams.delete(k);return u}catch{return null}}

// Adapted from Vitruvius Digital Library's lexical correction approach.
// Local vocabulary only, no network lookups or automatic resubmission.
const fold=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const vocabulary=["Leonardo","Vinci","Vitruvio","Vitruvius","Palladio","Alberti","Cesariano","Giocondo","Barbaro","Sulpizio","Perrault","Krohn","Rose","Cicerón","Lucrecio","Arquímedes","arquitectura","arquitectónico","fotogrametría","habitaciones","dormitorios","cocinas","conversor","criptografía","cuántica","inteligencia","artificial","seguridad","privacidad"];
function editDistance(a,b){let prev=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(prev[j]+1,next[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=next}return prev[b.length]}
function correction(q){let changed=false;const out=q.replace(/[\p{L}]{5,}/gu,t=>{const k=fold(t);if(vocabulary.some(v=>fold(v)===k))return t;const ranked=vocabulary.map(v=>({v,k:fold(v)})).filter(v=>v.k[0]===k[0]&&Math.abs(v.k.length-k.length)<=1).map(v=>({...v,d:editDistance(v.k,k)})).sort((a,b)=>a.d-b.d);if(ranked[0]?.d===1&&ranked[1]?.d!==1){changed=true;return ranked[0].v}return t});return changed?out:null}
function showCorrection(q){$("correction").replaceChildren();const fix=correction(q);if(!fix)return;const b=el("button",T("¿Quisiste decir «")+fix+T("»?"));b.type="button";b.onclick=()=>{$("q").value=fix;$("form").requestSubmit()};$("correction").append(b)}
const localIndex=[{title:"CAD2D3D BIM",url:"/",content:"Editor CAD 2D y arquitectura BIM",tags:"cad dibujo arquitectura editor cad2d3d"},{title:"Blackline Blocks",url:"/blocks/",content:"Biblioteca de bloques CAD 2D y 3D",tags:"bloques blocks dwg dxf mobiliario"},{title:"Blackline Plans",url:"/plans/",content:"Biblioteca de plantas de arquitectura",tags:"plantas planos arquitectura plans"},{title:"Blackline Convert",url:"/convert/",content:"Conversor de archivos CAD y documentos",tags:"conversor convertir convert pdf dxf dwg"},{title:"REALITY",url:"/reality/",content:"Fotogrametría y reconstrucción 3D",tags:"fotogrametria fotogrametría reality"},{title:"Vitruvius Digital Library",url:"https://vitruvius-digital-library.org/",content:"Biblioteca digital de Vitruvio",tags:"vitruvio vitruvius vitruvia biblioteca"}];
const localStop=new Set("a an the of in for to how what where can i you is are de del la las los el en para como que donde con un una y por buscar search find quiero necesito".split(" "));
const localSynonyms=["blocks bloques bloque block furniture muebles mobiliario","plans plan planos plano planta plantas floorplan floorplans house vivienda viviendas casa casas","convert conversion convertir conversor converter","editor drawing drawings dibujo dibujar cad","reality photogrammetry fotogrametria escaneo scanning","vitruvius vitruvio vitruvia vitruve"].map(s=>s.split(" "));
function localSearch(q){
 const terms=[...new Set((fold(q).match(/[\p{L}\p{N}]+/gu)||[]).filter(t=>!localStop.has(t)))];if(!terms.length)return [];
 return localIndex.map(r=>{const title=new Set(fold(r.title).match(/[\p{L}\p{N}]+/gu)||[]),all=new Set(fold(r.title+" "+r.tags+" "+r.content).match(/[\p{L}\p{N}]+/gu)||[]);
 const score=terms.reduce((n,t)=>{const group=localSynonyms.find(g=>g.includes(t));return n+(title.has(t)?3:all.has(t)?2:group?.some(k=>all.has(k))?1:0)},0);
 return {r,score}}).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).map(({r})=>({title:r.title,url:new URL(r.url,location.origin).href,content:r.content}));
}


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
$("learn").onchange=()=>{if(!$("learn").checked){resetLearning();rows=rows.map(({features,...r})=>r);render(lastResearch)}};
$("localOnly").onchange=()=>{erase();$("status").textContent=$("localOnly").checked?T("Índice local · sin transmisión de consultas"):T("Modo estándar");};
$("quantumMode").onchange=()=>{erase();$("status").textContent=$("quantumMode").checked?T("Modo Quantum solicitado · sin degradación automática"):T("Modo estándar");};
function erase(){clearCode();epoch++;run?.abort();run=null;rows=[];report=null;answer=[];resetLearning();$("correction").replaceChildren();$("form").reset(); $("learn").checked=false;$("results").replaceChildren();$("research").replaceChildren();$("status").textContent="";document.body.classList.remove("has-results")}
$("erase").onclick=()=>{erase();$("q").focus()};window.addEventListener("pagehide",erase);
let answer=[],report=null;
function showCounts(){
 if(!report)return;
 const {scope,ms}=report;
 const sources=new Set(rows.map(r=>new URL(r.url).hostname.replace(/^www\./,"")));
 const where=scope==="academic"?tr("Academic catalogs","Catálogos académicos"):scope==="own-index"?tr("Site index","Índice de sitios"):scope==="web"?"Web":tr("Search","Búsqueda");
 $("status").textContent=rows.length?
   where+" · "+rows.length+tr(" results"," resultados")+" · "+sources.size+tr(" sites"," sitios")+" · "+(ms/1000).toFixed(2)+" s":
   tr("No close matches. Try a shorter question.","Sin resultados cercanos. Probá una pregunta más corta.");
 if(report.diagnostics?.length){const ok=report.diagnostics.filter(d=>d.status==="ok").length; $("status").textContent+=" · "+ok+"/"+report.diagnostics.length+tr(" sources responded"," fuentes respondieron");}
}
function link(url,text){
 const a=el("a",text);
 a.href=url;a.target="_blank";a.rel="noopener noreferrer";a.referrerPolicy="no-referrer";return a;
}
function render(research){
 lastResearch=research;
 const results=$("results"),summary=$("research");
 results.replaceChildren();summary.replaceChildren();
 const ordered=rows.map((r,i)=>({r,s:(weights.get(new URL(r.url).hostname)||0)*.05-i/Math.max(1,rows.length)}))
  .sort((a,b)=>b.s-a.s).map(x=>x.r);
 if(research&&answer.length){
  summary.append(el("h2",tr("Answer from sources","Respuesta de las fuentes")));
  for(const item of answer){
   const i=ordered.findIndex(r=>r.url===item.url);if(i<0)continue;
   const p=el("p",item.text+" ");
   p.append(link(item.url,"["+(i+1)+"] "+new URL(item.url).hostname.replace(/^www\./,"")));
   summary.append(p);
  }
  summary.append(el("small",tr("Selected excerpts. Open each source for context.","Fragmentos seleccionados. Abrí cada fuente para leer el contexto.")));
 }
 const cards=document.createDocumentFragment();
 for(const [i,r] of ordered.entries()){
  const card=el("article");card.className="result";
  const name=new URL(r.url).hostname.replace(/^www\./,"");
  const kind=r.local?tr("Local","Local"):r.kind==="academic"?tr("Catalog","Catálogo"):r.kind==="own-index"?tr("Site index","Índice de sitios"):r.kind==="web"?"Web":"";
  const info=el("small","["+(i+1)+"] "+name+(kind?" · "+kind:"")+(r.source?" · "+r.source:""));
  card.append(info,link(r.url,r.title||name));
  if(r.content)card.append(el("p",r.local?T(r.content):r.content));
  if($("learn").checked){const b=el("button",T("Fuente útil"));b.onclick=()=>learnResult(r,ordered,b);card.append(b)}
  cards.append(card);
 }
 results.append(cards);
}
$("form").addEventListener("submit",async e=>{
 e.preventDefault();
 const q=$("q").value.trim();if(!q)return;
 const started=performance.now(),ticket=++epoch;
 run?.abort();learnRun?.abort();learnRun=null;activeAgent="none";
 const ctrl=new AbortController();run=ctrl;
 const timer=setTimeout(()=>ctrl.abort(),6800);
 const quantum=$("quantumMode").checked;
 const local=quantum?[]:localSearch(q).map(r=>({...r,local:true}));
 rows=[];answer=[];report=null;
 for(const id of ["correction","results","research"])$(id).replaceChildren();
 $("status").textContent=T("Buscando…");document.body.classList.add("has-results");
 try{
  if($("localOnly").checked){
   rows=local;render(false);showCorrection(q);
   $("status").textContent=rows.length?rows.length+T(" resultados · índice local"):T("Sin coincidencias en el índice local.");return;
  }
  if(local.length){rows=local;render(false)}
  const res=await fetch(endpoint(),{method:"POST",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",
    headers:{"Content-Type":"application/json"},signal:ctrl.signal,
    body:JSON.stringify({q,lang,category:"general",research:true,learn:$("learn").checked,...($("learn").checked?{weights:modelWeights}:{})})});
  const data=await res.json();if(ticket!==epoch)return;
  if(!res.ok){const err=Error("unavailable");err.diagnostics=data.diagnostics;throw err;}
  if(!Array.isArray(data.results))throw Error("invalid response");
  activeAgent=data.agent;
  const remote=data.results.slice(0,60).flatMap(r=>{
   const u=clean(r.url);
   return u?[{url:u.href,title:String(r.title||"").slice(0,300),content:String(r.content||"").slice(0,1200),kind:["web","academic","own-index"].includes(r.kind)?r.kind:"",source:String(r.source||"").slice(0,60),
     ...($("learn").checked&&validVector(r.features)?{features:r.features}:{})}]:[];
  });
  rows=[...new Map(local.concat(remote).map(r=>[r.url,r])).values()].sort((a,b)=>Number(!!a.local)-Number(!!b.local));
  answer=(Array.isArray(data.answer)?data.answer:[]).filter(a=>a&&typeof a.text==="string"&&a.text&&rows.some(r=>r.url===clean(a.url)?.href&&r.content.includes(a.text))).map(a=>({...a,url:clean(a.url).href})).slice(0,2);
  report={scope:remote.length?data.scope:local.length?"own-index":"empty",ms:performance.now()-started,diagnostics:Array.isArray(data.diagnostics)?data.diagnostics:[]};
  render(true);showCounts();if(rows.length<3)showCorrection(q);
 }catch(err){
  if(ticket!==epoch)return;
  if(quantum){$("status").textContent=T("Conexión Quantum no disponible o no verificada. No se envió la consulta por el modo estándar.");return}
  if(local.length){rows=local;render(false);$("status").textContent=T("Índice local · fuentes web no disponibles");return}
  showCorrection(q);
  $("status").textContent=ctrl.signal.aborted?T("La búsqueda demoró demasiado. Intentá nuevamente."):T("No se pudo completar la búsqueda. Intentá nuevamente.");
 }finally{clearTimeout(timer);if(ticket===epoch)run=null}
});
function showQuantum(show){$("quantum").hidden=!show;$("premium").setAttribute("aria-expanded",String(show));if(show){$("quantum").scrollIntoView({block:"nearest"});$("closeQuantum").focus()}else $("premium").focus()}
$("premium").onclick=()=>showQuantum($("quantum").hidden);$("closeQuantum").onclick=()=>showQuantum(false);



const localized=[...document.querySelectorAll("[data-es],[data-es-aria],[data-es-placeholder],[data-es-title]")].map(node=>({node,text:node.hasAttribute("data-es")?node.textContent:null,aria:node.getAttribute("aria-label"),placeholder:node.getAttribute("placeholder"),title:node.getAttribute("title")}));
function setLanguage(next){
 const old=lang;lang=next;document.documentElement.lang=lang;
 for(const x of localized){const n=x.node;if(x.text!==null)n.textContent=lang==="es"?n.dataset.es:x.text;
 for(const [key,attr] of [["aria","aria-label"],["placeholder","placeholder"],["title","title"]]){const v=n.dataset["es"+key[0].toUpperCase()+key.slice(1)];if(v!==undefined)n.setAttribute(attr,lang==="es"?v:x[key]);}}
 $("lang").setAttribute("aria-label",lang==="en"?"Switch language to Spanish":"Cambiar idioma a inglés");$("lang").textContent=lang==="en"?"EN / ES":"ES / EN";
 if(rows.length)render(lastResearch);if(report)showCounts();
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
const tr=(en,es)=>lang==="es"?es:en;
$("mic").onclick=()=>{if(speech){speech.stop();return;}const R=window.SpeechRecognition||window.webkitSpeechRecognition;if(!R){$("inputStatus").textContent=tr("Voice recognition is unavailable in this browser.","Reconocimiento de voz no disponible en este navegador.");return;}if($("localOnly").checked){$("inputStatus").textContent=tr("Voice disabled in local-only mode: browser speech may use a remote service.","Voz desactivada en modo local: el navegador puede usar un servicio remoto.");return;}speech=new R();speech.lang=lang==="es"?"es-AR":"en-US";speech.onresult=e=>{$("q").value=e.results[0][0].transcript;};speech.onerror=()=>{$("inputStatus").textContent=tr("Microphone unavailable or permission denied.","Micrófono no disponible o permiso denegado.");};speech.onend=()=>{speech=null;$("mic").setAttribute("aria-pressed","false");};try{speech.start();$("mic").setAttribute("aria-pressed","true");}catch{speech=null;}};
async function inspectImage(file){const token=++imageEpoch;if(!file||!/^image\/(png|jpeg|webp|gif)$/.test(file.type)||file.size>15000000){$("inputStatus").textContent=tr("Choose a PNG, JPEG, WebP or GIF up to 15 MB.","Elegí una imagen PNG, JPEG, WebP o GIF de hasta 15 MB.");return;}try{const bitmap=await createImageBitmap(file);if(token!==imageEpoch){bitmap.close();return;}const w=bitmap.width,h=bitmap.height,c=document.createElement("canvas");c.width=32;c.height=32;const ctx=c.getContext("2d");ctx.drawImage(bitmap,0,0,32,32);bitmap.close();const d=ctx.getImageData(0,0,32,32).data;let sum=0;for(let i=0;i<d.length;i+=4)sum+=.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];const brightness=Math.round(sum/1024/255*100);$("inputStatus").textContent=tr("Local image analysis: ","Análisis local de imagen: ")+w+" × "+h+" px · "+tr("brightness ","luminosidad ")+brightness+"% · "+tr("No semantic recognition or upload.","Sin reconocimiento semántico ni subida.");}catch{if(token===imageEpoch)$("inputStatus").textContent=tr("Image could not be decoded.","No se pudo leer la imagen.");}}
$("attach").onclick=()=>$("imageFile").click();$("imageFile").onchange=e=>{inspectImage(e.target.files[0]);e.target.value="";};$("capture").onclick=()=>$("cameraFile").click();$("cameraFile").onchange=e=>{inspectImage(e.target.files[0]);e.target.value="";};
$("erase").addEventListener("click",()=>{imageEpoch++;speech?.abort();$("inputStatus").textContent="";});$("localOnly").addEventListener("change",()=>{speech?.abort();imageEpoch++;$("inputStatus").textContent="";});window.addEventListener("pagehide",()=>{speech?.abort();imageEpoch++;});

function syncPrivate(){const on=$("localOnly").checked;$("privateToggle").setAttribute("aria-pressed",String(on));$("privateNotice").hidden=!on;document.body.classList.toggle("private-search",on);if(!on){$("privacySettings").hidden=true;$("privacySettings").open=false;}}
if($("privateToggle")){$("privateToggle").onclick=()=>{$("localOnly").checked=!$("localOnly").checked;$("localOnly").dispatchEvent(new Event("change"));syncPrivate();$("q").focus();};$("localOnly").addEventListener("change",syncPrivate);$("privacyOpen").onclick=()=>{const d=$("privacySettings");d.hidden=false;d.open=true;d.scrollIntoView({block:"nearest"});};syncPrivate();}

 // Standalone installation; no search or account data is persisted.
 let installPrompt=null;
 const installButton=$("installApp"),installStatus=$("installStatus");
 const standalone=()=>window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
 const syncInstall=()=>{installButton.hidden=standalone();};
 const installMessage=(en,es)=>{installStatus.hidden=false;installStatus.textContent=tr(en,es);};
 syncInstall();
 window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();installPrompt=event;syncInstall();});
 window.addEventListener("appinstalled",()=>{installPrompt=null;installButton.hidden=true;installMessage("App installed.","Aplicación instalada.");});
 installButton.onclick=async()=>{
  if(installPrompt){const prompt=installPrompt;installPrompt=null;try{await prompt.prompt();const choice=await prompt.userChoice;if(choice.outcome==="accepted")installMessage("Installation accepted.","Instalación aceptada.");}catch{installMessage("Use your browser menu to install this app.","Usá el menú del navegador para instalar esta aplicación.");}return;}
  if(/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1))installMessage("In Safari, tap Share, then Add to Home Screen.","En Safari, tocá Compartir y luego Agregar a pantalla de inicio.");
  else installMessage("Open the browser menu and choose Install app, Add to Home Screen, or Add to Dock if supported.","Abrí el menú del navegador y elegí Instalar aplicación, Agregar a pantalla de inicio o Agregar al Dock si está disponible.");
 };
 if("serviceWorker" in navigator&&window.isSecureContext)navigator.serviceWorker.register("/search/sw.js",{scope:"/search/"}).catch(()=>{});
 window.addEventListener("offline",()=>{installMessage("Offline: use Private mode for the local index. Web search requires a connection.","Sin conexión: usá el modo Privada para el índice local. La búsqueda web requiere conexión.");});
 window.addEventListener("online",()=>{installStatus.hidden=true;});
