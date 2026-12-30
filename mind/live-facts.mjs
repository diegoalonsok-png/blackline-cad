import {stableFact,refineFact} from '../lib/mind-fact-intent.mjs?v=1';
/* Narrow, deterministic current facts. No language model invents a time or
 * temperature. An explicit web request uses the existing Blackline Search API. */
const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const cities=[['ba','Buenos Aires','America/Argentina/Buenos_Aires',/\b(?:buenos aires|bs\s*as|caba|capital federal|aeroparque)\b/],['madrid','Madrid','Europe/Madrid',/\bmadrid\b/],['london','London','Europe/London',/\b(?:london|londres)\b/],['paris','Paris','Europe/Paris',/\bparis\b/],['tokyo','Tokyo','Asia/Tokyo',/\b(?:tokyo|tokio)\b/],['ny','New York','America/New_York',/\b(?:new york|nueva york)\b/]];
const time=/\b(?:que hora(?: es)?|hora actual|what time(?: is it)?|current time|local time)\b/,weather=/\b(?:que temperatura(?: hace| es| hay)?|cuantos grados(?: hace| hay)|temperatura actual|temperatura en|clima actual|como esta el clima|weather(?: now| in)?|current temperature|temperature in|how hot|how cold)\b/;
const avoid=/\b(?:temperatura de color|temperatura del material|hormigon|curado|soldadura|temperature of the material|color temperature|histori[ac]|historical|ayer|manana|tomorrow|yesterday|pronostico|forecast)\b/;
const checkWeb=/\b(?:internet|web|online|en linea|google)\b/;
const askWeb=/\b(?:busca\w*|busqu\w*|fija\w*|consulta\w*|mir[ae]\w*|search|look up|check|browse)\b/;
// Only forward the public question; never notes, model outputs, addresses or attachments.
// Personal requests still use Mind conversation, not an automatic internet lookup.
const privateTopic=/\b(?:mi|mis|my|our)\s+(?:direccion|telefono|correo|cuenta|dni|domicilio|password|contrasena|tarjeta|historia clinica|diagnostico|address|phone|email|account|medical|diagnosis|client|cliente|proyecto|project|archivo|file|hija|hijo|daughter|son)\b|\b(?:dni|cuit|cuil|passport|pasaporte|ssn|password|contrasena)\b/;
const sensitive=q=>privateTopic.test(fold(q))||/@/.test(q)||/\b(?:\d[ -]?){8,}\b/.test(q);
const fresh=/\b(?:hoy|ahora|actualmente|actual|actuales|ultim[oa]s?|reciente[s]?|este ano|latest|currently|today|right now|this year|current|recent)\b/;
const publicFact=/\b(?:noticias?|president[ea]s?|ministro[s]?|gobernador[ae]?s?|alcalde[s]?|prime minister|mayor|governor|president|news|resultado[s]?|marcador|score|cotizacion|tipo de cambio|exchange rate|dolar|euro|inflacion|inflation|precio[s]?|price[s]?|eleccion(?:es)?|election[s]?|poblacion|population|version|release|lanzamiento|horario[s]?|schedule|pronostico|forecast)\b/;
const followQuestion=/^(?:y\s+|entonces\s+|and\s+|then\s+)(?:que|quien|cuando|donde|como|cuanto[s]?|cual(?:es)?|what|who|when|where|how|which|why|por que)\b/;
export function liveIntent(q,old=[]){
 const s=fold(q),web=checkWeb.test(s)&&askWeb.test(s),previous=old.at(-1);
 if(sensitive(q))return web?{kind:'private'}:null;
 let target=q,base=s,prior=previous?.liveQuery;
 // Follow-ups do not forward a private chat: only a prior explicit fact query.
 const follow=web&&!time.test(s)&&!weather.test(s)&&/^(?:y\s+)?(?:si\s+)?(?:te\s+)?(?:fija\w*|busca\w*|consulta\w*|mir[ae]\w*|check|search|look up|browse)(?:\s+(?:lo|eso|en|the|it|on|internet|web|online|google|por|please|favor|podes|you|can|if))*$/.test(s);
 if(follow){if(prior?.kind==='current')return prior;if(prior?.kind==='search')return prior;if(previous?.q&&/^(?:quien|que|cuando|donde|como|cuanto[s]?|cual(?:es)?|por que|what|who|where|when|how|which|why)\b/.test(fold(previous.q))&&!sensitive(previous.q)&&!previous.doc&&!previous.pic&&!previous.draw&&!previous.skill){target=previous.q;base=fold(target)}else return {kind:'clarify'}}
 const T=time.test(base),W=weather.test(base);
 if((T||W)&&!avoid.test(base)){
  const found=cities.filter(c=>c[3].test(base));
  if(found.length!==1)return {kind:'clarifyCity',time:T,weather:W};
  const [city,name,zone]=found[0];return {kind:'current',city,name,zone,time:T,weather:W};
 }
 const stable=stableFact(web&&follow?target:q,prior?.fact);
 if(!web&&stable)return {kind:'search',query:stable.question,fact:stable};
 if(!web&&prior?.kind==='search'&&followQuestion.test(s)&&!sensitive(prior.query)&&s.length<160)return {kind:'search',query:(prior.query+' — '+q).slice(0,400)};
 if(!web&&fresh.test(s)&&publicFact.test(s)&&!/^\s*(?:redact|escrib|traduc|crea|write|translate|draw|dibuja|design)/.test(s)&&!avoid.test(s))return {kind:'search',query:q.slice(0,400)};
 if(web){if(!follow){target=q.replace(/^\s*(?:por favor\s+)?(?:busc[aáe]|consulta|mir[aáe]|search|look up|check|browse)(?:\s+(?:en|on|the|internet|web|online|google|por|favor|sobre|about))*/i,'').trim();if(!target)return {kind:'clarify'}}
  const f=stableFact(target,prior?.fact);return {kind:'search',query:target.slice(0,400),...(f?{fact:f}:{})}}
 return null
}
const clock=(ts,zone,lang)=>new Intl.DateTimeFormat(lang==='es'?'es-AR':'en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(ts);
const stamp=(ts,zone,lang)=>new Intl.DateTimeFormat(lang==='es'?'es-AR':'en-GB',{timeZone:zone,day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(ts);
const safeUrl=s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}};
// A citation ID is not evidence by itself. Require content words actually
// present in its cited excerpts (including names, negation and predicates).
// This is deliberately conservative, especially across languages; it does
// not establish truth. If the wording is unsupported, return the excerpts.
const COMMON=new Set('a an the of to and in on at by for from as is are was were be been it its that this these those de del la las los el un una unos unas en al y o por para con se su sus que fue es son era ser segun according'.split(' '));
const words=s=>fold(s).split(' ').filter(w=>w&&!COMMON.has(w)&&(/^[a-z]{3,}$/.test(w)||w==='no'));
export function supportedText(text,excerpts){
 const need=words(text),source=new Set(words(excerpts.join(' ')));
 if(!need.length)return false;
 return need.every(w=>source.has(w)||(w.length>=6&&[...source].some(x=>x.length>=6&&x.slice(0,-1)===w.slice(0,-1))));
}
const clean=(s,n)=>String(s||'').replace(/[\p{Cc}<>]+/gu,' ').replace(/\s+/g,' ').trim().slice(0,n);
export async function answerLive(intent,{lang='es',fetcher=fetch,now=()=>Date.now(),signal}={}){
 const t=(e,s)=>lang==='es'?s:e,say=text=>({parts:[[{text,ids:[]}]],sources:[]}),parts=[],sources=[],append=(text,ids=[])=>parts.push([{text,ids}]);
 if(intent.kind==='private')return say(t('Please rephrase the public question without personal information before searching the web.','Reformulá la pregunta pública sin datos personales antes de buscar en internet.'));
 if(intent.kind==='clarify')return say(t('What should I search for on the web?','¿Qué querés que busque en internet?'));
 if(intent.kind==='clarifyCity')return say(t('Which city and country?','¿De qué ciudad y país?'));
 if(intent.kind==='current'){
  if(intent.time)append(t(`In ${intent.name} it is ${clock(now(),intent.zone,lang)} local time (device clock converted to the city time zone).`,`En ${intent.name} son las ${clock(now(),intent.zone,lang)} (hora local calculada con el reloj del dispositivo).`));
  if(intent.weather){
   let d=null;if(intent.city==='ba')try{const r=await fetcher('/mind/current-weather?city=ba',{cache:'no-store',credentials:'omit',signal});if(r.ok)d=await r.json()}catch{}
   const at=Date.parse(d?.observedAt),age=now()-at,url='https://aviationweather.gov/data/metar/?ids=SABE&decoded=yes';
   if(d?.station==='SABE'&&d.source===url&&typeof d.temperatureC==='number'&&Number.isFinite(d.temperatureC)&&d.temperatureC>=-80&&d.temperatureC<=65&&age>=-120000&&age<=7200000){sources.push({title:'NOAA Aviation Weather Center · Aeroparque (SABE)',url});append(t(`Aeroparque (SABE) observed ${d.temperatureC} °C at ${stamp(at,intent.zone,lang)} local time. This is a station observation, not a citywide forecast.`,`En Aeroparque (SABE) se registraron ${d.temperatureC} °C a las ${stamp(at,intent.zone,lang)} (hora local). Es una observación de estación, no un pronóstico de toda la ciudad.`),[1])}
   else append(intent.city==='ba'?t('I could not verify a recent temperature at Aeroparque. I will not guess.','No pude verificar una temperatura reciente de Aeroparque. No voy a inventar un valor.'):t('I do not yet have a verified live temperature source for that city.','Todavía no tengo una fuente verificada de temperatura en vivo para esa ciudad.'));
  }
  return {parts,sources}
 }
 if(intent.kind==='search'){
  const lookup=async q=>{try{const r=await fetcher('/search/api',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',cache:'no-store',signal,body:JSON.stringify({q,lang,category:'general',research:true,...(intent.fact?{mindFactQuery:intent.fact.question}:{})})});if(r.ok)return await r.json()}catch{}return null};
  let d=await lookup(intent.query);
  if(intent.fact){const valid=(d?.mindFacts||[]).filter(x=>safeUrl(x.url)&&typeof x.text==='string'&&x.text.length>=24&&x.text.length<=420&&['institution-page','institution-excerpt','encyclopedia'].includes(x.source));
   if(!valid.some(x=>x.source==='institution-page')&&!signal?.aborted){const next=await lookup(refineFact(intent.fact));for(const x of next?.mindFacts||[])if(safeUrl(x.url)&&typeof x.text==='string'&&x.text.length>=24&&x.text.length<=420&&['institution-page','institution-excerpt','encyclopedia'].includes(x.source)&&!valid.some(z=>z.url===x.url))valid.push(x);if(!d?.results?.length)d=next||d}
   if(valid.length){const years=valid.map(x=>typeof x.year==='string'&&/^\d{4}$/.test(x.year)&&x.text.includes(x.year)?x.year:null).filter(Boolean);if(['opening','launch','publication'].includes(intent.fact.aspect)&&new Set(years).size>1)append(t('The sources give different years; here are their statements.','Las fuentes indican años distintos; te muestro lo que dice cada una.'));
    for(const x of valid.slice(0,4)){sources.push({title:String(x.title).slice(0,180),url:safeUrl(x.url)});append(x.text,[sources.length])}
    append(valid.some(x=>x.source==='institution-page')?t('Retrieved from public pages and any indicated encyclopedia reference.','Pasajes recuperados de páginas públicas y, cuando corresponde, de la enciclopedia indicada.'):t('Available excerpts or encyclopedia references; not independently confirmed by a primary source.','Fragmentos o referencias enciclopédicas disponibles; no pude confirmarlos de forma independiente con una fuente primaria.'));return {parts,sources,synthesis:false}}
  }
  const seen=new Set(),found=(Array.isArray(d?.results)?d.results:[]).filter(x=>{const url=safeUrl(x.url);if(!url||!String(x.title||'').trim()||seen.has(url))return false;seen.add(url);return true}).slice(0,4);
  if(!found.length)return say(t('Blackline Search did not return verified sources for this query. I cannot confirm the answer.','Blackline Search no devolvió fuentes para esta consulta. No puedo confirmar la respuesta.'));
  // The existing Search overview shares the same daily AI budget. Only real web
  // excerpts are eligible; catalog metadata is never a current-fact synthesis.
  const evidence=found.filter(x=>x.kind==='web').map(x=>({title:clean(x.title,140),content:clean(x.content,900),url:safeUrl(x.url)})).filter(x=>x.content.length>40);
  if(d?.scope==='web'&&evidence.length>=2&&!signal?.aborted){
   let o=null;try{const r=await fetcher('/search/overview',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',cache:'no-store',signal,body:JSON.stringify({q:intent.query.slice(0,300),lang,purpose:'mind-web',sources:evidence.map(({title,content})=>({title,content}))})});if(r.ok)o=await r.json()}catch{}
   // Independently reject missing/invalid citations. Numerical assertions need
   // support from one of the cited excerpts; absence or quota failure falls back.
   const valid=Array.isArray(o?.parts)&&o.parts.length>0&&o.parts.every(line=>Array.isArray(line)&&line.length&&line.every(p=>typeof p.text==='string'&&p.text.length>0&&p.text.length<=900&&Array.isArray(p.ids)&&p.ids.length&&p.ids.every(n=>Number.isInteger(n)&&n>0&&n<=evidence.length)&&supportedText(p.text,p.ids.map(id=>evidence[id-1].title+' '+evidence[id-1].content))&&(p.text.match(/\d+(?:[.,]\d+)*/g)||[]).every(n=>p.ids.some(id=>(evidence[id-1].title+' '+evidence[id-1].content).includes(n)))));
   if(valid){for(const x of evidence)sources.push({title:x.title,url:x.url});for(const line of o.parts)parts.push(line);append(t('Summary of retrieved web excerpts; check the linked sources for date, context or conflicting reports.','Síntesis de fragmentos recuperados de internet; consultá las fuentes enlazadas para comprobar fechas, contexto o discrepancias.'));return {parts,sources,synthesis:true}}
  }
  append(d?.scope==='academic'||d?.scope==='own-index'?t('Blackline Search found catalog or index references, not a live web answer.','Blackline Search encontró referencias de catálogo o índice, no una respuesta actual de internet.'):t('Blackline Search results. These are retrieved sources/snippets, not a verified synthesis.','Resultados de Blackline Search. Son fuentes y fragmentos recuperados, no una síntesis verificada.'));
  for(const x of found){sources.push({url:safeUrl(x.url),title:String(x.title).slice(0,180)});append(String(x.title).slice(0,180)+(x.content?' — '+String(x.content).slice(0,500):''),[sources.length])}
  return {parts,sources}
 }
 return say(t('I could not verify that current fact.','No pude verificar ese dato actual.'))
}
