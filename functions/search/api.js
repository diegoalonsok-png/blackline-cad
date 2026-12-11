const headers={"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, private","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex"};
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
const cats=new Set(["general","images","news","science","documents"]);
const ua="BlacklineSearch/1.0 (https://blackline-cad.org/search/)";
function plain(s){return String(s||"").replace(/<[^>]*>/g,"").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">").trim()}
function sanitize(r){try{const u=new URL(r.url);if(!["http:","https:"].includes(u.protocol)||u.username||u.password)return null;for(const k of [...u.searchParams.keys()])if(/^(utm_|fbclid$|gclid$|msclkid$|mc_cid$|mc_eid$|igshid$)/i.test(k))u.searchParams.delete(k);let thumb;try{const t=r.thumb&&new URL(r.thumb);if(t&&t.protocol==="https:"&&["upload.wikimedia.org","thumb.wikimedia.org"].includes(t.hostname)&&/^\/wikipedia\/commons\//.test(t.pathname))thumb=t.origin+t.pathname}catch{}return {url:u.href,title:plain(r.title).slice(0,300),content:plain(r.content).slice(0,1200),...(thumb?{thumb}:{})}}catch{return null}}
async function boundedJson(r,limit=2000000){if(!r.body)throw Error("no body");const reader=r.body.getReader();const decoder=new TextDecoder();let bytes=0,raw="";while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>limit){await reader.cancel();throw Error("too large")}raw+=decoder.decode(value,{stream:true})}return JSON.parse(raw+decoder.decode())}
// Workers runtime: fetch() rejects redirect:"error" and, before newer compatibility dates, any `cache` option,
// which made every upstream call throw (HTTP 502 "sources unavailable"). Redirects are refused as non-OK
// responses instead; `cache:"no-store"` is used where the runtime supports it.
async function safeFetch(url,options){try{return await fetch(url,{...options,cache:"no-store"})}catch(e){if(e instanceof TypeError&&/cache/i.test(String(e.message)))return fetch(url,options);throw e}}
async function upstream(url,options={},ms=2500){const ctrl=new AbortController();const timer=setTimeout(()=>ctrl.abort(),ms);try{const r=await safeFetch(url,{...options,redirect:"manual",signal:ctrl.signal});if(!r.ok)throw Error("HTTP "+r.status);return await boundedJson(r)}finally{clearTimeout(timer)}}
function collect(rows){const found=new Map();for(const row of rows){const r=sanitize(row);if(r&&!found.has(r.url))found.set(r.url,r)}return [...found.values()].slice(0,60)}
async function searx(env,q,cat,research){const target=new URL(env.SEARCH_SEARXNG_URL);if(target.protocol!=="https:"||target.username||target.password)throw Error("provider");const qs=[q+(cat==="documents"?" filetype:pdf":"")];// One request per search; avoid unnecessary query expansion and latency.
 const settled=await Promise.allSettled(qs.map(async query=>{const h={"Content-Type":"application/x-www-form-urlencoded","Accept":"application/json"};if(env.SEARCH_PROVIDER_TOKEN)h.Authorization="Bearer "+env.SEARCH_PROVIDER_TOKEN;const data=await upstream(target,{method:"POST",headers:h,body:new URLSearchParams({q:query,format:"json",categories:cat==="documents"?"general":cat,safesearch:"1"})});if(!Array.isArray(data.results))throw Error("format");return data.results.slice(0,40)}));if(settled.every(x=>x.status==="rejected"))throw Error("upstream");return collect(settled.flatMap(x=>x.status==="fulfilled"?x.value:[]))}
async function brave(env,q){const url=new URL("https://api.search.brave.com/res/v1/web/search");url.searchParams.set("q",q);url.searchParams.set("count","15");url.searchParams.set("safesearch","moderate");const data=await upstream(url,{headers:{"Accept":"application/json","X-Subscription-Token":env.SEARCH_BRAVE_API_KEY}});if(!Array.isArray(data.web?.results))throw Error("format");return collect(data.web.results.map(x=>({url:x.url,title:x.title,content:x.description})))}
async function wiki(q,lang){const origin="https://"+lang+".wikipedia.org";const url=new URL(origin+"/w/rest.php/v1/search/page");url.searchParams.set("q",q);url.searchParams.set("limit","10");const d=await upstream(url,{headers:{"Accept":"application/json","User-Agent":ua}});if(!Array.isArray(d.pages))throw Error("format");return d.pages.filter(x=>typeof x.key==="string").map(x=>({url:origin+"/wiki/"+encodeURIComponent(x.key),title:x.title,content:x.excerpt||x.description||""}))}

/* Free, keyless open sources queried server-side (the user's IP never reaches them):
   independent web index (Marginalia, shared "public" key, CC BY-NC-SA 4.0 results), DuckDuckGo Instant
   Answers, Wikipedia ES/EN, scholarly works (OpenAlex), books and documents (Internet Archive) and,
   for images, Wikimedia Commons. All run at once with a 2.5 s limit each; none needs payment. */
async function marginalia(q,env={}){const u=new URL("https://api2.marginalia-search.com/search");u.searchParams.set("query",q);u.searchParams.set("count","20");const d=await upstream(u,{headers:{"Accept":"application/json","API-Key":typeof env.MARGINALIA_API_KEY==="string"&&env.MARGINALIA_API_KEY?env.MARGINALIA_API_KEY:"public","User-Agent":ua}});if(!Array.isArray(d.results))throw Error("format");return d.results.map(x=>({url:x.url,title:x.title,content:x.description}))}
async function ddg(q){const u=new URL("https://api.duckduckgo.com/");u.search=new URLSearchParams({q,format:"json",no_html:"1",skip_disambig:"1",t:"blacklinesearch"});const d=await upstream(u,{headers:{"Accept":"application/json","User-Agent":ua}});const out=[];if(d.AbstractURL&&d.AbstractText)out.push({url:d.AbstractURL,title:d.Heading||q,content:d.AbstractText});const walk=a=>{for(const t of a||[]){if(t.Topics)walk(t.Topics);else if(t.FirstURL&&t.Text)out.push({url:t.FirstURL,title:t.Text.split(" - ")[0],content:t.Text})}};walk(d.Results);walk(d.RelatedTopics);return out.slice(0,12)}
async function openalex(q,env={}){const u=new URL("https://api.openalex.org/works");u.search=new URLSearchParams({search:q,"per-page":"8",select:"id,doi,title,publication_year,primary_location"});if(typeof env.OPENALEX_API_KEY==="string"&&env.OPENALEX_API_KEY)u.searchParams.set("api_key",env.OPENALEX_API_KEY);const d=await upstream(u,{headers:{"Accept":"application/json","User-Agent":ua}});if(!Array.isArray(d.results))throw Error("format");return d.results.filter(x=>x.title).map(x=>({url:x.doi||x.primary_location?.landing_page_url||x.id,title:x.title,content:[x.publication_year,x.primary_location?.source?.display_name].filter(Boolean).join(" · ")}))}
async function crossref(q){const u=new URL("https://api.crossref.org/works");u.search=new URLSearchParams({query:q,rows:"8",select:"DOI,title,issued,container-title",mailto:"contacto@blackline-cad.org"});const d=await upstream(u,{headers:{"Accept":"application/json","User-Agent":ua}});const L=d.message?.items;if(!Array.isArray(L))throw Error("format");return L.filter(x=>x.DOI&&x.title?.[0]).map(x=>({url:"https://doi.org/"+x.DOI,title:x.title[0],content:[x.issued?.["date-parts"]?.[0]?.[0],x["container-title"]?.[0]].filter(Boolean).join(" · ")}))}
async function archive(q){const u=new URL("https://archive.org/advancedsearch.php");u.search=new URLSearchParams({q,rows:"8",output:"json"});u.searchParams.append("fl[]","identifier");u.searchParams.append("fl[]","title");u.searchParams.append("fl[]","description");u.searchParams.append("fl[]","year");const d=await upstream(u,{headers:{"Accept":"application/json","User-Agent":ua}});const L=d.response?.docs;if(!Array.isArray(L))throw Error("format");return L.filter(x=>typeof x.identifier==="string").map(x=>({url:"https://archive.org/details/"+encodeURIComponent(x.identifier),title:String(x.title||x.identifier),content:[x.year,Array.isArray(x.description)?x.description[0]:x.description].filter(Boolean).join(" · ")}))}
// Commons does not always return a ready thumbnail URL; the standard /thumb/ path makes one on demand.
function commonsThumb(url){url=String(url||"").split("?")[0];const m=/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/([0-9a-f])\/([0-9a-f]{2})\/([^/]+\.(?:jpe?g|png|gif|tiff?))$/i.exec(url||"");if(!m)return undefined;const n=m[3];return "https://upload.wikimedia.org/wikipedia/commons/thumb/"+m[1]+"/"+m[2]+"/"+n+"/320px-"+n+(/\.tiff?$/i.test(n)?".jpg":"")}
async function commons(q){const u=new URL("https://commons.wikimedia.org/w/api.php");u.search=new URLSearchParams({action:"query",format:"json",formatversion:"2",generator:"search",gsrsearch:q+" filetype:bitmap",gsrnamespace:"6",gsrlimit:"20",prop:"imageinfo",iiprop:"url",iiurlwidth:"320"});const d=await upstream(u,{headers:{"Accept":"application/json","User-Agent":ua}});return (d.query?.pages||[]).filter(p=>p.imageinfo?.[0]?.descriptionurl).map(p=>({url:p.imageinfo[0].descriptionurl,title:p.title.replace(/^File:/,"").replace(/\.[a-z0-9]+$/i,""),content:"Wikimedia Commons",thumb:p.imageinfo[0].thumburl||commonsThumb(p.imageinfo[0].url)}))}
async function freeSources(q,cat,env={}){
 const jobs=cat==="images"?[["Wikimedia Commons",commons(q)]]:cat==="science"?[["OpenAlex",openalex(q,env)],["Crossref",crossref(q)],["Wikipedia",wiki(q,"es")],["Wikipedia",wiki(q,"en")]]:cat==="documents"?[["Internet Archive",archive(q)],["Crossref",crossref(q)],["OpenAlex",openalex(q,env)]]:[["Marginalia",marginalia(q,env)],["DuckDuckGo",ddg(q)],["Wikipedia",wiki(q,"es")],["Wikipedia",wiki(q,"en")],["Wikipedia",wikiAction(q,"es")],["OpenAlex",openalex(q,env)],["Crossref",crossref(q)],["Internet Archive",archive(q)]];
 const settled=await Promise.allSettled(jobs.map(j=>j[1]));
 const used=[...new Set(jobs.filter((j,i)=>settled[i].status==="fulfilled"&&settled[i].value.length).map(j=>j[0]))];
 // Interleave sources so one index does not fill the first page.
 const lists=settled.map(x=>x.status==="fulfilled"?x.value:[]),rows=[];for(let i=0;i<20;i++)for(const L of lists)if(L[i])rows.push(L[i]);
 const status={};jobs.forEach((j,i)=>{const x=settled[i];if(status[j[0]]==="ok")return;status[j[0]]=x.status==="fulfilled"?(x.value.length?"ok":"empty"):String(x.reason?.name==="AbortError"?"timeout":x.reason?.message||"error").slice(0,40)});
 return {results:collect(rows),used,status,failed:settled.every(x=>x.status==="rejected")};
}

// Entity panel (like an encyclopedia card): summary of the best Wikipedia match, with its picture.
async function entityFor(q,rows){
 const hit=rows.filter(r=>/^https:\/\/(es|en)\.wikipedia\.org\/wiki\//.test(r.url)).sort((a,b)=>vitruviaScore(q,b)-vitruviaScore(q,a))[0];if(!hit||vitruviaScore(q,hit)<.5)return null;
 const u=new URL(hit.url),lang=u.hostname.slice(0,2),key=u.pathname.slice(6);
 const d=await upstream(new URL("https://"+lang+".wikipedia.org/api/rest_v1/page/summary/"+key),{headers:{"Accept":"application/json","User-Agent":ua}},2000);
 if(!d||d.type==="disambiguation"||typeof d.extract!=="string"||d.extract.length<40)return null;
 const r=sanitize({url:d.content_urls?.desktop?.page||hit.url,title:d.title,content:d.extract,thumb:d.thumbnail?.source||d.originalimage?.source});
 return r?{...r,description:plain(d.description||"").slice(0,160),lang}:null;
}

const baseWeights=[.25,.45,.25,.05];
const vector=v=>Array.isArray(v)&&v.length===4&&v.every(x=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=1);
const weightsOK=v=>vector(v)&&Math.abs(v.reduce((a,b)=>a+b,0)-1)<=.01;
const fold=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
function featuresFor(q,results){
 const terms=[...new Set(fold(q).match(/[\p{L}\p{N}]+/gu)||[])].slice(0,32),seen=new Set();
 const coverage=t=>{const h=new Set(fold(t).match(/[\p{L}\p{N}]+/gu)||[]);return terms.length?terms.filter(x=>h.has(x)).length/terms.length:0};
 return results.map((r,i)=>{const host=new URL(r.url).hostname,div=seen.has(host)?0:1;seen.add(host);return [1-i/Math.max(1,results.length),Math.min(1,coverage(r.title)*.8+(fold(r.title).includes(fold(q))?.2:0)),coverage(r.content),div]});
}
// Vitruvia torch-linear-semantic-v1: original trained weights, adapted to web snippets.
// Source: diegoalonsok-png/vitruvius-digital-library@4cee9a3731bd3706bdd12b30e776a0fd2a46040f.
// Academic metadata features are unavailable here and remain zero; web calibration pending.
const vitruviaW=[4.328818321228027,2.3920114040374756,2.9763221740722656,2.8436849117279053,1.3469353914260864,1.5159982442855835,-0.18259145319461823,1.3517612218856812,-0.33280646800994873,3.8672118186950684,-4.563866138458252];
const vnorm=s=>fold(s).replace(/[^\p{L}\p{N}]+/gu," ").trim();
const vstop=new Set("de del la las los el un una que con por para como cual quien sobre donde es en a y o the of or and to in le des les sur du et what who was is read leer lire libros books livres works obras oeuvre oeuvres biografia biography bibliografia bibliography".split(" "));
const vtoks=s=>[...new Set(vnorm(s).split(" ").filter(x=>x.length>=2&&!vstop.has(x)))];
function vitruviaScore(q,r){const raw=vnorm(q),terms=vtoks(q),title=vnorm(r.title),all=vnorm(r.title+" "+r.content);if(!terms.length)return 0;const has=(s,t)=>(" "+s+" ").includes(" "+t+" ");const cov=s=>terms.filter(t=>has(s,t)).length/terms.length;const f=[Number(title===raw),cov(title),0,0,cov(all),Number(has(all,terms.join(" "))),0,0,0,0,Number(/\b(restaurant|restaurante|pizzeria|hotel)\b/.test(title)&&!(/\b(restaurant|restaurante|pizzeria|hotel)\b/.test(raw)))];return 1/(1+Math.exp(-(f.reduce((n,x,i)=>n+x*vitruviaW[i],-6.193129539489746))))}
async function wikiAction(q,lang){const origin="https://"+lang+".wikipedia.org",url=new URL(origin+"/w/api.php");url.search=new URLSearchParams({action:"query",list:"search",srsearch:q,srlimit:"10",format:"json",formatversion:"2"});const d=await upstream(url,{headers:{"Accept":"application/json","User-Agent":ua}});if(!Array.isArray(d.query?.search))throw Error("format");return d.query.search.filter(x=>Number.isInteger(x.pageid)).map(x=>({url:origin+"/?curid="+x.pageid,title:x.title,content:x.snippet||""}))}
async function agentCall(env,payload){
 if(!env.SEARCH_AGENT_URL||typeof env.SEARCH_AGENT_TOKEN!=="string"||env.SEARCH_AGENT_TOKEN.length<32)throw Error("agent not configured");
 const u=new URL(env.SEARCH_AGENT_URL);
 if(u.protocol!=="https:"||u.username||u.password||u.pathname!=="/rank"||u.search||u.hash)throw Error("invalid agent endpoint");
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),650);
 try{const r=await safeFetch(u,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+env.SEARCH_AGENT_TOKEN},body:JSON.stringify(payload),redirect:"manual",signal:ctrl.signal});if(!r.ok)throw Error("agent unavailable");return await boundedJson(r,16384)}finally{clearTimeout(timer)}
}
async function rankedReply(env,q,results,scope,source,body,sources,entity){
 if(!results.length)return reply({results,scope,source,agent:"none",...(sources?{sources}:{}),...(entity?{entity}:{})});
 const features=featuresFor(q,results),weights=body.learn===true&&weightsOK(body.weights)?body.weights:baseWeights;
 // Without the PyTorch service, Vitruvia's trained relevance model ranks every result together with the local features.
 const score=i=>.5*vitruviaScore(q,results[i])+.5*features[i].reduce((s,x,k)=>s+x*weights[k],0);
 let order=features.map((_,i)=>i).sort((a,b)=>score(b)-score(a)||a-b),agent="vitruvia";
 try{const r=await agentCall(env,{action:"rank",features,weights});if(r.engine==="pytorch-rank-v1"&&Array.isArray(r.order)&&r.order.length===results.length&&new Set(r.order).size===results.length&&r.order.every(i=>Number.isInteger(i)&&i>=0&&i<results.length)){order=r.order;agent="pytorch"}}catch{}
 return reply({results:order.map(i=>({...results[i],...(body.learn===true?{features:features[i]}:{})})),scope,source,agent,...(sources?{sources}:{}),...(entity?{entity}:{})});
}

export async function onRequest({request,env,quantum=false}){
 if(request.method!=="POST")return reply({error:"POST required"},405);
 if(request.headers.get("Origin")!==new URL(request.url).origin)return reply({error:"origin"},403);
 if(!request.headers.get("Content-Type")?.startsWith("application/json"))return reply({error:"content type"},415);
 let body;try{body=await boundedJson(request,4096)}catch{return reply({error:"invalid request"},400)}
 if(body?.action==="learn"){
  if(body.learn!==true||!vector(body.preferred)||!vector(body.alternative)||!weightsOK(body.weights))return reply({error:"invalid feedback"},400);
  try{const r=await agentCall(env,{action:"learn",preferred:body.preferred,alternative:body.alternative,weights:body.weights});if(r.engine!=="pytorch-feedback-v1"||!weightsOK(r.weights))throw Error("invalid model");return reply({weights:r.weights,agent:"pytorch"})}catch{return reply({error:"agent unavailable"},503)}
 }
 const q=typeof body?.q==="string"?body.q.trim():"",cat=body?.category;
 if(!q||q.length>400||!cats.has(cat))return reply({error:"invalid query"},400);
 if(env.SEARCH_SEARXNG_URL||env.SEARCH_BRAVE_API_KEY)try{const results=env.SEARCH_SEARXNG_URL?await searx(env,q,cat,false):await brave(env,q);if(results.length)return rankedReply(env,q,results,"web",undefined,body)}catch{}
 if(quantum)return reply({error:"protected provider unavailable"},503);
 // Free open sources (no paid index, no browser redirect, no client headers forwarded).
 const free=await freeSources(q,cat,env);
 if(!free.results.length&&free.failed)return reply({error:"sources unavailable"},502);
 const webLike=free.used.some(x=>x==="Marginalia"||x==="DuckDuckGo");
 let entity=null;if(cat==='general'||cat==='science')try{entity=await entityFor(q,free.results)}catch{}
 return rankedReply(env,q,free.results,webLike?"web":"knowledge",free.used.join(" · ")+(free.used.includes("Marginalia")?" (Marginalia: CC BY-NC-SA 4.0)":""),body,free.status,entity);
}
