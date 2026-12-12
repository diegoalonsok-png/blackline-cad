import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const source=readFileSync("search/search.js","utf8");
const start=source.indexOf("function entityKey(");
const end=source.indexOf("let answer=[],report=null;",start);
function setup(){
 const calls=[];
 const context={fold:s=>String(s||"").normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().trim(),URL,URLSearchParams,AbortController,setTimeout,clearTimeout,clean(raw){try{const u=new URL(raw);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password?u:null}catch{return null}},fetch:async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>({query:{pages:[{title:"Andrea Palladio",index:1,fullurl:"https://es.wikipedia.org/wiki/Andrea_Palladio",extract:"Arquitecto italiano"},{title:"Unsafe",fullurl:"javascript:alert(1)"},{title:"Other host",fullurl:"https://example.org/wiki/Palladio"}]}})}}};
 vm.runInNewContext(source.slice(start,end)+";globalThis.run=encyclopediaSearch;globalThis.merge=mergeResults",context);
 return {context,calls};
}
test("direct Wikipedia retrieval in Spanish keeps only actual matching-host links",async()=>{
 const {context,calls}=setup(),controller=new AbortController();
 const rows=await context.run("Andrea Palladio","es",controller.signal);
 assert.equal(rows.length,1);assert.equal(rows[0].source,"Wikipedia");assert.equal(rows[0].title,"Andrea Palladio");
 assert.equal(calls[0].url.hostname,"es.wikipedia.org");assert.equal(calls[0].url.searchParams.get("origin"),"*");
 assert.equal(calls[0].options.credentials,"omit");
});
test("deduplication preserves server ranking and direct fallback",()=>{
 const {context}=setup();const url="https://es.wikipedia.org/wiki/Andrea_Palladio";
 const result=context.merge([{url,title:"Server result"}],[{url,title:"Direct result"},{url:"https://en.wikipedia.org/wiki/Architecture",title:"Architecture"}]);
 assert.equal(result.length,2);assert.equal(result[0].title,"Server result");
});
test("privacy and Quantum routes do not call direct encyclopedia",()=>{
 assert.ok(source.indexOf('if($("localOnly").checked)')<source.indexOf("const wikiJob=quantum?"));
 assert.match(source,/const wikiJob=quantum\?Promise\.resolve\(\):encyclopediaSearch/);
 assert.match(source,/await Promise\.allSettled\(\[webJob,wikiJob\]\)/);
 const html=readFileSync("search/index.html","utf8");
 assert.match(html,/connect-src 'self' https:\/\/en\.wikipedia\.org https:\/\/es\.wikipedia\.org/);assert.match(html,/id="related"/);assert.match(html,/entity-resolver\.js/);
});

test("commercial download and newsletter excerpts cannot become the answer",()=>{const {context}=setup();const url="https://example.com/item";assert.equal(vm.runInNewContext(source.slice(source.indexOf("function reliableExcerpt("),source.indexOf("function mergeResults("))+";reliableExcerpt({url:'https://example.com/item',text:'Tutankamon 3D Models Download for Free in various formats' },[{url:'https://example.com/item'}])"),false);});
