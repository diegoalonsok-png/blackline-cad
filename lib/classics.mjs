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
 if(!r)throw Error("classics");const n=+r.headers.get("content-length")||0;if(n>9e6)throw Error("classics size");const d=await r.json();if(keep.size>24)keep.delete(keep.keys().next().value);keep.set(u,d);return d}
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
