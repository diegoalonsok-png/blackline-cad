// Tema principal y fotos de una búsqueda. Lo pide Blackline: la enciclopedia no ve la dirección de quien busca. No se guarda nada.
import {topic,pictures} from "../../lib/topic.mjs";
import {card} from "../../lib/egypt.mjs";
const reply=(o,status=200)=>new Response(JSON.stringify(o),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, private","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}});
const text=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
export async function onRequestPost({request}){
 const o=request.headers.get("Origin");if(o!==new URL(request.url).origin&&!(o==="null"&&request.headers.get("Sec-Fetch-Site")==="same-origin"))return reply({error:"origin"},403);
 if(!request.headers.get("Content-Type")?.startsWith("application/json"))return reply({error:"content type"},415);
 const raw=await request.text();if(raw.length>3000)return reply({error:"size"},413);
 let b;try{b=JSON.parse(raw)}catch{return reply({error:"json"},400)}
 const lang=b?.lang==="es"?"es":"en",signal=AbortSignal.timeout(b?.want==="pictures"?5000:3000);
 try{
  if(b?.want==="pictures")return reply({pages:await pictures({title:text(b.title,200),lang,terms:(Array.isArray(b.terms)?b.terms:[]).map(t=>text(t,180)).filter(Boolean)},{signal})});
  if(b?.want==="card"){const title=text(b.title,200);return title?reply({sheet:await card({title,lang,en:text(b.en,200),es:text(b.es,200),egypt:b.egypt===true},{signal:AbortSignal.timeout(6000)})}):reply({error:"query"},400)}
  const q=text(b?.q,300);return q?reply(await topic(q,lang,{signal})):reply({error:"query"},400);
 }catch(e){return reply({error:"source",detail:String(e?.message||e).slice(0,60)},502)}
}
