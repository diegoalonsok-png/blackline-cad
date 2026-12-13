"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const m=require("../search/meaning.js"),visual=require("../search/visual-match.js");
const load=async()=>import("../lib/web-search.mjs");
const read=name=>fs.readFileSync("search/"+name,"utf8");
const win={BlacklineMeaning:m};
for(const file of ["cad-data.js","visual-data.js","images.js","summary-ai.js"])vm.runInNewContext(read(file),{window:win,URL});
const data=win.BlacklineCadData,index=win.BlacklineVisualData;
const db=require("../search/cad-search.js").create(data);
const group=rows=>[{kind:"web",source:"fixture",rows}];
const row=(title,content,id)=>({kind:"web",title,content,url:"https://"+id+".example/"});
const q="¿Me podés decir quién fue el arquitecto que proyectó la Villa Savoye y dónde está ubicada?";
const architect=row("Villa Savoye","La Villa Savoye fue diseñada por Le Corbusier y Pierre Jeanneret.","studio");
const location=row("Villa Savoye en Francia","La Villa Savoye está situada en Poissy, a las afueras de París.","guide");
const date=row("Villa Savoye","La Villa Savoye se construyó entre 1928 y 1931.","archive");
test("topic extraction preserves the subject and separates simultaneous questions",async()=>{
 const a=m.analyze(q);assert.equal(a.subject,"Villa Savoye");assert.deepEqual(a.intents,["person","place"]);
 assert.equal(m.analyze("Who designed Villa Savoye and when was it built?").subject,"Villa Savoye");
 const {rankSources,answerFrom}=await load();
 const hits=rankSources(q,group([date,location,row("Villa Paz","La Villa Paz está situada en Córdoba.","wrong"),architect]));
 assert.equal(hits.length,3);
 const answer=answerFrom(q,hits);
 assert.deepEqual(answer.map(r=>r.url),[architect.url,location.url]);
 assert.deepEqual(answerFrom(q,[date]),[]);
 assert.deepEqual(answerFrom(q,[location]),[{url:location.url,text:location.content}]);
 assert.equal(answerFrom("¿Quién diseñó la Villa Savoye y cuándo se construyó?",hits).length,2);
});
test("comparisons require both sides, not a product listing",async()=>{
 const {rankSources,answerFrom}=await load();
 const question="¿Me podés explicar en qué se diferencia el dibujo CAD del modelado BIM?";
 const both=row("Comparación CAD y BIM","Mientras que el CAD se centra en el dibujo, BIM incluye información del edificio.","compare");
 const hits=rankSources(question,group([both,row("CAD","CAD para dibujar planos.","unrelated")]));
 assert.equal(hits.length,1);assert.equal(answerFrom(question,hits)[0].text,both.content);
});
test("general topics retain place, biographical and country constraints",async()=>{
 const {rankSources,answerFrom}=await load();
 const query="¿Cuál es la capital de Argentina?";
 const right=row("Buenos Aires","La ciudad de Buenos Aires es la capital de Argentina.","country");
 const hits=rankSources(query,group([right,row("Canberra","Canberra es la capital de Australia.","other")]));
 assert.deepEqual(hits.map(r=>r.url),[right.url]);
 assert.equal(answerFrom(query,hits)[0].text,right.content);
 assert.equal(m.analyze("¿Quién inventó la imprenta?").subject,"imprenta");
 assert.equal(m.analyze("¿Cómo funciona la fotosíntesis?").subject,"fotosíntesis");
 assert.equal(m.analyze("¿Cuándo nació Leonardo da Vinci?").subject,"Leonardo da Vinci");
 assert.equal(m.analyze("¿Cómo comprimir imágenes?").images,false);
});
test("learned associations recover cross-language paraphrases with no literal hits",async()=>{
 const {rankSources}=await load();
 for(const [query,text] of [["pérdida calor techo","Roofing and thermal insulation"],["peldaños huella","Stair treads"],["pilares compresión","Column support"],["filtraciones humedad","Waterproofing leaks"],["insonorización ruido","Soundproofing techniques"]]){
   const hits=rankSources(query,group([row(text,text,"relevant"),row("City guide","Where to eat on a budget.","wrong")]));
   assert.equal(hits.length,1,query);assert.equal(hits[0].title,text);
 }
 const thermal=row("Thermal insulation","Thermal insulation materials for roofs.","thermal");
 assert.equal(rankSources("aislación acústica",group([thermal])).length,0);
 assert.equal(rankSources("aislación acústica DXF 3D",group([thermal])).length,0);
});
test("exact phrase, exclusion, domain and extension operators remain hard constraints",async()=>{
 const {rankSources}=await load();
 const q='"arquitectura romana" site:museo.example filetype:pdf -venta';
 const rows=["https://a.museo.example/a.pdf","https://museo.example.fake/b.pdf","https://museo.example/c","https://museo.example/d.pdf","https://museo.example/e.pdf"].map((url,i)=>({url,title:i===4?"Romana arquitectura":"Arquitectura romana",content:i===3?"Venta de libros":"Catálogo"}));
 assert.deepEqual(rankSources(q,group(rows)).map(r=>r.url),[rows[0].url]);
});
test("three public queries use original wording, the subject and a concise question in one pass",async t=>{
 const {findSites}=await load();
 const sent=[];
 t.mock.method(globalThis,"fetch",async(url,o)=>{
   const body=JSON.parse(o.body);sent.push(body.q||body.query);
   return Response.json({results:url.includes("searchia")?{web:{results:[location]}}:[architect]});
 });
 const d=await findSites({},q,"es");assert.equal(sent.length,3);
 assert.ok(sent.includes(q)&&sent.includes("Villa Savoye")&&sent.includes(m.analyze(q).clean));
 assert.equal(d.answer.length,2);
});
test("an empty local index is healthy and independent catalogues can supplement it",async()=>{
 const {findSites}=await load();
 const env={SEARCH_TAVILY:"0",SEARCH_SEARCHIA:"0",SEARCH_PURILI:"0",SEARCH_DB:{prepare:()=>({bind:()=>({all:async()=>({results:[]})})})}};
 assert.equal((await findSites(env,"Vitruvio","es")).unavailable,false);
 const out=await findSites(env,"Vitruvio","es",[],[["Books",async()=>[row("Vitruvio","Obras de Vitruvio","library")]]]);
 assert.equal(out.scope,"academic");assert.equal(out.answer.length,0);
});
test("CAD phrases preserve room, area, opening type and dimensional constraints",()=>{
 for(const q of ["casa en ele de noventa metros cuadrados con dos dormitorios","plano casa 90 metros 2 dormitorios","vivienda 90 m² con dos piezas"]){
   const r=db.search(q).rows;assert.equal(r[0]?.item.id,"T-2D-L-090e",q);assert.ok(r.every(x=>x.item.beds===2));
 }
 assert.equal(db.search("necesito una puerta que se deslice en 3d").rows[0].item.id,"bl-arch3d-sliding-door");
 assert.equal(db.search("imágenes del Panteón de Roma").rows[0].item.view,"floor");
 const items=db.search("bloques de aberturas en tres dimensiones","blocks").rows;
 assert.ok(items.length>5&&items.every(x=>x.item.dim==="3D"&&["doors","windows"].includes(x.item.cat)));
});
test("all visual descriptors point at actual, previewable, approved entries",()=>{
 for(const type of ["plans","blocks"]){
   const ids=data[type].filter(x=>x.image).map(x=>x.id);
   assert.deepEqual(Object.keys(index[type]).sort(),Array.from(ids).sort());
   assert.ok(Object.values(index[type]).every(h=>/^[\w-]{49}$/.test(h)));
   const rows=visual.rank(index[type][ids[0]],data,index,type);
   assert.equal(rows.length,ids.length);assert.equal(rows[0].distance,0);
   assert.equal(visual.rank(index[type][ids[0]],data,index,type,new Set([type+"/"+ids[2]]))[0].item.id,ids[2]);
 }
});
test("flat images are rejected and polarity reversal preserves the same shape",()=>{
 const pixels=new Uint8Array(96*96);
 assert.equal(visual.describe(pixels,96,96),null);
 for(let x=12;x<70;x++)for(let y=20;y<83;y++)if(y===20||x===12||y===82||x===69)pixels[y*96+x]=255;
 const hash=visual.describe(pixels,96,96);assert.equal(hash.length,49);
 assert.equal(visual.describe(pixels.map(x=>255-x),96,96),hash);
});
test("image results require allowed hosts, attribution and title evidence",()=>{
 const pic=(title,license="CC BY-SA 4.0",host="upload.wikimedia.org")=>({title:"File:"+title+".jpg",imageinfo:[{mime:"image/jpeg",thumburl:"https://"+host+"/thumb.jpg",descriptionurl:"https://commons.wikimedia.org/wiki/File:"+encodeURIComponent(title)+".jpg",extmetadata:{LicenseShortName:{value:license},Artist:{value:"<b>Auteur</b>"},ImageDescription:{value:"Villa Savoye"}}}]});
 const rows=win.BlacklineImages.candidates(m.analyze("fotos de Villa Savoye"),[pic("Villa Savoye"),pic("Villa Savoye"),pic("Landscape"),pic("Villa Savoye night",""),pic("Villa Savoye day","CC0","bad.example")]);
 assert.equal(rows.length,1);assert.equal(rows[0].credit,"Auteur");assert.equal(rows[0].license,"CC BY-SA 4.0");
});
test("local synthesis must cite a real excerpt, cannot invent years or supply URLs",async()=>{
 const ok={id:0,quote:date.content,text:"La Villa Savoye se construyó entre 1928 y 1931."};
 const check=win.BlacklineSummary.validate;
 assert.equal(check({claims:[ok,{...ok,id:1},{...ok,text:ok.text.replace("1928","2025")},{...ok,quote:"No such quote appears in the source."},{...ok,text:ok.text+" https://evil.example"}]},[date]).length,1);
 assert.equal(await win.BlacklineSummary.available("es"),false);
 let created=0,destroyed=0;
 win.LanguageModel={availability:async()=>"downloadable",create:async()=>{created++;return {prompt:async()=>JSON.stringify({claims:[ok]}),destroy(){destroyed++}}}};
 assert.equal((await win.BlacklineSummary.summarize(q,"es",[date],new AbortController().signal)).length,0);
 assert.equal(created,0);
 win.LanguageModel.availability=async()=>"available";
 assert.equal((await win.BlacklineSummary.summarize(q,"es",[date],new AbortController().signal))[0].url,date.url);
 assert.equal(destroyed,1);
});
test("complete evidence can return without waiting for a stalled provider",async()=>{
 const {findSites}=await load(),env={SEARCH_PURILI:"0",SEARCH_TAVILY:"0",SEARCH_SEARCHIA:"0"};
 const start=performance.now();
 const data=await findSites(env,q,"es",[["Fast","web",async()=>[architect,location]],["Slow","web",()=>new Promise(()=>{})]]);
 assert.equal(data.answer.length,2);
 assert.ok(performance.now()-start<1500);
});
test("incomplete evidence keeps the window open for the rest of the question",async()=>{
 const {findSites}=await load(),env={SEARCH_PURILI:"0",SEARCH_TAVILY:"0",SEARCH_SEARCHIA:"0"};
 const data=await findSites(env,q,"es",[["First","web",async()=>[architect,date]],["Second","web",()=>new Promise(resolve=>setTimeout(()=>resolve([location]),410))]]);
 assert.deepEqual(data.answer.map(x=>x.url),[architect.url,location.url]);
});
