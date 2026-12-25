// Lo medido en los últimos 30 días, en cuentas por día. No hay textos ni personas que mostrar: no se guardan.
import {percentile} from "../../lib/mind-stats.mjs";
import {CAST} from "./think.js";
export async function onRequestGet({env}){const out={days:[],models:Object.fromEntries(Object.entries(CAST).map(([k,v])=>[k,v[0].split("/").pop()])),cap:5000};
 try{const from=new Date(Date.now()-30*864e5).toISOString().slice(0,10),r=await env.CROQUIS_QUOTA.prepare("SELECT day,k,v FROM mind_daily WHERE day>=? ORDER BY day").bind(from).all(),D=new Map();for(const x of r.results||[]){if(!D.has(x.day))D.set(x.day,{});D.get(x.day)[x.k]=x.v}out.days=[...D].map(([day,m])=>({day,...m,p50:percentile(m,.5),p95:percentile(m,.95)}))}catch(e){out.empty=true}
 return new Response(JSON.stringify(out),{headers:{"content-type":"application/json; charset=utf-8","cache-control":"public, max-age=60","x-content-type-options":"nosniff"}})}
