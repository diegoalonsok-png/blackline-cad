import test from "node:test";import assert from "node:assert/strict";import {createRequire} from "node:module";
import {names,facts,sheet} from "../lib/egypt.mjs";import {lay} from "../search/hiero.mjs";
import {chunks,data,onRequestPost as ask} from "../functions/search/answer.js";
const meaning=createRequire(import.meta.url)("../search/meaning.js");
const KING=`{{Infobox pharaoh\n|role=[[Pharaoh]]\n|nomen = ''Imen-hetep'' (Year 1–5){{sfn|Leprohon|2013|pp=104–105}}<br />Amun is satisfied {{Infobox pharaoh/Nomen|Nomen = <hiero>i-mn:n-Htp-nTrw-S38-R19 </hiero>}}\n''Akh-en-Iten''<br />Beneficial to the Aten\n{{Infobox pharaoh/Nomen|Nomen = <hiero>i-t:n:ra-G25-x:n</hiero>}}\n|prenomen_hiero = <hiero>ra-nfr-xpr-Z3-ra-wa:n</hiero>\n|prenomen = ''Nefer-kheperu-Re''\n|horus = ''Ka nakht''{{Infobox pharaoh/Serekh |Horus=[[File:N.png|x22px]]<hiero>U23</hiero>}}\n|reign={{plainlist|\n*1353–1336 BC or\n*1351–1334 BC}}\n|father=[[Amenhotep III]]\n|death_date=1336 BC (aged {{circa}} 38)}}`;
test("a king gets the five names, each form with its own signs and its bibliography",()=>{
 const n=names(KING);assert.equal(n.royal,true);assert.deepEqual(n.list.map(x=>x.key),["horus","nebty","golden","prenomen","nomen"]);
 assert.deepEqual(n.list[4].forms.map(f=>f.signs),["i-mn:n-Htp-nTrw-S38-R19","i-t:n:ra-G25-x:n"]);assert.equal(n.list[3].forms[0].signs,"ra-nfr-xpr-Z3-ra-wa:n");
 assert.equal(n.list[0].forms[0].signs,null,"a name with a sign missing is not drawn");assert.equal(n.list[1].forms.length,0);assert.deepEqual(n.refs,["Leprohon 2013, 104–105"]);
 assert.deepEqual(facts(KING,"en").rows[0],["Reign","1353–1336 BC or 1351–1334 BC"]);
});
test("a prince has one name, never five",()=>{const n=names(`{{Infobox Egyptian dignitary\n|egyptian_name = <hiero>N28-G17-S40 X1-O49</hiero>''ḫꜥ m wꜣst''<br />"He who appears in Thebes"\n|father= [[Ramesses II]]}}`);assert.equal(n.royal,false);assert.equal(n.list.length,1);assert.equal(n.list[0].forms[0].text.length,2);assert.ok(n.list[0].forms[0].signs)});
test("signs are stacked inside their square, and an unknown sign draws nothing",()=>{
 const m=lay("i-t:n:ra-G25-x:n");assert.equal(m.signs.length,7);assert.ok(m.signs.every(g=>g.x>=-60&&g.x<m.w&&g.y>0&&g.y<=m.h+60));assert.deepEqual(m.signs.slice(1,4).map(g=>g.char.codePointAt(0).toString(16)),["133cf","13216","131f3"]);
 assert.equal(lay("i-t:n-QQ99"),null);assert.equal(lay(""),null);for(const h of ["<-Aa1-G43-I9-G43->","i-mn:n-W9*t:F4-:t-A51","q:rw-W:p-d:r:t*H8-nTr-t:H8-R7:t-z:N36","M23:t-L2:t-Y5"])assert.ok(lay(h),h);
});
test("the Spanish sheet uses Spanish facts and the documented names",async()=>{
 const es=`{{Ficha de monarca\n| título = [[Faraón]] de la [[Dinastía XVIII de Egipto]]\n| reinado = c. 1352&nbsp;a.&nbsp;C.\n| padre = [[Amenhotep III]]\n| madre = [[Tiy]]\n}}`;
 const d=await sheet({en:"Akhenaten",es:"Akenatón",lang:"es"},{fetcher:async u=>Response.json({query:{pages:[{revisions:[{slots:{main:{content:u.hostname[0]==="e"&&u.hostname[1]==="s"?es:KING}}}]}]}})});
 assert.equal(d.title,"Faraón de la Dinastía XVIII de Egipto");assert.deepEqual(d.rows.map(r=>r[0]),["Reinado","Padre","Madre"]);assert.equal(d.names.list.length,5);
});
test("a question about age is understood with or without marks and with a slip",()=>{
 for(const q of ["a que edad muerio akenaton?","a que edad murió Akenatón","how old was akhenaten when he died"]){const a=meaning.analyze(q);assert.ok(a.question);assert.ok(a.intents.includes("age"),q);assert.match(a.subject,/^ak\S+$/i)}
 assert.equal(meaning.analyze("akenaton").question,false);
});
test("articles are cut by section without their references, and the box is read as data",()=>{
 const c=chunks("Una introducción suficientemente larga para ser un párrafo entero del artículo.\n== Muerte ==\n"+"Murió en el año diecisiete de su reinado. ".repeat(40)+"\n== Referencias ==\nEsto no debe aparecer nunca en la respuesta porque es una nota.");
 assert.ok(c.length>=3&&c[1].startsWith("Muerte: ")&&!c.join().includes("no debe"));assert.match(data(KING),/death date: 1336 BC \(aged c\. 38\)/);
});
test("the direct answer corrects the question, reads the article and cites it",async()=>{
 const runs=[],AI={run:async(m,p)=>{runs.push(m);if(p.text)return {data:p.text.map((t,i)=>i===0||/aged/.test(t)?[1,0]:[0,1])};return {response:runs.length===1?'{"subject":"Akenatón","query":"¿A qué edad murió Akenatón?"}':"Murió a los 38 años aproximadamente [1]."}}};
 const db={prepare:()=>({bind:()=>({first:async()=>({attempts:1})})})},old=globalThis.fetch;
 globalThis.fetch=async u=>{const p=new URL(u).searchParams,l=new URL(u).hostname.slice(0,2);if(p.get("action")==="wbgetentities")return Response.json({entities:{Q1:{sitelinks:{eswiki:{title:"Akenatón"},enwiki:{title:"Akhenaten"}},descriptions:{}}}});if(p.get("action")==="wbgetclaims")return Response.json({claims:{}});if(p.get("prop")==="revisions")return Response.json({query:{pages:[{revisions:[{slots:{main:{content:KING}}}]}]}});
  return Response.json({query:{pages:[{pageid:1,index:1,title:l==="es"?"Akenatón":"Akhenaten",fullurl:`https://${l}.wikipedia.org/wiki/A`,extract:"Akenatón fue el décimo faraón de la dinastía XVIII de Egipto y murió hacia 1336 a. C.",pageprops:{wikibase_item:"Q1"}}]}})};
 try{const r=await ask({request:new Request("https://blackline-cad.org/search/answer",{method:"POST",headers:{"Content-Type":"application/json",Origin:"https://blackline-cad.org","Sec-Fetch-Site":"same-origin"},body:JSON.stringify({q:"a que edad muerio akenaton?",lang:"es"})}),env:{AI,CROQUIS_QUOTA:db}}),d=await r.json();
  assert.equal(r.status,200);assert.equal(d.query,"¿A qué edad murió Akenatón?");assert.match(d.parts[0][0].text,/38/);assert.ok(d.parts[0][0].ids.every(n=>/wikipedia/.test(d.sources[n-1].url)));assert.ok(runs.includes("@cf/baai/bge-m3"));
 }finally{globalThis.fetch=old}
});
import {calc,prose} from "../functions/search/answer.js";
test("sums are done by code, exactly, and anything else is refused",()=>{
 assert.equal(calc("(4.5*3.2)*1.21"),17.424);assert.equal(calc("0.1+0.2"),.3);assert.equal(calc("2^3^2"),512);assert.equal(calc("-2^2"),-4);assert.equal(calc("sqrt(3^2+4^2)"),5);assert.equal(calc("200*15%"),30);
 for(const x of ["1/0","fetch(1)","2+","3 4 5","(1+2","process.exit"])assert.equal(calc(x),null,x);
});
test("a word problem is answered with the checked figure and keeps the thread",async()=>{
 const seen=[],AI={run:async(m,p)=>{seen.push(p.messages);if(m.includes("gpt-oss")&&seen.length===2)assert.equal(p.reasoning_effort,"low");return {response:seen.length===1?'{"kind":"think","subject":"","query":"¿Cuántas cajas para 14,4 m²?","sums":["4.5*3.2","14.4/1.5"]}':"**Necesitás 10 cajas.**\n- 14,4 m² ÷ 1,5"}}},db={prepare:()=>({bind:()=>({first:async()=>({attempts:1})})})};
 const r=await ask({request:new Request("https://blackline-cad.org/search/answer",{method:"POST",headers:{"Content-Type":"application/json",Origin:"https://blackline-cad.org","Sec-Fetch-Site":"same-origin"},body:JSON.stringify({q:"y cuantas cajas necesito?",lang:"es",past:[{q:"piso de 4,5 x 3,2",a:"14,4 m²"}]})}),env:{AI,CROQUIS_QUOTA:db}}),d=await r.json();
 assert.equal(d.kind,"think");assert.deepEqual(d.sums,["4.5*3.2 = 14.4","14.4/1.5 = 9.6"]);assert.equal(d.parts[0][0].text,"Necesitás 10 cajas.");assert.ok(seen[1].some(m=>m.content.includes("14.4/1.5 = 9.6"))&&seen[1].some(m=>m.role==="assistant"));assert.deepEqual(d.sources,[]);
});
import {readFileSync,readdirSync} from "node:fs";import {table,outline,card} from "../lib/egypt.mjs";
test("every function the search page calls is routed to the server",()=>{const routes=JSON.parse(readFileSync(new URL("../_routes.json",import.meta.url))).include,page=readFileSync(new URL("../search/search.js",import.meta.url),"utf8");for(const f of readdirSync(new URL("../functions/search/",import.meta.url)))if(page.includes(`"/search/${f.replace(".js","")}"`))assert.ok(routes.includes("/search/"+f.replace(".js","")),f)});
const BOX='<p>x</p><table class="infobox vcard"><tbody><tr><th colspan="2" class="cabecera">Gaudí</th></tr><tr><td colspan="2"><img><div class="pie">Retrato en 1878<sup class="reference"><a>[1]</a></sup></div></td></tr><tr><th colspan="2">Información personal</th></tr><tr><th scope="row">Nacimiento</th><td colspan="3">25 de junio de 1852<br>Reus (España)&#160;<span style="display:none">1852</span></td></tr><tr><th scope="row">Obras</th><td><ul><li>Sagrada Familia</li><li>Park Güell</li></ul></td></tr><tr><th scope="row">Movimiento</th><td>Modernismo<sup id="c" class="reference">[2]</sup></td></tr></tbody></table><table><tr><th>No</th><td>No</td></tr></table>';
test("any subject gets its box and its sections, in the order of an encyclopedia",async()=>{
 const t=table(BOX);assert.deepEqual(t.rows,[["Nacimiento","25 de junio de 1852 · Reus (España)"],["Obras","Sagrada Familia · Park Güell"],["Movimiento","Modernismo"]]);assert.equal(t.caption,"Retrato en 1878");assert.deepEqual(table("<p>").rows,[]);
 const long="Una sección con texto suficiente para mostrar su comienzo en la ficha de la persona buscada.",ex="Intro.\n\n\n== Biografía ==\n\n\n=== Infancia ===\n"+long+"\n\n\n== Referencias ==\n"+long;assert.deepEqual(outline(ex),[{title:"Biografía",text:long}]);
 const d=await card({title:"Antoni Gaudí",lang:"es"},{fetcher:async u=>Response.json(u.searchParams.get("action")==="parse"?{parse:{text:BOX}}:{query:{pages:[{extract:ex}]}})});assert.equal(d.rows.length,3);assert.equal(d.sections.length,1);assert.equal(d.names,null);
});
import {fields} from "../functions/search/answer.js";
test("a reply from the model with loose sums is still understood",()=>{const f=fields('{"kind":"think","subject":"piso","query":"¿cuántas \\"cajas\\"?","sums":[4.5*3.2,14.4/1.5]}');assert.equal(f.kind,"think");assert.deepEqual(f.sums,["4.5*3.2","14.4/1.5"]);assert.equal(f.query,'¿cuántas "cajas"?');assert.equal(fields("NONE").kind,"")});
