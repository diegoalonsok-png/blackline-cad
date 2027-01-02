// Biblioteca clásica de Vitruvius Digital Library, en sólo lectura: 1.199 obras y unos 467.000 pasajes en latín, griego, inglés, castellano y francés.
// Usa el índice de raíces que esa biblioteca ya publica; acá no se copia ni se modifica ningún texto.
export const HOME="https://vitruvius-digital-library.org/";
const BASE=HOME+"data/index/classics/";
const TAILS="ierunt issent issemus erunt issem isses isset amini emini imini antur entur untur ebamus abamus ibus orum arum erum ebus abus ntur mini runt isse ndus ndum ndam ntem ntis ntes ique que ius uus uum uis eis ere are ire ent ant unt int ens ans ium iam iem tis mus ris tur bam bas bat ae oe ei ui is es as os us um am em im om or er ar ir ur it et at ut a e i o u s m".split(" ");
/** La misma raíz recortada que usa la biblioteca para su índice (assets/vitruvia-philology.js), en su rama latina. */
export function stem(w){const b=String(w).normalize("NFD").replace(/\p{M}+/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu,"").replace(/æ/g,"ae").replace(/œ/g,"oe").replace(/j/g,"i").replace(/v/g,"u");for(const t of TAILS)if(b.length-t.length>=4&&b.endsWith(t))return b.slice(0,-t.length);return b}
const GTAILS="ομενοσ ομενου ομενων οντων μενοσ μενου μενων ουσιν ουσαν ασθαι εσθαι ηναι σθαι ουμαι ομαι οντοσ οντα ουντ ατοσ ατων ασιν οισι εωσ εων αισ ουσ ων ον οσ ου αν ασ ησ οι αι ει εσ ιν α ε η ο ω σ ν ι υ".split(" ");
export function stemGreek(w){const b=String(w).normalize("NFD").replace(/\p{M}+/gu,"").toLowerCase().replace(/ς/g,"σ").replace(/[^\p{L}\p{N}]+/gu,"");for(const t of GTAILS)if(b.length-t.length>=3&&b.endsWith(t))return b.slice(0,-t.length);return b}
export const TOPIC=/vitruv|cl[aá]sic|classic|antig(?:ua|uo|üedad)|ancient|antiquity|\broma\b|roman[oa]?s?\b|\brome\b|\bgreek|\bgreece|\bgrieg|\bgrecia|lat[ií]n|homer|plat[oó]n?|arist[oó]t|c[eé]sar|cicer|s[eé]neca|virgil|ovid|plutar|herod[oó]t|tuc[ií]d|thucyd|xenoph|jenofont|estrab|strabo|pl(?:iny|inio)|eur[ií]pid|s[oó]focl|sophocl|esquilo|aeschyl|plaut|catul|lucrec|lucret|marco aurelio|marcus aurelius|epict|frontin|euclid|arqu[ií]medes|archimed|templo|temple|d[oó]ric|j[oó]nic|ionic|corinti|corinth|acueduct|aqueduct|mitolog|mytholog/i;
const keep=new Map();
const WHO={accept:"application/json","user-agent":"BlacklineMind/1.0 (+https://blackline-cad.org/mind/)"},MIRROR="https://vitruvius-digital-library.pages.dev/";
export const trouble=new Map();
async function get(path,signal){const u=path.startsWith("http")?path:HOME+path;if(keep.has(u))return keep.get(u);let r=null;
 // Si el dominio rechaza el pedido, el mismo archivo está en la dirección propia del proyecto.
 for(const v of u.startsWith(HOME)?[u,u.replace(HOME,MIRROR)]:[u]){try{r=await fetch(v,{signal,cf:{cacheTtl:86400,cacheEverything:true},headers:WHO})}catch(e){trouble.set(new URL(v).host,String(e?.message||e).slice(0,80));r=null;continue}if(r.ok&&!/html/.test(r.headers.get("content-type")||""))break;trouble.set(new URL(v).host,r.status+" "+(r.headers.get("cf-mitigated")||r.headers.get("content-type")||""));r=null}
 if(!r)throw Error("classics");const n=+r.headers.get("content-length")||0;if(n>9e6)throw Error("classics size");let d;try{d=await r.json()}catch(e){trouble.set("json "+path.slice(-40),String(e?.message||e).slice(0,80));throw e}if(keep.size>24)keep.delete(keep.keys().next().value);keep.set(u,d);return d}
const R2=/^https:\/\/libros\.vitruvius-digital-library\.org\/corpus\/indice\/ampliacion\/[a-f0-9]{24}\//;
/** Catálogos: el estable y su ampliación en R2, con las obras griegas y latinas que se fueron sumando. */
async function catalogues(signal){const out=[{base:BASE,langs:["en","es","la","grc","fr"],n:6}];
 try{const d=await get("data/r2/classics-expansion-index.json",signal);if(!R2.test(d.url))return out;const m=await get(d.url,signal);for(const s of m.segments||[]){const u=s.file.startsWith("segment-")?d.url.replace(/manifest\.json$/,"")+s.file:s.file;if(R2.test(u))out.push({base:u.replace(/manifest\.json$/,""),langs:s.languages.map(l=>l.language),n:3,size:s.passages})}}catch{}return [out[0],...out.slice(1).sort((a,b)=>b.size-a.size)]}
/** Obras de un catálogo que comparten raíces con lo buscado, con los pasajes de cada una. words: {en:[…],la:[…],grc:[…],es:[…]}. */
export async function candidates(words,signal,cat={base:BASE,langs:["en","es","la","grc","fr"],n:6}){const score=new Map();
 await Promise.allSettled(Object.entries(words).filter(([l,w])=>w.length&&cat.langs.includes(l)).map(async([lang,list])=>{const S=(await get(cat.base+lang+"/shards.json",signal)).shards,T=[...new Set(list.map(lang==="grc"?stemGreek:stem).filter(x=>x.length>2))].slice(0,cat.n);
  await Promise.allSettled(T.map(async s=>{const h=S.filter(x=>s.startsWith(x.k)).sort((a,b)=>b.k.length-a.k.length)[0];if(!h)return;const e=(await get(cat.base+lang+"/"+h.f,signal))[s];if(!e)return;const works=e.split("|").map(x=>x.split(":")),idf=Math.log(1+220/works.length);
   for(const [w,n,p] of works){if(!score.has(+w))score.set(+w,{w:+w,v:0,terms:new Set(),hits:new Map()});const o=score.get(+w);o.v+=idf*(1+Math.log(+n)*.1);o.terms.add(s);for(const i of (p||"").split(",").filter(Boolean))o.hits.set(+i,(o.hits.get(+i)||0)+idf)}}))}));
 return [...score.values()].sort((a,b)=>b.v*b.terms.size-a.v*a.terms.size)}
const cut=(t,words)=>{t=String(t||"").replace(/\s+/g," ").trim();if(t.length<=1000)return t;const f=t.toLowerCase(),at=Math.min(...words.map(w=>f.indexOf(w.toLowerCase().slice(0,6))).filter(i=>i>=0),t.length-1000),a=Math.max(0,at-300);return (a?"… ":"")+t.slice(a,a+1000)+" …"};
/** Pasajes con su obra, lugar y enlace, para citar. Primero los que juntan más palabras distintas de la búsqueda. */
export async function passages(words,{signal,max=30,extra=6000}={}){
 const all=Object.values(words).flat(),found=[],look=async cat=>{const c=(await candidates(words,signal,cat)).filter(x=>x.hits.size).slice(0,8);if(!c.length)return;const by=new Map((await get(cat.base+"manifest.json",signal)).index.map(x=>[x.i,x]));for(const x of c){const work=by.get(x.w);if(work?.passages&&work.passages<9000)found.push({...x,work})}};
 // Hay seis conexiones a la vez: primero el índice principal, después la ampliación, de mayor a menor, mientras quede tiempo.
 const cats=await catalogues(signal);await look(cats[0]).catch(()=>{});const end=Date.now()+extra,rest=cats.slice(1);await Promise.all([0,1,2].map(async()=>{while(rest.length&&Date.now()<end)await Promise.race([look(rest.shift()).catch(()=>{}),new Promise(r=>setTimeout(r,Math.max(0,end-Date.now())))])}));
 // Una obra muy larga junta palabras por azar: se la pondera por su tamaño.
 const seen=new Set(),pick=found.map(c=>({...c,v:c.v*c.terms.size/Math.log2(8+c.work.passages)})).sort((a,b)=>b.v-a.v).filter(c=>{const k=c.work.id+c.work.lang;return !seen.has(k)&&seen.add(k)}).slice(0,6),out=[];
 await Promise.allSettled(pick.map(async c=>{const w=c.work,d=await get(w.file,signal),P=d.passages||[],who=String(w.attribution||d.attribution||"").split(/ · |; ?http|, edici[oó]n|, TEI/)[0].trim(),title=w.title||d.title||"",name=/vitruvius|recensio/.test(w.id)?"Vitruvio, De architectura":[who,who.includes(title)?"":title].filter(Boolean).join(", ").slice(0,120);
  for(const [i,v] of [...c.hits].sort((a,b)=>b[1]-a[1]).slice(0,4)){const p=P[i];if(!p)continue;const text=[p.translation,p.latin,p.text].filter(Boolean).join("\n");if(text.length<40)continue;const l=String(p.locus||"").split(":").pop();out.push({title:name+(l?", "+l:""),content:cut(text,all),v:v+c.v,lang:w.lang,url:HOME+(w.file.includes("structured")?"lector-bilingue.html":"classics-text-reader.html?work="+encodeURIComponent(w.id))})}}));
 return out.sort((a,b)=>b.v-a.v).slice(0,max)}

/* ---------- Vitruvio ---------- */
// Las ediciones completas de Diego A. Kurilo, con el latín al lado, en castellano, francés e inglés. Se leen enteras: no hace falta adivinar dónde está cada cosa.
export const VITRUVIUS=/vitruv|de architectura/i;
const EDITIONS={es:["recensio-es","traducción de Diego A. Kurilo, V514"],fr:["recensio-fr","traduction de Diego A. Kurilo, V554"],en:["theory-en","translation by Diego A. Kurilo, V297"]};
/** Lleva una palabra castellana, francesa, inglesa o latina a una forma común: simetría, symétrie, symmetry y symmetria dan lo mismo. */
export const kin=w=>String(w).normalize("NFD").replace(/\p{M}+/gu,"").toLowerCase().replace(/[^a-z]+/g,"").replace(/ph/g,"f").replace(/th/g,"t").replace(/ch|qu|k/g,"c").replace(/y|j/g,"i").replace(/v/g,"u").replace(/ae|oe/g,"e").replace(/(.)\1+/g,"$1").replace(/^(?:h|e(?=s[tpc]))/,"").slice(0,6);
const IDLE=new Set("que dice dijo sobre segun para como cual cuales donde cuando quien por con los las una uno unos unas del este esta estos estas ese esa son era fue ser hay tiene tienen explica explicame habla describe libro capitulo texto obra autor what does did say says said about according how which where when who the and for with his her its are was were from book chapter work author explain describe quoi dit sur selon comment dans des les une est sont livre chapitre vitruvio vitruvius vitruve vitruvian vitruviano vitruviana architectura arquitectura architecture arquitecto quiero saber decime cuentame tell".split(" ").map(kin));
/** Los temas clásicos del tratado y dónde se tratan. Una pregunta por el Hombre de Vitruvio lleva a III.1, no a cualquier pasaje que comparta una palabra:
 * las palabras de la pregunta («Leonardo», «relación») no están en el texto, pero el tema sí. Loci de la numeración de la edición (libro.capítulo.sección). */
const THEMES=[
 [/hombre de vitruvio|vitruvian man|homme de vitruve|uomo vitruviano|homo (?:ad circulum|ad quadratum|bene figuratus)|leonard|proporci\w+ (?:del |de l[ao] |of the )?(?:cuerpo|humana?|body|human)|cuerpo humano|human body|corps humain|ombligo|navel|circulo y (?:el |un )?cuadrado|circle and (?:a |the )?square/,["3.1."]],
 [/firmitas|utilitas|venustas|solidez,? utilidad|firmness|commodity|triada|triad|triade/,["1.3.2"]],
 [/ordinatio|dispositio|eurythmi|euritmi|symmetri|simetri|\bdecor\b|distributio|distribucion|seis (?:principios|conceptos|categorias)|six (?:principles|categories)/,["1.2."]],
 [/calimaco|callimach|callimaque|acanto|acanthus|acanthe|capitel corintio|corinthian capital|chapiteau corinthien/,["4.1.9","4.1.10"]],
 [/\b(?:dorico|jonico|corintio|toscano|doric|ionic|corinthian|tuscan|dorique|ionique|corinthien|toscan)s?\b|ordenes? (?:clasicos|arquitectonicos)|(?:classical )?orders? of architecture/,["4.1.","4.2.","4.3.","4.7.","3.5."]],
 [/cariatide|caryatid/,["1.1.5"]],
 [/formacion del arquitecto|education of the architect|que debe saber (?:un |el )?arquitecto|disciplinas del arquitecto|what an architect (?:should|must) know|formation de l.architecte/,["1.1."]],
 [/arquimedes|archimed|eureka|heureka|corona de hieron|hiero.?s crown/,["9.praef.9","9.praef.10","9.praef.11","9.praef.12"]],
 [/origen de (?:la )?(?:arquitectura|construccion|los edificios|las casas)|cabana primitiva|primitive hut|origin of (?:architecture|building)|descubrimiento del fuego|discovery of fire|hutte primitive/,["2.1."]],
 [/dinocrates|dinokrates|monte athos|mount athos/,["2.praef."]],
 [/basilica de fano|\bfano\b|fanum/,["5.1.6","5.1.7","5.1.8","5.1.9","5.1.10"]],
 [/acustic|acoustic|acoustique|\bvoz\b|\bvoice\b|sonido|\bsound|\becos?\b|echea|vasos (?:de bronce|resonantes)|sounding vessels/,["5.3.6","5.3.7","5.3.8","5.5."]],
 [/armonica|harmonics|harmonique|aristoxen/,["5.4."]],
 [/teatros?\b|theatres?\b|theaters?\b|theatre/,["5.3.","5.6.","5.7."]],
 [/\batrios?\b|\batrium|cavaedi|cava aedium|casa romana|roman house|maison romaine|\bdomus\b/,["6.3.","6.4.","6.5."]],
 [/casa griega|greek house|maison grecque|gynaec/,["6.7."]],
 [/ladrillos?|bricks?|adobe|briques?/,["2.3."]],
 [/\bcal\b|\blime\b|\bchaux\b/,["2.5."]],
 [/puzolana|pozzolan|pulvis puteolanus|polvo de bayas|hormigon romano|roman concrete|beton romain/,["2.6."]],
 [/\barenas?\b|\bsand\b|\bsable\b/,["2.4."]],
 [/maderas?\b|timber|\bwood|alerce|larch|\bbois\b/,["2.9.","2.10."]],
 [/piedras?\b|\bstones?\b|cantera|quarr|pierres?\b/,["2.7."]],
 [/opus (?:reticulatum|incertum|caementicium)|emplecton|aparejos? de muro|wall masonry|bonds? of (?:a |the )?wall/,["2.8."]],
 [/vientos?\b|\bwinds?\b|\bvents?\b|rosa de los vientos|orientacion de las calles/,["1.6."]],
 [/murallas?|city walls|fortific|remparts?/,["1.5."]],
 [/salubridad|healthy site|emplazamiento de (?:la|una) ciudad|site (?:of|for) (?:a|the) city|eleccion del (?:lugar|sitio)/,["1.4."]],
 [/acueductos?|aqueducts?|aqueduc|conduccion(?:es)? de agua|water (?:supply|conduits?)|tuberias de plomo|lead pipes/,["8.6."]],
 [/encontrar agua|finding water|manantial|springs? of water|trouver (?:de )?l.eau/,["8.1."]],
 [/ctesibi|ktesibi|bomba de agua|\bpumps?\b|organo hidraulico|water organ|orgue hydraulique/,["10.7.","10.8."]],
 [/catapulta|ballist|balista|escorpion|scorpio|maquinas de guerra|war machines|siege|asedio|machines de guerre/,["10.10.","10.11.","10.12.","10.13."]],
 [/noria|water.?wheel|tornillo de arquimedes|archimedean screw|cochlea|roue hydraulique/,["10.4.","10.5.","10.6."]],
 [/poleas?\b|pulleys?|\bgruas?\b|cranes?\b|hoist|polyspast|trochlea/,["10.2."]],
 [/reloj(?:es)? de sol|sundials?|gnomon|analem|clepsidra|water clocks?|cadrans? solaires?/,["9.7.","9.8."]],
 [/zodiac|planetas?\b|planets?\b|astronom/,["9.1.","9.3.","9.4."]],
 [/pintura mural|wall painting|frescos?\b|estucos?|stucco|enlucid|enduit/,["7.3.","7.4.","7.5."]],
 [/pigmentos?|pigments?|colores|colours?|colors?|couleurs?|minio|cinabrio|cinnabar|purpura|purple/,["7.7.","7.8.","7.9.","7.10.","7.11.","7.12.","7.13.","7.14."]],
 [/tipos de templos?|temple types|peripter|dipter|in antis|prostil|prostyl|anfiprostil|amphiprostyl|hypaethr|hipetr/,["3.2."]],
 [/eustil|eustyl|picnostil|pycnostyl|sistil|systyl|diastil|diastyl|areostil|araeostyl|intercolumn/,["3.3."]],
 [/puertos?\b|harbou?rs?\b|\bports?\b/,["5.12."]],
 [/termas|banos publicos|\bbaths\b|thermes/,["5.10."]],
 [/\bforos?\b|\bforum\b/,["5.1.1","5.1.2","5.1.3"]]];
const folded=s=>String(s).normalize("NFD").replace(/\p{M}+/gu,"").toLowerCase();
/** Los loci de los temas que nombra la pregunta. */
export function themesOf(question){const q=folded(question);return THEMES.filter(([re])=>re.test(q)).flatMap(([,loci])=>loci)}
/** Pasajes de Vitruvio que responden a la pregunta, con libro, capítulo y sección. Busca a la vez en la traducción y en el latín. */
const ROMAN={i:1,v:5,x:10},roman=t=>/^[ivx]+$/i.test(t)?[...t.toLowerCase()].reduce((n,c,i,a)=>n+(ROMAN[c]<(ROMAN[a[i+1]]||0)?-ROMAN[c]:ROMAN[c]),0):+t;
/** «5.3.6», «III, 1», «libro 5, capítulo 3», «book III chapter 1», «prefacio del libro 9»: el locus como prefijo («5.3», «9.praef»). */
export function placeOf(question){const q=folded(question);
 const w=q.match(/\b(?:libro|book|livre|liber|lib\.)\s*([ivx]+|\d{1,2})\b(?:[^\d\n]{0,14}?(?:capitulo|chapter|chapitre|caput|cap\.?)\s*([ivx]+|\d{1,2})\b)?(?:[^\d\n]{0,14}?(?:seccion|section|parrafo|paragraph|§)\s*(\d{1,2})\b)?/);
 if(w){const b=roman(w[1]);if(b>=1&&b<=10){if(/(?:prefacio|proemio|preface|praef|prologo)/.test(q)&&!w[2])return b+".praef";return [b,w[2]&&roman(w[2]),w[3]&&+w[3]].filter(Boolean).join(".")}}
 const n=q.match(/\b(x|ix|viii|vii|vi|v|iv|iii|ii|i|10|[1-9])\s*[.,]\s*(\d{1,2})(?:\s*[.,]\s*(\d{1,2}))?\b/);if(n){const b=roman(n[1]);if(b>=1&&b<=10)return [b,n[2],n[3]].filter(Boolean).join(".")}return ""}
export function inVitruvius(P,question,max=24){const topic=themesOf(question),place=placeOf(question),words=[...new Set((question.match(/\p{L}{3,}/gu)||[]).map(kin))].filter(w=>w.length>2&&!IDLE.has(w));
 const memo=new Map(),of=w=>{let k=memo.get(w);if(k===undefined)memo.set(w,k=kin(w));return k},bags=P.map(p=>{const m=new Map(),add=(s,v)=>{for(const w of s.match(/\p{L}{3,}/gu)||[]){const k=of(w);m.set(k,(m.get(k)||0)+v)}};add(p.translation||"",1);add(p.latin||"",1);return m}),df=words.map(w=>bags.reduce((s,m)=>s+(m.has(w)?1:0),0));
 return P.map((p,i)=>{let v=0,n=0;words.forEach((w,k)=>{const c=bags[i].get(w);if(c){n++;v+=Math.log(1+P.length/df[k])*c/(c+1.2)}});if(place&&(p.locus===place||p.locus.startsWith(place+".")))v+=50;v*=1+.5*n;const hit=topic.filter(t=>t.endsWith(".")?p.locus.startsWith(t):p.locus===t).length,at=!!place&&(p.locus===place||p.locus.startsWith(place+"."));v+=30*hit;return {p,v,theme:hit>0||at}}).filter(x=>x.v>0).sort((a,b)=>b.v-a.v).slice(0,max)}
export async function vitruvius(question,lang,signal){const [id,who]=EDITIONS[lang]||EDITIONS.en,d=await get("data/structured/"+id+".json",signal),name=lang==="es"?"Vitruvio":lang==="fr"?"Vitruve":"Vitruvius";
 return inVitruvius(d.passages,question).map(({p,v,theme})=>({v,theme,title:`${name}, De architectura ${p.locus.replace("praef","pr")} (${who})`,content:`${cut(p.translation,question.split(/\s+/).filter(w=>w.length>4))}\nLatin: ${cut(p.latin,[]).slice(0,700)}`,url:HOME+"lector-bilingue.html?edition="+id+"&locus="+encodeURIComponent(p.locus)}))}
