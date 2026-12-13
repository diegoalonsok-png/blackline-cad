// Explicit internet image search. Only text is sent, never a reference image.
(function(root){
"use strict";
const words=root.BlacklineMeaning.words;
const labels={
  panteon:"pantheon",roma:"rome",partenon:"parthenon",atenas:"athens",planta:"plan",plantas:"plans",
  plano:"plan",planos:"plans",cortes:"sections",corte:"section",fachada:"facade",fachadas:"facades",seccion:"section",
  vivienda:"house",casa:"house",casas:"houses",hormigon:"concrete",brutalismo:"brutalism",brutalista:"brutalist",
  arquitectura:"architecture",arquitectonico:"architectural",arquitectos:"architects",edificio:"building",
  ventanas:"windows",puertas:"doors",ventana:"window",puerta:"door",corrediza:"sliding",bloques:"blocks",
  dormitorio:"bedroom",cocina:"kitchen",bano:"bathroom",antigua:"ancient",antiguo:"ancient",egipto:"egypt",
  piramides:"pyramids",vitruvio:"vitruvius",templo:"temple",iglesia:"church",catedral:"cathedral",
  gotico:"gothic",gotica:"gothic",barroco:"baroque",museo:"museum",puente:"bridge",torre:"tower",francia:"france"
};
const canonical=t=>Object.hasOwn(labels,t)?labels[t]:t;
const plain=s=>String(s||"").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim().slice(0,160);
function trusted(value,domain){
 try{
   const u=new URL(value);
   if(u.protocol==="https:"&&u.host===domain&&!u.username&&!u.password&&u.href.length<2000)return u.href;
 }catch{}
}
function candidates(p,pages){
 const terms=p.keys.map(canonical);
 const rows=new Map();
 for(const page of pages){
   const info=page?.imageinfo?.[0],meta=info?.extmetadata;
   const image=trusted(info?.thumburl,"upload.wikimedia.org");
   const url=trusted(info?.descriptionurl,"commons.wikimedia.org");
   const license=plain(meta?.LicenseShortName?.value);
   if(!image||!url||!license||!/^image\/(jpeg|png|webp|gif|tiff|svg\+xml)$/.test(info?.mime))continue;
   const title=plain(page.title).replace(/^File:/i,"").replace(/\.[^.]+$/,"").replace(/_/g," ");
   if(!title||/\b(watermark|meme|parody)\b/i.test(title))continue;
   const named=new Set(words(title+" "+plain(meta.ObjectName?.value)).map(canonical));
   const description=new Set(words(plain(meta.ImageDescription?.value)).map(canonical));
   const hit=terms.filter(k=>named.has(k)).length;
   const coverage=terms.filter(k=>named.has(k)||description.has(k)).length/Math.max(1,terms.length);
   if(!hit||coverage<.65||rows.has(url))continue;
   rows.set(url,{image,url,title,license,credit:plain(meta.Artist?.value||meta.Credit?.value),
     score:hit/terms.length+coverage+1/(5+(Number(page.index)||1))});
 }
 return [...rows.values()].sort((a,b)=>b.score-a.score).slice(0,32);
}
async function search(p,signal){
 const translated=p.keys.map(canonical).join(" ");
 const terms=[p.subject.slice(0,180)];
 if(translated&&translated!==p.keys.join(" "))terms.push(translated);
 const tasks=terms.map(async term=>{
   const u=new URL("https://commons.wikimedia.org/w/api.php");
   u.search=new URLSearchParams({action:"query",generator:"search",gsrsearch:term,gsrnamespace:"6",gsrlimit:"24",
     prop:"imageinfo",iiprop:"url|mime|extmetadata",iiurlwidth:"640",
     iiextmetadatafilter:"ObjectName|ImageDescription|Artist|Credit|LicenseShortName",
     format:"json",formatversion:"2",origin:"*"});
   const res=await fetch(u,{signal,credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer"});
   if(!res.ok)throw Error("image service");
   const data=await res.json();if(data.error)throw Error("image query");
   return Array.isArray(data.query?.pages)?data.query.pages:[];
 });
 const done=await Promise.allSettled(tasks);
 if(done.every(job=>job.status==="rejected"))throw Error("images unavailable");
 return candidates(p,done.flatMap(job=>job.status==="fulfilled"?job.value:[]));
}
root.BlacklineImages={search,candidates};
})(window);
