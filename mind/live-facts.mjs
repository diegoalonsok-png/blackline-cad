/* Narrow, deterministic current facts. No language model invents a time or
 * temperature. An explicit web request uses the existing Blackline Search API. */
const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const cities=[['ba','Buenos Aires','America/Argentina/Buenos_Aires',/\b(?:buenos aires|bs\s*as|caba|capital federal|aeroparque)\b/],['madrid','Madrid','Europe/Madrid',/\bmadrid\b/],['london','London','Europe/London',/\b(?:london|londres)\b/],['paris','Paris','Europe/Paris',/\bparis\b/],['tokyo','Tokyo','Asia/Tokyo',/\b(?:tokyo|tokio)\b/],['ny','New York','America/New_York',/\b(?:new york|nueva york)\b/]];
const time=/\b(?:que hora(?: es)?|hora actual|what time(?: is it)?|current time|local time)\b/,weather=/\b(?:que temperatura(?: hace| es| hay)?|cuantos grados(?: hace| hay)|temperatura actual|temperatura en|clima actual|como esta el clima|weather(?: now| in)?|current temperature|temperature in|how hot|how cold)\b/;
const avoid=/\b(?:temperatura de color|temperatura del material|hormigon|curado|soldadura|temperature of the material|color temperature|histori[ac]|historical|ayer|manana|tomorrow|yesterday|pronostico|forecast)\b/;
const checkWeb=/\b(?:internet|web|online|en linea|google)\b/;
const askWeb=/\b(?:busca\w*|busqu\w*|fija\w*|consulta\w*|mir[ae]\w*|search|look up|check|browse)\b/;
export function liveIntent(q,old=[]){
 const s=fold(q),web=checkWeb.test(s)&&askWeb.test(s),previous=old.slice(-4).reverse().find(m=>m.liveQuery||(!checkWeb.test(fold(m.q))&&m.q));
 let target=q,base=s,prior=previous?.liveQuery;
 // Follow-ups do not forward a private chat: only a prior explicit fact query.
 const follow=web&&!time.test(s)&&!weather.test(s)&&/^(?:y\s+)?(?:si\s+)?(?:te\s+)?(?:fija\w*|busca\w*|consulta\w*|mir[ae]\w*|check|search|look up|browse)(?:\s+(?:lo|eso|en|the|it|on|internet|web|online|google|por|please|favor|podes|you|can|if))*$/.test(s);
 if(follow){if(prior?.kind==='current')return prior;if(previous?.q){target=previous.q;base=fold(target)}else return {kind:'clarify'}}
 const T=time.test(base),W=weather.test(base);
 if((T||W)&&!avoid.test(base)){
  const found=cities.filter(c=>c[3].test(base));
  if(found.length!==1)return {kind:'clarifyCity',time:T,weather:W};
  const [city,name,zone]=found[0];return {kind:'current',city,name,zone,time:T,weather:W};
 }
 if(web){if(!follow){target=q.replace(/^\s*(?:por favor\s+)?(?:busc[aáe]|consulta|mir[aáe]|search|look up|check|browse)(?:\s+(?:en|on|the|internet|web|online|google|por|favor|sobre|about))*/i,'').trim();if(!target)return {kind:'clarify'}}
  return {kind:'search',query:target.slice(0,400)}}
 return null
}
const clock=(ts,zone,lang)=>new Intl.DateTimeFormat(lang==='es'?'es-AR':'en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(ts);
const stamp=(ts,zone,lang)=>new Intl.DateTimeFormat(lang==='es'?'es-AR':'en-GB',{timeZone:zone,day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(ts);
const safeUrl=s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}};
export async function answerLive(intent,{lang='es',fetcher=fetch,now=()=>Date.now(),signal}={}){
 const t=(e,s)=>lang==='es'?s:e,say=text=>({parts:[[{text,ids:[]}]],sources:[]}),parts=[],sources=[],append=(text,ids=[])=>parts.push([{text,ids}]);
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
  let d=null;try{const r=await fetcher('/search/api',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',cache:'no-store',signal,body:JSON.stringify({q:intent.query,lang,category:'general',research:true})});if(r.ok)d=await r.json()}catch{}
  const found=(Array.isArray(d?.results)?d.results:[]).filter(x=>safeUrl(x.url)&&String(x.title||'').trim()).slice(0,4);
  if(!found.length)return say(t('Blackline Search did not return verified sources for this query. I cannot confirm the answer.','Blackline Search no devolvió fuentes para esta consulta. No puedo confirmar la respuesta.'));
  append(t('Blackline Search results. These are retrieved sources/snippets, not a verified synthesis.','Resultados de Blackline Search. Son fuentes y fragmentos recuperados, no una síntesis verificada.'));
  for(const x of found){sources.push({url:safeUrl(x.url),title:String(x.title).slice(0,180)});append(String(x.title).slice(0,180)+(x.content?' — '+String(x.content).slice(0,500):''),[sources.length])}
  return {parts,sources}
 }
 return say(t('I could not verify that current fact.','No pude verificar ese dato actual.'))
}
