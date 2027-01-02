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
/* Clima dicho de cualquier manera: «temperatura bs as», «cómo está el tiempo en Córdoba», «¿llueve mañana?». Lo que queda después de sacar las palabras del tema es el lugar. */
const SKY=/\b(?:temperatura|clima|pronostico|grados|calor|frio|llueve|llover|llovera|lluvia|nieva|nevar|viento|humedad|tiempo (?:hace|hoy|manana|en|va|hay)|(?:esta|estara) el tiempo|weather|temperature|forecast|raining|rain|snow|hot|cold|degrees)\b/,SKYASK=/\b(?:pronostico|forecast|que|cual|cuant\w*|como|hace|hay|va|hoy|ahora|manana|actual|esta|estara|llueve|llovera|what|how|is|will|now|today|tomorrow|en|in)\b/,NOSKY=/\b(?:color|material|hormigon|curado|soldadura|horno|agua|cuerpo|fiebre|ambiente|confort|aislacion|calefaccion|aire acondicionado|concrete|oven|body|water|histori\w*|ayer|yesterday|promedio|average|cambio climatico|climate change|escalera|rampa|angulo|giro|stair\w*|angle|rotat\w*|vidrio|losa|muro|pared|cubierta|techo|obra|proyecto|calcul\w*|disen\w*|cocin\w*|hierve|ebullicion|fusion|maxima historica|record)\b/;
const FILL=new Set('que cual es la el los las un una de del a al y o hay hace haciendo va van hacer ser esta estan estara estaran como cuantos cuantas cuanto cuanta grados grado temperatura clima tiempo pronostico calor frio llueve llover llovera lluvia lluvias nieva nevar nieve viento humedad hoy ahora manana pasado actual actualmente mismo momento noche tarde dia fin semana proximos dias en por para favor me podes puedes decir decime dime sabes saber quiero ver tiene tienen hey hola mind si no se espera cual sera ciudad celsius centigrados what is the how in at for now today tomorrow weather temperature forecast rain raining snow hot cold degrees will it be like right tell me please currently current of there tonight week weekend you know'.split(' '));
/* Un error de tipeo en la palabra que importa no cambia la pregunta: «termperatura», «pronostco», «wheater». Sólo palabras largas, que no se confunden con otras. */
const KEYS=['temperatura','temperature','pronostico','cotizacion','forecast','weather'];const far=(a,b)=>{const m=a.length,n=b.length,D=Array.from({length:m+1},(_,i)=>[i,...Array(n).fill(0)]);for(let j=1;j<=n;j++)D[0][j]=j;for(let i=1;i<=m;i++)for(let j=1;j<=n;j++){D[i][j]=Math.min(D[i-1][j]+1,D[i][j-1]+1,D[i-1][j-1]+(a[i-1]===b[j-1]?0:1));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])D[i][j]=Math.min(D[i][j],D[i-2][j-2]+1)}return D[m][n]};
export const mend=q=>String(q||'').replace(/[\p{L}]{6,14}/gu,w=>{const f=fold(w);if(KEYS.includes(f)||KEYS.some(k=>f===k+'s'))return w;for(const k of KEYS)if(Math.abs(k.length-f.length)<=2&&f[0]===k[0]&&far(f,k)<=(k.length>8?2:1))return k;return w});
export function skyIntent(q){q=mend(q);let s=fold(q);/* Una palabra sola, o la manera de todos los días. */if(/^(?:el )?(?:clima|pronostico|temperatura|weather|forecast)$/.test(s)||/^(?:como (?:esta|va a estar|viene) el dia|que dia hace|como esta afuera|(?:necesito|llevo|hace falta|do i need(?: an)?) (?:el |un )?(?:paraguas|umbrella|abrigo|campera))(?: hoy| manana)?$/.test(s))return {kind:'weather',place:'',when:/manana/.test(s)?1:0,rain:/paraguas|umbrella/.test(s),week:/pronostico|forecast/.test(s)};if(!SKY.test(s)||NOSKY.test(s)||s.length>140)return null;const raw=String(q).replace(/[¿?¡!.,;:()"«»]+/g,' ').split(/\s+/).filter(Boolean),keep=[];let started=false,done=false;for(const w of raw){const f=fold(w),x=!f||FILL.has(f);if(!x){if(done)return null;keep.push(w);started=true}else if(started&&/^(?:de|del|la|las|los|el)$/.test(f))keep.push(w);else if(started)done=true}
 while(keep.length&&FILL.has(fold(keep.at(-1))))keep.pop();const place=keep.join(' '),known=cities.find(c=>c[3].test(fold(place)));if(keep.length>4||!known&&!SKYASK.test(s))return null;
 return {kind:'weather',place:known&&known[0]==='ba'?'Buenos Aires':place,when:/\bpasado manana\b/.test(s)?2:/\b(?:manana|tomorrow)\b/.test(s)?1:0,rain:/\b(?:lluev\w*|llov\w*|lluvi\w*|rain\w*|paraguas|umbrella)\b/.test(s),week:/\b(?:semana|proximos|pronostico|forecast|week)\b/.test(s)}}
/* Dólar en la Argentina, hoy. Otras monedas, otros años y las opiniones siguen por la conversación. */
const DOLLAR=/\b(?:dolar|dolares|dollar)\b/,DOLLARASK=/\b(?:cuanto|a cuanto|cotiza\w*|precio|valor|esta|hoy|ahora|blue|oficial|mep|ccl|tarjeta|how much|rate|today)\b/,NODOLLAR=/\b(?:euro|real|peso mexicano|mexic\w*|chile\w*|colomb\w*|uruguay\w*|peru\w*|brasil\w*|histori\w*|ayer|manana|va a|futuro|invert\w*|conviene|compr[ao]r?|vend[eo]r?|por que|porque|why|should|19\d\d|20\d\d|metro|m2|presupuest\w*|obra|construc\w*)\b/;
export function dollarIntent(q){const s=fold(q);return DOLLAR.test(s)&&DOLLARASK.test(s)&&!NODOLLAR.test(s)&&s.length<90?{kind:'dollar',only:(s.match(/\b(?:blue|oficial|mep|ccl|tarjeta)\b/)||[''])[0]}:null}
/** De quién o de qué habla una repregunta sin nombre propio. Si pregunta por una persona (qué hizo, dónde nació) y la respuesta anterior nombró a su autor, es ese autor; si no, el tema de la pregunta anterior. */
const AGENT=/\b(?:proyectad[oa]s?|diseñad[oa]s?|dise[ñn][oó]|proyect[oó]|obra|obras|escrit[oa]s?|escribi[oó]|fundad[oa]s?|fund[oó]|construid[oa]s?|pintad[oa]s?|compuest[oa]s?|designed|built|written|founded|painted|composed|work)\s+(?:por|de|del arquitecto|de la arquitecta|by|of)\s+((?:\p{Lu}[\p{L}'’.-]*)(?:\s+(?:(?:de|del|la|van|der|von|da|di|le|y)\s+)*\p{Lu}[\p{L}'’.-]*)*)/u,
 PERSON=/\b(?:hizo|hicieron|obras?|proyectos?|edificios?|naci[oó]|muri[oó]|vivi[oó]|estudi[oó]|escribi[oó]|dise[ñn][oó]|proyect[oó]|construy[oó]|pint[oó]|fue|era|su vida|biograf\w*|works?|buildings?|born|died|lived|studied|wrote|designed|built|his|her|their)\b/;
export function followSubject(q,previous){const s=fold(q);if(/\p{Lu}\p{Ll}{2,}/u.test(String(q).replace(/^[¿¡\s]*\p{Lu}/u,'')))return '';const who=AGENT.exec(String(previous?.text||'').replace(/\s+/g,' '))?.[1]?.trim(),about=previous?.liveQuery?.fact?.subject||'';
 if(who&&PERSON.test(s)&&(!about||fold(who)!==fold(about)))return who.slice(0,80);return about.slice(0,120)}
export function liveIntent(q,old=[]){q=mend(q);
 const s=fold(q),web=checkWeb.test(s)&&askWeb.test(s),previous=old.at(-1);
 if(sensitive(q))return web?{kind:'private'}:null;
 const usd=dollarIntent(q);if(usd)return usd;
 let target=q,base=s,prior=previous?.liveQuery;
 // Follow-ups do not forward a private chat: only a prior explicit fact query.
 const follow=web&&!time.test(s)&&!weather.test(s)&&/^(?:y\s+)?(?:si\s+)?(?:te\s+)?(?:fija\w*|busca\w*|consulta\w*|mir[ae]\w*|check|search|look up|browse)(?:\s+(?:lo|eso|en|the|it|on|internet|web|online|google|por|please|favor|podes|you|can|if))*$/.test(s);
 if(follow){if(prior?.kind==='current')return prior;if(prior?.kind==='search')return prior;if(previous?.q&&/^(?:quien|que|cuando|donde|como|cuanto[s]?|cual(?:es)?|por que|what|who|where|when|how|which|why)\b/.test(fold(previous.q))&&!sensitive(previous.q)&&!previous.doc&&!previous.pic&&!previous.draw&&!previous.skill){target=previous.q;base=fold(target)}else return {kind:'clarify'}}
 const T=time.test(base)&&!/\b(?:sale|pone|abre|abren|cierra|cierran|empieza|comienza|termina|juega|juegan|llega|sunrise|sunset|open|close|start|play)\b/.test(base),W=weather.test(base);if(!T&&!web){const k=cities.filter(c=>c[3].test(base)),sky=skyIntent(q);if(sky&&!(W&&k.length===1&&k[0][0]==='ba'&&!sky.when&&!sky.rain&&!sky.week))return sky;if(prior?.kind==='weather'&&/^(?:y|and)\s+(?:en|in|manana|tomorrow|pasado|hoy|today|a)\b/.test(s)&&s.length<50){const p=q.replace(/^\s*(?:y|and)\s+/i,'').replace(/[¿?]/g,''),n=skyIntent('clima '+p);if(n)return {...n,place:n.place||prior.place}}}
 if((T||W)&&!avoid.test(base)){
  const found=cities.filter(c=>c[3].test(base));
  if(found.length!==1&&!T)return null;
  if(found.length!==1)return {kind:'clarifyCity',time:T,weather:W};
  const [city,name,zone]=found[0];return {kind:'current',city,name,zone,time:T,weather:W};
 }
 const stable=stableFact(web&&follow?target:q,prior?.fact);
 if(!web&&stable)return {kind:'search',query:stable.question,fact:stable};
 /* Una repregunta sin nombre («¿y qué otras obras hizo?») habla de lo último que se dijo: de la persona que nombró la respuesta o del tema de la pregunta. */
 if(!web&&prior?.kind==='search'&&followQuestion.test(s)&&!sensitive(prior.query)&&s.length<160){const about=followSubject(q,previous);if(about)return {kind:'search',query:(q.replace(/^[¿¡\s]*(?:y|entonces|and|then)\s+/i,'').replace(/[?!¿¡]+/g,'').trim()+' '+about).slice(0,400)};const bare=q.replace(/^[¿¡\s]*(?:y|entonces|and|then)\s+/i,'').replace(/[?!¿¡]+/g,'').trim();return {kind:'search',query:(/\p{Lu}\p{Ll}{2,}/u.test(bare.replace(/^\p{Lu}/u,''))?bare:prior.query+' — '+q).slice(0,400)}}
 if(!web&&fresh.test(s)&&publicFact.test(s)&&!/^\s*(?:redact|escrib|traduc|crea|write|translate|draw|dibuja|design)/.test(s)&&!avoid.test(s))return {kind:'search',query:q.slice(0,400)};
 if(web){if(!follow){target=q.replace(/^\s*(?:por favor\s+)?(?:busc[aáe]|consulta|mir[aáe]|search|look up|check|browse)(?:\s+(?:en|on|the|internet|web|online|google|por|favor|sobre|about))*/i,'').trim();if(!target)return {kind:'clarify'}}
  const f=stableFact(target,prior?.fact);/* Lo que se busca, sin el pedido de buscar. */const lean=target.replace(/^\s*(?:me|nos|lo|la)?\s*(?:en\s+)?(?:la\s+)?(?:internet|web|red|google|online)\s*(?:sobre|acerca de|de|about|for)?\s+/i,'').trim();return {kind:'search',query:(lean.length>2?lean:target).slice(0,400),...(f?{fact:f}:{})}}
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
const LOOK={clearsky:['clear sky','despejado'],fair:['mostly clear','algo nublado'],partlycloudy:['partly cloudy','parcialmente nublado'],cloudy:['cloudy','nublado'],fog:['fog','niebla'],lightrain:['light rain','lluvia débil'],rain:['rain','lluvia'],heavyrain:['heavy rain','lluvia fuerte'],sleet:['sleet','aguanieve'],snow:['snow','nieve'],thunder:['thunderstorms','tormentas']};
export async function skyData(place,{lang='es',fetcher=fetch,signal}={}){try{const r=await fetcher('/mind/weather?lang='+lang+(place?'&city='+encodeURIComponent(place):''),{cache:'no-store',credentials:'omit',signal});if(!r.ok)return null;const d=await r.json();return d?.place!==undefined&&Number.isFinite(d.temperatureC)&&Math.abs(d.temperatureC)<70&&Array.isArray(d.days)?d:null}catch{return null}}
/** El pronóstico, dicho como lo diría una persona. */
export function sayWeather(d,{when=0,rain=false,week=false}={},lang='es'){const t=(e,s)=>lang==='es'?s:e,L=c=>t(...(LOOK[c]||LOOK.cloudy)),mm=n=>lang==='es'?String(n).replace('.',','):String(n),names=[t('Today','Hoy'),t('Tomorrow','Mañana'),t('The day after tomorrow','Pasado mañana')],name=(q,i)=>names[i]||new Intl.DateTimeFormat(lang==='es'?'es-AR':'en-GB',{weekday:'long',timeZone:'UTC'}).format(new Date(q.date+'T12:00:00Z')).replace(/^./,c=>c.toUpperCase()),day=(q,i)=>name(q,i)+t(': between ',': entre ')+q.min+t(' and ',' y ')+q.max+' °C, '+L(q.code)+(q.rain>=.3?t(', about ',', unos ')+mm(q.rain)+t(' mm of rain',' mm de lluvia'):'')+'.',where=d.place?t('In ','En ')+d.place:t('Where you are','En tu zona'),parts=[],say=(s,ids=[1])=>parts.push([{text:s,ids}]),q=d.days[when];
 if(rain&&q)say((q.rain>=.3?t('Yes, rain is expected ','Sí, se espera lluvia ')+(when?name(q,when).toLowerCase():t('today','hoy'))+t(': about ',': unos ')+mm(q.rain)+' mm. ':t('No rain is expected ','No se espera lluvia ')+(when?name(q,when).toLowerCase():t('today','hoy'))+'. ')+(d.place?where+'.':''));
 if(when&&q)say((d.place?where+'. ':'')+day(q,when));else say(where+t(' it is ',' hay ')+d.temperatureC+' °C, '+L(d.code)+(Number.isFinite(d.humidity)?t(', humidity ',', humedad ')+d.humidity+' %':'')+(Number.isFinite(d.windKmh)?t(', wind ',', viento ')+d.windKmh+' km/h':'')+'.');
 const rest=week?d.days:when?[]:d.days.slice(0,2);for(const x of rest)say(day(x,d.days.indexOf(x)));
 return {parts,sources:[{title:t('Norwegian Meteorological Institute (MET Norway / Yr), CC BY 4.0','Instituto Meteorológico de Noruega (MET Norway / Yr), CC BY 4.0'),url:'https://www.yr.no/en'}],synthesis:false}}
export async function answerLive(intent,{lang='es',fetcher=fetch,now=()=>Date.now(),signal}={}){
 const t=(e,s)=>lang==='es'?s:e,say=text=>({parts:[[{text,ids:[]}]],sources:[]}),parts=[],sources=[],append=(text,ids=[])=>parts.push([{text,ids}]);
 if(intent.kind==='private')return say(t('Please rephrase the public question without personal information before searching the web.','Reformulá la pregunta pública sin datos personales antes de buscar en internet.'));
 if(intent.kind==='clarify')return say(t('What should I search for on the web?','¿Qué querés que busque en internet?'));
 if(intent.kind==='clarifyCity')return say(t('Which city and country?','¿De qué ciudad y país?'));
 if(intent.kind==='dollar'){let d=null;try{const r=await fetcher('/mind/dolar',{cache:'no-store',credentials:'omit',signal});if(r.ok)d=await r.json()}catch{}const all=Array.isArray(d?.rates)?d.rates.filter(q=>Number.isFinite(q.venta)):[],want={oficial:['oficial'],blue:['blue'],mep:['bolsa'],ccl:['contadoconliqui'],tarjeta:['tarjeta']}[intent.only]||['oficial','blue','bolsa','contadoconliqui','tarjeta'],L=want.map(k=>all.find(q=>q.casa===k)).filter(Boolean);if(!L.length)return null;
  const $=n=>'$ '+new Intl.NumberFormat(lang==='es'?'es-AR':'en-US',{maximumFractionDigits:2}).format(n),N={oficial:t('Official dollar','Dólar oficial'),blue:t('“Blue” dollar','Dólar blue'),bolsa:t('MEP dollar','Dólar MEP'),contadoconliqui:'CCL',tarjeta:t('Card dollar','Dólar tarjeta')};sources.push({title:'DolarApi',url:'https://dolarapi.com'});for(const q of L)append((N[q.casa]||q.nombre)+': '+(q.compra?t('buy ','compra ')+$(q.compra)+t(', sell ',', venta '):t('sell ','venta '))+$(q.venta)+'.',[1]);
  const at=Math.max(...L.map(q=>Date.parse(q.at)).filter(Number.isFinite));if(at>0)append(t('Updated ','Actualizado: ')+new Intl.DateTimeFormat(lang==='es'?'es-AR':'en-GB',{timeZone:'America/Argentina/Buenos_Aires',dateStyle:'short',timeStyle:'short'}).format(at)+t(' (Buenos Aires).',' (hora de Buenos Aires).'));return {parts,sources}}
 if(intent.kind==='weather'){const d=await skyData(intent.place,{lang,fetcher,signal});return d?sayWeather(d,intent,lang):null}
 if(intent.kind==='current'){
  if(intent.time)append(t(`In ${intent.name} it is ${clock(now(),intent.zone,lang)} local time (device clock converted to the city time zone).`,`En ${intent.name} son las ${clock(now(),intent.zone,lang)} (hora local calculada con el reloj del dispositivo).`));
  if(intent.weather){
   let d=null;if(intent.city==='ba')try{const r=await fetcher('/mind/current-weather?city=ba',{cache:'no-store',credentials:'omit',signal});if(r.ok)d=await r.json()}catch{}
   const at=Date.parse(d?.observedAt),age=now()-at,url='https://aviationweather.gov/data/metar/?ids=SABE&decoded=yes';
   if(d?.station==='SABE'&&d.source===url&&typeof d.temperatureC==='number'&&Number.isFinite(d.temperatureC)&&d.temperatureC>=-80&&d.temperatureC<=65&&age>=-120000&&age<=7200000){sources.push({title:'NOAA Aviation Weather Center · Aeroparque (SABE)',url});append(t(`Aeroparque (SABE) observed ${d.temperatureC} °C at ${stamp(at,intent.zone,lang)} local time. This is a station observation, not a citywide forecast.`,`En Aeroparque (SABE) se registraron ${d.temperatureC} °C a las ${stamp(at,intent.zone,lang)} (hora local). Es una observación de estación, no un pronóstico de toda la ciudad.`),[1])}
   else {const d2=await skyData(intent.name,{lang,fetcher,signal});if(d2){const w=sayWeather(d2,{when:0},lang);for(const l of w.parts)parts.push(l.map(p=>({...p,ids:p.ids.map(()=>sources.length+1)})));sources.push(...w.sources)}
   else append(intent.city==='ba'?t('I could not verify a recent temperature at Aeroparque. I will not guess.','No pude verificar una temperatura reciente de Aeroparque. No voy a inventar un valor.'):t('I do not yet have a verified live temperature source for that city.','Todavía no tengo una fuente verificada de temperatura en vivo para esa ciudad.'))}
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
    append(valid.some(x=>x.source==='institution-page')?t('Retrieved from public pages and any indicated encyclopedia reference.','Pasajes recuperados de páginas públicas y, cuando corresponde, de la enciclopedia indicada.'):t('Taken from the cited encyclopedia; not yet checked against a primary source.','Tomado de la enciclopedia citada; todavía no lo contrasté con una fuente primaria.'));return {parts,sources,synthesis:false}}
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
