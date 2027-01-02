import meaning from "../search/meaning.js";
// Same-origin Pages Functions. No persistent query or result cache.
// CPU export from research/blackline-search/train_web_rank.py (Blackline).
const weights = [0.184556, 0.168243, 0.227008, 0.108951, 0.176131, 0.025969, 0.031618, 0.077524];
const institution = url => /\.(?:gov|gob|edu|ac)(?:\.[a-z]{2})?$/.test(host(url));
// Reputación de la fuente. Obras de referencia, museos, universidades y editoriales académicas suben;
// granjas de contenido, copias de enciclopedias, fábricas de ensayos y sitios de frases bajan.
// Es una preferencia, no un filtro: si sólo hay fuentes flojas, igual se muestran.
const REFERENCE = /(?:^|\.)(?:britannica\.com|treccani\.it|larousse\.fr|universalis\.fr|rae\.es|dle\.rae\.es|plato\.stanford\.edu|iep\.utm\.edu|oxfordreference\.com|oxfordartonline\.com|worldhistory\.org|smarthistory\.org|khanacademy\.org|metmuseum\.org|moma\.org|getty\.edu|nga\.gov|si\.edu|louvre\.fr|uffizi\.it|museodelprado\.es|rijksmuseum\.nl|britishmuseum\.org|vam\.ac\.uk|nationalgallery\.org\.uk|unesco\.org|whc\.unesco\.org|europeana\.eu|loc\.gov|bnf\.fr|bne\.es|bn\.gov\.ar|archive\.org|gallica\.bnf\.fr|jstor\.org|persee\.fr|dialnet\.unirioja\.es|scielo\.org|redalyc\.org|doi\.org|springer\.com|cambridge\.org|oup\.com|tandfonline\.com|sciencedirect\.com|nature\.com|archdaily\.com|archdaily\.mx|archdaily\.cl|plataformaarquitectura\.cl|dezeen\.com|architectural-review\.com|fondationlecorbusier\.fr|nist\.gov|iso\.org|iram\.org\.ar|inti\.gob\.ar|codigotecnico\.org|wikisource\.org|vitruvius-digital-library\.org|perseus\.tufts\.edu|thelatinlibrary\.com|penelope\.uchicago\.edu)$/;
const SOCIAL = /(?:^|\.)(?:facebook\.com|instagram\.com|tiktok\.com|twitter\.com|x\.com|threads\.net|linkedin\.com|reddit\.com)$/;
const FARM = /(?:^|\.)(?:wikimd\.org|wikisort\.org|wikiwand\.com|alchetron\.com|everybodywiki\.com|dbpedia\.org|wiki2\.org|wikizero\.com|infogalactic\.com|justapedia\.org|ivypanda\.com|studocu\.com|coursehero\.com|gradesaver\.com|bartleby\.com|papersowl\.com|edubirdie\.com|writix\.com|studymoose\.com|samploon\.com|brainyquote\.com|quotewise\.io|fixquotes\.com|azquotes\.com|quotefancy\.com|goodreads\.com|trendsmask\.com|themost10\.com|historysaid\.com|bookbaba\.shop|famousbirthdays\.com|thefamouspeople\.com|biographyonline\.net|todosloshechos\.es|quora\.com|answers\.com|brainly\.\w+|scribd\.com|slideshare\.net|pinterest\.\w+)$/;
const SHOP = /\b(?:anadir al carrito|add to cart|agregar al carrito|comprar ahora|buy now|ordenar por precio|sort by price|free shipping|envio gratis|envio a domicilio|precio (?:de lista|final|unitario)|en stock|sin stock|out of stock)\b/;
function reputation(url,r,shopping,query="") {
  const h=host(url),t=normalize(r.title+" "+r.content);
  let n=0;
  if(REFERENCE.test(h))n+=.12;
  if(FARM.test(h)||/\b(?:essay example|essay sample|words \| essay|quotes \(\d+\)|frases de|citas de)\b/.test(normalize(r.title)))n-=.2;
  // Una copia de una enciclopedia sin firma no compite con el original ni con una fuente propia.
  else if(/(?:^|\.)wiki[a-z0-9-]*\.(?:org|com|net|info)$/.test(h)&&!/(?:^|\.)(?:wikipedia|wikimedia|wikidata|wiktionary|wikisource|wikiquote|wikivoyage|wikibooks|wikiversity|wikiart)\.org$/.test(h))n-=.1;
  // Las enciclopedias para chicos resumen el artículo original: quedan detrás de él y de las fuentes de nivel.
  else if(/(?:^|\.)(?:kiddle\.co|vikidia\.org|wikikids\.nl|kids\.britannica\.com|kidzsearch\.com|simple\.wikipedia\.org)$/.test(h)||/\b(?:para ninos|for kids)\b/.test(normalize(r.title)))n-=.12;
  // Una publicación de red social o una página que sólo lista artículos (categoría, etiqueta) no es la fuente: la fuente es la obra o el artículo.
  if(SOCIAL.test(h)&&!/\b(?:facebook|instagram|tiktok|twitter|linkedin|youtube|reddit|pinterest)\b/.test(normalize(query)))n-=.12;
  if(/\/(?:category|categoria|categorias|tag|tags|etiqueta|etiquetas|archive|archivo|page\/\d+)(?:\/|$)/i.test(new URL(url).pathname))n-=.1;
  // Exámenes resueltos y guías de estudio copian la enciclopedia: quedan detrás de las fuentes propias.
  if(/\b(?:examenes? resueltos?|resumen para estudiar|apuntes de)\b/.test(normalize(r.title)))n-=.08;
  if(!shopping&&(SHOP.test(t)||/\/(?:product|producto|productos|product-tag|tienda|shop|carrito|cart)(?:\/|-|$)/i.test(new URL(url).pathname)))n-=.16;
  return n;
}
const noise = /\b(cookies?|suscrib\w*|boletin|subscri\w*|sign in|iniciar sesion|inicia sesion|tramites|accede a|cursos y|newsletter|volver|profesorado|inicio pagina|descarga\w* gratis|free download|buy now|read more|leer mas)\b/;
const normalize = s => String(s ?? "").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase();
const words = s => normalize(s).replace(/(\d)\s*(?:m(?:ts?|etros?)?\s*(?:2|cuadrados?)|sq\.?\s*m|sqm)\b/g,"$1 m2").match(/[\p{L}\p{N}]+/gu) || [];
const stop = new Set(words("a al de del en con por para que qué quien quienes como donde cuando cual cuales cuanto cuantos sobre el la los las un una unos unas y o es se son era fue fueron ser hay su sus me puedes podes explicar explica decime decir dime buscar busca mas acerca necesito quiero mostrame buscar busco dame ver please show find search the a an to of what where why who how which when is are was were do does did can you please tell me about with in on for and or le la les un une des du de ou et dans sur pour comment quel quelle qui est ce que qu quand pourquoi sont"));
const concepts = [
 "arquitectura architecture architectura architettura", "arquitecto arquitecta arquitectos architect architects architecte",
 "brutalista brutalismo brutalistas brutalist brutalism brutalisme", "hormigon concreto concrete beton",
 "armado reforzado reinforced arme", "vivienda viviendas casa casas house houses housing maison logement",
 "edificio edificios buildings building batiment", "plano planos planta plantas plan plans floorplan floorplans",
 "bloque bloques block blocks", "comando comandos command commands", "dibujo dibujos drawing drawings",
 "muro muros pared paredes wall walls", "capa capas layer layers", "cota cotas dimension dimensions",
 "puerta puertas door doors porte", "ventana ventanas window windows fenetre", "corrediza corredizas corredera correderas sliding",
 "departamento departamentos apartamento apartamentos apartment apartments flat",
 "dormitorio dormitorios habitacion habitaciones cuarto cuartos bedroom bedrooms dorm dorms", "bano banos bathroom bathrooms bath baths",
 "cocina cocinas kitchen kitchens", "mobiliario mueble muebles furniture", "inodoro inodoros toilet toilets wc",
 "estructura estructuras structure structures structural estructural", "losa losas slab slabs", "escalera escaleras stairs staircase",
 "detalle detalles detail details", "corte cortes seccion secciones section sections", "fachada fachadas alzado alzados elevation elevations facade",
 "construccion constructivo constructivos construction", "acero steel", "madera wood timber",
 "biblioteca bibliotecas library libraries bibliotheque", "libro libros book books livre livres liber libri",
 "autor author auteur escritor writer ecrivain", "escribio escrito escribieron wrote written ecrit",
 "diseno disenaron disenado disenada proyectado proyectada proyecto proyectaron proyectada proyectadas proyectados designed design concepteur dessine concu concue concues concus proyectaron", "construyo construida construido construyeron built construit",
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
 "cimentacion cimentaciones cimiento cimientos fundacion fundaciones foundation foundations fondation",
 "columna columnas pilares pilar column columns pillar pillars colonne colonnes", "viga vigas beam beams poutre poutres",
 "ladrillo ladrillos brick bricks brique", "mamposteria masonry", "cubierta cubiertas techo techos roof roofs roofing",
 "aislacion aislamiento aislante insulation insulating", "termico termica thermal", "acustico acustica acoustic",
 "edicion ediciones edition editions", "traduccion traducciones translation translations traduction", "tratado tratados treatise treatises traite",
 "descargar descarga download downloads telecharger", "gratis gratuito gratuita free gratuit gratuite",
 "francia france", "alemania germany allemagne", "italia italy italie", "espana spain espagne", "brasil brazil bresil", "japon japan japon", "grecia greece grece",
 "museo museos museum museums musee", "capital capitale", "nacimiento nacio born naissance", "murio died mort", "ciudad city ville"
].map(group => group.split(" "));
const forms = new Map(concepts.flatMap(group => group.map(t=>[t,group])));
const root = t => forms.get(t)?.[0] ?? t;
const dot = x => x.reduce((n,v,i)=>n+v*weights[i],0);
const frac = (xs, set) => xs.reduce((n,x)=>n+Number(set.has(x)),0) / Math.max(xs.length,1);
const unique = xs => [...new Set(xs)];
const host = url => new URL(url).hostname.toLowerCase().replace(/^www\./,"").replace(/\.$/,"");
const wiki = /(?:^|\.)(?:wikipedia|wikimedia|wikidata)\.org$/;
// Texto UTF-8 leído como Windows-1252 («â€“», «Ã©», «Ã±»): se vuelve a los bytes originales y se relee.
// Sólo se acepta si la relectura es UTF-8 válido y deja menos marcas que antes.
const CP1252 = new Map([[0x20AC,0x80],[0x201A,0x82],[0x0192,0x83],[0x201E,0x84],[0x2026,0x85],[0x2020,0x86],[0x2021,0x87],[0x02C6,0x88],[0x2030,0x89],[0x0160,0x8A],[0x2039,0x8B],[0x0152,0x8C],[0x017D,0x8E],[0x2018,0x91],[0x2019,0x92],[0x201C,0x93],[0x201D,0x94],[0x2022,0x95],[0x2013,0x96],[0x2014,0x97],[0x02DC,0x98],[0x2122,0x99],[0x0161,0x9A],[0x203A,0x9B],[0x0153,0x9C],[0x017E,0x9E],[0x0178,0x9F]]);
const MOJIBAKE = /[\u00C2-\u00C3\u00C5\u00E2][\u0080-\u00BF\u0152\u0153\u0160\u0161\u0178\u017D\u017E\u0192\u02C6\u02DC\u2013\u2014\u2018-\u201E\u2020-\u2022\u2026\u2030\u2039\u203A\u20AC\u2122]/g;
const strict = new TextDecoder("utf-8",{fatal:true});
export function repair(text) {
  const s = String(text ?? "");
  const before = (s.match(MOJIBAKE) || []).length;
  if (!before) return s;
  // Cada tramo sospechoso se arregla por separado: una cita con «ñ» bien escrita no se toca.
  return s.replace(/[\u0080-\u00FF\u0152\u0153\u0160\u0161\u0178\u017D\u017E\u0192\u02C6\u02DC\u2013\u2014\u2018-\u201E\u2020-\u2022\u2026\u2030\u2039\u203A\u20AC\u2122]{2,}/g, run => {
    if (!MOJIBAKE.test(run)) { MOJIBAKE.lastIndex = 0; return run; }
    MOJIBAKE.lastIndex = 0;
    const bytes = [];
    for (const ch of run) { const c = ch.codePointAt(0); const b = c < 0x100 ? c : CP1252.get(c); if (b === undefined) return run; bytes.push(b); }
    try { const fixed = strict.decode(new Uint8Array(bytes)); return (fixed.match(MOJIBAKE) || []).length < (run.match(MOJIBAKE) || []).length ? fixed : run; }
    catch { return run; }
  });
}
const plain = s => repair(String(s||"")).replace(/<[^>]*>/g," ").replace(/&amp;/g,"&").replace(/&quot;/g,'"')
  .replace(/&#(?:39|x27);/gi,"'").replace(/&nbsp;/gi," ").replace(/[\u0000-\u001F\u202A-\u202E\u2066-\u2069]/g," ").replace(/\s+/g," ").trim();

// Excerpts often contain navigation labels, Markdown headings and URLs. Keep
// the readable link text and retain the exact same text for citations and results.
function excerpt(raw){
  return plain(String(raw??"").slice(0,8000)
    .replace(/!\[[^\]]{0,180}\]\([^)]{1,1800}\)/g," ")
    .replace(/\[([^\]]{1,300})\]\(https?:\/\/[^)]{1,1800}\)/g,"$1")
    .replace(/(?:^|\s)#{1,6}\s+/g," ").replace(/\*\*/g,"").replace(/\\([_*])/g,"$1"));
}
function clean(row) {
  try {
    const u = new URL(row.url);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.href.length>2048) return null;
    if (!u.hostname.includes(".") || /(^|\.)localhost$|\.local$|^(?:0|10|127|169\.254|192\.168|172\.(?:1[6-9]|2\d|3[01]))\./i.test(host(u))) return null;
    for (const key of [...u.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$|msclkid$|mc_cid$|mc_eid$|igshid$)/i.test(key)) u.searchParams.delete(key);
    // Direct encyclopaedia results are resolved by the browser with the
    // canonical entity, image credit and user language, never twice.
    if(wiki.test(host(u))||/^translate\.google\./.test(host(u)))return null;
    const title=excerpt(row.title).slice(0,280);
    if(!title)return null;
    return {url:u.href,title,content:excerpt(row.description||row.content).slice(0,850)};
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
  const analysis=meaning.analyze(q);
  const focused=analysis.question||analysis.images;
  const all=words(focused?analysis.subject:analysis.clean), useful=unique(all.filter(x=>!stop.has(x)));
  const terms=(useful.length?useful:unique(all)).slice(0,16);
  const norm=normalize(q);
  const intent=analysis.intents.includes("capital")?"capital":analysis.compare?"compare":/\b(cuando|que ano|when|year|quand|en quelle annee)\b/.test(norm)?"date":
    /\b(quien|quienes|who|qui)\b/.test(norm)?"person":
    /\b(donde|where|ou se)\b/.test(norm)?"place":
    /\b(como|how|comment|por que|why|pourquoi)\b/.test(norm)?"how":"definition";
  const keyTerms=unique(terms.map(root));
  const action=analysis.intents.includes("person")?words(q).map(root).find(k=>["escribio","diseno","construyo"].includes(k)):null;
  const subject=keyTerms.filter(k=>k!==action);
  const shopping=/\b(venta|alquiler|alquilar|comprar|inmobiliaria|precio|propiedades|rent|buy|sale|realtor|price|real estate)\b/.test(norm);
  const design=!shopping&&(keyTerms.some(t=>["plano","bloque","dxf","dwg","cad","bim","arquitectura","fachada"].includes(t))||
    (keyTerms.some(t=>["vivienda","departamento"].includes(t))&&keyTerms.some(t=>["m2","dormitorio","bano"].includes(t))));
  return {q,analysis,terms,design,shopping,keys:keyTerms,subject:subject.length?subject:keyTerms,action,phrase:terms.join(" "),lang:langOf(q)||lang,intent};
}
function evidence(p,s) {
  const t=normalize(s);
  if (p.intent==="compare")return Number(/\b(?:mientras|diferencia|en cambio|frente a|whereas|while|unlike|contrast|difference|both|vs)\b/.test(t));
  if (p.intent==="date")return Number(/\b(?:[1-9]\d{2,3}|[ivx]+ (?:a|d)\. c)\b/.test(t));
  if (p.intent==="person")return Number(/\b(fue|es|era|por|autor|obra de|arquitect[oa]|escribio|diseno|proyect[oó]|creador|fundador|wrote|by|designed|built|was|is|ecrit|par|architecte|etait)\b/.test(t));
  if (p.intent==="place")return Number(/\b(en|ubicad[ao]|localizad[ao]|in|near|located|situe|dans)\b/.test(t));
  if (p.intent==="how")return Number(/\b(porque|debido|mediante|consiste|proceso|funciona|permite|cuando|because|using|process|works|by|when|through|grace|en utilisant|permet)\b/.test(t));
  return Number(/\b(es|son|era|fue|consiste|denomina|conoce|is|are|was|refers|means|est|sont|designe)\b/.test(t));
}
// Prefer explanatory pages over licensing and document marketplaces for fact questions.
function listingPenalty(p,r) {
  if (p.intent==="definition" || /\b(photo\w*|foto\w*|stock|image\w*|imagen\w*|scribd|alamy|shutterstock|gettyimages)\b/.test(normalize(p.q))) return 0;
  if (/\b(stock photo|stock image|royalty free|photo de stock|foto de stock)\b/.test(normalize(r.title)) ||
      /(^|\.)(alamy|shutterstock|gettyimages|istockphoto)\./.test(host(r.url))) return .65;
  return /(^|\.)scribd\.com$/.test(host(r.url)) ? .21 : 0;
}
function listing(r){
  const title=normalize(r.title);
  return /\b(?:en venta|en alquiler|se vende|se alquila|venta (?:de |divina )?(?:casa|apartamento|departamento|inmueble)|for sale|for rent|real estate|realty|inmobiliaria|venta a estrenar)\b/.test(title)||
    /(?:^|\.)(?:infocasas|zonaprop|argenprop|realtor|zillow|idealista)\./.test(host(r.url))||
    /\b(?:acepta permuta|precio de venta|expensas mensuales|contactar al anunciante|listing agent|request a tour)\b/.test(normalize(r.content));
}
// «mercado libre» → mercadolibre.com: la portada de un dominio que se llama como lo buscado es casi siempre lo que se busca.
function siteOf(p,r){
  const name=words(p.q).filter(x=>!["www","com","org","net","sitio","web","oficial","official","site","website"].includes(x)).join(""),u=new URL(r.url),label=host(r.url).split(".")[0].replace(/-/g,"");
  return name.length>2&&label===name?(u.pathname.length<2&&!u.search?1:.35):0;
}
function classify(p,r,position,kind) {
  const title=words(r.title),body=words(r.content);
  const exact=frac(p.terms,new Set([...title,...body]));
  const aligned=frac(p.keys,new Set([...title,...body].map(root)));
  const language=langOf(r.content);
  const prose=kind==="web" && body.length>=8;
  const download=/\b(descarg\w*|download\w*|comprar|buy|gratis|free)\b/.test(normalize(p.q));
  const trust=Number(institution(r.url))*.085-Number(!download&&noise.test(normalize(r.content)))*.26+reputation(r.url,r,p.shopping||download,p.q);
  const semantic=p.analysis.concept.length?meaning.similarity(p.terms,[...title,...body]):0;
  const signal=Number(p.action&&body.map(root).includes(p.action)||false)*.16;
  const home=siteOf(p,r),thin=kind==="web"&&frac(body,new Set(title))>.92&&body.length<14,gate=/(?:account-verification|\/(?:login|signin|sign-in|captcha|ingresar|registro)\b)/i.test(r.url);
  const score=home*.5-Number(thin)*.16-Number(gate)*.6-Number(/(?:^|\.)(?:facebook|instagram|linkedin|pinterest|tiktok|x|twitter)\.com$/.test(host(r.url))&&!home)*.3+dot([frac(p.terms,new Set(title)),frac(p.terms,new Set(body)),aligned,
    Number((" "+title.join(" ")+" ").includes(" "+p.phrase+" ")),prose?evidence(p,r.content):0,
    1/(1+position/4),Number(language===p.lang),Number(prose)]);
  const titleKeys=new Set(title.map(root));
  const designBoost=p.design?frac(p.subject,titleKeys)*.24:0;
  // Embeddings can recover paraphrases in the trained vocabulary. Unseen names,
  // quantities and formats stay lexical; one related word cannot rescue a miss.
  const rescue=p.analysis.concept.length>=2&&p.terms.length>=2&&semantic>=.68&&
    p.terms.every(k=>p.analysis.concept.includes(k)||title.includes(k)||body.includes(k))&&
    p.terms.filter(k=>/^\d|^(?:cad|bim|ifc|dwg|dxf|obj|pdf|m2)$/.test(k)).every(k=>title.includes(k)||body.includes(k));
  return {score:score+trust+signal+designBoost+.22*semantic-listingPenalty(p,r),
    coverage:Math.max(exact,aligned,rescue?semantic*.83:0)};
}

export function rankSources(q,groups,lang="en"){
  const p=plan(q,lang),candidates=[];
  if(!p.terms.length)return [];
  for(const {rows,kind,source} of groups){
    for(const [i,item] of rows.slice(0,30).entries()){
      const r=clean(item);if(!r||!meaning.accepts(p.analysis.constraints,r))continue;
      if(p.design&&listing(r))continue;
      // Shared words such as "insulation" cannot resolve an explicit contrast.
      const subject=new Set(words(r.title+" "+r.content).map(root));
      if([["termico","acustico"],["2d","3d"],["dwg","dxf"]].some(group=>
        group.some(k=>p.keys.includes(k))&&group.some(k=>subject.has(k))&&!group.some(k=>p.keys.includes(k)&&subject.has(k))))continue;
      const {score,coverage}=classify(p,r,i,kind);
      // Suppress loose single-token matches and bibliography unrelated to the actual question.
      if(coverage < (kind==="web"?(p.design?.50:.40):.60))continue;
      if(p.design){
        const keys=subject;
        const objects=p.keys.filter(k=>["puerta","ventana","inodoro","mobiliario","cocina","escalera"].includes(k));
        if(objects.length&&!objects.some(k=>keys.has(k)))continue;
      }
      if((p.intent==="capital"||p.analysis.compare&&p.keys.length===2)&&coverage<1)continue;
      if(p.action && p.subject.length>1){
        const topic=subject;
        if(!topic.has(p.subject[0])||frac(p.subject,topic)<.7)continue;
      }
      candidates.push({...r,kind,source,quality:Math.round(reputation(r.url,r,p.shopping,p.q)*100)/100,score:score+coverage*.25+(kind==="web"?.08:0)});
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
    // Dos resultados por sitio, salvo que se haya pedido un sitio: tres fichas iguales de una tienda no son tres fuentes.
    if(count===0)out.push(r);else if(count<(p.analysis.constraints?.sites?.length?24:2))extra.push(r);
  }
  return out.concat(extra).slice(0,24);
}

// Quotes are substrings of the linked result. A trailing ellipsis is retained
// when the provider truncated a passage. Metadata is never treated as an answer.
export function answerFrom(q,rows,lang="en"){
  const p=plan(q,lang),sentences=[];
  if(p.analysis.compare||p.intent==="capital"||p.analysis.intents.length>1){
    const evidenceRows=rows.filter(r=>r.kind==="web"&&!listing(r)&&!listingPenalty(p,r));
    return meaning.passages(p.analysis,evidenceRows).map(({text,url})=>({text,url}));
  }
  for(const [i,r] of rows.slice(0,16).entries()){
    if(r.kind!=="web"||p.design&&listing(r))continue;
    const title=words(r.title).map(root);
    if(p.action && !/\b(antigu[oa]|primera|vieja|former|original|old)\b/.test(normalize(q))
      && /\b(antigu[oa]|ex sede|antigua sede|former|old)\b/.test(normalize(r.title)))continue;
    for(const sentence of r.content.split(/(?<=[!?])\s+|(?<!\b[A-Za-z]\.)(?<=\.)\s+(?=\p{Lu}|\d)/u)){
      const s=sentence.trim().replace(/^#{1,6}\s+/,""),t=normalize(s),tokens=words(s),keys=new Set(tokens.map(root));
      if(s.length<32||s.length>410||tokens.length<6||noise.test(t)||/https?:|^(\.\.\.|…|\p{Ll})|[:]{1}.*:.*:/u.test(s))continue;
      if(/[•|].*[•|]|#{2,}|\b(?:inmobiliaria|acepta permuta|ver telefono|contactar anunciante|whatsapp|add to cart|click here)\b/.test(t))continue;
      if(p.design&&/\b(?:en venta|venta de casa|venta divina|en alquiler|for sale|for rent|usd|u\$s)\b/.test(t))continue;
      const clipped=/(\.\.\.|…)$/.test(s);
      if(/(\.\.\.|…)/.test(s.slice(0,-3)))continue;
      const literal=frac(p.terms,new Set(tokens));
      const covered=frac(p.subject,keys);
      const contextual=frac(p.subject,new Set([...title,...keys]));
      const action=p.action&&keys.has(p.action);
      if(/\[\.\.\.\]|\]\(|^#|\*\*/.test(s))continue;
      if(p.design&&p.subject.length>=3&&(covered<.6||contextual<.75))continue;
      if(contextual<.66||(!covered&&!action)||(!action&&covered<.5))continue;
      if((p.intent==="date"||p.intent==="person"||p.intent==="place")&&!evidence(p,s)&&!action)continue;
      if((p.intent==="place"||p.intent==="date"||p.analysis.credit&&!p.action)&&!meaning.passages(p.analysis,[{...r,content:s}]).length)continue;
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
    if(selected.length===2||["date","person","place"].includes(p.intent))break;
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
    if(!r.ok||!r.body){await r.body?.cancel();throw Error("upstream "+r.status)}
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
async function gather(tasks,q,lang,budget,log=[]) {
  let done=0,timer,grace,finished=false;
  const groups=[],analysis=meaning.analyze(q);
  return new Promise(resolve=>{
    function finish(){
      if(finished)return;
      finished=true;clearTimeout(timer);clearTimeout(grace);resolve(groups);
    }
    timer=setTimeout(finish,budget);
    for(const [source,kind,task] of tasks){
      const t0=Date.now(),entry={source,n:0,ms:0,state:"slow"};log.push(entry);
      Promise.resolve().then(task).then(rows=>{
        Object.assign(entry,{n:Array.isArray(rows)?rows.length:0,ms:Date.now()-t0,state:"ok"});
        if(finished||!Array.isArray(rows))return;
        const group={source,kind,rows};groups.push(group);
        if(kind!=="web"||grace)return;
        if(!rows.length)return;
        const found=rankSources(q,groups,lang);
        if(!analysis.question&&found.length<3)return;
        const excerpts=answerFrom(q,found,lang);
        if(analysis.question&&!excerpts.length)return;
        // Keep collecting for multi-part questions until all parts have evidence.
        if(analysis.intents.length>1){
          const covered=new Set(meaning.passages(analysis,found).flatMap(x=>x.covers));
          if(covered.size!==analysis.intents.length)return;
        }
        if(analysis.question&&!excerpts.some(x=>x.text.length>=45&&!/(?:…|\.\.\.)$/.test(x.text)))return;
        const domains=new Set(found.filter(r=>r.kind==="web").map(r=>host(r.url)));
        // Un nombre o un tema gana con dos fuentes: se espera un poco a la segunda. Una pregunta ya contestada, no.
        grace=setTimeout(finish,analysis.question?(domains.size>1?135:360):groups.filter(g=>g.kind==="web").length>1?60:900);
      }).catch(e=>Object.assign(entry,{ms:Date.now()-t0,state:String(e?.message||e).slice(0,40)})).finally(()=>{if(++done===tasks.length)finish()});
    }
  });
}

export async function findSites(env,q,lang,extra=[],catalogues=[]) {
  const p=plan(q,lang);
  const tasks=[...extra];
  if(env.SEARCH_DB)tasks.push(["D1","own-index",()=>queryIndex(env,p)]);
  // These are user-initiated, individual searches only. No background crawling.
  const concise=p.analysis.question?p.analysis.subject:p.terms.join(" ");
  // Use only the rate-limited anonymous tier. Never attach credentials or retry a cap.
  if(env.SEARCH_TAVILY!=="0")tasks.push(["Tavily","web",async()=>(
    await post("https://api.tavily.com/search",{query:q,search_depth:"basic",safe_search:true,
      include_answer:false,max_results:7,chunks_per_source:1},
      3100,{"X-Tavily-Access-Mode":"keyless"})).results]);
  if(env.SEARCH_PURILI!=="0")tasks.push(["Purili","web",async()=>(
    await post("https://puri.li/api/search",{q:p.analysis.constraints.active?q:concise||q,page:1},2700)).results]);
  const log=[],groups=tasks.length?await gather(tasks,q,lang,3200,log):[];
  let results=rankSources(q,groups,lang);
  if(!results.some(r=>r.kind==="web")&&catalogues.length){
    groups.push(...await gather(catalogues.map(([name,fn])=>[name,"academic",()=>fn(concise||q)]),q,lang,1650));
    results=rankSources(q,groups,lang);
  }
  const scope=results.some(r=>r.kind==="web")?"web":results.some(r=>r.kind==="own-index")?"own-index":results.length?"academic":"empty";
  return {results,scope,source:unique(results.map(r=>r.source)).join(" / "),answer:answerFrom(q,results,lang),
    agent:"torch-export",providers:log,unavailable:groups.length===0&&!results.length};
}

// Idioma de un texto por sus palabras más comunes; vacío si no alcanza para decidir.
const WORDS={es:"el la los las de del que en un una con por para es fue su como más se y",en:"the of and in is was a an with for to by its as on from",fr:"le la les des du de et est une un dans par pour qui au aux sur son",it:"il lo gli della di che è un una con per nel dei si",pt:"o os as do da dos que em um uma com por para é foi não",de:"der die das und ist ein eine mit von im den für auf zu",tr:"ve bir bu için ile olan da de"};
const LANGS=Object.entries(WORDS).map(([k,v])=>[k,new Set(v.split(" "))]);
export function idiom(t){const w=String(t||"").toLowerCase().match(/[\p{L}]+/gu)||[],n=LANGS.map(([k,s])=>[k,w.filter(x=>s.has(x)).length]).sort((a,b)=>b[1]-a[1]);return n[0][1]>=3&&n[0][1]>n[1][1]?n[0][0]:""}
// Primero lo que está en el idioma de la pregunta, después lo dudoso y al final el resto. La respuesta citada nunca sale en otro idioma.
export function inLanguage(results,answer,lang){const rank=r=>{const l=idiom(r.title+" "+r.content);return l===lang?0:l?2:1};return {results:results.map((r,i)=>[rank(r),i,r]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]),answer:(answer||[]).filter(a=>{const l=idiom(a.text);return !l||l===lang})}}
