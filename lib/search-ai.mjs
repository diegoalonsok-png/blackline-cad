// Lo común a las funciones de IA del buscador, sin costo. Topes diarios y neuronas aproximadas: 110 resúmenes (1.650), 80 respuestas (2.800), 50 fotos (750),
// 30 documentos (1.350) y 20 imágenes (1.150). Con /croquis/render (2.200) suman 9.900, dentro de las 10.000 diarias sin cargo de Workers AI. No subir uno sin bajar otro.
export const MODEL="@cf/google/gemma-4-26b-a4b-it";
// Tablas propias (migrations/ai-quota.sql): las de croquis tienen un tope fijo de 3 por persona y dejaban muda a la IA.
const VISITOR=30;
// Con Mind los topes sueltos ya no alcanzan para prometer que no hay gasto: todas suman en una misma cuenta diaria de neuronas.
// Quedan afuera las 2.200 de /croquis/render, que lleva su propio tope. Mind deja de atender antes, para no dejar sin IA al buscador.
export const POOL=7600,COST={search:15,answer:35,look:15,make:45,picture:58,axo:25};
export async function pool(db,day,n,cap=POOL){if(!n)return true;n=Math.ceil(n);return !!await db.prepare("INSERT INTO ai_daily(day,attempts) VALUES(?,?) ON CONFLICT(day) DO UPDATE SET attempts=attempts+excluded.attempts WHERE attempts+excluded.attempts<=? RETURNING attempts").bind("pool:"+day,n,cap).first()}
/** Corrige lo reservado por lo que de verdad se usó. */
export const settle=(db,day,n)=>db.prepare("UPDATE ai_daily SET attempts=MAX(0,attempts+?) WHERE day=?").bind(Math.ceil(n),"pool:"+day).run();
export const reply=(o,status=200)=>new Response(JSON.stringify(o),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store, private","x-content-type-options":"nosniff"}});
export const flat=(s,n)=>String(s||"").replace(/[\p{Cc}<>]+/gu," ").replace(/\s+/g," ").trim().slice(0,n);
async function visitor(request,env,day){const h=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode([env.CROQUIS_PILOT_KEY||"blackline","search",day,request.headers.get("CF-Connecting-IP")||""].join("|"))));return [...h.slice(0,12)].map(b=>b.toString(16).padStart(2,"0")).join("")}
/** Comprueba origen, tamaño y formato. Devuelve {stop} con la respuesta de error, o {body, reserve}: el cupo se descuenta recién cuando el pedido es válido. */
export async function allowed(request,env,max,name,daily){
 if(request.headers.get("Origin")!==new URL(request.url).origin||request.headers.get("Sec-Fetch-Site")!=="same-origin")return {stop:reply({error:"origin"},403)};
 if(!request.headers.get("Content-Type")?.startsWith("application/json"))return {stop:reply({error:"content type"},415)};
 if(Number(request.headers.get("Content-Length"))>max)return {stop:reply({error:"size"},413)};
 const raw=await request.text();if(raw.length>max)return {stop:reply({error:"size"},413)};
 let body;try{body=JSON.parse(raw)}catch{return {stop:reply({error:"json"},400)}}
 if(!env.AI||!env.CROQUIS_QUOTA)return {stop:reply({error:"unavailable"},503)};
 return {body,reserve:async()=>{
  try{
   const day=new Date().toISOString().slice(0,10),db=env.CROQUIS_QUOTA;
   const mine=await db.prepare("INSERT INTO ai_visitor(day,visitor,attempts) VALUES(?,?,1) ON CONFLICT(day,visitor) DO UPDATE SET attempts=attempts+1 WHERE attempts<? RETURNING attempts").bind(day,await visitor(request,env,day),VISITOR).first();
   if(!mine||!await pool(db,day,COST[name]||0))return false;
   return !!await db.prepare("INSERT INTO ai_daily(day,attempts) VALUES(?,1) ON CONFLICT(day) DO UPDATE SET attempts=attempts+1 WHERE attempts<? RETURNING attempts").bind(name+":"+day,daily).first();
  }catch{return false}
 }};
}

/** La norma académica de Mind y del buscador. */
export const STANDARD=" Hold the standard of the best universities: precise terms, each defined at first use when it is technical; what is established kept apart from what is debated, naming who holds each position when the sources say it; primary sources and scholarship before popular pages; no exaggeration, no commonplaces. If the evidence is weak or indirect, say so.";
