const headers={"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, private","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex"};
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
const cats=new Set(["general","images","news","science","documents"]);
const ua="BlacklineSearch/1.0 (https://blackline-cad.org/search/)";
function plain(s){return String(s||"").replace(/<[^>]*>/g,"").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">").trim()}
function sanitize(r){try{const u=new URL(r.url);if(!["http:","https:"].includes(u.protocol)||u.username||u.password)return null;for(const k of [...u.searchParams.keys()])if(/^(utm_|fbclid$|gclid$|msclkid$|mc_cid$|mc_eid$|igshid$)/i.test(k))u.searchParams.delete(k);return {url:u.href,title:plain(r.title).slice(0,300),content:plain(r.content).slice(0,1200)}}catch{return null}}
async function boundedJson(r,limit=2000000){if(!r.body)throw Error("no body");const reader=r.body.getReader();const decoder=new TextDecoder();let bytes=0,raw="";while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>limit){await reader.cancel();throw Error("too large")}raw+=decoder.decode(value,{stream:true})}return JSON.parse(raw+decoder.decode())}
// Workers runtime: fetch() rejects redirect:"error" and, before newer compatibility dates, any `cache` option,
// which made every upstream call throw (HTTP 502 "sources unavailable"). Redirects are refused as non-OK
// responses instead; `cache:"no-store"` is used where the runtime supports it.
async function safeFetch(url,options){try{return await fetch(url,{...options,cache:"no-store"})}catch(e){if(e instanceof TypeError&&/cache/i.test(String(e.message)))return fetch(url,options);throw e}}
async function upstream(url,options={},ms=2500){const ctrl=new AbortController();const timer=setTimeout(()=>ctrl.abort(),ms);try{const r=await safeFetch(url,{...options,redirect:"manual",signal:ctrl.signal});if(!r.ok)throw Error("upstream");return await boundedJson(r)}finally{clearTimeout(timer)}}
function collect(rows){const found=new Map();for(const row of rows){const r=sanitize(row);if(r&&!found.has(r.url))found.set(r.url,r)}return [...found.values()].slice(0,60)}
async function searx(env,q,cat,research){const target=new URL(env.SEARCH_SEARXNG_URL);if(target.protocol!=="https:"||target.username||target.password)throw Error("provider");const qs=[q+(cat==="documents"?" filetype:pdf":"")];// One request per search; avoid unnecessary query expansion and latency.
 const settled=await Promise.allSettled(qs.map(async query=>{const h={"Content-Type":"application/x-www-form-urlencoded","Accept":"application/json"};if(env.SEARCH_PROVIDER_TOKEN)h.Authorization="Bearer "+env.SEARCH_PROVIDER_TOKEN;const data=await upstream(target,{method:"POST",headers:h,body:new URLSearchParams({q:query,format:"json",categories:cat==="documents"?"general":cat,safesearch:"1"})});if(!Array.isArray(data.results))throw Error("format");return data.results.slice(0,40)}));if(settled.every(x=>x.status==="rejected"))throw Error("upstream");return collect(settled.flatMap(x=>x.status==="fulfilled"?x.value:[]))}
async function brave(env,q){const url=new URL("https://api.search.brave.com/res/v1/web/search");url.searchParams.set("q",q);url.searchParams.set("count","15");url.searchParams.set("safesearch","moderate");const data=await upstream(url,{headers:{"Accept":"application/json","X-Subscription-Token":env.SEARCH_BRAVE_API_KEY}});if(!Array.isArray(data.web?.results))throw Error("format");return collect(data.web.results.map(x=>({url:x.url,title:x.title,content:x.description})))}


const noWiki=r=>{try{return !/(^|\.)(wikipedia\.org|wikimedia\.org|wikidata\.org)$/.test(new URL(r.url).hostname)}catch{return false}};
async function ownIndex(env,q){
 if(!env.SEARCH_DB)return [];
 const terms=[...new Set(fold(q).match(/[\p{L}\p{N}]+/gu)||[])].slice(0,12);
 if(!terms.length)return [];
 const match=terms.map(t=>'"'+t+'"').join(" OR ");
 const d=await env.SEARCH_DB.prepare("SELECT url,title,content FROM search_documents_fts WHERE search_documents_fts MATCH ? ORDER BY bm25(search_documents_fts,0,5,1) LIMIT 40").bind(match).all();
 return collect(d.results||[]).filter(noWiki);
}
async function crossref(q){
 const u=new URL("https://api.crossref.org/works");u.search=new URLSearchParams({query:q,rows:"12",select:"DOI,title,author,published,container-title"});
 const d=await upstream(u,{headers:{Accept:"application/json","User-Agent":ua}},4500);
 return (d.message?.items||[]).filter(x=>x.DOI&&x.title?.[0]).map(x=>({url:"https://doi.org/"+x.DOI,title:x.title[0],content:[(x.author||[]).slice(0,3).map(a=>[a.given,a.family].filter(Boolean).join(" ")).join(", "),x["container-title"]?.[0],x.published?.["date-parts"]?.[0]?.[0]].filter(Boolean).join(" · ")}));
}
async function books(q){
 const u=new URL("https://openlibrary.org/search.json");u.search=new URLSearchParams({q,limit:"12",fields:"key,title,author_name,first_publish_year"});
 const d=await upstream(u,{headers:{Accept:"application/json","User-Agent":ua}},4500);
 return (d.docs||[]).filter(x=>/^\/works\/OL\d+W$/.test(x.key||"")).map(x=>({url:"https://openlibrary.org"+x.key,title:x.title,content:[(x.author_name||[]).slice(0,3).join(", "),x.first_publish_year,"Open Library catalog"].filter(Boolean).join(" · ")}));
}
async function archive(q){
 const u=new URL("https://archive.org/advancedsearch.php");const terms=(q.match(/[\p{L}\p{N}]+/gu)||[]).slice(0,12);if(!terms.length)return [];
 u.search=new URLSearchParams({q:terms.map(t=>'"'+t+'"').join(" AND ")+" AND mediatype:texts",rows:"10",page:"1",output:"json", "fl[]":"identifier"});for(const f of ["title","creator","date"])u.searchParams.append("fl[]",f);
 const d=await upstream(u,{headers:{Accept:"application/json","User-Agent":ua}},4500);
 return (d.response?.docs||[]).filter(x=>typeof x.identifier==="string").map(x=>({url:"https://archive.org/details/"+encodeURIComponent(x.identifier),title:x.title||x.identifier,content:[x.creator,x.date,"Internet Archive catalog"].filter(Boolean).join(" · ")}));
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
async function agentCall(env,payload){
 if(!env.SEARCH_AGENT_URL||typeof env.SEARCH_AGENT_TOKEN!=="string"||env.SEARCH_AGENT_TOKEN.length<32)throw Error("agent not configured");
 const u=new URL(env.SEARCH_AGENT_URL);
 if(u.protocol!=="https:"||u.username||u.password||u.pathname!=="/rank"||u.search||u.hash)throw Error("invalid agent endpoint");
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),650);
 try{const r=await safeFetch(u,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+env.SEARCH_AGENT_TOKEN},body:JSON.stringify(payload),redirect:"manual",signal:ctrl.signal});if(!r.ok)throw Error("agent unavailable");return await boundedJson(r,16384)}finally{clearTimeout(timer)}
}
async function rankedReply(env,q,results,scope,source,body){
 if(!results.length)return reply({results,scope,source,agent:"none"});
 const features=featuresFor(q,results),weights=body.learn===true&&weightsOK(body.weights)?body.weights:baseWeights;
 // Without the PyTorch service, Vitruvia's trained relevance model ranks every result together with the local features.
 const score=i=>.5*vitruviaScore(q,results[i])+.5*features[i].reduce((s,x,k)=>s+x*weights[k],0);
 let order=features.map((_,i)=>i).sort((a,b)=>score(b)-score(a)||a-b),agent="vitruvia";
 try{const r=await agentCall(env,{action:"rank",features,weights});if(r.engine==="pytorch-rank-v1"&&Array.isArray(r.order)&&r.order.length===results.length&&new Set(r.order).size===results.length&&r.order.every(i=>Number.isInteger(i)&&i>=0&&i<results.length)){order=r.order;agent="pytorch"}}catch{}
 return reply({results:order.map(i=>({...results[i],...(body.learn===true?{features:features[i]}:{})})),scope,source,agent});
}

export async function onRequest({request,env,quantum=false}){
 if(request.method!=="POST")return reply({error:"POST required"},405);
 const requestOrigin=request.headers.get("Origin");
 if(requestOrigin!==new URL(request.url).origin&&!(requestOrigin==="null"&&request.headers.get("Sec-Fetch-Site")==="same-origin"))return reply({error:"origin"},403);
 if(!request.headers.get("Content-Type")?.startsWith("application/json"))return reply({error:"content type"},415);
 let body;try{body=await boundedJson(request,4096)}catch{return reply({error:"invalid request"},400)}
 if(body?.action==="learn"){
  if(body.learn!==true||!vector(body.preferred)||!vector(body.alternative)||!weightsOK(body.weights))return reply({error:"invalid feedback"},400);
  try{const r=await agentCall(env,{action:"learn",preferred:body.preferred,alternative:body.alternative,weights:body.weights});if(r.engine!=="pytorch-feedback-v1"||!weightsOK(r.weights))throw Error("invalid model");return reply({weights:r.weights,agent:"pytorch"})}catch{return reply({error:"agent unavailable"},503)}
 }
 const q=typeof body?.q==="string"?body.q.trim():"",cat=body?.category;
 if(!q||q.length>400||!cats.has(cat))return reply({error:"invalid query"},400);
 const providers=[];
 if(env.SEARCH_SEARXNG_URL)providers.push(searx(env,q,cat,false));
 if(env.SEARCH_ALLOW_PAID_PROVIDER==="1"&&env.SEARCH_BRAVE_API_KEY)providers.push(brave(env,q));
 const web=await Promise.allSettled(providers);
 const webRows=collect(web.flatMap(x=>x.status==="fulfilled"?x.value:[])).filter(noWiki);
 if(!quantum&&env.SEARCH_DB){
  try{const own=await ownIndex(env,q);if(own.length)return rankedReply(env,q,collect([...own,...webRows]),webRows.length?"web":"own-index",webRows.length?"Own index / configured web provider":"Own indexed corpus",body)}catch{}
 }
 if(webRows.length)return rankedReply(env,q,webRows,"web","Configured web providers",body);
 if(quantum)return reply({error:"protected provider unavailable"},503);
 const attempts=await Promise.allSettled([crossref(q),books(q),archive(q)]);
 const results=collect(attempts.flatMap(x=>x.status==="fulfilled"?x.value:[])).filter(noWiki);
 if(!results.length&&attempts.every(x=>x.status==="rejected"))return reply({error:"sources unavailable"},502);
 return rankedReply(env,q,results,"academic","Crossref / Open Library / Internet Archive",body);
}
