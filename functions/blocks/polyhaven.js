// Same-origin read-only Poly Haven catalogue. No user-controlled upstream URL.
const upstream="https://api.polyhaven.com/assets?type=models";
export async function onRequestGet(context){
 const headers={"Content-Type":"application/json; charset=utf-8","Cache-Control":"public, max-age=3600, stale-while-revalidate=86400","X-Content-Type-Options":"nosniff"};
 try{
  const res=await fetch(upstream,{headers:{"User-Agent":"BlacklineBlocks/1.0 (+https://blackline-cad.org/blocks/)","Accept":"application/json"},cf:{cacheEverything:true,cacheTtl:3600}});
  if(!res.ok)throw Error("Upstream "+res.status);
  const body=await res.json();
  if(!body||typeof body!=="object"||Array.isArray(body))throw Error("Invalid catalogue");
  const result={};
  for(const [id,x] of Object.entries(body)){
   if(!/^[a-z0-9_-]{1,100}$/i.test(id)||x?.type!==2||typeof x.name!=="string"||!x.thumbnail_url)continue;
   result[id]={type:2,name:x.name,category:x.category,categories:x.categories,tags:x.tags,authors:x.authors,thumbnail_url:x.thumbnail_url,dimensions:x.dimensions,polycount:x.polycount};
  }
  if(!Object.keys(result).length)throw Error("Empty catalogue");
  return new Response(JSON.stringify(result),{headers});
 }catch(e){return new Response(JSON.stringify({error:"Catalogue temporarily unavailable"}),{status:502,headers:{...headers,"Cache-Control":"no-store"}})}
}
