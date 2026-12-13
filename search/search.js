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
function erase(){visualRun?.abort();visualItems=[];window.VitruviaEntityResolver?.clearCache();clearCode();epoch++;run?.abort();run=null;rows=[];report=null;answer=[];relatedItems=[];$("related").hidden=true;$("related").replaceChildren();resetLearning();$("correction").replaceChildren();$("form").reset(); $("learn").checked=false;$("results").replaceChildren();$("research").replaceChildren();$("status").textContent="";document.body.classList.remove("has-results")}
$("erase").onclick=()=>{erase();$("q").focus()};window.addEventListener("pagehide",erase);
// Entity-first retrieval follows Vitruvia's canonical title and redirect strategy.
function entityKey(s){return fold(s).replace(/[^\p{L}\p{N}]/gu,"")}
function simpleSubject(q){return q.trim().split(/\s+/).length<=5&&!/[?!]/.test(q)&&!/^(?:who|what|when|where|how|why|quien|que|cuando|donde|como|por que)\b/i.test(fold(q))&&!/\b(?:dwg|dxf|cad|3d|download|descargar|comprar|buy)\b/i.test(q)}
async function encyclopediaSearch(q,language,signal){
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
 for(const r of groups.flat()){const u=clean(r.url);if(!u)continue;const key=u.hostname.replace(/^www\./,"")+u.pathname.replace(/\/$/,"")+u.search;
  if(!found.has(key))found.set(key,r);
 }
 return [...found.values()].slice(0,60);
}

let answer=[],report=null;
function showCounts(){
 if(!report)return;
 const {scope,ms}=report;
 const sources=new Set(rows.map(r=>new URL(r.url).hostname.replace(/^www\./,"")));
 const where=scope==="academic"?tr("Catalogs","Catálogos"):scope==="own-index"?tr("Site index","Índice de sitios"):scope==="empty"?tr("Search","Búsqueda"):"Web";
 $("status").textContent=rows.length?
   where+" · "+rows.length+tr(" results"," resultados")+" · "+sources.size+tr(" sites"," sitios")+" · "+(ms/1000).toFixed(2)+" s":
   tr("No close matches. Try a shorter question.","Sin resultados cercanos. Probá una pregunta más corta.");
}
function link(url,text){
 const a=el("a",text);
 a.href=url;a.target="_blank";a.rel="noopener noreferrer";a.referrerPolicy="no-referrer";return a;
}
// Separate image search with its own deadline, using Vitruvia's visual relevance model.
let visualRun=null,visualItems=[];
async function documentaryGallery(query,featured,signal){
 const discovery=window.VitruviaDiscovery;
 const subject=featured?.title||query;
 const topic=discovery?.plan(query,{canonical:subject,description:featured?.description||featured?.content?.slice(0,250),aliases:[query,subject]});
 const terms=[...new Set([subject,query])].slice(0,2);
 const cleanText=v=>String(v||"").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim();
 const get=async (term,category=false)=>{
  const u=new URL("https://commons.wikimedia.org/w/api.php");
  u.search=new URLSearchParams({action:"query",...(category?{generator:"categorymembers",gcmtitle:term,gcmnamespace:"6",gcmlimit:"24"}:{generator:"search",gsrsearch:term,gsrnamespace:"6",gsrlimit:"24"}),prop:"imageinfo",iiprop:"url|mime|extmetadata",iiurlwidth:"640",iiextmetadatafilter:"ImageDescription|Artist|Credit|LicenseShortName|LicenseUrl",format:"json",formatversion:"2",origin:"*"});
  const res=await fetch(u,{signal,credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer"});
  if(!res.ok)throw Error("Commons unavailable");const d=await res.json();if(d.error)throw Error("Commons error");
  const pages=Array.isArray(d.query?.pages)?d.query.pages:[];return category?pages.map(p=>({...p,fromTrustedCategory:true,sourceCategory:term})):pages;
 };
 const categoryJob=async()=>{
  if(!/^Q\d+$/.test(featured?.qid||""))return [];
  const u=new URL("https://www.wikidata.org/w/api.php");u.search=new URLSearchParams({action:"wbgetentities",ids:featured.qid,props:"claims",format:"json",origin:"*"});
  const response=await fetch(u,{signal,credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer"});if(!response.ok)return [];
  const entity=(await response.json()).entities?.[featured.qid];const category=entity?.claims?.P373?.find(c=>c.rank!=="deprecated")?.mainsnak?.datavalue?.value;
  return typeof category==="string"&&category.trim()?get("Category:"+category,true):[];
 };
 const jobs=await Promise.allSettled([...terms.map(t=>get(t)),categoryJob()]);
 const found=new Map();
 for(const page of jobs.flatMap(x=>x.status==="fulfilled"?x.value:[])){
  const info=page.imageinfo?.[0],meta=info?.extmetadata||{},image=clean(info?.thumburl),source=clean(info?.descriptionurl);
  if(!image||image.protocol!=="https:"||image.hostname!=="upload.wikimedia.org"||!source||source.protocol!=="https:"||source.hostname!=="commons.wikimedia.org"||!/^image\/(?:jpeg|png|webp|gif|tiff|svg\+xml)$/.test(info?.mime||""))continue;
  const license=cleanText(meta.LicenseShortName?.value);if(!license)continue;
  const keyText=v=>" "+fold(v).replace(/[^\p{L}\p{N}]+/gu," ").trim()+" ";
  const names=[subject,query].map(keyText).filter(n=>n.trim().length>=4);
  if(featured&&!page.fromTrustedCategory&&!names.some(n=>keyText(page.title).includes(n)||keyText(cleanText(meta.ObjectName?.value)).includes(n)))continue;
  const rank=topic?discovery.imageRank(page,topic):{accepted:false,score:0};
  if(!rank.accepted)continue;
  if(/\b(?:logo|icon|flag|watermark|meme|parody|ai generated)\b/i.test(page.title||""))continue;
  if(found.has(source.href))continue;
  found.set(source.href,{category:"image",title:String(page.title||"").replace(/^File:/,"").replace(/\.[^.]+$/,"").slice(0,180),image:image.href,url:source.href,source:"Wikimedia Commons",credit:cleanText(meta.Artist?.value||meta.Credit?.value).slice(0,160),license,score:rank.score});
 }
 return [...found.values()].sort((a,b)=>b.score-a.score).slice(0,12);
}
async function startVisuals(query,ticket,featured){
 visualRun?.abort();const c=new AbortController();visualRun=c;
 const timer=setTimeout(()=>c.abort(),6500);
 try{
  const items=await documentaryGallery(query,featured,c.signal);
  if(ticket!==epoch||c.signal.aborted||$("localOnly").checked||$("quantumMode").checked)return;
  visualItems=items;renderRelated(rows,rows.find(r=>r.entity));
 }catch{}finally{clearTimeout(timer);if(visualRun===c)visualRun=null}
}

let relatedItems=[];
function renderRelated(ordered,featured){
 const panel=$("related");if(!panel)return;
 panel.replaceChildren();const items=[],seen=new Set();
 if(!$("localOnly").checked&&!$("quantumMode").checked){
  for(const r of (featured?[featured]:[])){
   if(!r.image||seen.has(r.image))continue;seen.add(r.image);items.push({...r,category:"image"});
  }
  for(const r of visualItems){if(!seen.has(r.image)){seen.add(r.image);items.push(r)}}
  items.push(...relatedItems);
 }
 panel.hidden=!items.length;if(!items.length)return;
 panel.append(el("h2",tr("Related to your search","Relacionado con tu búsqueda")));
 for(const [kind,label] of [["image",tr("Documentary images","Imágenes documentadas")],["book",tr("Books and editions","Libros y ediciones")],["album",tr("Albums","Discos")]]){
  const group=items.filter(r=>r.category===kind).slice(0,kind==="image"?10:8);if(!group.length)continue;
  panel.append(el("h3",label));const grid=el("div");grid.className="related-grid";
  for(const r of group){const a=link(r.url,"");const img=el("img");img.src=r.image;img.alt=r.title;img.loading="lazy";img.referrerPolicy="no-referrer";img.onerror=()=>{a.remove();if(!grid.children.length){grid.previousElementSibling?.remove();grid.remove();}};a.append(img,el("span",r.title),el("small",[r.source,r.credit,r.license].filter(Boolean).join(" · ")));grid.append(a)}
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
 for(const [i,r] of ordered.entries()){
  const card=el("article");card.className="result";
  const name=new URL(r.url).hostname.replace(/^www\./,"");
  const info=el("small","["+(i+1)+"] "+name+(r.source?" · "+r.source:"")+(r.kind==="academic"?tr(" · catalog"," · catálogo"):""));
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
 run?.abort();visualRun?.abort();visualItems=[];learnRun?.abort();learnRun=null;activeAgent="none";
 const ctrl=new AbortController();run=ctrl;
 const timer=setTimeout(()=>ctrl.abort(),6800);
 const quantum=$("quantumMode").checked;
 const local=quantum?[]:localSearch(q).map(r=>({...r,local:true}));
 rows=[];answer=[];report=null;relatedItems=[];$("related").hidden=true;$("related").replaceChildren();
 for(const id of ["correction","results","research"])$(id).replaceChildren();
 $("status").textContent=T("Buscando…");document.body.classList.add("has-results");
 try{
  if($("localOnly").checked){
   rows=local;render(false);showCorrection(q);
   $("status").textContent=rows.length?rows.length+T(" resultados · índice local"):T("Sin coincidencias en el índice local.");return;
  }
  if(local.length){rows=local;render(false)}
  let direct=[],remote=[],serverOK=false,directOK=false;
  const paint=()=>{
   if(ticket!==epoch||ctrl.signal.aborted)return;
   const featured=direct.filter(r=>r.entity);
   rows=mergeResults(featured,remote,direct,local);
   render(answer.length>0||featured.length>0);
   report={scope:rows.some(r=>!r.local&&(r.kind==="web"||!r.kind))?"web":remote.some(r=>r.kind==="academic")?"academic":rows.length?"own-index":"empty",ms:performance.now()-started};
   showCounts();
  };
  const webJob=(async()=>{
   const res=await fetch(endpoint(),{method:"POST",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",
    headers:{"Content-Type":"application/json"},signal:ctrl.signal,
    body:JSON.stringify({q,lang,category:"general",research:true,learn:$("learn").checked,...($("learn").checked?{weights:modelWeights}:{})})});
   if(!res.ok)throw Error("unavailable");
   const data=await res.json();if(ticket!==epoch||ctrl.signal.aborted)return;
   if(!Array.isArray(data.results))throw Error("format");
   serverOK=true;activeAgent=data.agent;
   remote=data.results.slice(0,60).flatMap(r=>{
    const u=clean(r.url);
    return u?[{url:u.href,title:String(r.title||"").slice(0,300),content:String(r.content||"").slice(0,1200),source:String(r.source||"").slice(0,60),kind:r.kind,
      ...($("learn").checked&&validVector(r.features)?{features:r.features}:{})}]:[];
   });
   answer=(Array.isArray(data.answer)?data.answer:[]).flatMap(a=>{const u=clean(a?.url);return u&&typeof a.text==="string"&&remote.some(r=>r.url===u.href&&r.content.includes(a.text))?[{url:u.href,text:a.text}]:[]}).slice(0,2);
   paint();
  })();
  const wikiJob=quantum?Promise.resolve():encyclopediaSearch(q,lang,ctrl.signal).then(results=>{
   if(ticket!==epoch||ctrl.signal.aborted)return;
   directOK=true;direct=results;paint();
   if(!quantum&&!$("localOnly").checked)void startVisuals(q,ticket,direct.find(r=>r.entity));
  });
  await Promise.allSettled([webJob,wikiJob]);
  if(ticket!==epoch)return;
  if(!directOK&&!quantum&&!$("localOnly").checked)void startVisuals(q,ticket,null);
  if(!serverOK&&!directOK&&!rows.length)throw Error("sources unavailable");
  if(rows.length){report={scope:rows.some(r=>!r.local&&(r.kind==="web"||!r.kind))?"web":remote.some(r=>r.kind==="academic")?"academic":"own-index",ms:performance.now()-started};showCounts();
   if(!serverOK&&!quantum)$("status").textContent+=tr(" · web server unavailable; direct sources retained"," · servidor web no disponible; fuentes directas conservadas");
  }else if(serverOK||directOK){report={scope:"empty",ms:performance.now()-started};showCounts();}
  if(rows.length<3)showCorrection(q);
  if(!quantum&&!$("localOnly").checked&&!ctrl.signal.aborted&&rows.length){
   const featured=rows.find(r=>r.entity);const relatedController=new AbortController();const abortRelated=()=>relatedController.abort();ctrl.signal.addEventListener("abort",abortRelated,{once:true});
   try{const items=await relatedSearch(q,featured,relatedController.signal);if(ticket===epoch&&!ctrl.signal.aborted){relatedItems=items;renderRelated(rows,featured);}}catch{}finally{ctrl.signal.removeEventListener("abort",abortRelated);}
  }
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
