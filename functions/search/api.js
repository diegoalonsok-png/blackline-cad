const headers={"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, private","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex"};
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
const cats=new Set(["general","images","news","science","documents"]);
const ua="BlacklineSearch/1.0 (https://blackline-cad.org/search/)";
function plain(s){return String(s||"").replace(/<[^>]*>/g,"").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">").trim()}
function sanitize(r){try{const u=new URL(r.url);if(!["http:","https:"].includes(u.protocol)||u.username||u.password)return null;for(const k of [...u.searchParams.keys()])if(/^(utm_|fbclid$|gclid$|msclkid$|mc_cid$|mc_eid$|igshid$)/i.test(k))u.searchParams.delete(k);return {url:u.href,title:plain(r.title).slice(0,300),content:plain(r.content).slice(0,1200)}}catch{return null}}
async function boundedJson(r,limit=2000000){if(!r.body)throw Error("no body");const reader=r.body.getReader();const decoder=new TextDecoder();let bytes=0,raw="";while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>limit){await reader.cancel();throw Error("too large")}raw+=decoder.decode(value,{stream:true})}return JSON.parse(raw+decoder.decode())}
async function upstream(url,options={}){const ctrl=new AbortController();const timer=setTimeout(()=>ctrl.abort(),3000);try{const r=await fetch(url,{...options,redirect:"error",signal:ctrl.signal,cache:"no-store"});if(!r.ok)throw Error("upstream");return await boundedJson(r)}finally{clearTimeout(timer)}}
function collect(rows){const found=new Map();for(const row of rows){const r=sanitize(row);if(r&&!found.has(r.url))found.set(r.url,r)}return [...found.values()].slice(0,60)}
async function searx(env,q,cat,research){const target=new URL(env.SEARCH_SEARXNG_URL);if(target.protocol!=="https:"||target.username||target.password)throw Error("provider");const qs=[q+(cat==="documents"?" filetype:pdf":"")];// One request per search; avoid unnecessary query expansion and latency.
 const settled=await Promise.allSettled(qs.map(async query=>{const h={"Content-Type":"application/x-www-form-urlencoded","Accept":"application/json"};if(env.SEARCH_PROVIDER_TOKEN)h.Authorization="Bearer "+env.SEARCH_PROVIDER_TOKEN;const data=await upstream(target,{method:"POST",headers:h,body:new URLSearchParams({q:query,format:"json",categories:cat==="documents"?"general":cat,safesearch:"1"})});if(!Array.isArray(data.results))throw Error("format");return data.results.slice(0,40)}));if(settled.every(x=>x.status==="rejected"))throw Error("upstream");return collect(settled.flatMap(x=>x.status==="fulfilled"?x.value:[]))}
async function brave(env,q){const url=new URL("https://api.search.brave.com/res/v1/web/search");url.searchParams.set("q",q);url.searchParams.set("count","15");url.searchParams.set("safesearch","moderate");const data=await upstream(url,{headers:{"Accept":"application/json","X-Subscription-Token":env.SEARCH_BRAVE_API_KEY}});if(!Array.isArray(data.web?.results))throw Error("format");return collect(data.web.results.map(x=>({url:x.url,title:x.title,content:x.description})))}
async function wiki(q,lang){const origin="https://"+lang+".wikipedia.org";const url=new URL(origin+"/w/rest.php/v1/search/page");url.searchParams.set("q",q);url.searchParams.set("limit","10");const d=await upstream(url,{headers:{"Accept":"application/json","User-Agent":ua}});if(!Array.isArray(d.pages))throw Error("format");return d.pages.filter(x=>typeof x.key==="string").map(x=>({url:origin+"/wiki/"+encodeURIComponent(x.key),title:x.title,content:x.excerpt||x.description||""}))}

const baseWeights=[.25,.45,.25,.05];
const vector=v=>Array.isArray(v)&&v.length===4&&v.every(x=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=1);
const weightsOK=v=>vector(v)&&Math.abs(v.reduce((a,b)=>a+b,0)-1)<=.01;
const fold=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
function featuresFor(q,results){
 const terms=[...new Set(fold(q).match(/[\p{L}\p{N}]+/gu)||[])].slice(0,32),seen=new Set();
 const coverage=t=>{const h=new Set(fold(t).match(/[\p{L}\p{N}]+/gu)||[]);return terms.length?terms.filter(x=>h.has(x)).length/terms.length:0};
 return results.map((r,i)=>{const host=new URL(r.url).hostname,div=seen.has(host)?0:1;seen.add(host);return [1-i/Math.max(1,results.length),Math.min(1,coverage(r.title)*.8+(fold(r.title).includes(fold(q))?.2:0)),coverage(r.content),div]});
}
async function agentCall(env,payload){
 if(!env.SEARCH_AGENT_URL||typeof env.SEARCH_AGENT_TOKEN!=="string"||env.SEARCH_AGENT_TOKEN.length<32)throw Error("agent not configured");
 const u=new URL(env.SEARCH_AGENT_URL);
 if(u.protocol!=="https:"||u.username||u.password||u.pathname!=="/rank"||u.search||u.hash)throw Error("invalid agent endpoint");
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),650);
 try{const r=await fetch(u,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+env.SEARCH_AGENT_TOKEN},body:JSON.stringify(payload),redirect:"error",cache:"no-store",signal:ctrl.signal});if(!r.ok)throw Error("agent unavailable");return await boundedJson(r,16384)}finally{clearTimeout(timer)}
}
async function rankedReply(env,q,results,scope,source,body,researchMeta){
 if(!results.length)return reply({results,scope,source,agent:"none",researchMeta});
 const features=featuresFor(q,results),weights=body.learn===true&&weightsOK(body.weights)?body.weights:baseWeights;
 let order=features.map((_,i)=>i).sort((a,b)=>features[b].reduce((s,x,k)=>s+x*weights[k],0)-features[a].reduce((s,x,k)=>s+x*weights[k],0)||a-b),agent="local-ranking";
 try{const r=await agentCall(env,{action:"rank",features,weights});if(r.engine==="pytorch-rank-v1"&&Array.isArray(r.order)&&r.order.length===results.length&&new Set(r.order).size===results.length&&r.order.every(i=>Number.isInteger(i)&&i>=0&&i<results.length)){order=r.order;agent="pytorch"}}catch{}
 return reply({results:order.map(i=>({...results[i],...(body.learn===true?{features:features[i]}:{})})),scope,source,agent,researchMeta});
}


function researchTerms(q){
 const stop=new Set("what who where when how why is are the a an of for to in and about tell me explain que quien donde cuando como por para de del la el los las un una y sobre explica".split(" "));
 const words=q.match(/[\p{L}\p{N}]+/gu)||[];
 return words.filter(w=>!stop.has(fold(w))).slice(0,12).join(" ");
}
function evidenceQuality(q,rows){
 if(!rows.length)return {matches:0,domains:0,needsRefinement:true};
 const terms=researchTerms(q)||q,fs=featuresFor(terms,rows);
 const matches=fs.filter(f=>f[1]>=.55||f[2]>=.65).length;
 return {matches,domains:new Set(rows.map(r=>new URL(r.url).hostname)).size,needsRefinement:matches<3};
}
function refinement(q,scope){
 const compact=researchTerms(q);
 if(compact&&fold(compact).trim()!==fold(q).trim())return compact;
 // No invented claims or expansion with additional personal information.
 if(scope==="web"&&q.length<=360)return q+" reference sources";
 return null;
}
async function researchAgent(env,q,cat,body,quantum){
 const web=!!(env.SEARCH_SEARXNG_URL||env.SEARCH_BRAVE_API_KEY);
 const webFetch=t=>env.SEARCH_SEARXNG_URL?searx(env,t,cat,false):brave(env,t);
 const knowledgeFetch=async t=>{const lang=body.language==="es"?"es":"en";const r=await wiki(t,lang);return collect(r)};
 let scope=web?"web":"knowledge",get=web?webFetch:knowledgeFetch;
 if(quantum&&!web)return reply({error:"protected provider unavailable"},503);
 let results=[];try{results=await get(q)}catch{}
 if(!results.length&&web&&!quantum){scope="knowledge";get=knowledgeFetch;try{results=await get(q)}catch{}}
 if(!results.length&&quantum)return reply({error:"protected provider unavailable"},503);
 const mode=["auto","expert","deep"].includes(body.mode)?body.mode:"auto";
 const initial=evidenceQuality(q,results),next=(initial.needsRefinement||mode!=="auto")?refinement(q,scope):null;
 let attempts=1,refined=false;
 if(next&&next.length<=400){attempts++;try{const extra=await get(next);if(extra.length){results=collect(results.concat(extra));refined=true}}catch{}}
 if(mode==="deep"&&!quantum){const alternate=scope==="knowledge"?async t=>collect(await wiki(t,body.language==="es"?"en":"es")):t=>get(t);const variant=scope==="knowledge"?(researchTerms(q)||q):q.length<=365?q+" overview evidence":null;if(variant){attempts++;try{const extra=await alternate(variant);if(extra.length)results=collect(results.concat(extra))}catch{}}}
 const quality=evidenceQuality(q,results);
 const meta={type:"bounded-retrieval-v1",mode,attempts,refined,matching:quality.matches,domains:quality.domains,limited:scope!=="web",lowEvidence:quality.needsRefinement};
 return rankedReply(env,q,results,scope,scope==="knowledge"?"Wikipedia":undefined,body,meta);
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
 if(body.deepResearch===true)return researchAgent(env,q,cat,body,quantum);
 if(env.SEARCH_SEARXNG_URL||env.SEARCH_BRAVE_API_KEY)try{const results=env.SEARCH_SEARXNG_URL?await searx(env,q,cat,false):await brave(env,q);if(results.length)return rankedReply(env,q,results,"web",undefined,body)}catch{}
 if(quantum)return reply({error:"protected provider unavailable"},503);
 // Public knowledge sources, not a full-web index. No browser redirect or client headers.
 const attempts=await Promise.allSettled([wiki(q,"es"),wiki(q,"en")]);
 if(attempts.every(x=>x.status==="rejected"))return reply({error:"sources unavailable"},502);
 const results=collect(attempts.flatMap(x=>x.status==="fulfilled"?x.value:[]));
 return rankedReply(env,q,results,"knowledge","Wikipedia ES/EN",body);
}
