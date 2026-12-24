// Shared by the search page and the same-origin web ranker. No network or storage.
(function(root){
"use strict";
const server=typeof module!=="undefined"&&module.exports;
const model=server?require("./semantic-vectors.js"):root.BlacklineVectors;
const alphabet="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_";
const norm=s=>String(s??"").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase();
const words=s=>norm(s).match(/[\p{L}\p{N}]+/gu)||[];
const unique=xs=>[...new Set(xs)];
const vectors=new Map();
function vector(term){
 if(!model||!Object.hasOwn(model,term))return null;
 if(!vectors.has(term))vectors.set(term,Int8Array.from([...model[term]],c=>alphabet.indexOf(c)-31));
 return vectors.get(term);
}
// Average the strongest term alignments. Missing proper nouns, numbers and
// formats contribute zero and cannot turn into semantic matches.
function similarity(query,document){
 const targets=unique(document).map(vector).filter(Boolean).slice(0,48);
 if(!targets.length)return 0;
 let total=0;
 for(const term of query){
   const a=vector(term);
   if(!a)continue;
   let best=0;
   for(const b of targets){
     if(a===b){best=1;break}
     let dot=0;
     for(let i=0;i<a.length;i++)dot+=a[i]*b[i];
     best=Math.max(best,dot/961);
   }
   if(best>.58)total+=Math.min(1,best);
 }
 return total/Math.max(1,query.length);
}
const filler=new Set(words("a al con de del el la los las lo y o en entre que quien quienes cual cuales como por para donde cuando cuanto cuanta cuantos cuantas es son fue fueron era sera ser se su sus ha han hay nos me mi una un unos unas favor mas sobre acerca explicame explica explicar podrías puedes podes podría puedes decir explicar explicas quiero necesito dame quiero saber quisiera decime contame ver mostrame mostrar buscar busca busco porfa and or about the a an is are was were has have had did do does will be to it of in at for which what how who why where when please can would could you tell me i want know many much explain show find search difference differences between vs versus comparar compare diferencia diferencias diferencian comparison compared qui ou quelle quel quand pour dans est du des les une et qu"));
const isMedia=t=>/^(?:foto|fotos|fotografia|fotografias|imagen|imagenes|picture|pictures|photo|photos|image|images)$/.test(t);
// Operators are constraints even on sources which ignore the provider syntax.
function filters(q){
 const sites=[],phrases=[],excluded=[],formats=[];
 const rest=q.replace(/(?:^|\s)site:([a-z0-9.-]+)(?=\s|$)/ig,(_,x)=>{sites.push(x.toLowerCase().replace(/^www\./,""));return " "})
   .replace(/(?:^|\s)filetype:([a-z0-9]{2,8})(?=\s|$)/ig,(_,x)=>{formats.push(x.toLowerCase());return " "})
   .replace(/(?:^|\s)-([\p{L}][\p{L}\p{N}_-]*)/gu,(_,x)=>{excluded.push(norm(x));return " "})
   .replace(/["“]([^"”]{2,160})["”]/g,(_,x)=>{phrases.push(words(x).join(" "));return " "+x+" "}).trim();
 return {rest,sites,phrases,excluded,formats,active:!!(sites.length||phrases.length||excluded.length||formats.length)};
}
function accepts(f,r){
 if(!f?.active)return true;
 let url;try{url=new URL(r?.url)}catch{return false}
 if(!["http:","https:"].includes(url.protocol))return false;
 const text=" "+words(r.title+" "+r.content).join(" ")+" ";
 return (!f.sites.length||f.sites.some(site=>url.hostname===site||url.hostname.endsWith("."+site)))&&
   (!f.formats.length||f.formats.some(ext=>url.pathname.toLowerCase().endsWith("."+ext)))&&
   f.phrases.every(s=>text.includes(" "+s+" "))&&!f.excluded.some(t=>text.includes(" "+words(t).join(" ")+" "));
}
function analyze(raw){
 const q=String(raw||"").trim().slice(0,400);
 const constraints=filters(q);
 const clean=constraints.rest.replace(/^[¿¡\s]*(?:hola[,! ]+)?(?:por favor[, ]+)?(?:(?:me\s+)?(?:podr[ií]a[s]?|puedes|pod[eé]s)\s+(?:explicar(?:me)?|decir(?:me)?|buscar(?:me)?|encontrar(?:me)?|mostrar(?:me)?|contar(?:me)?)|(?:could|would|can) you (?:please )?(?:tell me|explain|find|show me|search for)|(?:please )?(?:find me|show me|tell me))\s+/i,"").trim();
 const text=norm(clean),parts=clean.match(/[\p{L}\p{N}²]+/gu)||[];
 const intents=[];
 const person=/\b(?:quien(?:es)?|who|qui|arquitect[oa] de|autor de|designed by whom)\b/.test(text);
 const date=/\b(?:cuando|en que (?:ano|fecha|siglo)|when|what year|quand|quelle annee)\b/.test(text);
 const place=/\b(?:donde|ubicacion|where|location|ou se)\b/.test(text);
 const age=/\b(?:(?:que|cual) (?:era su |es su |fue su )?edad|cuantos anos (?:tenia|tiene|vivio)|how old|(?:what|at what) age)\b/.test(text);
 const compare=/\b(?:compar(?:a|ar|e|ison|acion)|diferencia[s]?|diferencian|distingue|differences?|differ|versus|vs)\b/.test(text);
 if(compare)intents.push("compare");
 if(person)intents.push("person");
 if(date)intents.push("date");
 if(place)intents.push("place");
 if(age)intents.push("age");
 if(!intents.length&&/\b(?:capital(?:e)? (?:de|del|of|du|des|city of))\b/.test(text))intents.push("capital");
 if(!intents.length&&/\b(?:que (?:es|son|significa)|what (?:is|are)|definition|definicion)\b/.test(text))intents.push("definition");
 if(/\b(?:para que (?:sirve|se usa)|used for|purpose of|what does it do)\b/.test(text))intents.push("use");
 if(!intents.length&&/\b(?:cuanto|cuanta|cuantos|cuantas|how many|how much)\b/.test(text))intents.push("quantity");
 if(!intents.length&&/\b(?:como|how|por que|why|comment|explicame|explica|explicar|explain)\b/.test(text))intents.push("how");
 const media=parts.some(t=>isMedia(norm(t)));
 const roles=/^(?:diseno|disenada?|disenado|proyecto|proyectada?|proyectado|autor|autora|inventor|invento|inventado|inventada|descubrio|descubierto|compuso|compuesta|invented|discovered|composed|pinto|painted|arquitect[oa]s?|escribio|escrito|construyo|construid[oa]|creo|creado|fund[oa]|fundo|inauguro|architect|architects|author|designed|built|created|wrote|written|by|founded|concu|concue|architecte)$/;
 const location=/^(?:esta|estan|queda|quedan|encuentra|ubicacion|ubica|situada?|situado|ubicad[oa]|localiza|sita|located|situated|location|stands|situee?)$/;
 const work=parts.filter(t=>{
   const k=norm(t);
   if(filler.has(k)||isMedia(k))return false;
   if((person||date||place)&&roles.test(k))return false;
   if((place||date)&&location.test(k))return false;
   if((date||place)&&/^(?:nacio|murio|born|died|nacimiento|muerte)$/.test(k))return false;
   if(age&&/^(?:he|she|they|el|ella|edad|anos?|tenia|tiene|vivio|murio|muerio|mureo|fallecio|died|dead|age|old|years?|death|muerte|morir)$/.test(k))return false;
   if(date&&/^(?:ano|fecha|siglo|year|date|annee)$/.test(k))return false;
   if(intents.includes("quantity")&&/^(?:tiene|tienen|posee|poseen|have|has|total)$/.test(k))return false;
   if(intents.includes("use")&&/^(?:sirve|usa|used|purpose)$/.test(k))return false;
   if(compare&&/^(?:distingue|differ|dibujo|modelado|drawing|modelling|modeling)$/.test(k))return false;
   if(intents.includes("how")&&/^(?:funcionan?|funcionaban?|funcionamiento|work|works|function|funciona)$/.test(k))return false;
   return true;
 });
 const subject=work.slice(0,14).join(" ")||clean.replace(/[¿?]/g,"").trim();
 const keys=unique(words(subject));
 const concept=keys.filter(k=>vector(k));
 const images=media&&!intents.length&&parts.some(t=>!isMedia(norm(t))&&!filler.has(norm(t)));
 return {clean,subject,keys,intents,compare,images,concept,constraints,
   credit:person&&parts.some(t=>roles.test(norm(t))),
   question:intents.length>0||/[?¿]/.test(q)||parts.length>2&&/^(?:(?:a|en|de|con|por|para|desde|hasta|at|in|on|from|for) )?(?:que|cual(?:es)?|cuant[oa]s?|quien(?:es)?|what|which|whose|whom|did|does|did) /.test(text)};
}
const signals={
 age:/\b(?:aged \d|(?:a los|con|tenia|tuvo) (?:unos |entre |casi )?\d+ (?:y \d+ )?anos|\d+ anos de edad|edad de \d|\d+ years old|age of \d)/,
 quantity:/\b\d+(?:[.,]\d+)?\s*(?:%|metros?|kilometros?|km|m2|m3|mil|millones?|million|billion|personas|habitantes|people|years?|anos?|metros|meters?|floors?|pisos?|plantas?|habitaciones?|rooms?|bedrooms?|dormitorios?|banos?|bathrooms?)\b/,
 capital:/\b(?:es (?:la )?capital|capital de|is (?:the )?capital|capital (?:city )?of|est la capitale|capitale de)\b/,
 person:/\b(?:obra de|(?:proyectad|disenad|cread|escrit|construid|fundad|inventad|descubiert|compuest|pintad)[ao]s? (?:en [0-9]+ )?por|escribio|invento|pinto|compuso|descubrio|wrote|(?:designed|written|built|created|composed|invented|painted|discovered|founded) by|concue? par)\b/,
 place:/\b(?:ubicad[oa]s?|situad[oa]s?|se (?:encuentra|ubica|localiza)|localizad[ao]|queda en|esta en|located|situated|stands in|lies in|situee?|in the (?:city|town|suburb))\b/,
 date:/\b(?:[1-9]\d{2,3}|(?:siglo|century) [ivxlcd]+)\b/,
 compare:/\b(?:mientras|diferencia|comparacion|a diferencia|en cambio|frente a|amb[oa]s|whereas|while|unlike|compared|contrast|difference|both|rather than|versus|vs)\b/,
 definition:/\b(?:es|son|era|consiste|denomina|sistema|combina|is|are|refers|means|consists|combines|est)\b/,
 use:/\b(?:para|sirve|permite|utiliza|se usa|aplica|used|purpose|allows|enables|helps|provides)\b/,
 how:/\b(?:mediante|funciona|consiste|gracias|permite|debido|porque|a traves|using|works|by|through|because|enables)\b/
};
// Pick explicit evidence for each part, including direct encyclopedia excerpts.
// Keep sentences intact. Never combine unrelated names just because vectors align.
function passages(p,rows){
 if(!p.intents.length||!p.keys.length)return [];
 const pool=[];
 for(const [i,r] of rows.slice(0,30).entries()){
   if(r.kind!=="web"||!r.content||!r.url)continue;
   const title=new Set(words(r.title));
   const seen=new Set();
   for(const chunk of r.content.split(/(?<=[!?])\s+|(?<!\b[A-Za-z]\.)(?<=\.)\s+(?=\p{Lu}|\d)/u)){
     const s=chunk.trim(),t=norm(s);
     if(s.length<32||s.length>415||(!/[.!?]["»”)]?$/.test(s)&&s.length>220)||/[|#]|\.\.\.|…|https?:|^\p{Ll}|[?]$/u.test(s))continue;
     if(/\b(?:subscribe|suscrib\w*|free download|descargar|newsletter|stock photo|buy now|boletin|sign in|for sale|en venta|cookies?|add to cart|traductor|translator)\b/.test(t))continue;
     if(seen.has(t))continue;seen.add(t);
     const w=words(s),keys=new Set(w);
     const hit=p.keys.filter(k=>keys.has(k)).length/p.keys.length;
     const context=p.keys.filter(k=>keys.has(k)||title.has(k)).length/p.keys.length;
     if(context<.75||hit<.5)continue;
     if(p.compare&&(p.keys.length<2||hit<.85))continue;
     const covers=p.intents.filter(k=>{
       if(k==="person"&&!p.credit)return /\b(?:es|fue|era|is|was|were|etait|est)\b/.test(t);
       if(k==="person"){
         if(/^(?:su|sus|his|her|its|their)\b/.test(t))return false;
         return signals.person.test(t)||/\b(?:arquitect[oa]s?|architects?|autor|author|architecte)\s+(?:(?:fue|es|was|is|eran|were)\s+)?\p{Lu}|\p{Lu}\p{Ll}+\s+(?:diseñó|proyectó|construyó|designed|built|created|invented|founded)\b/u.test(s);
       }
       if(k==="capital"&&hit<1)return false;
       if(k==="date"&&/\b(nacio|born)\b/.test(norm(p.clean))&&!/\b(nacio|born|nacimiento)\b/.test(t))return false;
       if(k==="date"&&/\b(murio|died)\b/.test(norm(p.clean))&&!/\b(murio|died|fallecio|muerte)\b/.test(t))return false;
       if(k==="date"&&/\b(?:constru|inaugur|built|opened)/.test(norm(p.clean))&&!/\b(?:construi|construy|construccion|inaugur|edificad|built|complet|open|erect|construct)/.test(t))return false;
       return signals[k].test(t);
     });
     if(covers.length)pool.push({text:s,url:r.url,covers,score:hit+.18*similarity(p.keys,w)+.23*covers.length-.012*i-(s.length>310?.1:0)});
   }
 }
 const used=new Set(),out=[];
 for(const c of pool.sort((a,b)=>b.score-a.score)){
   const covers=c.covers.filter(k=>!used.has(k));
   if(!covers.length)continue;
   out.push({url:c.url,text:c.text,covers});
   covers.forEach(k=>used.add(k));
   if(used.size===p.intents.length||out.length===3)break;
 }
 return out.sort((a,b)=>p.intents.indexOf(a.covers[0])-p.intents.indexOf(b.covers[0]));
}
const api={analyze,similarity,passages,words,accepts};
if(server)module.exports=api;
else root.BlacklineMeaning=api;
})(typeof window==="undefined"?{}:window);
