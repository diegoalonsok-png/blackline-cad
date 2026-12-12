const reply=(items,status=200)=>new Response(JSON.stringify({items}),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store, private","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}});
const ua="BlacklineSearch/1.0 (https://blackline-cad.org/search/)";
const norm=s=>String(s||"").normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
const match=(a,b)=>{const x=norm(a),y=norm(b);return x&&(" "+y+" ").includes(" "+x+" ")};
async function get(url,ms=2200){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);try{const r=await fetch(url,{redirect:"manual",signal:c.signal,headers:{"Accept":"application/json","User-Agent":ua}});if(!r.ok)throw Error("unavailable");const reader=r.body.getReader(),decoder=new TextDecoder();let bytes=0,text="";for(;;){const {done,value}=await reader.read();if(done)break;if((bytes+=value.byteLength)>1000000){await reader.cancel();throw Error("response too large")}text+=decoder.decode(value,{stream:true})}return JSON.parse(text+decoder.decode())}finally{clearTimeout(t)}}
async function books(q){
 const url=new URL("https://openlibrary.org/search.json");url.search=new URLSearchParams({q,limit:"12",fields:"key,title,author_name,cover_i"});
 const d=await get(url);
 return (d.docs||[]).filter(x=>/^\/works\/OL\d+W$/.test(x.key||"")&&Number.isSafeInteger(x.cover_i)&&x.cover_i>0&&(match(q,x.title)||(x.author_name||[]).some(a=>match(q,a)))).slice(0,6).map(x=>({category:"book",title:String(x.title).slice(0,200),url:"https://openlibrary.org"+x.key,image:"https://covers.openlibrary.org/b/id/"+x.cover_i+"-M.jpg?default=false",source:"Open Library"}));
}
async function albums(q){
 const url=new URL("https://musicbrainz.org/ws/2/release-group/");url.search=new URLSearchParams({query:'artist:"'+q.replace(/["\\]/g," ")+'" AND primarytype:album',fmt:"json",limit:"12"});
 const d=await get(url);
 return (d["release-groups"]||[]).filter(x=>/^[a-f0-9-]{36}$/i.test(x.id||"")&&(x["artist-credit"]||[]).some(a=>norm(a.name||a.artist?.name)===norm(q))).slice(0,6).map(x=>({category:"album",title:String(x.title).slice(0,200),url:"https://musicbrainz.org/release-group/"+x.id,image:"https://coverartarchive.org/release-group/"+x.id+"/front-250",source:"MusicBrainz / Cover Art Archive"}));
}
export async function onRequestPost({request}){
 const origin=request.headers.get("Origin");if(origin!==new URL(request.url).origin&&!(origin==="null"&&request.headers.get("Sec-Fetch-Site")==="same-origin"))return reply([],403);
 if(!request.headers.get("Content-Type")?.startsWith("application/json"))return reply([],415);
 let body;try{const reader=request.body.getReader(),decoder=new TextDecoder();let bytes=0,raw="";for(;;){const {done,value}=await reader.read();if(done)break;if((bytes+=value.byteLength)>2048){await reader.cancel();return reply([],413)}raw+=decoder.decode(value,{stream:true})}body=JSON.parse(raw+decoder.decode())}catch{return reply([],400)}
 const q=typeof body?.q==="string"?body.q.trim():"";if(!q||q.length>180)return reply([],400);
 const jobs=await Promise.allSettled([books(q),...(body.music===true?[albums(q)]:[])]);
 return reply(jobs.flatMap(x=>x.status==="fulfilled"?x.value:[]));
}