// Datos abiertos para colocar un proyecto en su terreno. El servidor pregunta por la persona y guarda la respuesta:
// los servicios de mapas no reciben su dirección de red y no se repiten consultas.
import {RADII,query,compact} from "../../lib/site-context.mjs";
const UA="BlacklineCAD3D/1.0 (https://blackline-cad.org)";
const send=(b,s=200,age=0)=>new Response(JSON.stringify(b),{status:s,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":age?`public, max-age=${age}`:"no-store","X-Content-Type-Options":"nosniff"}});
const ask=(u,o={},ms=9000)=>fetch(u,{...o,signal:AbortSignal.timeout(ms),headers:{"User-Agent":UA,Referer:"https://blackline-cad.org/",...o.headers}});
const MAPS=["https://overpass-api.de/api/interpreter","https://overpass.private.coffee/api/interpreter","https://maps.mail.ru/osm/tools/overpass/api/interpreter"];
async function places(q,lang){
 try{const r=await ask("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&q="+encodeURIComponent(q),{headers:{"Accept-Language":lang}});if(r.ok){const j=await r.json();if(j.length)return j.map(p=>({name:p.display_name,lat:+(+p.lat).toFixed(6),lon:+(+p.lon).toFixed(6)}))}}catch{}
 const r=await ask("https://photon.komoot.io/api/?limit=6&q="+encodeURIComponent(q));if(!r.ok)throw Error("geocoder "+r.status);
 return((await r.json()).features||[]).map(f=>{const p=f.properties||{};return{name:[...new Set([[p.name||p.street,p.housenumber].filter(Boolean).join(" "),p.city||p.county,p.state,p.country].filter(Boolean))].join(", "),lat:+f.geometry.coordinates[1].toFixed(6),lon:+f.geometry.coordinates[0].toFixed(6)}});
}
async function around(lat,lon,r){
 const body="data="+encodeURIComponent(query(lat,lon,r));let last="";
 for(const u of MAPS)try{const a=await ask(u,{method:"POST",body,headers:{"Content-Type":"application/x-www-form-urlencoded"}},24000);if(!a.ok){last="map "+a.status;continue}const j=await a.json();if(j.remark&&!j.elements?.length){last="map busy";continue}return compact(j)}catch(e){last=String(e?.name||"map")}
 throw Error(last);
}
export async function onRequestGet(context){
 const {request}=context;
 if(!/^(?:same-origin|none)$/.test(request.headers.get("Sec-Fetch-Site")||"none"))return send({error:"origin"},403);
 const u=new URL(request.url),p=u.searchParams,k=p.get("k");let key,make,type="application/json; charset=utf-8";
 if(k==="place"){const q=(p.get("q")||"").trim().replace(/\s+/g," ").slice(0,160),lang=p.get("lang")==="es"?"es":"en";if(q.length<3)return send({error:"q"},400);key=`place/${lang}/${encodeURIComponent(q.toLowerCase())}`;make=async()=>JSON.stringify({places:await places(q,lang)})}
 else if(k==="around"){const lat=+(+p.get("lat")).toFixed(4),lon=+(+p.get("lon")).toFixed(4),r=+p.get("r");if(!(Math.abs(lat)<=85&&Math.abs(lon)<=180&&RADII.includes(r))||!p.get("lat")||!p.get("lon"))return send({error:"place"},400);key=`around/1/${lat}/${lon}/${r}`;make=async()=>JSON.stringify({lat,lon,r,...await around(lat,lon,r)})}
 else if(k==="tile"){const x=+p.get("x"),y=+p.get("y"),z=+p.get("z");if(![x,y,z].every(Number.isInteger)||z<12||z>15||x<0||y<0||x>=2**z||y>=2**z)return send({error:"tile"},400);key=`tile/${z}/${x}/${y}`;type="image/png";make=async()=>{const r=await ask(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`);if(!r.ok)throw Error("terrain "+r.status);return r.arrayBuffer()}}
 else if(k==="link"){// enlace corto de mapa: sólo se siguen sus propias redirecciones y se devuelve el punto
  let l;try{l=new URL(p.get("u"))}catch{return send({error:"u"},400)}
  for(let i=0;i<4;i++){if(l.protocol!=="https:"||!/^(?:maps\.app\.goo\.gl|goo\.gl|(?:www|maps)\.google\.com(?:\.\w\w)?|consent\.google\.com)$/.test(l.hostname))break;const t=decodeURIComponent(l.href),m=/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(t)||/[?&]q=(-?\d+\.\d+),\s*(-?\d+\.\d+)/.exec(t)||/@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(t);if(m)return send({at:{lat:+m[1],lon:+m[2]}});
   if(i&&!/goo\.gl$/.test(l.hostname))break;try{const r=await fetch(l,{redirect:"manual",signal:AbortSignal.timeout(6000),headers:{"User-Agent":UA}}),n=r.headers.get("Location");if(!n)break;l=new URL(n,l)}catch{break}}
  return send({error:"point"},404)}
 else return send({error:"k"},400);
 const cache=globalThis.caches?.default,id=new Request("https://blackline-cad.org/site/cache/"+key),hit=await cache?.match(id);if(hit)return hit;
 try{const b=await make(),res=new Response(b,{headers:{"Content-Type":type,"Cache-Control":`public, max-age=${k==="tile"?2592000:604800}`,"X-Content-Type-Options":"nosniff"}});if(cache)context.waitUntil?.(cache.put(id,res.clone()));return res}
 catch(e){return send({error:String(e?.message||e).slice(0,60)},502)}
}
