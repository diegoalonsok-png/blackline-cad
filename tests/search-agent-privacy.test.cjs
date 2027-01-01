const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const src=fs.readFileSync("functions/search/api.js","utf8").replace(/^import .*$/gm,"").replace("export async function onRequest","async function onRequest");
const make=fetch=>new Function("fetch",src+"\nreturn {onRequest,featuresFor,rankedReply};")(fetch);
const rows=[{title:"Generic art",content:"Art history",url:"https://example.org/a"},{title:"Leonardo da Vinci",content:"Leonardo da Vinci painter and inventor",url:"https://example.com/b"}];
test("relevance-first local ranking prioritizes exact title over generic first result",async()=>{
 const {rankedReply}=make(()=>{throw Error("network disabled")});
 const d=await (await rankedReply({},"Leonardo da Vinci",rows,"web",null,{})).json();
 assert.equal(d.results[0].title,"Leonardo da Vinci");assert.equal(d.agent,"local-ranking");
 assert.ok(!("features" in d.results[0]));
});
test("ranker receives only numeric features and weights",async()=>{
 let sent;const {rankedReply}=make(async(url,opts)=>{sent=JSON.parse(opts.body);return Response.json({engine:"pytorch-rank-v1",order:[1,0]})});
 const d=await (await rankedReply({SEARCH_AGENT_URL:"https://rank.example.com/rank",SEARCH_AGENT_TOKEN:"a".repeat(32)},"Leonardo da Vinci",rows,"web",null,{learn:true})).json();
 assert.deepEqual(Object.keys(sent).sort(),["action","features","weights"]);
 assert.equal(d.agent,"pytorch");assert.equal(d.results[0].title,"Leonardo da Vinci");
 assert.ok(!JSON.stringify(sent).includes("Leonardo"));
});
test("protected search never falls back to public sources",async()=>{
 const {onRequest}=make(()=>{throw Error("no network expected")});
 const request=new Request("https://blackline-cad.org/search/quantum-api",{method:"POST",headers:{Origin:"https://blackline-cad.org","Content-Type":"application/json"},body:JSON.stringify({q:"example",category:"general"})});
 assert.equal((await onRequest({request,env:{},quantum:true})).status,503);
});
