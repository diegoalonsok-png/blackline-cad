"use strict";
const $=id=>document.getElementById(id);let run=null,epoch=0,weights=new Map(),rows=[],learnRun=null,modelWeights=[.25,.45,.25,.05],activeAgent="none",lastResearch=false;
function el(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e}
function clean(raw){try{const u=new URL(raw);if(!["https:","http:"].includes(u.protocol)||u.username||u.password)return null;for(const k of [...u.searchParams.keys()])if(/^(utm_|fbclid$|gclid$|msclkid$|mc_cid$|mc_eid$|igshid$)/i.test(k))u.searchParams.delete(k);return u}catch{return null}}

// Adapted from Vitruvius Digital Library's lexical correction approach.
// Local vocabulary only, no network lookups or automatic resubmission.
const fold=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const vocabulary=["Leonardo","Vinci","Vitruvio","Vitruvius","Palladio","Alberti","Cesariano","Giocondo","Barbaro","Sulpizio","Perrault","Krohn","Rose","Cicerón","Lucrecio","Arquímedes","arquitectura","arquitectónico","fotogrametría","habitaciones","dormitorios","cocinas","conversor","criptografía","cuántica","inteligencia","artificial","seguridad","privacidad","Wikipedia"];
function editDistance(a,b){let prev=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(prev[j]+1,next[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=next}return prev[b.length]}
function correction(q){let changed=false;const out=q.replace(/[\p{L}]{5,}/gu,t=>{const k=fold(t);if(vocabulary.some(v=>fold(v)===k))return t;const ranked=vocabulary.map(v=>({v,k:fold(v)})).filter(v=>v.k[0]===k[0]&&Math.abs(v.k.length-k.length)<=1).map(v=>({...v,d:editDistance(v.k,k)})).sort((a,b)=>a.d-b.d);if(ranked[0]?.d===1&&ranked[1]?.d!==1){changed=true;return ranked[0].v}return t});return changed?out:null}
function showCorrection(q){$("correction").replaceChildren();const fix=correction(q);if(!fix)return;const b=el("button","¿Quisiste decir «"+fix+"»?");b.type="button";b.onclick=()=>{$("q").value=fix;$("form").requestSubmit()};$("correction").append(b)}
const localIndex=[{title:"CAD2D3D BIM",url:"/",content:"Editor CAD 2D y arquitectura BIM",tags:"cad dibujo arquitectura editor autocad cad2d3d"},{title:"Blackline Blocks",url:"/blocks/",content:"Biblioteca de bloques CAD 2D y 3D",tags:"bloques blocks dwg dxf mobiliario"},{title:"Blackline Plans",url:"/plans/",content:"Biblioteca de plantas de arquitectura",tags:"plantas planos arquitectura plans"},{title:"Blackline Convert",url:"/convert/",content:"Conversor de archivos CAD y documentos",tags:"conversor convertir convert pdf dxf dwg"},{title:"REALITY",url:"/reality/",content:"Fotogrametría y reconstrucción 3D",tags:"fotogrametria fotogrametría reality"},{title:"Vitruvius Digital Library",url:"https://vitruvius-digital-library.org/",content:"Biblioteca digital de Vitruvio",tags:"vitruvio vitruvius vitruvia biblioteca"}];
function localSearch(q){const terms=fold(q).split(/\s+/).filter(Boolean);if(!terms.length)return [];return localIndex.filter(r=>terms.every(t=>fold(r.title+" "+r.tags).includes(t))).map(r=>({title:r.title,url:new URL(r.url,location.origin).href,content:r.content}))}


const validVector=v=>Array.isArray(v)&&v.length===4&&v.every(x=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=1);
const validWeights=v=>validVector(v)&&Math.abs(v.reduce((a,b)=>a+b,0)-1)<=.01;
const endpoint=()=>$("quantumMode").checked?"/search/quantum-api":"/search/api";
function resetLearning(){learnRun?.abort();learnRun=null;weights.clear();modelWeights=[.25,.45,.25,.05];activeAgent="none";}
async function learnResult(r,ordered,b){
 if(!$("learn").checked||learnRun)return;
 const host=new URL(r.url).hostname,other=ordered.find(x=>x.url!==r.url&&validVector(x.features));
 if(activeAgent!=="pytorch"||!validVector(r.features)||!other||$("localOnly").checked){weights.set(host,Math.min(3,(weights.get(host)||0)+1));b.disabled=true;b.textContent="Marcada en esta sesión";return;}
 const ticket=epoch,ctrl=new AbortController();learnRun=ctrl;b.disabled=true;
 const timer=setTimeout(()=>ctrl.abort(),2500);
 try{
  const response=await fetch(endpoint(),{method:"POST",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"learn",learn:true,preferred:r.features,alternative:other.features,weights:modelWeights}),signal:ctrl.signal});
  if(!response.ok)throw Error("unavailable");const data=await response.json();
  if(ticket!==epoch||learnRun!==ctrl||!$("learn").checked)return;
  if(data.agent!=="pytorch"||!validWeights(data.weights))throw Error("model");
  modelWeights=data.weights;rows.sort((a,b)=>scoreFeatures(b)-scoreFeatures(a));
  render(lastResearch);$("status").textContent="Preferencia aprendida en esta sesión · PyTorch";
 }catch{if(ticket===epoch&&learnRun===ctrl&&$("learn").checked){weights.set(host,Math.min(3,(weights.get(host)||0)+1));b.textContent="Preferencia local · IA no disponible";}}
 finally{clearTimeout(timer);if(learnRun===ctrl)learnRun=null;}
}
function scoreFeatures(r){return validVector(r.features)?r.features.reduce((s,x,i)=>s+x*modelWeights[i],0):1;}

function setTheme(dark){document.documentElement.dataset.theme=dark?"dark":"light";document.body.style.removeProperty("background-color");$("color").value=dark?"#2f2f2f":"#ffffff"}
setTheme(matchMedia("(prefers-color-scheme: dark)").matches);
$("theme").onclick=()=>setTheme(document.documentElement.dataset.theme!=="dark");
$("paint").onclick=()=>{$("palette").hidden=!$("palette").hidden;$("paint").setAttribute("aria-expanded",String(!$("palette").hidden))};
$("color").oninput=()=>{const c=$("color").value;const v=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));setTheme(.299*v[0]+.587*v[1]+.114*v[2]<128);$("color").value=c;document.body.style.backgroundColor=c};
$("resetColor").onclick=()=>setTheme(document.documentElement.dataset.theme==="dark");
$("q").addEventListener("input",()=>$("correction").replaceChildren());
$("learn").onchange=()=>{if(!$("learn").checked){resetLearning();rows=rows.map(({features,...r})=>r);render(lastResearch)}};
$("localOnly").onchange=()=>{erase();$("status").textContent=$("localOnly").checked?"Índice local · sin transmisión de consultas":"Modo estándar";};
$("quantumMode").onchange=()=>{erase();$("status").textContent=$("quantumMode").checked?"Modo Quantum solicitado · sin degradación automática":"Modo estándar";};
function erase(){epoch++;run?.abort();run=null;rows=[];resetLearning();$("correction").replaceChildren();$("form").reset(); $("learn").checked=false;$("results").replaceChildren();$("research").replaceChildren();$("status").textContent="Sesión borrada.";document.body.classList.remove("has-results")}
$("erase").onclick=()=>{erase();$("q").focus()};window.addEventListener("pagehide",erase);
function render(research){lastResearch=research;$("results").replaceChildren();const ordered=rows.map((r,i)=>({r,i,s:(weights.get(new URL(r.url).hostname)||0)*.05-i/Math.max(1,rows.length)})).sort((a,b)=>b.s-a.s).map(x=>x.r);for(const r of ordered){const a=el("a",r.title||r.url);a.href=r.url;a.target="_blank";a.rel="noopener noreferrer";a.referrerPolicy="no-referrer";const card=el("article");card.className="result";const host=new URL(r.url).hostname;card.append(el("small",host),el("p"),a,el("p",r.content||"Sin extracto disponible."));if($("learn").checked){const b=el("button","Fuente útil");b.onclick=()=>learnResult(r,ordered,b);card.append(b)}$("results").append(card)}$("research").replaceChildren();if(research&&ordered.length){$("research").append(el("h2","Investigación · extractos de fuentes"));const seen=new Set();for(const r of ordered){const h=new URL(r.url).hostname;if(seen.has(h)||!r.content)continue;seen.add(h);const p=el("p",r.content+" ");const a=el("a","Fuente: "+h);a.href=r.url;a.target="_blank";a.rel="noopener noreferrer";p.append(a);$("research").append(p);if(seen.size===5)break}$("research").append(el("small","Extractos automáticos, no una síntesis generativa ni verificación de hechos."))}}
$("form").addEventListener("submit",async e=>{e.preventDefault();const q=$("q").value.trim();if(!q)return;const ticket=++epoch;run?.abort();learnRun?.abort();learnRun=null;activeAgent="none";$("correction").replaceChildren();const ctrl=new AbortController();run=ctrl;let timedOut=false;const timer=setTimeout(()=>{timedOut=true;ctrl.abort()},8000);const research=true,cat="general";rows=[];$("results").replaceChildren();$("research").replaceChildren();$("status").textContent="Buscando…";document.body.classList.add("has-results");try{const local=localSearch(q);if($("localOnly").checked){rows=local;render(false);showCorrection(q);$("status").textContent=rows.length?rows.length+" resultados · índice local":"Sin coincidencias en el índice local.";return;}const res=await fetch(endpoint(),{method:"POST",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},body:JSON.stringify({q,category:cat,research,learn:$("learn").checked,...($("learn").checked?{weights:modelWeights}:{})}),signal:ctrl.signal});if(!res.ok)throw Error("unavailable");const data=await res.json();if(ticket!==epoch)return;activeAgent=data.agent==="pytorch"?"pytorch":"local-ranking";rows=(data.results||[]).slice(0,60).flatMap(r=>{const u=clean(r.url);return u?[{url:u.href,title:String(r.title||"").slice(0,300),content:String(r.content||"").slice(0,1200),...($("learn").checked&&validVector(r.features)?{features:r.features}:{})}]:[]});rows=[...new Map(($("quantumMode").checked?rows:local.concat(rows)).map(r=>[r.url,r])).values()];render(research);if(rows.length<3)showCorrection(q);$("status").textContent=rows.length?rows.length+" resultados · "+(data.scope==="knowledge"?"Fuentes enciclopédicas (Wikipedia)":"Web")+($("quantumMode").checked?" · modo Quantum":"")+(activeAgent==="pytorch"?" · PyTorch":" · ranking local"):"No se encontraron resultados."}catch(err){if(ticket!==epoch||(err.name==="AbortError"&&!timedOut))return;if($("quantumMode").checked){$("status").textContent="Conexión Quantum no disponible o no verificada. No se envió la consulta por el modo estándar.";return;}rows=localSearch(q);if(rows.length){render(false);$("status").textContent="Índice local · fuentes web no disponibles";return;}showCorrection(q);$("status").textContent=timedOut?"La búsqueda demoró demasiado. Intentá nuevamente.":"No se pudo completar la búsqueda. Intentá nuevamente."}finally{clearTimeout(timer);if(ticket===epoch)run=null}});

function showQuantum(show){$("quantum").hidden=!show;$("premium").setAttribute("aria-expanded",String(show));if(show){$("quantum").scrollIntoView({block:"nearest"});$("closeQuantum").focus()}else $("premium").focus()}
$("premium").onclick=()=>showQuantum($("quantum").hidden);$("closeQuantum").onclick=()=>showQuantum(false);

$("quantumCta").onclick=()=>showQuantum(true);
