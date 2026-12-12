import {siteRows} from "../../lib/blackline-public-index.mjs";
const reply=data=>Response.json(data,{headers:{"Cache-Control":"no-store","X-Robots-Tag":"noindex","X-Content-Type-Options":"nosniff"}});
export async function onRequestGet({env}){
 let d1={configured:!!env.SEARCH_DB,reachable:false,documents:null};
 if(env.SEARCH_DB){
  try{
   const row=await env.SEARCH_DB.prepare("SELECT count(*) AS documents FROM search_documents_fts").first();
   const count=Number(row?.documents);
   if(Number.isSafeInteger(count)&&count>=0)d1={configured:true,reachable:true,documents:count};
  }catch{}
 }
 return reply({service:"Blackline Search",snapshot:{documents:siteRows.length,scope:"Blackline public pages"},d1,
  ranking:{exportedPyTorchWeights:true,remoteAgentConfigured:!!(env.SEARCH_AGENT_URL&&env.SEARCH_AGENT_TOKEN),remoteAgentVerified:false},
  providers:{searxngConfigured:!!env.SEARCH_SEARXNG_URL,tavilyEnabled:env.SEARCH_TAVILY!=="0",puriliEnabled:env.SEARCH_PURILI!=="0",searchiaEnabled:env.SEARCH_SEARCHIA!=="0"},
  note:"Configuration only; provider reachability requires a real search. No user queries or credentials are returned."});
}
