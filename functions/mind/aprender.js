// Blackline Mind aprende de su uso: votos útil / no útil y fuentes citadas, en cuentas anónimas sobre páginas públicas.
import {vote,save,TABLE} from "../../lib/mind-learn.mjs";
const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}});
export async function onRequestPost({request,env}){
 if(!env.CROQUIS_QUOTA)return J({ok:false},503);
 if((request.headers.get("content-length")|0)>4000)return J({ok:false},413);
 if(env.CROQUIS_RATE_LIMIT){try{const {success}=await env.CROQUIS_RATE_LIMIT.limit({key:"aprender:"+(request.headers.get("CF-Connecting-IP")||"")});if(!success)return J({ok:false},429)}catch{}}
 let body=null;try{body=await request.json()}catch{}const v=vote(body);if(!v||v.v===0)return J({ok:false},400);
 try{await save(env.CROQUIS_QUOTA,v);return J({ok:true})}catch{return J({ok:false},500)}}
/** Lo que aprendió, en cifras: las fuentes más útiles y las menos, sin textos ni personas. */
export async function onRequestGet({env}){const out={sources:[],worst:[]};try{const db=env.CROQUIS_QUOTA;await db.prepare(TABLE).bind().run();
 const top=await db.prepare("SELECT key,up,down,cited FROM mind_learn WHERE key LIKE 'host:%' ORDER BY (up-down) DESC, cited DESC LIMIT 20").bind().all(),low=await db.prepare("SELECT key,up,down,cited FROM mind_learn WHERE key LIKE 'host:%' AND down>up ORDER BY (down-up) DESC LIMIT 10").bind().all();
 out.sources=(top.results||[]).map(x=>({site:x.key.slice(5),up:x.up,down:x.down,cited:x.cited}));out.worst=(low.results||[]).map(x=>({site:x.key.slice(5),up:x.up,down:x.down}))}catch{out.empty=true}
 return new Response(JSON.stringify(out),{headers:{"content-type":"application/json; charset=utf-8","cache-control":"public, max-age=120","x-content-type-options":"nosniff"}})}
