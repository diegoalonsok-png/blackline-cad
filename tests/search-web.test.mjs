import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rankSources,answerFrom,findSites} from '../lib/web-search.mjs';

const rows=[
  {title:"Architecture in Madrid",url:"https://unrelated.example/p",description:"Ancient buildings."},
  {title:"Roman aqueducts",url:"https://museum.example/a?utm_source=x",description:"Roman aqueducts transported water to cities by gravity through channels with a gentle slope."},
  {title:"Roman aqueducts and water",url:"https://museum.example/b",description:"Roman aqueducts carried fresh water for drinking and public baths."},
  {title:"Why did Romans build aqueducts?",url:"https://institute.example/a",description:"The Roman aqueducts delivered water to the city from sources in the countryside."},
  {title:"Roman aqueducts",url:"https://museum.example/a",description:"Copy"},
  {title:"Roman aqueducts",url:"https://en.wikipedia.org/x"},
  {title:"Roman aqueducts",url:"javascript:alert(1)"}
];
const q="¿Cómo funcionaban los acueductos romanos?";
test('concepts, ranking, links and cited answers',()=>{
 const found=rankSources(q,[{kind:'web',source:'fixture',rows}]);
 assert.equal(found.length,3);
 assert.equal(new Set(found.slice(0,2).map(r=>new URL(r.url).hostname)).size,2);
 assert(!JSON.stringify(found).includes("utm_"));
 const a=answerFrom(q,found);
 assert(a.length>0);
 assert(a.every(x=>found.some(r=>r.url===x.url&&r.content.includes(x.text))));
 assert.deepEqual(answerFrom(q,found.map(r=>({...r,kind:"academic"}))),[]);
 assert.deepEqual(rankSources('zxxyqqq',[{kind:'web',rows}]),[]);
});
test("query must reach web even when D1 works; errors are isolated",async t=>{
 let bound,called=[];
 t.mock.method(globalThis,'fetch',async (url,o)=>{
  called.push(url);assert.equal(o.method,"POST");assert.equal(o.redirect,"manual");
  if(url.includes("puri.li"))throw Error("offline");
  return Response.json({results:{web:{results:rows}}});
 });
 const env={SEARCH_DB:{prepare:()=>({bind:x=>{bound=x;return {all:async()=>({results:[{title:"Acueductos romanos",url:"https://library.example/r"}]})}}})}};
 const data=await findSites(env,q,"es");
 assert.equal(called.length,3);assert.match(bound,/aqueducts/);
 assert.equal(data.scope,"web");
 assert(data.results.some(r=>r.kind==="own-index"));
 assert(data.answer.length);
});
test("valid partial results survive deadlines and empty sources",async t=>{
 t.mock.method(globalThis,'fetch',async url=>{
  if(url.includes('puri.li'))return Response.json({results:rows});
  return new Promise(()=>{});
 });
 const start=Date.now();
 const data=await findSites({SEARCH_DB:{prepare(){throw Error();}}},q,"es");
 assert.equal(data.results.length,3);
 assert(Date.now()-start<2100);
});
test("D1 remains available during web outages",async t=>{
 t.mock.method(globalThis,'fetch',async()=>new Response("",{status:503}));
 const env={SEARCH_DB:{prepare:()=>({bind:()=>({all:async()=>({results:rows})})})}};
 const data=await findSites(env,q,"es");
 assert.equal(data.scope,"own-index");assert.equal(data.answer.length,0);
 const empty=await findSites({},q,"es");
 assert.equal(empty.unavailable,true);
});
test('deployed weights equal CPU export',()=>{
 const w=JSON.parse(readFileSync(new URL('../research/blackline-search/web-weights.json',import.meta.url)));
 const src=readFileSync(new URL('../lib/web-search.mjs',import.meta.url),'utf8');
 assert.deepEqual(JSON.parse(src.match(/const weights = (\[.*?\])/)[1]),w);
});
test("a specific design credit wins over unrelated buildings and directory metadata",()=>{
 const q="¿Quién diseñó el museo de Bellas Artes de Santiago?";
 const rows=[
  {title:"Antiguo museo de Bellas Artes de Santiago",content:"El museo de Bellas Artes de Santiago fue diseñado por el arquitecto del edificio anterior.",url:"https://example.org/old"},
  {title:"Museo de Bellas Artes de Santiago",content:"Dirección: centro. Arquitecto: nombre. Año: 1910. Enlace: fotografías.",url:"https://example.com/meta"},
  {title:"Museo de Bellas Artes de Santiago",content:"El museo de Bellas Artes de Santiago fue diseñado por un equipo de arquitectos.",url:"https://example.edu/works"},
 ].map(r=>({...r,kind:"web"}));
 assert.deepEqual(answerFrom(q,rows),[{text:rows[2].content,url:rows[2].url}]);
});
test("terms in noise or newsletter prompts never become an answer",()=>{
 const q="arquitectura moderna";
 assert.deepEqual(answerFrom(q,[{title:q,kind:"web",url:"https://example.com",content:"Suscribite a nuestro boletín de arquitectura moderna para estar al día."}]),[]);
});
test('definitions exclude download and course listings',()=>{
 const rows=[{title:'Acero estructural',content:'Descarga gratis el acero estructural para tus dibujos de arquitectura.',url:"https://example.com/",kind:"web"}];
 assert.deepEqual(answerFrom("¿Qué es el acero estructural?",rows),[]);
});

test("keyless provider handles a slow source without charging, persisting or requesting generative text",async t=>{
 let payload,headers;
 t.mock.method(globalThis,'fetch',async (url,o)=>{
  if(url!=="https://api.tavily.com/search")return new Response(null,{status:503});
  payload=JSON.parse(o.body);headers=o.headers;
  return Response.json({results:rows.map(r=>({...r,content:r.description,description:undefined}))});
 });
 const data=await findSites({},q,"es");
 assert.equal(headers["X-Tavily-Access-Mode"],"keyless");
 assert.equal(headers.Authorization,undefined);assert.equal(payload.include_answer,false);
 assert.equal(data.source,"Tavily");assert(data.answer.length);
});

test("French authorship favors informative sources over stock listings",()=>{
  const q="Qui a conçu la Villa Savoye à Poissy ?";
  const description="La Villa Savoye à Poissy a été conçue par Le Corbusier et Pierre Jeanneret.";
  const hits=rankSources(q,[{source:"test",kind:"web",rows:[
    {title:"Villa Savoye à Poissy Stock Photo",url:"https://photos.example/a",description},
    {title:"Villa Savoye",url:"https://museum.example/b",description}
  ]}]);
  assert.equal(hits[0].url,"https://museum.example/b");
  assert.equal(answerFrom(q,hits)[0].url,hits[0].url);
});

test("prefer explicit attribution over an unresolved possessive",()=>{
  const q="¿Quién diseñó el Museo Guggenheim de Bilbao?";
  const hits=["Su diseño del Museo Guggenheim de Bilbao lo lanzó a la fama.",
    "# El Museo Guggenheim de Bilbao fue diseñado por el arquitecto Frank Gehry."].map((content,i)=>({
      title:"Museo Guggenheim de Bilbao",content,url:"https://source"+i+".example/",kind:"web"}));
  assert.match(answerFrom(q,hits)[0].text,/Frank Gehry/);
  assert.deepEqual(answerFrom(q,hits.slice(0,1)),[]);
});

test("a design request avoids real estate adverts but an explicit property search keeps them",()=>{
 const ad={url:"https://classifieds.example/a",title:"Casa de 90 m2 en venta · 3 dormitorios",content:"Venta de casa de 90 m2 con 3 dormitorios en una planta con patio y jardín."};
 const drawing={url:"https://studio.example/b",title:"Planta de vivienda de 90 m²",content:"La planta de la casa de 90m2 organiza tres dormitorios en torno al patio central."};
 const q="planta de casa de 90 m² con 3 dormitorios";
 const output=rankSources(q,[{kind:"web",rows:[ad,drawing]}]);
 assert.deepEqual(output.map(r=>r.url),[drawing.url]);
 assert.deepEqual(answerFrom(q,[{...ad,kind:"web"}]),[]);
 assert.equal(rankSources("casa en venta 90 m2 3 dormitorios",[{kind:"web",rows:[ad]}]).length,1);
});
test("bilingual CAD vocabulary, clean excerpts and object constraints",()=>{
 const rows=[
  {title:"Bloques para CAD en formato DXF",content:"Los bloques de mesas en formato DXF tienen diversas medidas.",url:"https://wrong.example/"},
  {title:"Sliding door block DXF",content:"# **Sliding doors** are available in the [DXF](https://good.example/model) block library.",url:"https://good.example/?utm_medium=test"}
 ];
 const r=rankSources("bloque de puerta corrediza DXF",[{kind:"web",rows}]);
 assert.equal(r.length,1);assert.equal(r[0].url,"https://good.example/");
 assert.equal(r[0].content,"Sliding doors are available in the DXF block library.");
});

import {idiom as searchIdiom,inLanguage} from "../lib/web-search.mjs";
test("la respuesta y los primeros resultados salen en el idioma de la pregunta",()=>{
 const fr="La Villa Savoye est une des dernières maisons de la période dite des villas blanches de l’architecte Le Corbusier.",es="La Villa Savoye es un edificio situado en Poissy, a las afueras de París, que fue proyectado por Le Corbusier.",en="The Villa Savoye was designed by Le Corbusier and is one of the icons of modern architecture in France.";
 assert.deepEqual([fr,es,en,"Villa Savoye"].map(searchIdiom),["fr","es","en",""]);
 const r=inLanguage([{title:"",content:fr},{title:"Villa Savoye",content:""},{title:"",content:es}],[{text:fr},{text:es}],"es");
 assert.deepEqual(r.results.map(x=>x.content),[es,"",fr]);assert.deepEqual(r.answer,[{text:es}]);
});

import {check as checkOverview,onRequestPost as overview} from "../functions/search/overview.js";
test("el resumen con IA sólo deja frases citadas y con números que están en la fuente",()=>{
 const src=[{title:"Villa Savoye",content:"Designed by Le Corbusier, built between 1928 and 1931."},{title:"Poissy",content:"A town near Paris."}];
 assert.deepEqual(checkOverview("**Le Corbusier** designed it [1]. It was built in 1950 [1]. It is near Paris [2]. Nothing cited here. Visit www.x.com now [1]. Out of range [7].",src),[[{text:"Le Corbusier designed it.",ids:[1]},{text:"It is near Paris.",ids:[2]}]]);
 assert.deepEqual(checkOverview("NONE",src),[]);
});
test("el resumen con IA respeta el origen, el tope diario y no gasta sin contador",async()=>{
 const post=(h={},b={})=>new Request("https://blackline-cad.org/search/overview",{method:"POST",headers:{"Content-Type":"application/json",Origin:"https://blackline-cad.org","Sec-Fetch-Site":"same-origin",...h},body:JSON.stringify({q:"who",lang:"en",sources:[1,2].map(n=>({title:"T"+n,content:"Le Corbusier designed the Villa Savoye near Paris, in France."})),...b})});
 let ran=0,left=1;const AI={run:async()=>{ran++;return {choices:[{message:{content:"Le Corbusier designed it [1]."}}]}}},db={prepare:sql=>({bind:()=>({first:async()=>/visitor/.test(sql)||left-->0?{attempts:1}:null})})};
 assert.equal((await overview({request:post({Origin:"https://otro.org"}),env:{AI,CROQUIS_QUOTA:db}})).status,403);assert.equal((await overview({request:post(),env:{AI}})).status,503);assert.equal(ran,0);
 const ok=await overview({request:post(),env:{AI,CROQUIS_QUOTA:db}});assert.equal(ok.status,200);assert.equal((await ok.json()).parts[0][0].ids[0],1);
 assert.equal((await overview({request:post(),env:{AI,CROQUIS_QUOTA:db}})).status,429);assert.equal(ran,1);
});

import {onRequestPost as look} from "../functions/search/look.js";
test("la búsqueda por foto valida la imagen antes de gastar cupo",async()=>{
 let ran=0,used=0;const AI={run:async()=>{ran++;return {choices:[{message:{content:"WHAT: A Barcelona chair.\nSEARCH: \"Barcelona chair\" Mies van der Rohe"}}]}}},CROQUIS_QUOTA={prepare:()=>({bind:()=>({first:async()=>{used++;return {attempts:1}}})})};
 const post=image=>new Request("https://blackline-cad.org/search/look",{method:"POST",headers:{"Content-Type":"application/json",Origin:"https://blackline-cad.org","Sec-Fetch-Site":"same-origin"},body:JSON.stringify({lang:"en",image})});
 assert.equal((await look({request:post("https://x.org/a.jpg"),env:{AI,CROQUIS_QUOTA}})).status,400);assert.deepEqual([ran,used],[0,0]);
 const r=await look({request:post("data:image/jpeg;base64,AAAA"),env:{AI,CROQUIS_QUOTA}});assert.deepEqual(await r.json(),{what:"A Barcelona chair.",query:"Barcelona chair Mies van der Rohe"});
});

test("overview: grouped citations keep the answer, and details never appear without it",()=>{
 const src=[{title:"Ficha",content:"Proyecto: Le Corbusier. Colaborador: Bernhard Hoesli."},{title:"Casa Curutchet",content:"Proyectada por Le Corbusier en 1948 en La Plata."}];
 const a=checkOverview("La Casa Curutchet fue proyectada por Le Corbusier en 1948 [1, 2]. Colaboró Bernhard Hoesli [1].",src);
 assert.match(a[0][0].text,/Le Corbusier/);assert.deepEqual(a[0][0].ids,[1,2]);assert.equal(a[0].length,2);
 assert.deepEqual(checkOverview("Fue proyectada en 1948 por Le Corbusier [1].",src)[0][0].ids,[1,2]);
 assert.deepEqual(checkOverview("La proyectó otro arquitecto en 1951 [1]. Colaboró Bernhard Hoesli [1].",src),[]);
});

test("overview: an uncited sentence is kept only when a source really backs it",()=>{
 const src=[{title:"Sydney Opera House",content:"Designed by Jørn Utzon, a Danish architect, and Ove Arup & Partners, the Sydney Opera House is one of the most distinctive buildings."},{title:"Tours",content:"Book a guided tour of the building."}];
 assert.deepEqual(checkOverview("The Sydney Opera House was designed by the Danish architect Jørn Utzon.",src)[0][0].ids,[1]);
 assert.deepEqual(checkOverview("The Sydney Opera House was designed by Oscar Niemeyer in 1950.",src),[]);
});

test("AI quota: a visitor gets thirty requests a day from tables of its own, not three from the sketch pilot",async()=>{
 const {DatabaseSync}=await import("node:sqlite"),{readFileSync}=await import("node:fs"),{allowed}=await import("../lib/search-ai.mjs");
 const sql=new DatabaseSync(":memory:");sql.exec(readFileSync(new URL("../migrations/ai-quota.sql",import.meta.url),"utf8"));
 const db={prepare:q=>({bind:(...v)=>({first:async()=>sql.prepare(q).get(...v)??null})})};
 const req=()=>new Request("https://blackline-cad.org/axo/plan",{method:"POST",headers:{Origin:"https://blackline-cad.org","Sec-Fetch-Site":"same-origin","Content-Type":"application/json","CF-Connecting-IP":"1.2.3.4"},body:"{}"});
 let ok=0;for(let i=0;i<34;i++)if(await (await allowed(req(),{AI:{},CROQUIS_QUOTA:db},1000,"axo",80)).reserve())ok++;assert.equal(ok,30);
});
