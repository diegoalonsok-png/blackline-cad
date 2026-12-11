"use strict";
const $=id=>document.getElementById(id);let run=null,epoch=0,weights=new Map(),rows=[],learnRun=null,modelWeights=[.25,.45,.25,.05],activeAgent="none",lastResearch=false;
let lang="en",deepMeta=null;const translations={"¿Quisiste decir «":"Did you mean “","»?":"”?","Marcada en esta sesión":"Marked for this session","Preferencia aprendida en esta sesión · PyTorch":"Preference learned for this session · PyTorch","Preferencia local · IA no disponible":"Local preference · AI unavailable","Índice local · sin transmisión de consultas":"Local index · no query transmission","Modo estándar":"Standard mode","Modo Quantum solicitado · sin degradación automática":"Quantum mode requested · no automatic downgrade","Sin extracto disponible.":"No excerpt available.","Fuente útil":"Useful source","Investigación · extractos de fuentes":"Research · source excerpts","Fuente: ":"Source: ","Extractos automáticos, no una síntesis generativa ni verificación de hechos.":"Automatic excerpts, not a generative synthesis or fact-check.","Buscando…":"Searching…"," resultados · índice local":" results · local index","Sin coincidencias en el índice local.":"No matches in the local index."," resultados · ":" results · ","Fuentes enciclopédicas (Wikipedia)":"Encyclopedia sources (Wikipedia)"," · modo Quantum":" · Quantum mode"," · ranking local":" · local ranking","No se encontraron resultados.":"No results found.","Conexión Quantum no disponible o no verificada. No se envió la consulta por el modo estándar.":"Quantum connection unavailable or unverified. Your query was not sent through standard search.","Índice local · fuentes web no disponibles":"Local index · web sources unavailable","La búsqueda demoró demasiado. Intentá nuevamente.":"Search timed out. Please try again.","No se pudo completar la búsqueda. Intentá nuevamente.":"Search could not be completed. Please try again.","Editor CAD 2D y arquitectura BIM":"2D CAD and architectural BIM editor","Biblioteca de bloques CAD 2D y 3D":"2D and 3D CAD block library","Biblioteca de plantas de arquitectura":"Architectural floor plan library","Conversor de archivos CAD y documentos":"CAD and document converter","Fotogrametría y reconstrucción 3D":"Photogrammetry and 3D reconstruction","Biblioteca digital de Vitruvio":"Vitruvius digital library"};const T=es=>lang==="es"?es:(translations[es]||es);
function el(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e}
function clean(raw){try{const u=new URL(raw);if(!["https:","http:"].includes(u.protocol)||u.username||u.password)return null;for(const k of [...u.searchParams.keys()])if(/^(utm_|fbclid$|gclid$|msclkid$|mc_cid$|mc_eid$|igshid$)/i.test(k))u.searchParams.delete(k);return u}catch{return null}}

// Adapted from Vitruvius Digital Library's lexical correction approach.
// Local vocabulary only, no network lookups or automatic resubmission.
const fold=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const vocabulary=["Leonardo","Vinci","Vitruvio","Vitruvius","Palladio","Alberti","Cesariano","Giocondo","Barbaro","Sulpizio","Perrault","Krohn","Rose","Cicerón","Lucrecio","Arquímedes","arquitectura","arquitectónico","fotogrametría","habitaciones","dormitorios","cocinas","conversor","criptografía","cuántica","inteligencia","artificial","seguridad","privacidad","Wikipedia"];
function editDistance(a,b){let prev=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(prev[j]+1,next[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=next}return prev[b.length]}
function correction(q){let changed=false;const out=q.replace(/[\p{L}]{5,}/gu,t=>{const k=fold(t);if(vocabulary.some(v=>fold(v)===k))return t;const ranked=vocabulary.map(v=>({v,k:fold(v)})).filter(v=>v.k[0]===k[0]&&Math.abs(v.k.length-k.length)<=1).map(v=>({...v,d:editDistance(v.k,k)})).sort((a,b)=>a.d-b.d);if(ranked[0]?.d===1&&ranked[1]?.d!==1){changed=true;return ranked[0].v}return t});return changed?out:null}
function showCorrection(q){$("correction").replaceChildren();const fix=correction(q);if(!fix)return;const b=el("button",T("¿Quisiste decir «")+fix+T("»?"));b.type="button";b.onclick=()=>{$("q").value=fix;$("form").requestSubmit()};$("correction").append(b)}
const localIndex=[{title:"CAD2D3D BIM",url:"/",content:"Editor CAD 2D y arquitectura BIM",tags:"cad dibujo arquitectura editor autocad cad2d3d"},{title:"Blackline Blocks",url:"/blocks/",content:"Biblioteca de bloques CAD 2D y 3D",tags:"bloques blocks dwg dxf mobiliario"},{title:"Blackline Plans",url:"/plans/",content:"Biblioteca de plantas de arquitectura",tags:"plantas planos arquitectura plans"},{title:"Blackline Convert",url:"/convert/",content:"Conversor de archivos CAD y documentos",tags:"conversor convertir convert pdf dxf dwg"},{title:"REALITY",url:"/reality/",content:"Fotogrametría y reconstrucción 3D",tags:"fotogrametria fotogrametría reality"},{title:"Vitruvius Digital Library",url:"https://vitruvius-digital-library.org/",content:"Biblioteca digital de Vitruvio",tags:"vitruvio vitruvius vitruvia biblioteca"}];
function localSearch(q){const terms=fold(q).split(/\s+/).filter(Boolean);if(!terms.length)return [];return localIndex.filter(r=>terms.every(t=>fold(r.title+" "+r.tags).includes(t))).map(r=>({title:r.title,url:new URL(r.url,location.origin).href,content:r.content}))}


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
function erase(){closeActiveProject();deepMeta=null;clearCode();stopVoice();$("searchMode").value="fast";epoch++;run?.abort();run=null;rows=[];resetLearning();$("correction").replaceChildren();$("form").reset(); $("learn").checked=false;$("results").replaceChildren();$("research").replaceChildren();$("status").textContent="";document.body.classList.remove("has-results")}
$("erase").onclick=()=>{erase();$("q").focus()};window.addEventListener("pagehide",erase);
function render(research){lastResearch=research;$("results").replaceChildren();const ordered=rows.map((r,i)=>({r,i,s:(weights.get(new URL(r.url).hostname)||0)*.05-i/Math.max(1,rows.length)})).sort((a,b)=>b.s-a.s).map(x=>x.r);for(const r of ordered){const a=el("a",r.title||r.url);a.href=r.url;a.target="_blank";a.rel="noopener noreferrer";a.referrerPolicy="no-referrer";const card=el("article");card.className="result";const host=new URL(r.url).hostname;card.append(el("small",host),el("p"),a,el("p",T(r.content)||T("Sin extracto disponible.")));if($("learn").checked){const b=el("button",T("Fuente útil"));b.onclick=()=>learnResult(r,ordered,b);card.append(b)}$("results").append(card)}$("research").replaceChildren();if(deepMeta){const m=deepMeta;const note=el("p",lang==="es"?`Agente de búsqueda · ${m.attempts} etapas · ${m.matching} coincidencias léxicas · ${m.domains} dominios`:`Search agent · ${m.attempts} stages · ${m.matching} lexical matches · ${m.domains} domains`);$("research").append(note);if(m.limited||m.lowEvidence)$("research").append(el("small",lang==="es"?"Cobertura limitada o evidencia insuficiente. No equivale a una verificación de hechos.":"Limited coverage or insufficient evidence. This is not fact-checking."));}if(research&&ordered.length){$("research").append(el("h2",T("Investigación · extractos de fuentes")));const seen=new Set();for(const r of ordered){const h=new URL(r.url).hostname;if(seen.has(h)||!r.content)continue;seen.add(h);const p=el("p",T(r.content)+" ");const a=el("a",T("Fuente: ")+h);a.href=r.url;a.target="_blank";a.rel="noopener noreferrer";p.append(a);$("research").append(p);if(seen.size===5)break}$("research").append(el("small",T("Extractos automáticos, no una síntesis generativa ni verificación de hechos.")))}}
$("form").addEventListener("submit",async e=>{e.preventDefault();const q=$("q").value.trim();if(!q)return;stopVoice();const mode=$("searchMode").value,deep=mode!=="fast";deepMeta=null;const ticket=++epoch;run?.abort();learnRun?.abort();learnRun=null;activeAgent="none";$("correction").replaceChildren();const ctrl=new AbortController();run=ctrl;let timedOut=false;const timer=setTimeout(()=>{timedOut=true;ctrl.abort()},mode==="deep"?18000:deep?14000:8000);const research=true,cat="general";rows=[];$("results").replaceChildren();$("research").replaceChildren();$("status").textContent=T("Buscando…");document.body.classList.add("has-results");try{const local=localSearch(q);if($("localOnly").checked){rows=local;render(false);showCorrection(q);$("status").textContent=rows.length?rows.length+T(" resultados · índice local"):T("Sin coincidencias en el índice local.");return;}const res=await fetch(endpoint(),{method:"POST",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},body:JSON.stringify({q,category:cat,research,deepResearch:deep,mode,language:lang,learn:$("learn").checked,...($("learn").checked?{weights:modelWeights}:{})}),signal:ctrl.signal});if(!res.ok)throw Error("unavailable");const data=await res.json();if(ticket!==epoch)return;activeAgent=data.agent==="pytorch"?"pytorch":"local-ranking";deepMeta=data.researchMeta?.type==="bounded-retrieval-v1"?data.researchMeta:null;rows=(data.results||[]).slice(0,60).flatMap(r=>{const u=clean(r.url);return u?[{url:u.href,title:String(r.title||"").slice(0,300),content:String(r.content||"").slice(0,1200),...($("learn").checked&&validVector(r.features)?{features:r.features}:{})}]:[]});rows=[...new Map(($("quantumMode").checked?rows:local.concat(rows)).map(r=>[r.url,r])).values()];render(research);if(rows.length<3)showCorrection(q);$("status").textContent=rows.length?rows.length+T(" resultados · ")+(data.scope==="knowledge"?T("Fuentes enciclopédicas (Wikipedia)"):"Web")+($("quantumMode").checked?T(" · modo Quantum"):"")+(activeAgent==="pytorch"?" · PyTorch":T(" · ranking local")):T("No se encontraron resultados.")}catch(err){if(ticket!==epoch||(err.name==="AbortError"&&!timedOut))return;if($("quantumMode").checked){$("status").textContent=T("Conexión Quantum no disponible o no verificada. No se envió la consulta por el modo estándar.");return;}rows=localSearch(q);if(rows.length){render(false);$("status").textContent=T("Índice local · fuentes web no disponibles");return;}showCorrection(q);$("status").textContent=timedOut?T("La búsqueda demoró demasiado. Intentá nuevamente."):T("No se pudo completar la búsqueda. Intentá nuevamente.")}finally{clearTimeout(timer);if(ticket===epoch)run=null}});

function showQuantum(show){$("quantum").hidden=!show;$("premium").setAttribute("aria-expanded",String(show));if(show){$("quantum").scrollIntoView({block:"nearest"});$("closeQuantum").focus()}else $("premium").focus()}
$("premium").onclick=()=>showQuantum($("quantum").hidden);$("closeQuantum").onclick=()=>showQuantum(false);



const localized=[...document.querySelectorAll("[data-es],[data-es-aria],[data-es-placeholder],[data-es-title]")].map(node=>({node,text:node.hasAttribute("data-es")?node.textContent:null,aria:node.getAttribute("aria-label"),placeholder:node.getAttribute("placeholder"),title:node.getAttribute("title")}));
function setLanguage(next){
 stopVoice();
 const old=lang;lang=next;document.documentElement.lang=lang;
 for(const x of localized){const n=x.node;if(x.text!==null)n.textContent=lang==="es"?n.dataset.es:x.text;
 for(const [key,attr] of [["aria","aria-label"],["placeholder","placeholder"],["title","title"]]){const v=n.dataset["es"+key[0].toUpperCase()+key.slice(1)];if(v!==undefined)n.setAttribute(attr,lang==="es"?v:x[key]);}}
 $("lang").setAttribute("aria-label",lang==="en"?"Switch language to Spanish":"Cambiar idioma a inglés");$("lang").textContent=lang==="en"?"EN / ES":"ES / EN";
 if(rows.length)render(lastResearch);
 renderProjects();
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


let voice=null,voiceEpoch=0,voiceBusy=false;
const voiceMsg=(en,es)=>{$("voiceStatus").textContent=lang==="es"?es:en};
function stopVoice(){voiceEpoch++;voiceBusy=false;const r=voice;voice=null;if(r)try{r.abort()}catch{}$("mic").setAttribute("aria-pressed","false");$("voiceStatus").textContent="";}
$("mic").onclick=async()=>{
 if(voiceBusy||voice){stopVoice();return}
 const R=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!R){voiceMsg("Local voice input is unavailable in this browser. Use your keyboard.","El dictado local no está disponible en este navegador. Usá el teclado.");return}
 const ticket=++voiceEpoch;voiceBusy=true;
 try{
  const r=new R(),locale=lang==="es"?"es-ES":"en-US";
  if(!("processLocally" in r)||typeof R.available!=="function")throw Error("local unsupported");
  r.processLocally=true;
  const state=await R.available({langs:[locale],processLocally:true});
  if(ticket!==voiceEpoch)return;
  if(state!=="available"){voiceMsg("The local speech language pack is not installed or available. No audio was sent.","El paquete de voz local no está instalado o disponible. No se envió audio.");return}
  r.lang=locale;r.continuous=false;r.interimResults=false;
  voice=r;$("mic").setAttribute("aria-pressed","true");
  r.onresult=e=>{if(ticket!==voiceEpoch)return;const t=Array.from(e.results).filter(x=>x.isFinal).map(x=>x[0].transcript).join(" ");if(t){$("q").value=($("q").value.trim()+" "+t).trim().slice(0,400);$("q").dispatchEvent(new Event("input"));}};
  r.onerror=()=>{if(ticket===voiceEpoch)voiceMsg("Voice input stopped. Check microphone permission.","El dictado se detuvo. Revisá el permiso del micrófono.");};
  r.onend=()=>{if(ticket===voiceEpoch){voice=null;$("mic").setAttribute("aria-pressed","false");if($("voiceStatus").textContent==="Listening…"||$("voiceStatus").textContent==="Escuchando…")$("voiceStatus").textContent="";}};
  r.start();voiceMsg("Listening…","Escuchando…");
 }catch{if(ticket===voiceEpoch){voice=null;$("mic").setAttribute("aria-pressed","false");voiceMsg("Local voice recognition is unavailable. No cloud dictation was started.","No hay reconocimiento local disponible. No se inició dictado en la nube.");}}
 finally{if(ticket===voiceEpoch)voiceBusy=false;}
};


const projectKey="blackline-search-explicit-projects-v1";
let projectId=null,projects=[];
try{const raw=JSON.parse(localStorage.getItem(projectKey)||"[]");if(Array.isArray(raw))projects=raw.filter(p=>p&&typeof p.id==="string"&&typeof p.name==="string"&&typeof p.notes==="string"&&typeof p.code==="string").slice(0,25)}catch{}
const projectMessage=(en,es)=>{$("projectStatus").textContent=lang==="es"?es:en};
function closeActiveProject(){projectId=null;$("projectName").value="";$("projectNotes").value="";$("projectFields").hidden=true;$("projectStatus").textContent="";renderProjects()}
function renderProjects(){
 const list=$("projectList");list.replaceChildren();
 for(const p of projects){const b=el("button",p.name);b.type="button";b.setAttribute("aria-current",String(projectId===p.id));b.onclick=()=>openProject(p);list.append(b)}
}
function showProjects(show){$("projectPanel").hidden=!show;document.body.classList.toggle("projects-open",show);$("projectsToggle").setAttribute("aria-expanded",String(show));if(show)renderProjects()}
function openProject(p){
 projectId=p.id;$("projectFields").hidden=false;$("projectName").value=p.name;$("projectNotes").value=p.notes;codeEditor.value=p.code;
 $("codeLanguage").selectedIndex=Number.isInteger(p.language)&&p.language>=0&&p.language<=5?p.language:0;showCode(true);renderProjects();
}
function persistProjects(next){try{localStorage.setItem(projectKey,JSON.stringify(next));projects=next;return true}catch{projectMessage("Could not save locally. Check browser storage.","No se pudo guardar. Revisá el almacenamiento del navegador.");return false}}
$("projectsToggle").onclick=()=>showProjects($("projectPanel").hidden);
$("projectsClose").onclick=()=>{showProjects(false);$("projectsToggle").focus()};
$("quickCode").onclick=()=>showCode(codePanel.hidden);
$("newProject").onclick=()=>{if(projects.length>=25){projectMessage("Maximum 25 local projects. Delete one first.","Máximo 25 proyectos locales. Eliminá uno primero.");return}openProject({id:crypto.randomUUID(),name:"",notes:"",code:"",language:0});$("projectName").focus()};
$("saveProject").onclick=()=>{const name=$("projectName").value.trim();if(!projectId||!name){projectMessage("Enter a project name.","Ingresá un nombre.");return}if(codeEditor.value.length>200000){projectMessage("Code exceeds 200,000 characters.","El código supera los 200.000 caracteres.");return}
 const p={id:projectId,name,notes:$("projectNotes").value,code:codeEditor.value,language:$("codeLanguage").selectedIndex};const next=projects.filter(x=>x.id!==p.id).concat(p);if(next.length<=25&&persistProjects(next)){renderProjects();projectMessage("Saved on this device only.","Guardado solo en este dispositivo.")}};
$("deleteProject").onclick=()=>{if(!projectId)return;if(!confirm(lang==="es"?"¿Eliminar este proyecto local?":"Delete this local project?"))return;if(persistProjects(projects.filter(x=>x.id!==projectId))){clearCode();closeActiveProject()}};
$("privateSearch").onclick=()=>{erase();showProjects(false);showCode(false);$("q").focus()};
renderProjects();
