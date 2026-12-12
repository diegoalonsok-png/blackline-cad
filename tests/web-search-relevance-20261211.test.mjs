import {test} from "node:test";
import assert from "node:assert/strict";
import {rankSources,findSites} from "../lib/web-search.mjs";

const group=rows=>[{kind:"web",source:"fixture",rows}];
const row=(url,title,content)=>({url,title,content});
const disabled={SEARCH_TAVILY:"0",SEARCH_PURILI:"0",SEARCH_SEARCHIA:"0"};
const db=results=>({prepare:()=>({bind:()=>({all:async()=>({results})})})});
test("natural question ignores conversational wrapper",()=>{
 const hits=rankSources("Me podrías explicar qué es el hormigón armado y para qué sirve",group([row("https://example.edu/concrete","Hormigón armado","El hormigón armado combina hormigón y barras de acero.")]),"es");
 assert.equal(hits.length,1);
});
test("Spanish CAD query retrieves English technical documents",()=>{
 assert.equal(rankSources("bloques puertas CAD",group([row("https://example.edu/doors","Dynamic door blocks","Door blocks for CAD drawings with adjustable dimensions.")]),"es").length,1);
 assert.equal(rankSources("bloques puertas CAD",group([row("https://example.org/music","Music","A collection of orchestral music.")]),"es").length,0);
});
test("empty healthy D1 is not an upstream outage",async()=>{
 const r=await findSites({...disabled,SEARCH_DB:db([])},"vitruvio","es");
 assert.equal(r.scope,"empty");assert.equal(r.unavailable,false);
});
test("local results do not suppress catalogues",async()=>{
 const r=await findSites({...disabled,SEARCH_DB:db([row("https://example.edu/vitruvius","Vitruvius","Roman architect")])},"vitruvio","es",[],[["fixture",async()=>[row("https://example.org/book","Vitruvio","Edición de Vitruvio")]]]);
 assert.equal(r.results.length,2);assert.equal(r.scope,"own-index");
});
test("no available sources is still an outage",async()=>{
 const r=await findSites(disabled,"vitruvio","es");
 assert.equal(r.unavailable,true);
});
