const headers={"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, private","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex"};
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
const cats=new Set(["general","images","news","science","documents"]);
const ua="BlacklineSearch/1.0 (https://blackline-cad.org/search/)";
function plain(s){return String(s||"").replace(/<[^>]*>/g,"").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">").trim()}
function sanitize(r){try{const u=new URL(r.url);if(!["http:","https:"].includes(u.protocol)||u.username||u.password)return null;for(const k of [...u.searchParams.keys()])if(/^(utm_|fbclid$|gclid$|msclkid$|mc_cid$|mc_eid$|igshid$)/i.test(k))u.searchParams.delete(k);return {url:u.href,title:plain(r.title).slice(0,300),content:plain(r.content).slice(0,1200)}}catch{return null}}
async function boundedJson(r,limit=2000000){if(!r.body)throw Error("no body");const reader=r.body.getReader();const decoder=new TextDecoder();let bytes=0,raw="";while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>limit){await reader.cancel();throw Error("too large")}raw+=decoder.decode(value,{stream:true})}return JSON.parse(raw+decoder.decode())}
async function upstream(url,options={}){const ctrl=new AbortController();const timer=setTimeout(()=>ctrl.abort(),7000);try{const r=await fetch(url,{...options,redirect:"error",signal:ctrl.signal,cache:"no-store"});if(!r.ok)throw Error("upstream");return await boundedJson(r)}finally{clearTimeout(timer)}}
function collect(rows){const found=new Map();for(const row of rows){const r=sanitize(row);if(r&&!found.has(r.url))found.set(r.url,r)}return [...found.values()].slice(0,60)}
async function searx(env,q,cat,research){const target=new URL(env.SEARCH_SEARXNG_URL);if(target.protocol!=="https:"||target.username||target.password)throw Error("provider");const qs=[q+(cat==="documents"?" filetype:pdf":"")];if(research&&(cat==="general"||cat==="science"))qs.push(q+" research sources");const settled=await Promise.allSettled(qs.map(async query=>{const h={"Content-Type":"application/x-www-form-urlencoded","Accept":"application/json"};if(env.SEARCH_PROVIDER_TOKEN)h.Authorization="Bearer "+env.SEARCH_PROVIDER_TOKEN;const data=await upstream(target,{method:"POST",headers:h,body:new URLSearchParams({q:query,format:"json",categories:cat==="documents"?"general":cat,safesearch:"1"})});if(!Array.isArray(data.results))throw Error("format");return data.results.slice(0,40)}));if(settled.every(x=>x.status==="rejected"))throw Error("upstream");return collect(settled.flatMap(x=>x.status==="fulfilled"?x.value:[]))}
async function brave(env,q){const url=new URL("https://api.search.brave.com/res/v1/web/search");url.searchParams.set("q",q);url.searchParams.set("count","15");url.searchParams.set("safesearch","moderate");const data=await upstream(url,{headers:{"Accept":"application/json","X-Subscription-Token":env.SEARCH_BRAVE_API_KEY}});if(!Array.isArray(data.web?.results))throw Error("format");return collect(data.web.results.map(x=>({url:x.url,title:x.title,content:x.description})))}
async function wiki(q,lang){const origin="https://"+lang+".wikipedia.org";const url=new URL(origin+"/w/rest.php/v1/search/page");url.searchParams.set("q",q);url.searchParams.set("limit","10");const d=await upstream(url,{headers:{"Accept":"application/json","User-Agent":ua}});if(!Array.isArray(d.pages))throw Error("format");return d.pages.filter(x=>typeof x.key==="string").map(x=>({url:origin+"/wiki/"+encodeURIComponent(x.key),title:x.title,content:x.excerpt||x.description||""}))}
export async function onRequest({request,env}){
 if(request.method!=="POST")return reply({error:"POST required"},405);
 if(request.headers.get("Origin")!==new URL(request.url).origin)return reply({error:"origin"},403);
 if(!request.headers.get("Content-Type")?.startsWith("application/json"))return reply({error:"content type"},415);
 let body;try{body=await boundedJson(request,4096)}catch{return reply({error:"invalid request"},400)}
 const q=typeof body?.q==="string"?body.q.trim():"",cat=body?.category;
 if(!q||q.length>400||!cats.has(cat))return reply({error:"invalid query"},400);
 if(env.SEARCH_SEARXNG_URL)try{const results=await searx(env,q,cat,body.research===true);if(results.length)return reply({results,scope:"web"})}catch{}
 if(env.SEARCH_BRAVE_API_KEY)try{const results=await brave(env,q);if(results.length)return reply({results,scope:"web"})}catch{}
 // Public knowledge sources, not a full-web index. No browser redirect or client headers.
 const attempts=await Promise.allSettled([wiki(q,"es"),wiki(q,"en")]);
 if(attempts.every(x=>x.status==="rejected"))return reply({error:"sources unavailable"},502);
 const results=collect(attempts.flatMap(x=>x.status==="fulfilled"?x.value:[]));
 return reply({results,scope:"knowledge",source:"Wikipedia ES/EN"});
}
