import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {rankSources,findSites} from "../lib/web-search.mjs";
test("bilingual architectural ranking",()=>{
 const result=rankSources("bloques ventanas",[{kind:"web",source:"fixture",rows:[{url:"https://example.com/windows",title:"Window CAD blocks",content:"Architectural windows and blocks for technical drawings."},{url:"https://example.org/news",title:"Sports news",content:"Football match results."}]}],"es");
 assert.equal(result.length,1);assert.match(result[0].title,/Window/);
});
test("empty D1 index is different from unavailable upstream",async()=>{
 const env={SEARCH_TAVILY:"0",SEARCH_PURILI:"0",SEARCH_SEARCHIA:"0",SEARCH_DB:{prepare:()=>({bind:()=>({all:async()=>({results:[]})})})}};
 const r=await findSites(env,"architecture","en");assert.equal(r.unavailable,false);assert.equal(r.scope,"empty");assert.deepEqual(r.diagnostics,[{source:"D1",status:"ok",count:0}]);
});
test("failed D1 reports availability failure",async()=>{
 const env={SEARCH_TAVILY:"0",SEARCH_PURILI:"0",SEARCH_SEARCHIA:"0",SEARCH_DB:{prepare:()=>{throw Error("offline")}}};
 const r=await findSites(env,"architecture","en");assert.equal(r.unavailable,true);assert.deepEqual(r.diagnostics,[{source:"D1",status:"unavailable"}]);
});
test("standalone manifest and explicit cache shell",()=>{
 const manifest=JSON.parse(readFileSync("search/manifest.webmanifest","utf8"));
 assert.equal(manifest.scope,"/search/");assert.equal(manifest.start_url,"/search/");assert.equal(manifest.display,"standalone");
 for(const icon of manifest.icons)assert.ok(readFileSync("."+icon.src).length>0);
 const html=readFileSync("search/index.html","utf8"),worker=readFileSync("search/sw.js","utf8"),headers=readFileSync("_headers","utf8");
 assert.match(html,/rel="manifest"/);assert.match(html,/id="installApp"/);
 assert.ok(worker.includes('req.method!=="GET"'));assert.ok(worker.includes("SHELL.includes(key)"));assert.ok(!worker.includes('"/search/api"'));
 assert.match(headers,/Service-Worker-Allowed: \/search\//);
});
