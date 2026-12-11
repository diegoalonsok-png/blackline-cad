import {onRequest as search} from "./api.js";
const fail=(error,status)=>new Response(JSON.stringify({error}),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store, private","Referrer-Policy":"no-referrer"}});
export async function onRequest({request,env}){
 // This flag may only be enabled AFTER the edge WAF and overwrite transform
 // are installed and tested. Never trust a client-supplied header on its own.
 if(env.SEARCH_QUANTUM_READY!=="1"||!env.SEARCH_QUANTUM_SEARXNG_URL)return fail("quantum unavailable",503);
 if(new URL(request.url).hostname!=="blackline-cad.org"||request.cf?.tlsVersion!=="TLSv1.3"||request.headers.get("X-Blackline-TLS-Group")!=="X25519MLKEM768")return fail("protected TLS required",403);
 // Dedicated origin must enforce the hybrid group in its TLS configuration.
 return search({request,env:{SEARCH_SEARXNG_URL:env.SEARCH_QUANTUM_SEARXNG_URL,SEARCH_PROVIDER_TOKEN:env.SEARCH_QUANTUM_PROVIDER_TOKEN,SEARCH_AGENT_URL:env.SEARCH_AGENT_URL,SEARCH_AGENT_TOKEN:env.SEARCH_AGENT_TOKEN},quantum:true});
}
