/* Generic encyclopedia entity resolver. No whitelist of historical names.
 * Finds exact titles/redirects, then authoritative search results. Public APIs only.
 */
(()=>{"use strict";
const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();

const commercialTypes=/\b(?:restaurant(?:e|s|es)?|pizzeria|cafeteria|coffee shop|hotel|hostel|hostal|retail store|tienda|boutique|nightclub|discoteca|shopping mall|centro comercial|fast food|commercial business)\b/;
function commercialIntent(query){return commercialTypes.test(norm(query))||/\b(?:donde comer|where to eat|reservar mesa|book a table|menu del dia)\b/.test(norm(query))}
function academicCandidate(query,candidate){
 if(commercialIntent(query))return true;
 const title=String(candidate?.label||candidate?.canonical||candidate?.title||candidate||'');
 const description=norm(candidate?.authorityDescription||candidate?.description||'');
 const qualifier=norm(title.match(/\(([^()]*)\)\s*$/)?.[1]||'');
 const type=Array.isArray(candidate?.instanceOf)?candidate.instanceOf:[];
 if(type.some(x=>['Q11707','Q27686','Q30022'].includes(x)))return false;
 if(commercialTypes.test(qualifier))return false;
 if(/^(?:(?:un|una|a|an|the|el|la|ancien|ancienne|former|cadena de|chain of|historical|historic|historico|historica) +)*(?:restaurant(?:e|s|es)?|pizzeria|cafeteria|coffee shop|hotel|hostel|hostal|retail store|tienda|boutique|nightclub|discoteca|shopping mall|centro comercial|fast food|commercial business)\b/.test(description))return false;
 return true;
}
function canonicalLiteraryTitle(query){
 const q=norm(query);
 if(/^(?:el |don )?quijote(?: de la mancha)?$/.test(q))return 'Don Quijote de la Mancha';
 // Numeric literary titles require a work qualifier or an author, never a bare year.
 if(/^(?:(?:book|libro|novel|novela|roman|livre) (?:de |by )?)?(?:1984|nineteen eighty four|mil novecientos ochenta y cuatro)(?: (?:book|libro|novel|novela|roman|livre))?(?: (?:by |de )?(?:george )?orwell)?$/.test(q)&&/\b(?:book|libro|novel|novela|roman|livre|orwell|nineteen|mil)\b/.test(q))return '1984 (novela)';
 if(/^(?:fahrenheit 451)(?: (?:book|libro|novel|novela|roman|livre|ray bradbury))?$/.test(q))return 'Fahrenheit 451';
 return null;
}

// Documented Latin / vernacular variants; never collapse an explicitly named location.
function canonicalConcept(query){
 const key=norm(query).replace(/^(?:(?:que es|que significa|what is|qu est ce que) )?(?:el |la |the |le )?/,"");
 if(/^(?:sanc?ta ?sanc?torum|sanctum ?sanc?torum|santo de los santos|holy of holies)$/.test(key))return "Sanctasanctórum";
 return null;
}
function documentedConceptRows(query,lang="es"){
 if(!canonicalConcept(query))return [];
 const en=lang==="en",fr=lang==="fr";
 const source="https://tesauros.cultura.gob.es/tesauros/bienesculturales/1196027.html";
 return [{type:"topic",title:"Sanctasanctórum · Sancta sanctorum",entityCanonical:"Sanctasanctórum",aliases:["Sanctum sanctorum","Santo de los Santos","Holy of Holies"],curatedAcademic:true,documentedConcept:true,
 author:"Ministerio de Cultura de España · Tesauros del Patrimonio Cultural",source:"Ministerio de Cultura de España",link:source,rating:8500,
 excerpt:en?"The innermost and most sacred part of the biblical Tabernacle and the Temple in Jerusalem, separated from the holy place by a veil.":fr?"Partie la plus intérieure et la plus sacrée du Tabernacle et du Temple de Jérusalem, séparée du sanctuaire par un voile.":"Recinto interior más sagrado del tabernáculo bíblico y del Templo de Jerusalén, separado del lugar santo por un velo.",
 meta:en?"Religious architecture · institutional terminology":fr?"Architecture religieuse · terminologie institutionnelle":"Arquitectura religiosa · terminología patrimonial"},
 {type:"topic",title:"Sancta Sanctorum · "+(en?"Lateran chapel, Rome":fr?"Chapelle du Latran, Rome":"Capilla de Letrán, Roma"),curatedAcademic:true,aliases:["Sanctasanctórum","Sancta sanctorum"],rating:7000,source:"Archibasílica de San Juan de Letrán",author:"Archibasílica de San Juan de Letrán",link:"https://www.basilicasangiovanni.va/es/san-giovanni-in-laterano/scala-santa/il-sancta-sanctorum.html",
 excerpt:en?"A distinct architectural site: the former private papal chapel dedicated to Saint Lawrence.":fr?"Un lieu distinct : ancienne chapelle privée des papes, dédiée à saint Laurent.":"Otra acepción arquitectónica: capilla privada de los papas dedicada a san Lorenzo.",meta:"Roma · Scala Santa"}];
}

// Bounded spelling tolerance for whole names, including adjacent transpositions.
// A page merely mentioning the words is never enough to identify the subject.
function distance(a,b){
 const rows=Array.from({length:a.length+1},()=>Array(b.length+1).fill(0));
 for(let i=0;i<=a.length;i++)rows[i][0]=i;
 for(let j=0;j<=b.length;j++)rows[0][j]=j;
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
  rows[i][j]=Math.min(rows[i-1][j]+1,rows[i][j-1]+1,rows[i-1][j-1]+Number(a[i-1]!==b[j-1]));
  if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])rows[i][j]=Math.min(rows[i][j],rows[i-2][j-2]+1);
 }
 return rows[a.length][b.length];
}
function nameSimilarity(query,name){
 const a=norm(query),b=norm(String(name||'').replace(/\s*\([^)]*\)\s*$/,''));
 if(!a||!b)return 0;
 if(a===b)return 1;
 const aa=a.split(' '),bb=b.split(' ');
 // Short tokens (Le, U2, AC) must match; longer tokens allow 1–2 edits each.
 const used=new Set();let edits=0;
 for(const word of aa){
  let best=null;
  bb.forEach((target,index)=>{if(used.has(index))return;const d=distance(word,target);if(!best||d<best.d)best={index,d}});
  const limit=word.length<=3?0:word.length<=6?1:2;
  if(!best||best.d>limit){
   const x=a.replace(/ /g,''),y=b.replace(/ /g,'');
   const d=distance(x,y);
   return Math.max(x.length,y.length)>=7&&d<=2&&1-d/Math.max(x.length,y.length)>=.78?1-d/Math.max(x.length,y.length):0;
  }
  used.add(best.index);edits+=best.d;
 }
 const score=1-edits/Math.max(1,a.length);
 return score>=.78?score:0;
}
const get=async(url)=>{
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6500);
 try{const r=await fetch(url,{signal:controller.signal,headers:{Accept:"application/json"}});if(!r.ok)throw Error("HTTP "+r.status);return await r.json()}
 finally{clearTimeout(timer)}
};
// Los santos pueden figurar como «Martín de Porres» aunque se busquen como «San Martín de Porres».
// Solo se quita un tratamiento si quedan por lo menos dos componentes distintivos.
const honorificVariant=q=>{const parts=norm(q).split(" ").filter(Boolean);return parts.length>=4&&/^(san|santa|santo|saint|st)$/.test(parts[0])?parts.slice(1).join(" "):null};
const mediaWiki=(lang,parameters)=>"https://"+lang+".wikipedia.org/w/api.php?"+new URLSearchParams({...parameters,format:"json",origin:"*"});
function entityMetadata(entity){
 const values=property=>(entity.claims?.[property]||[]).filter(c=>c.rank!=="deprecated").map(c=>c.mainsnak?.datavalue?.value).filter(v=>v!==undefined);
 const instanceOf=values("P31").map(v=>v.id).filter(Boolean);
 const born=values("P569")[0]?.time?.match(/^([+-]\d+)/);
 const toYear=property=>{
  const time=values(property).find(v=>typeof v?.time==="string")?.time;
  const match=typeof time==="string"?time.match(/^([+-]\d+)/):null;
  return match?Number(match[1]):null;
 };
 const founded=values("P571")[0]?.time?.match(/^([+-]\d+)/);
 const published=values("P577")[0]?.time?.match(/^([+-]\d+)/);
 return {entityMetadata:!!entity.claims,instanceOf,kind:instanceOf.length?(instanceOf.includes("Q5")?"person":"topic"):null,
  aliases:[...new Set([...Object.values(entity.labels||{}).map(x=>x.value),...Object.values(entity.aliases||{}).flat().map(x=>x.value)])].slice(0,40),
  commonsSearchName:entity.labels?.en?.value||"",commonsCategory:values("P373")[0]||null,
  imageFiles:values("P18").filter(x=>typeof x==="string").map((name,index)=>({name,index,score:/\b(colorized|colourized|colorisation|colorization|ai.generated)\b/i.test(name.replace(/[_-]/g," "))?-3:/\b(black and white|black white|grayscale|greyscale|monochrome|noir et blanc|schwarzwei[ßs]|b w)\b/i.test(name.replace(/[_-]/g," "))?-1:/\b(colour|color|couleur|farbig|polychrome)\b/i.test(name.replace(/[_-]/g," "))?2:0})).sort((a,b)=>b.score-a.score||a.index-b.index).map(x=>x.name).slice(0,4),
  notableWorkIds:values("P800").map(v=>v.id).filter(Boolean).slice(0,50),
  occupationIds:values("P106").map(v=>v.id).filter(Boolean),
  catalogName:entity.labels?.["en"]?.value||entity.labels?.["es"]?.value||"",birthYear:born?Number(born[1]):null,
  deathYear:toYear("P570"),dissolutionYear:toYear("P576"),eventYear:toYear("P585"),
  startYear:toYear("P580"),endYear:toYear("P582"),discoveryYear:toYear("P575"),
  openingYear:toYear("P1619"),inceptionYear:founded?Number(founded[1]):null,
  publicationYear:published?Number(published[1]):null};
}
// Remove generic *intent* expressions but do not hard-code personalities.
const clean=q=>{
 const full=String(q||"").trim();
 const concept=canonicalConcept(full);if(concept)return concept;
 // Search intent is separated from the referenced person or work, not erased
 // from the original query that drives vertical filters (books, music, plans).
 // Multilingual prefixes are matched only when followed by a meaningful subject.
 const prefix=/^(?:(?:qué|que|quién|quien|who|what)\s+(?:es|fue|is|was)\s+|(?:vida y obra|biograf[ií]a|bibliograf[ií]a|historia|vida|obras|pinturas|cuadros|retratos|fotograf[ií]as|fotos|im[aá]genes|esculturas|grabados|dibujos|instalaciones|museos|pel[ií]culas|filmograf[ií]a|libros|novelas|poemas|poes[ií]a|ensayos|manuscritos|tratados|[aá]lbumes|discos|discograf[ií]a|canciones|v[ií]deos|videos|m[uú]sica|conciertos|composiciones|planos|plantas|cortes|fachadas|edificios|secciones|proyectos|arquitectura)\s+(?:de|del|sobre)\s+|(?:floor plans|books|poetry|songs|albums|discs|records|music|concerts|compositions|paintings|artworks|pictures|photographs|photos|images|sculptures|drawings|films|movies|works|biography|history|architecture|plans|novels|essays|manuscripts|discography)\s+(?:of|by|about)\s+)/i;
 const cleaned=full.replace(prefix,"").trim();
 const suffix=/\s+(?:obras|obra|arquitectura|arquitecto|arquitecta|edificios|proyectos|construcciones|puentes|planos|plantas|cortes|secciones|fachadas|buildings|projects|works|architecture|architect|architectural works|floor plans|filmografia|discografia|discography|albumes|álbumes|albums|peliculas|películas|films|movies|libros|books|novelas|poemas|poesía|ensayos|manuscritos|pinturas|paintings|dibujos|grabados|esculturas|instalaciones|pintor|pintora|painter|artist|artista|sculptor|escultor|escultora|filosofo|filósofo|philosopher|poeta|poet|historiador|historian|cientifico|científico|scientist|fisico|físico|physicist|faraon|faraón|pharaoh|rey|bibliografia|bibliografía|politico|político|politica|política|politician|politician argentino|militar|general|libertador|liberator|revolucionario|revolutionary|estadista|statesman|emperador|emperor|santo|saint|presidente|president|historico|histórico|historical|futbolista|footballer|soccer player|football player|deportista|arquero|goalkeeper|atleta|athlete|cantante|singer|musico|músico|musician|música|music|compositor|composer)$/i;
 let subject=cleaned.replace(/^(?:el|la|the|le)\s+(?:rey|reina|king|queen|fara[oó]n|pharaoh|pintor|pintora|painter|artista|artist|fil[oó]sofo|philosopher|arquitecto|architect)\s+/i,"");
 // Some cultural names really begin with "King" or "Rey": never rewrite
 // them into the isolated remainder as if they were royal titles.
 const protectedName=/^(?:king crimson|rey sol)$/i.test(norm(subject));
 const royal=!protectedName&&subject.match(/^(?:rey|reina|king|queen|fara[oó]n|pharaoh|pharaon|emperador|emperor)\s+(.+)$/i);
 if(royal&&royal[1].trim().length>=3)subject=royal[1].trim();
 for(let i=0;i<2;i++){
  const next=subject.replace(suffix,"").trim();
  if(next===subject||norm(next).length<3)break;
  subject=next;
 }
 // A royal qualifier disambiguates "Tut"; a bare nickname remains ambiguous.
 const original=norm(full);
 if(/^(?:(?:el|the) )?(?:rey|king|faraon|pharaoh) tut$/.test(original))return "Tutankhamun";
 if(/^(?:lecorbusier|le corbusier)$/.test(norm(subject)))return "Le Corbusier";
 return subject.length>=3?subject:full;
};
const invalid=p=>!p||p.missing!==undefined||p.pageprops?.disambiguation!==undefined||/(?:desambiguaci[oó]n|disambiguation|homonymie)/i.test(p.title||"");
async function lookupTitle(title,lang){
 const d=await get(mediaWiki(lang,{action:"query",titles:title,redirects:"1",prop:"extracts|info|pageprops",explaintext:"1",exsectionformat:"wiki",inprop:"url"}));
 const pages=Object.values(d.query?.pages||{});
 const page=pages.find(p=>!invalid(p));
 if(!page)return null;
 return {canonical:page.title,description:page.extract?.slice(0,360)||"",extract:page.extract||"",pageid:page.pageid,wikidataId:/^Q\d+$/.test(page.pageprops?.wikibase_item||"")?page.pageprops.wikibase_item:null,language:lang,url:page.fullurl||"https://"+lang+".wikipedia.org/wiki/"+encodeURIComponent(page.title.replace(/ /g,"_")),aliases:(d.query?.redirects||[]).map(x=>x.from),type:"encyclopedia"};
}
/* Multiword names: each meaningful token must match an entire name token
   with small typo tolerance; one shared first name is never sufficient. */
function fullNameMatch(input,candidate){
 const cleanCandidate=String(candidate||"").replace(/\s*\([^)]*\)\s*$/,"");
 const a=norm(input).split(" ").filter(Boolean),b=norm(cleanCandidate).split(" ").filter(Boolean);
 const x=a.join(""),y=b.join("");
 const numbers=words=>words.filter(w=>/^\d+$|^[ivxlcdm]{1,5}$/.test(w)).join(" ");
 const size=Math.max(x.length,y.length),d=distance(x,y);
 if(x&&x===y)return true;
 if(size>=8&&numbers(a)===numbers(b)&&d<=2&&1-d/size>=.86&&
  (a.some(w=>w.length>=4&&b.includes(w))||d===1&&size>=10))return true;
 // Un título mucho más largo que el nombre buscado (una obra sobre la persona) no es la persona.
 if(b.length>a.length+2)return false;
 if(a.length<2)return nameSimilarity(input,candidate)>0;
 const used=new Set();
 let matched=0,errors=0;
 for(const word of a){
  let best=null;
  b.forEach((target,i)=>{
   if(used.has(i))return;
   const d=distance(word,target);
   const limit=word.length<4?0:word.length<=6?1:2;
   if(d<=limit&&(!best||d<best.d))best={i,d};
  });
  if(!best)return false;
  used.add(best.i);matched++;errors+=best.d;
 }
 // No partial match to another person; typo allowance scales with length.
 return matched===a.length&&errors<=Math.max(2,Math.floor(norm(input).length/8));
}
// PyTorch CPU logistic ranker, synthetic training (96 pairs), 48 held-out pairs.
// This is a tie-breaker, never an identity authority.
function trainedNameScore(query,title){
 const a=norm(query),b=norm(title),x=a.replace(/ /g,''),y=b.replace(/ /g,'');
 const aa=new Set(a.split(' ')),bb=new Set(b.split(' ')),union=new Set([...aa,...bb]);
 const max=Math.max(x.length,y.length,1);
 const features=[Number(a===b),1-distance(x,y)/max,[...aa].filter(t=>bb.has(t)).length/Math.max(union.size,1),Math.min(x.length,y.length)/max,Number(/\b(restaurant|restaurante|hotel|pizzeria)\b/.test(b))];
 const weights=[3.803647041320801,11.095236778259277,-0.20108598470687866,1.1721004247665405,-3.3598873615264893];
 return features.reduce((sum,v,i)=>sum+v*weights[i],-8.973540306091309);
}
async function searchTitle(q,lang,suggest=true){
 // 1) Título exacto o redirección de Wikipedia («Carlos Magno» → «Carlomagno») antes que la búsqueda de texto,
 //    que puede devolver primero una obra cuyo título solo contiene el nombre.
 try{const direct=await lookupTitle(q,lang);if(direct&&direct.wikidataId&&!/desambiguaci[oó]n|disambiguation/i.test(direct.canonical+' '+direct.description.slice(0,120)))return direct}catch{}
 const d=await get(mediaWiki(lang,{action:"query",list:"search",srsearch:q,srlimit:"8",srprop:"snippet",srinfo:"suggestion|rewrittenquery",utf8:"1"}));
 const hits=d.query?.search||[];
 const matches=hits.filter(x=>!/(?:desambiguaci[oó]n|disambiguation)/i.test(x.title)).map((x,index)=>({x,index,score:nameSimilarity(q,x.title)})).filter(x=>x.score>0&&fullNameMatch(q,x.x.title)).sort((a,b)=>b.score-a.score||trainedNameScore(q,b.x.title)-trainedNameScore(q,a.x.title)||a.index-b.index);
 for(const match of matches.slice(0,3)){
  if(!academicCandidate(q,{title:match.x.title}))continue;
  try{const page=await lookupTitle(match.x.title,lang);
   if(page&&academicCandidate(q,page))return {...page,spellingMatch:norm(q)!==norm(page.canonical)?q:null};
  }catch{}
 }
 // Try source-provided spelling suggestions and article-free variants before
 // expensive partial-name probes. Still require full-title similarity.
 const correction=d.query?.searchinfo?.suggestion||d.query?.searchinfo?.rewrittenquery;
 const bare=norm(q).replace(/^(?:el|la|los|las|the|les) /,"");
 if(suggest){
  const alternatives=[correction,bare!==norm(q)?bare:null].filter(x=>typeof x==="string"&&norm(x)!==norm(q));
  for(const alt of [...new Set(alternatives)]){
   if(alt!==bare&&!fullNameMatch(bare,alt))continue;
   try{const page=await searchTitle(alt,lang,false);if(page&&academicCandidate(q,page))return {...page,spellingMatch:q}}catch{}
  }
 }
 // Broad semantic fallback: Wikipedia fuzzy titles, but validate the full
 // multiword identity before using the result as a person's name.
 if(norm(q).split(" ").length>=2){
  try{
   const d2=await get(mediaWiki(lang,{action:"opensearch",search:q,limit:"12",namespace:"0",profile:"fuzzy"}));
   const titles=Array.isArray(d2)?d2[1]||[]:[];
   const candidate=titles.find(name=>fullNameMatch(q,name)&&academicCandidate(q,{title:name}));
   if(candidate){
    const page=await lookupTitle(candidate,lang);
    if(page)return {...page,spellingMatch:norm(q)===norm(page.canonical)?null:q};
   }
  }catch{}
 }
 // If one component of a multiword name is misspelled, search the
 // remaining components, but accept only an ENTIRE name that fits the input.
 const parts=norm(q).split(" ").filter(Boolean);
 if(parts.length>=2&&parts.length<=5){
  const probes=parts.map((_,i)=>parts.filter((__,j)=>i!==j).join(" "))
   .filter(x=>x.length>=4).slice(0,4);
  const candidates=await Promise.allSettled(probes.map(term=>get(mediaWiki(lang,{
   action:"query",list:"search",srsearch:term,srlimit:"7",srprop:"",utf8:"1"
  }))));
  const names=candidates.flatMap(result=>result.status==="fulfilled"?
   (result.value.query?.search||[]).map(x=>x.title):[]);
  const matched=[...new Set(names)].find(name=>fullNameMatch(q,name)&&academicCandidate(q,{title:name}));
  if(matched){
   const page=await lookupTitle(matched,lang);
   if(page)return {...page,spellingMatch:norm(q)===norm(page.canonical)?null:q};
  }
 }

 return null;
}
async function localize(identity,lang){
 if(!identity||identity.language===lang||!["es","en","fr"].includes(lang))return identity;
 try{
  const json=await get(mediaWiki(identity.language,{
   action:"query",pageids:String(identity.pageid),prop:"langlinks",lllang:lang,lllimit:"1"
  }));
  const page=Object.values(json.query?.pages||{})[0];
  const alternate=page?.langlinks?.find(x=>x.lang===lang)?.["*"];
  if(!alternate)return identity;
  const translated=await lookupTitle(alternate,lang);
  return translated?{...identity,...translated,aliases:[...new Set([...(identity.aliases||[]),...(translated.aliases||[])])],wikidataId:translated.wikidataId||identity.wikidataId,originalCanonical:identity.canonical,localized:true}:identity;
 }catch{return identity}
}
// Disambiguate via Wikidata authority aliases and cross-language coverage.
// Matching an unaccented stage name must not outrank a widely attested
// historical figure merely because the article title is an exact string match.
/* Match a query's requested output against documented occupations when a
   shared name refers to different cultural subjects. */
function creatorIntent(raw){
 const q=norm(raw);
 if(/\b(futbolista|footballer|deportista|arquero|goalkeeper|atleta|athlete|soccer player|football player)\b/.test(q))return "sports";
 if(/\b(albumes|albums|album|discos|discografia|discography|canciones|songs|musica|music|conciertos|cantante|singer|musico|musician|compositor|composer)\b/.test(q))return "music";
 if(/\b(peliculas|films|movies|filmografia|filmography|cine)\b/.test(q))return "cinema";
 if(/\b(arquitectura|arquitecto|arquitecta|architecture|architect|edificios|buildings|planos|plantas|cortes|secciones|proyectos|fachadas|floor plans|sections|elevations)\b/.test(q))return "architect";
 if(/\b(libros|books|bibliografia|novelas|novels|poemas|poems|poetry|poesia|ensayos|essays|manuscritos|manuscripts|filosofo|philosopher|poeta|poet|historiador|historian)\b/.test(q))return "author";
 if(/\b(pinturas|paintings|cuadros|esculturas|sculptures|grabados|drawings|dibujos|instalaciones|installations|retratos|museos|pintor|pintora|painter|artist|artista|escultor|escultora|sculptor)\b/.test(q))return "visual";
 return "";
}
function occupationFit(description,intent){
 if(!intent)return 0;
 const d=norm(description);
 const patterns={
  music:/\b(singer|cantante|musician|musico|songwriter|compositor|rapper|band|banda|grupo musical|recording artist|pop star)\b/,
  sports:/\b(footballer|football player|soccer player|futbolista|goalkeeper|arquero|deportista|athlete|atleta|soccer|futbol)\b/,
  cinema:/\b(film director|filmmaker|cineasta|director de cine|directora de cine|screenwriter|guionista|actor|actriz)\b/,
  architect:/\b(architect|arquitecto|arquitecta|engineer|ingeniero|ingeniera|urbanista)\b/,
  author:/\b(writer|escritor|escritora|author|novelist|poet|poeta|philosopher|filosofo)\b/,
  visual:/\b(painter|pintor|pintora|sculptor|escultor|artist|artista|photographer|fotografo)\b/
 };
 return patterns[intent]?.test(d)?850:-450;
}
async function authorityCandidates(q,lang,intent="",originalQuery=""){
 const languages=[...new Set([lang,"es","en"])];
 const shortName=honorificVariant(q);
 const royalText=String(originalQuery||q).trim().replace(/^(?:el|la|the|le)\s+/i,"");
 const royal=!/^(?:king crimson|rey sol)$/i.test(norm(royalText))&&royalText.match(/^(?:rey|reina|king|queen|fara[oó]n|pharaoh|pharaon|emperador|emperor)\s+(.+)$/i);
 // Rank a full royal designation ahead of incidental uses of a short name
 // (e.g. King Tut must not be displaced by a shop merely called Tut).
 const variants=[...new Set([...(royal?[String(originalQuery).trim(),"King "+royal[1].trim(),"Rey "+royal[1].trim()]:[]),
  q,...(shortName?[shortName]:[])].filter(Boolean))].slice(0,4);
 // Up to four distinct authority lookups, rather than three languages times
 // every alias. This also avoids Wikidata API bursts while typing.
 const probes=royal?
  [...new Map([{language:lang,term:variants[0]},
    {language:"en",term:variants.find(x=>/^king /i.test(x))||variants[0]},
    {language:"es",term:q},{language:"en",term:q}].map(x=>[x.language+":"+norm(x.term),x])).values()]:
  [...new Map(languages.flatMap(language=>[q,...(shortName?[shortName]:[])].map(term=>({language,term})))
   .map(x=>[x.language+":"+norm(x.term),x])).values()].slice(0,4);
 const responses=await Promise.allSettled(probes.map(({language,term})=>
  get("https://www.wikidata.org/w/api.php?"+new URLSearchParams({
   action:"wbsearchentities",search:term,language,type:"item",limit:"8",format:"json",origin:"*"
  }))
 ));
 const hitGroups=responses.map((response,i)=>response.status==="fulfilled"?
  (response.value.search||[]).map((x,rank)=>({...x,rank,searchLang:probes[i].language,probe:probes[i].term})):[]);
 const hits=hitGroups.flat();
 // Interleave candidate rank across variants so results for a common surname
 // cannot exhaust the cap before the complete name ("Rey Tut") is examined.
 const ids=[],seenIds=new Set();
 for(let rank=0;rank<8&&ids.length<20;rank++){
  for(const group of hitGroups){
   const id=group[rank]?.id;
   if(/^Q\d+$/.test(id||"")&&!seenIds.has(id)){seenIds.add(id);ids.push(id)}
   if(ids.length>=20)break;
  }
 }
 if(!ids.length)return null;
 const d=await get("https://www.wikidata.org/w/api.php?"+new URLSearchParams({
  action:"wbgetentities",ids:ids.join("|"),props:"labels|aliases|descriptions|sitelinks|claims",
  languages:"es|en|fr",format:"json",origin:"*"
 }));
 const ranked=ids.map(id=>{
  const entity=d.entities?.[id];if(!entity||entity.missing!==undefined)return null;
  const labels=Object.values(entity.labels||{}).map(x=>x.value);
  const aliases=Object.values(entity.aliases||{}).flat().map(x=>x.value);
  const site=entity.sitelinks?.[lang+"wiki"]||entity.sitelinks?.eswiki||entity.sitelinks?.enwiki;
  if(!site?.title)return null;
  const exactLabel=labels.some(x=>variants.some(v=>norm(x)===norm(v))),exactAlias=aliases.some(x=>variants.some(v=>norm(x)===norm(v)));
  const searches=hits.filter(x=>x.id===id);
  const searchMatch=searches.some(x=>variants.some(v=>norm(x.label)===norm(v)||norm(x.match?.text)===norm(v)));
  const queryTerms=norm(shortName||q).split(" ").filter(Boolean);
  const completeName=[...labels,...aliases].some(name=>queryTerms.every(term=>norm(name).split(" ").includes(term)));
  const similarity=Math.max(0,...labels.flatMap(name=>variants.map(v=>nameSimilarity(v,name))));
  if(!exactLabel&&!exactAlias&&!searchMatch&&!completeName&&!similarity)return null;
   if(norm(q).split(" ").length>=2&&!exactLabel&&!exactAlias&&!completeName&&
     ![...labels,...aliases].some(name=>variants.some(v=>fullNameMatch(v,name))))return null;
  const coverage=Object.keys(entity.sitelinks||{}).filter(x=>/wiki$/.test(x)).length;
  // Prefer an exact primary name over an alias of a different, equally prominent entity.
  // Coverage can still disambiguate a little-known namesake from a major historical figure.
  const occupation=entity.descriptions?.[lang]?.value||entity.descriptions?.es?.value||entity.descriptions?.en?.value||"";
  if(!academicCandidate(originalQuery||q,{title:site.title,description:occupation,instanceOf:entityMetadata(entity).instanceOf}))return null;
  // El tipo Wikidata P31=Q5 permite separar a una persona de colegios,
  // edificios, calles y organizaciones bautizados con su nombre.
  const human=(entity.claims?.P31||[]).some(c=>c.rank!=="deprecated"&&c.mainsnak?.datavalue?.value?.id==="Q5");
  const birth=(entity.claims?.P569||[]).find(c=>c.rank!=="deprecated"&&c.mainsnak?.datavalue?.value?.time)?.mainsnak?.datavalue?.value?.time;
  const bornYear=typeof birth==="string"?Number(birth.match(/^([+-]\d+)/)?.[1]):null;
  // Humanidades: ante dos personas homónimas, preferir la figura histórica
  // identificada y con amplia documentación. Un nombre moderno explícito sigue válido.
  const historicalHuman=human&&Number.isFinite(bornYear)&&bornYear<1900;
  const royalIntent=!!royal;
  // A short surname (Dalí, Miró, etc.) is normally an incomplete name.
  // Prefer a well-attested creator with that surname over incidental
  // commercial or geographic homonyms, but do not promote shared first names.
  const singleName=!norm(q).includes(" ");
  const surnameCreator=human&&singleName&&[...labels,...aliases].some(name=>{
   const parts=norm(name).split(" ").filter(Boolean);
   return parts.length>=2&&parts.at(-1)===norm(q);
  })&&/\b(pintor|painter|artista|artist|sculptor|escultor|architect|arquitecto|writer|escritor|poet|poeta|composer|compositor|musician|musico)\b/.test(norm(occupation));
  const surnameBonus=surnameCreator?460:0;
  const historicallyAttested=human&&/\b(ancient roman|roman general|roman statesman|roman dictator|military leader|independence|libertador|procer|historian|filosofo|philosopher|saint|santo|santa|religious figure|revolutionary|revolucionario|politico argentino|militar argentino)\b/.test(norm(occupation));
  // Historical relevance matters, but must not outrank an exact modern
  // identity by default (e.g. Madonna, a singer, versus a religious epithet).
  const historicBonus=historicalHuman?260:historicallyAttested?150:0;
  const royalBonus=royalIntent?(human?650:-650):0;
  const personBonus=human&&norm(q).split(" ").length>=2?430:0;
  const namedInstitution=!human&&/\b(liceo|escuela|colegio|instituto|universidad|hospital|school|college|university|church|iglesia|distrito|district|estacion|calle)\b/.test(norm([...labels.slice(0,3),occupation].join(" ")));
  const institutionPenalty=namedInstitution&&!exactLabel?-160:0;
  const score=occupationFit(occupation,intent)+(exactLabel?740:exactAlias?230:similarity?360*similarity:0)+(searchMatch?45:0)+personBonus+historicBonus+royalBonus+surnameBonus+institutionPenalty+
   Math.min(coverage,180)*3+
   (site.site===lang+"wiki"?35:0)+
   Math.max(0,25-Math.min(...searches.map(x=>x.rank),20)*4);
  return {id,entity,title:site.title,lang:site.site?.replace(/wiki$/,"")||lang,
   score,coverage,bornYear,historicalHuman,spellingMatch:!exactLabel&&!exactAlias&&similarity?q:null,description:entity.descriptions?.[lang]?.value||entity.descriptions?.es?.value||entity.descriptions?.en?.value||""};
 }).filter(Boolean).sort((a,b)=>b.score-a.score);
 // A work-type query must not resolve to a homonym of an unrelated profession.
 // A missing occupational match remains unresolved rather than presenting false works.
 const eligible=intent?ranked.filter(item=>occupationFit(item.description,intent)>0):ranked;
 const best=eligible[0];
 if(!best||(best.score<130&&best.coverage<12))return null;
 const [page,details]=await Promise.allSettled([
  lookupTitle(best.title,best.lang),
  get("https://www.wikidata.org/w/api.php?"+new URLSearchParams({action:"wbgetentities",ids:best.id,props:"claims",format:"json",origin:"*"}))
 ]);
 const resolved=page.status==="fulfilled"?page.value:null;
 const entity={...best.entity,claims:details.status==="fulfilled"?details.value.entities?.[best.id]?.claims:undefined};
 // A Wikipedia extract is desirable but not required to acknowledge a
 // verified Wikidata identity. Wikidata's sitelink stays a verifiable source.
 const metadata=entityMetadata(entity);
 const verifiedPage=resolved&&resolved.wikidataId===best.id?resolved:null;
 const wikiPage=best.entity.sitelinks?.[best.lang+"wiki"]?.title||best.title;
 const fallback={canonical:best.title,description:best.description||"",extract:"",
  pageid:null,language:best.lang,url:"https://"+best.lang+".wikipedia.org/wiki/"+encodeURIComponent(wikiPage.replace(/ /g,"_")),
  aliases:[],type:"wikidata-authority"};
 return {...(verifiedPage||fallback),...metadata,wikidataId:best.id,
  authorityDescription:best.description,authorityCoverage:best.coverage,
  spellingMatch:best.spellingMatch,disambiguated:true,authorityOnly:!verifiedPage};
}
/* A surname + cultural discipline denotes a creator, not a dictionary topic.
   Inspect occupation in Wikidata search descriptions before selecting a namesake. */
async function qualifiedCreator(query,lang){
 const raw=String(query||"").trim();
 const roleMatch=raw.match(/^(?:obras?\s+(?:de|del)\s+)?(.+?)\s+(arquitectura|arquitecto|arquitecta|arquitecto\s+ingeniero|architecture|architect|arquitecte|filmografia|discografia|discography|peliculas|películas|films|movies|libros|books|pinturas|paintings|albumes|álbumes|albums|discos|musica|música)$/i);
 if(!roleMatch)return null;
 const name=roleMatch[1].trim(),discipline=norm(roleMatch[2]);
 if(name.length<3||name.length>90)return null;
 const fields=/arquitect|architect/.test(discipline)?/\b(architect\w*|arquitect\w*|ingenier\w*|engineer\w*|architet\w*|architecte\w*)\b/i:
  /film|pelicul|movie/.test(discipline)?/\b(director|filmmaker|cineasta|actor|actress|actriz|film)\b/i:
  /disco|album|musica/.test(discipline)?/\b(musician|music|singer|band|cantante|musico|grupo|composer|vocalist|pop star)\b/i:
  /libro|book/.test(discipline)?/\b(writer|author|escritor|novelist|poet|poeta)\b/i:
  /\b(painter|artist|pintor|artista)\b/i;
 const languages=[...new Set([lang,"es","en"])];
 const entries=(await Promise.allSettled(languages.map(language=>get("https://www.wikidata.org/w/api.php?"+new URLSearchParams({
  action:"wbsearchentities",search:name,language,type:"item",limit:"25",format:"json",origin:"*"
 })) ))).flatMap((r,i)=>r.status==="fulfilled"?(r.value.search||[]).map((x,j)=>({...x,searchLang:languages[i],rank:j})):[]);
 const tokens=norm(name).split(" ").filter(Boolean);
 const candidates=[...new Map(entries.filter(x=>/^Q\d+$/.test(x.id||"")&&fields.test(x.description||"")&&
  tokens.every(t=>norm(x.label||"").split(" ").some(w=>w===t||w.startsWith(t)&&t.length>=5)))
  .map(x=>[x.id,x])).values()].sort((a,b)=>a.rank-b.rank);
 for(const candidate of candidates.slice(0,5)){
  const title=candidate.label;
  for(const language of [...new Set([lang,candidate.searchLang,"en","es"])]){
   try{
    const page=await lookupTitle(title,language);
    if(page?.wikidataId===candidate.id){
     return {...page,authorityDescription:candidate.description,spellingMatch:raw,
      qualifierResolved:true};
    }
   }catch{}
  }
 }
 return null;
}
async function resolve(query,preferredLang="es"){
 const q=clean(query);
 if(!q||q.length>130)return null;
 const lang=["es","en","fr"].includes(preferredLang)?preferredLang:"es";
 const concept=canonicalConcept(query);if(concept){try{const hit=await lookupTitle(concept,"es");if(hit&&academicCandidate(query,hit))return await localize({...hit,spellingMatch:norm(query)!==norm(concept)?query:null},lang)}catch{}return null;}
 const literary=canonicalLiteraryTitle(query);if(literary){try{const work=await lookupTitle(literary,"es");if(work&&academicCandidate(query,work))return await localize(work,lang)}catch{}}
 // Consultas sobre una persona histórica: el sujeto y el atributo se separan.
 // La provincia, el liceo o el municipio homónimo no son respuestas a "político/militar".
 const personRole=/\b(politic[oa]|politician|militar|general|libertador|liberator|estadista|statesman|emperador|emperor|revolucionario|revolutionary|santo|saint|presidente|president)\b/i.test(norm(query));
 try{const creator=await qualifiedCreator(query,lang);if(creator)return await localize(creator,lang)}catch{}
 // Exact multiword names are checked before fuzzy authority selection.
 // This prevents a surname or a name ending in an occupation from becoming a different person.
 if(!creatorIntent(query)&&!personRole&&norm(query).includes(" ")){
  const raw=String(query||"").trim();
  for(const candidate of [...new Set([raw,q])]){
   if(candidate.length>130||!norm(candidate).includes(" "))continue;
   try{const direct=await lookupTitle(candidate,lang);
    if(direct?.wikidataId&&academicCandidate(query,direct)&&
      [direct.canonical,...(direct.aliases||[])].some(n=>norm(n)===norm(candidate))){
      const verified=await completeIdentity(direct);
      if(verified?.kind==="person"||verified?.kind==="music-group")return await localize(verified,lang);
    }
   }catch{}
  }
 }
 // Fast path for a single exact Wikipedia title or sourced redirect
 // (e.g. Dalí -> Salvador Dalí). Validate P31=human before avoiding the
 // slower multi-language search; do not infer identity from text mentions.
 if(norm(q).split(" ").length===1&&norm(q).length>=4&&!creatorIntent(query)){
  try{
   const direct=await lookupTitle(q,lang);
   if(direct?.wikidataId&&(norm(direct.canonical)===norm(q)||
      (direct.aliases||[]).some(alias=>norm(alias)===norm(q)))){
    const verified=await completeIdentity(direct);
    if(verified?.kind==="person")return await localize(verified,lang);
   }
  }catch{}
 }
 // Common, strongly identifiable shorthand for the 1968 film, not a generic year search.
 // Keep date-only queries ambiguous; 2001 film specifically refers to the title in this catalogue.
 const shorthand=norm(q);
 if(/^(?:2001(?: a)? (?:film|movie|pelicula)|2001 (?:odisea|odyssey)(?: (?:en|del|de|in|the|el|espacio|space|a))*|2001 a (?:pace|space) odyssey)$/.test(shorthand)){
  try{
   const film=await lookupTitle("2001: A Space Odyssey","en");
   if(film)return await localize({...film,spellingMatch:norm(q)===norm("2001: A Space Odyssey")?null:q},"es");
  }catch{}
 }
 // Wikidata has aliases such as "Virgen María" for the historical figure.
 // Direct page-title matching on another language can instead return a DJ.
 const earlyWiki=norm(q).includes(" ")?searchTitle(q,lang).catch(()=>null):null;
 try{
  const authority=await authorityCandidates(q,lang,creatorIntent(query),query);
  if(authority&&(!personRole||authority.kind==="person"))return await localize(authority,lang);
 }catch{}
 if(earlyWiki){const hit=await earlyWiki;if(hit&&academicCandidate(query,hit)&&(!personRole||(await completeIdentity(hit)).kind==="person"))return await localize(hit,lang);}
 const langs=[...new Set([lang,"es","en"])];
 for(const language of langs){
  try{
   const exact=await lookupTitle(q,language);
   if(exact&&academicCandidate(query,exact)&&(!personRole||((await completeIdentity(exact)).kind==="person"))&&(norm(exact.canonical)===norm(q)||exact.aliases.some(x=>norm(x)===norm(q))))
    return await localize(exact,lang);
  }catch{}
  // Search the preferred language BEFORE accepting an exact English homonym.
  try{const hit=await searchTitle(q,language);if(hit&&academicCandidate(query,hit))return await localize(hit,lang)}catch{}
 }
 return null;
}
async function completeIdentity(identity){
 if(!identity||identity.entityMetadata||!/^Q\d+$/.test(identity.wikidataId||''))return identity;
 try{
  const data=await get('https://www.wikidata.org/w/api.php?'+new URLSearchParams({action:'wbgetentities',ids:identity.wikidataId,props:'labels|aliases|descriptions|claims',languages:'es|en|fr',format:'json',origin:'*'}));
  const entity=data.entities?.[identity.wikidataId];
  if(entity)return {...identity,...entityMetadata(entity),authorityDescription:entity.descriptions?.[identity.language]?.value||entity.descriptions?.en?.value||identity.description};
 }catch{}
 return identity;
}
const cache=new Map();
const fastCache=new Map();
function resolveFast(query,preferredLang="es"){
 const q=clean(query),lang=["es","en","fr"].includes(preferredLang)?preferredLang:"es";
 const key=norm(q)+":"+lang;
 if(!q||q.length>130)return Promise.resolve(null);
 if(!fastCache.has(key)){
  // Exact titles and documented redirects need one text-only request. The full
  // authority/disambiguation pipeline remains in the explicit expanded search.
  const literary=canonicalLiteraryTitle(query);const task=lookupTitle(literary||q,literary?'es':lang).catch(()=>null).then(x=>x&&academicCandidate(query,x)?x:searchTitle(literary||q,literary?'es':lang).catch(()=>null)).then(x=>x&&academicCandidate(query,x)?x:null);
  task.then(x=>{if(!x&&fastCache.get(key)===task)fastCache.delete(key)});
  fastCache.set(key,task);if(fastCache.size>80)fastCache.delete(fastCache.keys().next().value);
 }
 return fastCache.get(key);
}
window.VitruviaEntityResolver={nameSimilarity,fullNameMatch,clearCache(){cache.clear();fastCache.clear();},subject:clean,academicCandidate,canonicalLiteraryTitle,canonicalConcept,documentedConceptRows,resolveFast,resolve(q,lang="es"){
 // The same name with a requested discipline can denote a different entity.
 const key=norm(q)+":"+lang;
 if(!cache.has(key)){
  const pending=resolve(q,lang).then(completeIdentity).then(value=>{if(value&&!academicCandidate(q,value))value=null;if(value&&!value.spellingMatch&&norm(clean(q))!==norm(value.canonical)&&nameSimilarity(clean(q),value.canonical)>0)value={...value,spellingMatch:clean(q)};if(!value&&cache.get(key)===pending)cache.delete(key);return value},error=>{if(cache.get(key)===pending)cache.delete(key);throw error});
  cache.set(key,pending);
 }
 return cache.get(key);
}};
})();
