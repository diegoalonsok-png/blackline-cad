// De qué trata una búsqueda: elige el artículo que la persona espera entre los homónimos, en español y en inglés a la vez.
// Decide por coincidencia del nombre, por cuántas enciclopedias tienen ese tema y por cuánto se lo lee; nunca por una lista de nombres propios.
const UA="BlacklineSearch/2.0 (https://blackline-cad.org/search/; user-initiated searches)";
export const fold=s=>String(s??"").normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
const tokens=s=>fold(s).match(/[\p{L}\p{N}]+/gu)||[];
const SMALL=new Set("el la los las lo un una unos unas de del al a y e o en con por para the an of and in on at to for le les du des et da do di".split(" "));
const words=s=>tokens(s).filter(t=>!SMALL.has(t));
const stem=t=>t.length>4?t.replace(/(?:es|s)$/,""):t;
export async function wiki(host,params,signal,fetcher=fetch,again=false){
 // En el servidor se identifica quién pregunta; en el navegador (sólo si el servidor está saturado) va sin cookies ni remitente.
 const web=typeof document!=="undefined",u=new URL("https://"+host+"/w/api.php");u.search=new URLSearchParams({...params,format:"json",formatversion:"2",...(web?{origin:"*"}:{maxlag:"5"})});
 const r=await fetcher(u,web?{signal,credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer"}:{signal,redirect:"manual",headers:{Accept:"application/json","User-Agent":UA,"Api-User-Agent":UA}});
 if(!r.ok)throw Error("wiki "+r.status);const d=await r.json();
 // «Demasiado ocupado» dura un instante: se insiste una sola vez.
 if(d.error&&!again&&/busy|maxlag/.test(d.error.code)){await new Promise(r=>setTimeout(r,500));return wiki(host,params,signal,fetcher,true)}
 if(d.error)throw Error("wiki "+d.error.code);return d;
}
// Oficio pedido junto al nombre: «miguel angel pintor», «gaudi architect».
const ROLES=[["pintor|pintora|painter|escultor|escultora|sculptor|artista|artist","pint|paint|escult|sculpt|artist"],["arquitecto|arquitecta|architect","arquitect|architect|architet"],["escritor|escritora|writer|poeta|poet|autor|author|novelista|novelist","escrit|writer|poet|novel|author|ensay|essay"],
 ["cantante|singer|musico|musician|compositor|composer|banda|band","cantant|sing|music|compos|band|rapper"],["futbolista|footballer|jugador|player|deportista|athlete|tenista","futbol|footbal|soccer|play|deport|athlet|tenis|tennis|basquet|basket"],["actor|actriz|actress|director|cineasta|filmmaker","act|direct|cine|film"],
 ["filosofo|philosopher","filosof|philosoph"],["cientifico|scientist|fisico|physicist|matematico|mathematician","cientif|scient|fisic|physic|matemat|mathemat"],["presidente|president|politico|politician|general|militar|rey|reina|king|queen|emperador|emperor","president|polit|general|milit|rey|reina|king|queen|monar|emper|ruler|sovereign"],
 ["pelicula|film|movie|serie|series","pelicul|film|movie|seri|televis"],["libro|book|novela|novel","libro|book|novel|obra|work"],["ciudad|city|pais|country","ciudad|city|capital|municip|pais|country|localidad|town"],["empresa|company|marca|brand","empres|compan|marca|brand|corporat|compañ"]].map(([a,b])=>[new RegExp("^(?:"+a+")$"),new RegExp("(?:^|[^a-z])(?:"+b+")")]);
// Quita la pronunciación («BOR-hess; Spanish: [ˈboɾxes]») y los paréntesis que quedan vacíos.
export const tidy=s=>String(s||"").replace(/\(([^()]*)\)/g,(m,t)=>{const k=t.split(/\s*;\s*/).filter(x=>x.trim()&&!/\[|\/[^/]*[ˈˌəɪʊɛɔ][^/]*\/|^\s*(?:listen|escuchar)\b|(?:^|\s)[A-Z]{2,}(?:-[a-z]+)+|(?:^|\s)[a-z]+(?:-[a-z]+)*-[A-Z]{2,}\b/.test(x));return k.length?"("+k.join("; ").replace(/^[\s,]+/,"")+")":""}).replace(/\s+([,.;])/g,"$1").replace(/\s+/g," ").trim();
export function subject(q){
 let s=String(q).replace(/[¿?¡!"“”«»]/g," ").replace(/\s+/g," ").trim();
 s=s.replace(/^(?:qui[eé]n(?:es)? (?:es|fue|son|fueron|era)|qu[eé] (?:es|son|fue|significa)|who (?:is|was|are|were)|what (?:is|are|was)|biograf[ií]a de|historia de|vida de|biography of|history of|informaci[oó]n (?:de|sobre)|about)\s+/i,"");
 const t=s.split(" ");let role=null;
 for(const at of [t.length-1,0]){if(t.length<2)break;const r=ROLES.find(x=>x[0].test(fold(t[at])));if(r){role=r[1];t.splice(at,1);while(t.length>1&&SMALL.has(fold(t[at?t.length-1:0])))t.splice(at?t.length-1:0,1);break}}
 return {text:t.join(" "),role,whole:s};
}
function near(a,b){ // una sola letra de diferencia, o dos vecinas cambiadas de lugar
 if(a===b)return true;if(Math.min(a.length,b.length)<5||Math.abs(a.length-b.length)>1)return false;
 let i=0;while(i<a.length&&a[i]===b[i])i++;let j=0;while(j<a.length-i&&j<b.length-i&&a.at(-1-j)===b.at(-1-j))j++;
 const x=a.length-i-j,y=b.length-i-j;return x<=1&&y<=1||x===2&&y===2&&a[i]===b[i+1]&&a[i+1]===b[i];
}
/** 0 si el título no nombra lo buscado; 1 si es exactamente eso. */
export function named(q,title){
 const bare=String(title).replace(/\s*\([^)]*\)\s*$/,""),a=words(q).map(stem),b=words(bare).map(stem);if(!a.length||!b.length)return 0;
 if(a.join("")===b.join(""))return 1;
 const free=[...b];let slips=0;for(const w of a){let k=free.indexOf(w);if(k<0){k=free.findIndex(x=>near(w,x));slips++}if(k<0)return 0;free.splice(k,1)}
 return Math.max(.3,(free.length?.86-.09*free.length:.95)-slips*.12-(a.length===1&&b.at(-1)!==a[0]&&b[0]!==a[0]?.2:0));
}
const NOT_A_TOPIC=/\b(?:family name|surname|given name|male name|female name|apellido|nombre (?:de pila|propio|masculino|femenino)|prenombre|disambiguation|desambiguacion|wikimedia|list of|anexo)\b/;
const META=/\((?:surname|given name|name|disambiguation|desambiguaci[oó]n|apellido|nombre)\)$|^(?:list of|anexo:|lista de|category:)/i;
export function choose(q,pages,facts,{role=null,whole=q}={}){
 const seen=new Map(),views={};for(const p of pages)if(p.qid)views[p.qid]=Math.max(views[p.qid]||0,p.views||0);
 for(const p of pages){
  const f=facts[p.qid]||{links:0,text:""};if(!p.extract||p.disambiguation||META.test(p.title)||NOT_A_TOPIC.test(fold(f.text))||/\b(?:may refer to|puede referirse a)\b/i.test(p.extract.slice(0,160)))continue;
  const full=named(whole,p.title),name=Math.max(role?full:0,named(q,p.title),...(p.aka||[]).map(x=>named(q,x)*.97));if(!name)continue;
  if(role&&full<1&&!role.test(fold(f.text+" "+p.extract.slice(0,420))))continue;
  const score=name*3+Math.log10(1+f.links)*.8+Math.log10(1+(views[p.qid]||0))*.55-p.rank*.03;
  const old=seen.get(p.qid||p.lang+p.title);if(!old||score>old.score)seen.set(p.qid||p.lang+p.title,{...p,score,name,links:f.links,text:f.text,langs:f.langs||{}});
 }
 const list=[...seen.values()].sort((a,b)=>b.score-a.score),best=list[0];
 // Un tema poco documentado que sólo se parece no merece encabezar la página.
 if(!best||!(best.name>=.93||best.links>=(best.name>=.6?12:25)))return null;
 return {...best,others:list.slice(1).filter(x=>x.links>=8&&x.score>best.score-2.6).slice(0,4)};
}
export async function topic(q,lang,{signal,fetcher=fetch}={}){
 const s=subject(q),langs=lang==="es"?["es","en"]:["en","es"],ask=(h,p)=>wiki(h,p,signal,fetcher);
 if(!words(s.text).length||s.text.length>140)return {entity:null,related:[]};
 const found=await Promise.all(langs.map(async l=>{
  const h=l+".wikipedia.org",full={prop:"extracts|pageprops|pageimages|info|pageviews",exintro:"1",explaintext:"1",exlimit:"20",inprop:"url",pithumbsize:"500",pilimit:"20",pvipdays:"7",ppprop:"wikibase_item|disambiguation",redirects:"1",action:"query"};
  const [a,b]=await Promise.allSettled([ask(h,{...full,generator:"search",gsrsearch:s.text,gsrlimit:"9"}),ask(h,{...full,titles:s.text})]);
  if(a.status==="rejected"&&b.status==="rejected")throw a.reason;
  let d={query:{pages:[]}},titles=[s.text];
  const add=(x,first)=>{const q=x?.query;if(!q)return;for(const k of ["normalized","redirects"])d.query[k]=[...(d.query[k]||[]),...(q[k]||[])];
   const have=new Map(d.query.pages.map(p=>[p.pageid,p]));for(const p of q.pages||[]){if(!p.pageid||have.has(p.pageid))continue;p.at=first??p.index??9;d.query.pages.push(p)}};
  if(a.status==="fulfilled")add(a.value);if(b.status==="fulfilled")add(b.value,3);
  // Sin nada que se llame así, puede estar mal escrito: recién ahí se piden nombres parecidos.
  if(!d.query.pages.some(p=>named(s.text,p.title)>0))try{const o=await ask(h,{action:"opensearch",search:s.text,limit:"5",profile:"fuzzy",redirects:"return"}),near=(Array.isArray(o)&&o[1]||[]).slice(0,5);if(near.length){titles.push(...near);add(await ask(h,{...full,titles:near.join("|")}),4)}}catch{}
  const to=new Map([...(d.query?.normalized||[]),...(d.query?.redirects||[])].map(x=>[x.from,x.to])),end=t=>{for(let i=0;i<4&&to.has(t);i++)t=to.get(t);return t};
  const aka=new Map();for(const t of titles){const e=end(t);if(e!==t)aka.set(e,[...(aka.get(e)||[]),t])}
  return (d.query?.pages||[]).filter(p=>!p.missing&&!p.invalid&&p.fullurl).map(p=>({lang:l,title:p.title,url:p.fullurl,extract:tidy(p.extract),image:p.thumbnail?.source||null,qid:p.pageprops?.wikibase_item||"",disambiguation:p.pageprops?.disambiguation!==undefined,rank:p.at,aka:aka.get(p.title),views:Object.values(p.pageviews||{}).reduce((n,v)=>n+(v||0),0)/7}));
 }).map(p=>p.catch(e=>e)));
 const good=found.filter(Array.isArray);if(!good.length)throw found[0];
 const pages=good.flat(),ids=[...new Set(pages.map(p=>p.qid).filter(x=>/^Q\d+$/.test(x)))].slice(0,30),facts={};
 try{const d=await ask("www.wikidata.org",{action:"wbgetentities",ids:ids.join("|"),props:"sitelinks|descriptions",languages:"es|en"});
  for(const [id,e] of Object.entries(d.entities||{}))facts[id]={links:Object.keys(e.sitelinks||{}).filter(k=>/wiki$/.test(k)&&k!=="commonswiki").length,text:[e.descriptions?.en?.value,e.descriptions?.es?.value].filter(Boolean).join(" · "),langs:{es:e.sitelinks?.eswiki?.title,en:e.sitelinks?.enwiki?.title},say:{es:e.descriptions?.es?.value,en:e.descriptions?.en?.value}}}catch{}
 let best=choose(s.text,pages,facts,s);
 const row=p=>({url:p.url,title:p.title,content:p.extract.slice(0,1100),image:p.image,lang:p.lang,qid:p.qid});
 let entity=null;
 if(best){
  // Mismo tema, en el idioma en que se lo nombró; si se llama igual en los dos, en el de la página.
  let twin=pages.find(p=>p.qid&&p.qid===best.qid&&p.lang===lang&&p.lang!==best.lang&&p.extract);const there=facts[best.qid]?.langs?.[lang];
  if(!twin&&best.lang!==lang&&there&&named(s.text,there)>=best.name-.05)try{const d=await ask(lang+".wikipedia.org",{action:"query",titles:there,redirects:"1",prop:"extracts|info|pageimages",exintro:"1",explaintext:"1",inprop:"url",pithumbsize:"500"}),x=d.query?.pages?.[0];if(x?.extract)twin={lang,title:x.title,url:x.fullurl,extract:tidy(x.extract),image:x.thumbnail?.source||best.image}}catch{}
  if(twin&&named(s.text,twin.title)>=best.name-.05)best={...best,...twin};
  const say=p=>facts[p.qid]?.say?.[best.lang]||facts[p.qid]?.text||"";
  let site=null;try{const c=await ask("www.wikidata.org",{action:"wbgetclaims",entity:best.qid,property:"P856"});const list=(c.claims?.P856||[]).filter(x=>x.rank!=="deprecated"&&!x.qualifiers?.P582),main=list.filter(x=>x.rank==="preferred"),v=(main.length?main:list).map(x=>x.mainsnak?.datavalue?.value).filter(Boolean).sort((a,b)=>a.length-b.length)[0],u=v&&new URL(v);if(u&&/^https?:$/.test(u.protocol)&&!u.username)site=u.href}catch{}
  entity={...row(best),description:facts[best.qid]?.say?.[best.lang]||"",site,names:facts[best.qid]?.langs||{},others:best.others.map(p=>({title:p.title,description:String(say(p)).slice(0,90)}))};
 }
 const used=new Set(entity?[entity.qid]:[]),need=words(s.whole).map(stem);
 const related=pages.filter(p=>p.extract&&!p.disambiguation&&!META.test(p.title)).sort((a,b)=>(a.lang===(entity?.lang||lang)?0:1)-(b.lang===(entity?.lang||lang)?0:1)||a.rank-b.rank).filter(p=>{if(used.has(p.qid))return false;used.add(p.qid);
  const all=new Set(words(p.title+" "+p.extract).map(stem));if(need.filter(w=>all.has(w)).length/need.length<(entity?1:.66))return false;
  // Con el tema resuelto, un artículo que sólo lo nombra (un aeropuerto «Leonardo da Vinci») no es un resultado sobre él: el título tiene que compartir el nombre.
  if(entity){const title=new Set(words(p.title).map(stem));if(!need.some(w=>w.length>2&&title.has(w)))return false}
  // Un homónimo con aclaración entre paréntesis («Leonardo da Vinci (1960)», un barco) es otra cosa que se llama igual.
  if(entity&&/\([^)]*\)\s*$/.test(p.title)&&words(p.title.replace(/\s*\([^)]*\)\s*$/,"")).join(" ")===words(entity.title.replace(/\s*\([^)]*\)\s*$/,"")).join(" "))return false;
  return true}).slice(0,entity?4:5).map(row);
 return {entity,related};
}
const DULL=/\b(?:icon|icono|logo|flag|bandera|escudo|coat of arms|signature|firma|autograph|map|mapa|locator|commons|wiki\w*|edit|question|symbol|star|speaker|nuvola|crystal|gnome|red pog|audio|increase|decrease|disambig|padlock|portal)\b/i;
/** Fotos del artículo elegido; si no alcanza, de Wikimedia Commons por su nombre. */
export async function pictures({title,lang,terms=[]},{signal,fetcher=fetch}={}){
 const props={prop:"imageinfo",iiprop:"url|mime|size|extmetadata",iiurlwidth:"500",iiextmetadatafilter:"ObjectName|ImageDescription|Artist|Credit|LicenseShortName"},ask=(h,p)=>wiki(h,p,signal,fetcher),jobs=[];
 if(title)jobs.push(ask((lang==="es"?"es":"en")+".wikipedia.org",{action:"query",generator:"images",titles:title,redirects:"1",gimlimit:"50",...props}).then(d=>(d.query?.pages||[]).map(p=>({...p,article:true}))));
 for(const t of terms.slice(0,2))jobs.push(ask("commons.wikimedia.org",{action:"query",generator:"search",gsrsearch:t,gsrnamespace:"6",gsrlimit:"24",...props}).then(d=>d.query?.pages||[]));
 const done=await Promise.allSettled(jobs);if(done.length&&done.every(x=>x.status==="rejected"))throw done[0].reason;
 return done.flatMap(x=>x.status==="fulfilled"?x.value:[]).filter(p=>{const i=p.imageinfo?.[0];return i&&(!p.article||/^image\/(?:jpeg|png|webp)$/.test(i.mime)&&i.width>=360&&i.height>=260&&i.width/i.height<3.2&&!DULL.test(p.title.replace(/[_.-]/g," "))&&/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//.test(i.url||""))});
}
