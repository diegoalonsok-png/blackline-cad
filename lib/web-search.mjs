// Same-origin Pages Functions. No persistent query or result cache.
// CPU export from research/blackline-search/train_web_rank.py (Blackline).
const weights = [0.184556, 0.168243, 0.227008, 0.108951, 0.176131, 0.025969, 0.031618, 0.077524];
const institution = url => /\.(?:gov|gob|edu|ac)(?:\.[a-z]{2})?$/.test(host(url));
const noise = /\b(cookies?|suscrib\w*|boletin|subscri\w*|sign in|iniciar sesion|inicia sesion|tramites|accede a|cursos y|newsletter|volver|profesorado|inicio pagina|descarga\w* gratis|free download|buy now|read more|leer mas)\b/;
const normalize = s => String(s ?? "").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase();
const words = s => normalize(s).match(/[\p{L}\p{N}]+/gu) || [];
const stop = new Set(words("a al de del en con por para que qué quien quienes como donde cuando cual cuales cuanto cuantos sobre el la los las un una unos unas y o es se son era fue fueron ser hay su sus me puedes podes explicar explica decime decir dime buscar busca mas acerca the a an to of what where why who how which when is are was were do does did can you please tell me about with in on for and or le la les un une des du de ou et dans sur pour comment quel quelle qui est ce que qu quand pourquoi sont"));
const concepts = [
 "arquitectura architecture architectura architettura", "arquitecto arquitecta arquitectos architect architects architecte",
 "brutalista brutalismo brutalistas brutalist brutalism brutalisme", "hormigon concreto concrete beton",
 "armado reforzado reinforced arme", "vivienda viviendas casa casas house houses housing maison logement",
 "edificio edificios buildings building batiment", "plano planos planta plantas plan plans floorplan floorplans",
 "biblioteca bibliotecas library libraries bibliotheque", "libro libros book books livre livres liber libri",
 "autor author auteur escritor writer ecrivain", "escribio escrito escribieron wrote written ecrit",
 "diseno disenaron disenado disenada proyectado proyectada proyecto designed design concepteur dessine concu concue concues concus proyectaron", "construyo construida construido construyeron built construit",
 "puente puentes bridge bridges pont", "templo templos temple temples templum", "acueductos acueducto aqueduct aqueducts aqueduc aquaeductus",
 "agua water eau aqua","romana romano romanos roman romaine romain", "roma rome", "egipto egypt egypte", "griega griego griegos greek grec grecque",
 "antiguo antigua ancient antique", "historia history histoire", "manuscrito manuscritos codice codices codex manuscript manuscripts manuscrit manuscrits",
 "latin latina latino latine", "filosofia philosophy philosophie", "ciencia science ciencias sciences",
 "vitruvio vitruvius vitruve", "palladio paladio", "platon plato", "aristoteles aristotle aristote", "homer homero homere",
 "iliada iliad iliade", "odisea odyssey odyssee", "ciceron cicero", "akhenaten akhenaton akenaton ajenaton",
 "energia energy energie", "fotosintesis photosynthesis photosynthese", "gravedad gravity gravite",
 "cuantica cuantico quantum quantique", "agujero agujeros hole holes trou trous", "negro negros black noir noirs",
 "universo universe univers", "inteligencia intelligence", "artificial artificielle", "aprendizaje learning apprentissage",
 "clima tiempo weather meteo", "precio precios price prices prix", "noticias news actualites", "hoy today aujourdhui",
 "museo museos museum museums musee", "capital capitale", "francia france", "alemania germany allemagne", "italia italy italie", "espana spain espagne", "brasil brazil bresil", "japon japan japon", "grecia greece grece", "china chine", "india inde", "nacimiento nacio born naissance", "murio died mort", "ciudad city ville",
 "bloque bloques block blocks bloc blocs", "puerta puertas door doors porte portes", "ventana ventanas window windows fenetre fenetres",
 "mueble muebles furniture mobilier", "escalera escaleras stair stairs staircase escalier", "dibujo dibujos drawing drawings dessin",
 "descargar descarga download downloads telecharger", "gratis gratuito gratuita free gratuit gratuite",
 "dimension dimensiones cota cotas dimensioning dimensions", "cimentacion cimentaciones foundation foundations fondation",
 "columna columnas column columns colonne colonnes", "viga vigas beam beams poutre poutres",
 "estructura estructuras structure structures", "acero steel acier", "ladrillo ladrillos brick bricks brique",
 "edicion ediciones edition editions", "traduccion traducciones translation translations traduction", "tratado tratados treatise treatises traite"
].map(group => group.split(" "));
const forms = new Map(concepts.flatMap(group => group.map(t=>[t,group])));
const root = t => forms.get(t)?.[0] ?? t;
const dot = x => x.reduce((n,v,i)=>n+v*weights[i],0);
const frac = (xs, set) => xs.reduce((n,x)=>n+Number(set.has(x)),0) / Math.max(xs.length,1);
const unique = xs => [...new Set(xs)];
const host = url => new URL(url).hostname.toLowerCase().replace(/^www\./,"").replace(/\.$/,"");
const wiki = /(?:^|\.)(?:wikipedia|wikimedia|wikidata)\.org$/;
const plain = s => String(s||"").replace(/<[^>]*>/g," ").replace(/&amp;/g,"&").replace(/&quot;/g,'"')
  .replace(/&#(?:39|x27);/gi,"'").replace(/&nbsp;/gi," ").replace(/[\u0000-\u001F\u202A-\u202E\u2066-\u2069]/g," ").replace(/\s+/g," ").trim();

function clean(row) {
  try {
    const u = new URL(row.url);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || wiki.test(host(u)) || u.href.length>2048) return null;
    if (!u.hostname.includes(".") || /(^|\.)localhost$|\.local$|^(?:0|10|127|169\.254|192\.168|172\.(?:1[6-9]|2\d|3[01]))\./i.test(host(u))) return null;
    for (const key of [...u.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$|msclkid$|mc_cid$|mc_eid$|igshid$)/i.test(key)) u.searchParams.delete(key);
    const title=plain(row.title).slice(0,280);
    if(!title)return null;
    return {url:u.href,title,content:plain(row.description||row.content).slice(0,850)};
  } catch {return null}
}

const langOf = s => {
  const t = " "+normalize(s)+" ";
  if (/\b(que|quien|cual|el|los|las|una|del|fue|por|es|como|en|para|con|se|sus|su|son|cuando|donde)\b/.test(t)||/[¿ñ]/i.test(s))return "es";
  if (/\b(the|an|of|how|what|which|did|to|for|in|with|was|are|is|who)\b/.test(t))return "en";
  if (/\b(qui|quelle|comment|une|les|du|des|pour|est|sur|dans)\b/.test(t))return "fr";
  return "";
};
function plan(q,lang) {
  // Strip conversational wrappers before matching the substantive query.
  const queryTerms=normalize(q)
    .replace(/^(?:hola[,.!]?\s+)?(?:por favor\s+)?(?:(?:me\s+)?(?:podrias|puedes|podria|podes)\s+(?:explicar(?:me)?|decir(?:me)?|buscar(?:me)?|encontrar(?:me)?|mostrar(?:me)?|contar(?:me)?)|(?:could|would|can) you (?:please )?(?:tell me|explain|find|show me|search for)|(?:please )?(?:find me|show me|tell me))\s+/i,"")
    .replace(/\b(?:y para que sirve|and what (?:is it used for|does it do)|por favor|please)\b/g," ");
  const all=words(queryTerms), useful=unique(all.filter(x=>!stop.has(x)));
  const terms=(useful.length?useful:unique(all)).slice(0,16);
  const norm=normalize(q);
  const intent=/\b(?:capital(?:e)? (?:de|del|of|du|des|city of))\b/.test(norm)?"capital":
    /\b(cuando|que ano|when|year|quand|en quelle annee)\b/.test(norm)?"date":
    /\b(quien|quienes|who|qui)\b/.test(norm)?"person":
    /\b(donde|where|ou se)\b/.test(norm)?"place":
    /\b(como|how|comment|por que|why|pourquoi)\b/.test(norm)?"how":"definition";
  const keyTerms=unique(terms.map(root));
  const action=intent==="person"?keyTerms.find(k=>["escribio","diseno","construyo"].includes(k)):null;
  const subject=keyTerms.filter(k=>k!==action);
  return {q,terms,keys:keyTerms,subject:subject.length?subject:keyTerms,action,phrase:terms.join(" "),lang:langOf(q)||lang,intent};
}
function evidence(p,s) {
  const t=normalize(s);
  if (p.intent==="capital")return Number(/\b(?:es la capital|es capital|capital (?:de|del)|is (?:the )?capital|capital (?:city )?of|est la capitale|capitale (?:de|du))\b/.test(t));
  if (p.intent==="date")return Number(/\b(?:[1-9]\d{2,3}|[ivx]+ (?:a|d)\. c)\b/.test(t));
  if (p.intent==="person")return Number(/\b(fue|es|era|por|autor|obra de|arquitect[oa]|escribio|diseno|proyect[oó]|creador|fundador|wrote|by|designed|built|was|is|ecrit|par|architecte|etait)\b/.test(t));
  if (p.intent==="place")return Number(/\b(en|ubicad[ao]|localizad[ao]|in|near|located|situe|dans)\b/.test(t));
  if (p.intent==="how")return Number(/\b(porque|debido|mediante|consiste|proceso|funciona|permite|cuando|because|using|process|works|by|when|through|grace|en utilisant|permet)\b/.test(t));
  return Number(/\b(es|son|era|fue|consiste|denomina|conoce|is|are|was|refers|means|est|sont|designe)\b/.test(t));
}
// Prefer explanatory pages over licensing and document marketplaces for fact questions.
function lowEvidenceSource(p,r) {
  // A translator or social post is not an authoritative factual source.
  // Keep these searchable when the user explicitly requests them.
  if(/\b(?:traduc\w*|translate|translation|traduction|facebook|instagram|tiktok|reddit|social media)\b/.test(normalize(p.q)))return 0;
  const h=host(r.url),title=normalize(r.title);
  if(/(?:^|\.)(?:spanishdict\.com|ingles\.com|wordreference\.com|reverso\.net|deepl\.com|linguee\.com|translate\.google\.com)$/.test(h)
     ||/\b(?:translator|traductor|online translation|translate .* into)\b/.test(title))return .8;
  if(/(?:^|\.)(?:facebook\.com|instagram\.com|tiktok\.com|pinterest\.com|x\.com|twitter\.com)$/.test(h))return .4;
  return 0;
}
function listingPenalty(p,r) {
  if (p.intent==="definition" || /\b(photo\w*|foto\w*|stock|image\w*|imagen\w*|scribd|alamy|shutterstock|gettyimages)\b/.test(normalize(p.q))) return 0;
  if (/\b(stock photo|stock image|royalty free|photo de stock|foto de stock)\b/.test(normalize(r.title)) ||
      /(^|\.)(alamy|shutterstock|gettyimages|istockphoto)\./.test(host(r.url))) return .65;
  return /(^|\.)scribd\.com$/.test(host(r.url)) ? .21 : 0;
}
function classify(p,r,position,kind) {
  const title=words(r.title),body=words(r.content);
  const exact=frac(p.terms,new Set([...title,...body]));
  const aligned=frac(p.keys,new Set([...title,...body].map(root)));
  const language=langOf(r.content);
  const prose=kind==="web" && body.length>=8;
  const transactional=/\b(descarg\w*|download\w*|comprar|buy|gratis|free)\b/.test(normalize(p.q));
  const trust=Number(institution(r.url))*.085-Number(noise.test(normalize(r.content))&&!transactional)*.26;
  const signal=Number(p.action&&body.map(root).includes(p.action)||false)*.16;
  const score=dot([frac(p.terms,new Set(title)),frac(p.terms,new Set(body)),aligned,
    Number((" "+title.join(" ")+" ").includes(" "+p.phrase+" ")),prose?evidence(p,r.content):0,
    1/(1+position/4),Number(language===p.lang),Number(prose)]);
  return {score:score+trust+signal-listingPenalty(p,r)-lowEvidenceSource(p,r),coverage:Math.max(exact,aligned)};
}

export function rankSources(q,groups,lang="en"){
  const p=plan(q,lang),candidates=[];
  if(!p.terms.length)return [];
  for(const {rows,kind,source} of groups){
    for(const [i,item] of rows.slice(0,30).entries()){
      const r=clean(item);if(!r)continue;
      const {score,coverage}=classify(p,r,i,kind);
      // Suppress loose single-token matches and bibliography unrelated to the actual question.
      if(coverage < (p.intent==="capital"?1:kind==="web"?0.4:0.6))continue;
      if(p.action && p.subject.length>1){
        const topic=new Set(words(r.title+" "+r.content).map(root));
        if(!topic.has(p.subject[0])||frac(p.subject,topic)<.7)continue;
      }
      candidates.push({...r,kind,source,score:score+coverage*.25+(kind==="web"?.08:0)});
    }
  }
  candidates.sort((a,b)=>b.score-a.score);
  const out=[],urls=new Set(),titles=new Set(),counts=new Map(),extra=[];
  for(const {score,...r} of candidates){
    const domain=host(r.url),u=r.url.replace(/#.*$/,"").replace(/\/$/,"").replace(/^https?:\/\/(www\.)?/,"");
    const t=words(r.title).join(" "),key=t.length<24?domain+"/"+t:t;
    if(!t||urls.has(u)||titles.has(key))continue;
    urls.add(u);titles.add(key);
    const count=counts.get(domain)||0;
    counts.set(domain,count+1);
    if(count===0)out.push(r);else if(count<4)extra.push(r);
  }
  return out.concat(extra).slice(0,24);
}

// Quotes are substrings of the linked result. A trailing ellipsis is retained
// when the provider truncated a passage. Metadata is never treated as an answer.
export function answerFrom(q,rows,lang="en"){
  const p=plan(q,lang),sentences=[];
  for(const [i,r] of rows.slice(0,16).entries()){
    if(r.kind!=="web"||lowEvidenceSource(p,r)>0)continue;
    const title=words(r.title).map(root);
    if(p.action && !/\b(antigu[oa]|primera|vieja|former|original|old)\b/.test(normalize(q))
      && /\b(antigu[oa]|ex sede|antigua sede|former|old)\b/.test(normalize(r.title)))continue;
    for(const sentence of r.content.split(/(?<=[!?])\s+|(?<!\b[A-Za-z]\.)(?<=\.)\s+(?=\p{Lu}|\d)/u)){
      const s=sentence.trim().replace(/^#{1,6}\s+/,""),t=normalize(s),tokens=words(s),keys=new Set(tokens.map(root));
      if(s.length<32||s.length>410||tokens.length<6||noise.test(t)||/https?:|^(\.\.\.|…|\p{Ll})|[:]{1}.*:.*:/u.test(s))continue;
      const clipped=/(\.\.\.|…)$/.test(s);
      if(/(\.\.\.|…)/.test(s.slice(0,-3)))continue;
      const literal=frac(p.terms,new Set(tokens));
      const covered=frac(p.subject,keys);
      const contextual=frac(p.subject,new Set([...title,...keys]));
      const action=p.action&&keys.has(p.action);
      if(/\[\.\.\.\]|\]\(|^#|\*\*/.test(s))continue;
      if(contextual<.66||(!covered&&!action)||(!action&&covered<.5))continue;
      if((p.intent==="date"||p.intent==="person"||p.intent==="capital")&&!evidence(p,s)&&!action)continue;
      if(p.intent==="capital"&&(/\b(?:translate|translation|traduc\w*|examples?|ejemplos?|pronunci\w*)\b/.test(t)||covered<1))continue;
      if(/^(?:que (?:es|son)|what (?:is|are)|qu est ce)/.test(words(q).join(" "))&&!evidence(p,s))continue;
      if(p.action&&!action&&!/\b(autor|obra de|arquitect[oa]|architecte?|creado por)\b/.test(t))continue;
      // A possessive alone often refers to a name outside the excerpt.
      const attribution=p.action && /\b(por|by|par|arquitect[oa]|architecte?|autor|auteur)\b/.test(t);
      if(p.action && !attribution && /^(su|sus|his|her|its|their|son|sa|ses|el diseno de)\b/.test(t))continue;
      const langMatch=langOf(s)===p.lang;
      const score=dot([contextual,literal,covered,Number(t.includes(p.phrase)),evidence(p,s),1/(1+i),Number(langMatch),1])
        +Number(langMatch)*.2+Number(!!action)*.38+Number(!!attribution)*.24+Number(institution(r.url))*.15-Number(clipped)*.19-listingPenalty(p,r);
      if(score>=.49)sentences.push({text:s,url:r.url,score,tokens:new Set(tokens),covered});
    }
  }
  const selected=[];
  for(const s of sentences.sort((a,b)=>b.score-a.score)){
    if(selected.length&&(s.covered<.85||s.score<selected[0].score-.18))continue;
    if(selected.some(o=>host(o.url)===host(s.url)||frac([...o.tokens],s.tokens)>.6))continue;
    selected.push(s);
    if(selected.length===2||["date","person","place","capital"].includes(p.intent))break;
  }
  return selected.map(({text,url})=>({text,url}));
}

async function queryIndex(env,p) {
  if(!env.SEARCH_DB||!p.terms.length)return [];
  const clauses=p.terms.slice(0,10).map(t=>"("+(forms.get(t)||[t]).map(x=>'"'+x+'"').join(" OR ")+")");
  const sql="SELECT url,title,content FROM search_documents_fts WHERE search_documents_fts MATCH ? ORDER BY bm25(search_documents_fts,0,5,1) LIMIT 24";
  return (await env.SEARCH_DB.prepare(sql).bind(clauses.join(" OR ")).all()).results||[];
}

const backoff=new Map();
let recent=[];
function allowInteractive(){
  const now=Date.now();
  recent=recent.filter(t=>now-t<60000);
  if(recent.length>=24)return false;
  recent.push(now);return true;
}
async function post(url,data,ms,headers={}) {
  if((backoff.get(url)||0)>Date.now())throw Error("cooldown");
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),ms);
  try{
    const r=await fetch(url,{method:"POST",redirect:"manual",signal:ctrl.signal,
      headers:{"Content-Type":"application/json","Accept":"application/json",...headers},body:JSON.stringify(data)});
    if(r.status===429){
      const value=r.headers.get("Retry-After");
      backoff.set(url,Date.now()+Math.max(60000,Number(value)*1000||Date.parse(value)-Date.now()||0));
    }
    if(!r.ok||!r.body){await r.body?.cancel();throw Error("upstream")}
    const reader=r.body.getReader(),decoder=new TextDecoder();let n=0,raw="";
    for(;;){
      const {done,value}=await reader.read();if(done)break;
      n+=value.byteLength;
      if(n>1500000){await reader.cancel();throw Error("too large")}
      raw+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(raw+decoder.decode());
  }finally{clearTimeout(timer)}
}

// Give an independent source a short chance to join a good first response.
// A slow or failing provider cannot delay the rest past the overall budget.
async function gather(tasks,q,lang,budget) {
  let done=0,timer,grace,finished=false;
  const groups=[];
  return new Promise(resolve=>{
    function finish(){
      if(finished)return;
      finished=true;clearTimeout(timer);clearTimeout(grace);resolve(groups);
    }
    timer=setTimeout(finish,budget);
    for(const [source,kind,task] of tasks){
      Promise.resolve().then(task).then(rows=>{
        if(finished||!Array.isArray(rows))return;
        const group={source,kind,rows};groups.push(group);
        if(kind!=="web"||grace)return;
        const found=rankSources(q,[group],lang);
        if(found.length<3)return;
        // Directory entries may match a name without answering the question.
        // Keep waiting for a second index when the first lacks useful prose.
        const supported=answerFrom(q,found,lang).length>0;
        if(supported)grace=setTimeout(finish,source==="Purili"?1100:320);
      }).catch(()=>{}).finally(()=>{if(++done===tasks.length)finish()});
    }
  });
}

export async function findSites(env,q,lang,extra=[],catalogues=[]) {
  const p=plan(q,lang);
  const tasks=[...extra];
  if(env.SEARCH_DB)tasks.push(["D1","own-index",()=>queryIndex(env,p)]);
  // These are user-initiated, individual searches only. No background crawling.
  const concise=(p.action?p.terms.filter(t=>root(t)!==p.action):p.terms).join(" ");
  // Clarify geographic intent for external indexes without increasing request count.
  const geo=p.intent==="capital";
  const providerQuery=geo?(p.lang==="es"?q+" geografía país ciudad":p.lang==="fr"?q+" géographie pays ville":q+" geography country city"):q;
  const excluded=["wikipedia.org","wikimedia.org","wikidata.org",...(geo?["ingles.com","spanishdict.com","wordreference.com","facebook.com","instagram.com","tiktok.com"]:[])];
  // Use only the rate-limited anonymous tier. Never attach credentials or retry a cap.
  if(env.SEARCH_TAVILY!=="0")tasks.push(["Tavily","web",async()=>(
    await post("https://api.tavily.com/search",{query:providerQuery,search_depth:"basic",safe_search:true,
      include_answer:false,max_results:7,chunks_per_source:1,exclude_domains:excluded},
      3100,{"X-Tavily-Access-Mode":"keyless"})).results]);
  if(env.SEARCH_PURILI!=="0")tasks.push(["Purili","web",async()=>(
    await post("https://puri.li/api/search",{q:geo?providerQuery:concise||q,page:1},2700)).results]);
  if(env.SEARCH_SEARCHIA!=="0"&&allowInteractive())tasks.push(["Searchia","web",async()=>(
    await post("https://api.searchia.com/",{query:providerQuery,type:"web",page:0,safesearch:"moderate"},3100)).results?.web?.results]);
  const groups=tasks.length?await gather(tasks,q,lang,3200):[];
  let results=rankSources(q,groups,lang);
  // Local matches must not silently suppress independent catalogues.
  if(!results.some(r=>r.kind==="web")&&catalogues.length){
    groups.push(...await gather(catalogues.map(([name,fn])=>[name,"academic",()=>fn(concise||q)]),q,lang,1650));
    results=rankSources(q,groups,lang);
  }
  const scope=results.some(r=>r.kind==="web")?"web":results.some(r=>r.kind==="own-index")?"own-index":results.length?"academic":"empty";
  return {results,scope,source:unique(results.map(r=>r.source)).join(" / "),answer:answerFrom(q,results,lang),
    agent:"torch-export",unavailable:groups.length===0&&!results.length};
}
