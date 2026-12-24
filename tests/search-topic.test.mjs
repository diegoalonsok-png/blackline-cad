import test from "node:test";
import assert from "node:assert/strict";
import {choose,named,subject,tidy,topic} from "../lib/topic.mjs";
import {icons} from "../functions/search/site-icon.js";
import {rankSources} from "../lib/web-search.mjs";
const page=(title,qid,extract="Texto del artículo sobre "+title+".",o={})=>({title,qid,extract,lang:"en",rank:1,views:0,...o});
test("a namesake, a surname page or a list never wins over the subject people look for",()=>{
 const facts={a:{links:4,text:"family name"},b:{links:190,text:"Argentine writer"},c:{links:12,text:"footballer"},d:{links:1,text:"list"}};
 const best=choose("borges",[page("Borges (surname)","a"),page("Celso Borges","c","Futbolista."),page("Jorge Luis Borges","b"),page("List of Borges","d")],facts);
 assert.equal(best.title,"Jorge Luis Borges");assert.deepEqual(best.others.map(x=>x.title),["Celso Borges"]);
});
test("how much a subject is read settles two pages with the same name",()=>{
 const best=choose("mercado libre",[page("Mercado libre","a","Sistema económico.",{views:300}),page("MercadoLibre","b","Empresa.",{views:4000})],{a:{links:50,text:""},b:{links:30,text:""}});
 assert.equal(best.title,"MercadoLibre");
});
test("a trade beside the name filters the namesakes",()=>{
 const s=subject("miguel angel pintor");assert.equal(s.text,"miguel angel");
 const facts={a:{links:190,text:"pintor, escultor y arquitecto"},b:{links:400,text:"futbolista"}};
 assert.equal(choose(s.text,[page("Miguel Ángel","a"),page("Miguel Ángel (footballer)","b","Footballer.")],facts,s).qid,"a");
});
test("a phrase that is not a subject gets no card, and a slip of one letter still finds it",()=>{
 assert.equal(choose("receta de empanadas",[page("Empanada","a")],{a:{links:60,text:"food"}}),null);
 assert.ok(named("leonardo da vinchi","Leonardo da Vinci")>.7);assert.equal(named("roma","Romario"),0);
});
test("the article follows the language in which the name was written",async()=>{
 const wiki={es:[{pageid:1,title:"Miguel Ángel",fullurl:"https://es.wikipedia.org/wiki/M",extract:"Pintor italiano.",pageprops:{wikibase_item:"Q5"},index:1}],en:[{pageid:2,title:"Michelangelo",fullurl:"https://en.wikipedia.org/wiki/M",extract:"Italian painter.",pageprops:{wikibase_item:"Q5"},index:1}]};
 const fetcher=async u=>{const l=u.hostname.slice(0,2);if(u.hostname==="www.wikidata.org")return Response.json(u.searchParams.get("action")==="wbgetclaims"?{claims:{}}:{entities:{Q5:{sitelinks:{eswiki:{title:"Miguel Ángel"},enwiki:{title:"Michelangelo"}},descriptions:{es:{value:"pintor"}}}}});return Response.json({query:{pages:wiki[l]}})};
 const d=await topic("miguel angel","en",{fetcher});assert.equal(d.entity.title,"Miguel Ángel");assert.equal(d.entity.lang,"es");
});
test("the official front page leads when the search is the name of a site",()=>{
 const rows=[{url:"https://news.example/mercado-libre",title:"Mercado Libre",description:"Mercado Libre creció este año en toda la región según su informe."},{url:"https://www.mercadolibre.com/",title:"Mercado Libre",description:"Sitio de Mercado Libre."}];
 assert.match(rankSources("mercado libre",[{rows,kind:"web",source:"x"}],"es")[0].url,/mercadolibre\.com/);
});
test("pronunciation guides leave the text, dates stay",()=>{
 assert.equal(tidy("Borges ( BOR-hess; Spanish: [ˈboɾxes] ; 24 August 1899 – 14 June 1986) was a writer."),"Borges (24 August 1899 – 14 June 1986) was a writer.");
 assert.equal(tidy("Paris (French: [paʁi]) is the capital."),"Paris is the capital.");
});
test("scaled photos come from either Wikimedia host and nothing else passes",async()=>{
 const {onRequestGet}=await import("../functions/search/picture.js"),old=globalThis.fetch,seen=[];globalThis.fetch=async u=>{seen.push(u.hostname);return new Response("x",{headers:{"Content-Type":"image/jpeg"}})};
 const go=u=>onRequestGet({request:new Request("https://blackline-cad.org/search/picture?u="+encodeURIComponent(u),{headers:{"Sec-Fetch-Site":"same-origin"}})});
 try{assert.equal((await go("https://thumb.wikimedia.org/a.jpg")).status,200);assert.equal((await go("https://upload.wikimedia.org/a.jpg")).status,200);assert.equal((await go("https://evil.example/a.jpg")).status,400);assert.equal((await go("https://thumb.wikimedia.org.evil.example/a.jpg")).status,400)}finally{globalThis.fetch=old}
 assert.deepEqual(seen,["thumb.wikimedia.org","upload.wikimedia.org"]);
});
test("site icons prefer the large raster one",()=>{
 const l=icons('<link rel="icon" href="/a.svg" type="image/svg+xml"><link rel="icon" sizes="32x32" href="/b.png"><link rel="apple-touch-icon" href="c.png">',new URL("https://x.org/"));
 assert.deepEqual(l.map(String),["https://x.org/c.png","https://x.org/b.png"]);
});
