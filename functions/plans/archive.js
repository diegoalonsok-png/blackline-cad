// Read-only Wikimedia Commons archive: bounded, curated collections, open-license files only.
const collections={
 greek:{category:"Floor plans of ancient Greek temples",period:"greek",cat:"temple",drawing:"floor"},
 roman:{category:"Floor plans of ancient Roman buildings",period:"roman",cat:"monument",drawing:"floor"},
 preromanesque:{category:"Plans of Pre-Romanesque churches",period:"preromanesque",cat:"religious",drawing:"floor"},
 romanesque:{category:"Plans of Romanesque churches",period:"romanesque",cat:"religious",drawing:"floor"},
 gothic:{category:"Plans of Gothic churches",period:"gothic",cat:"religious",drawing:"floor"},
 renaissance:{category:"Plans of Renaissance churches",period:"renaissance",cat:"religious",drawing:"floor"},
 hospitals:{category:"Floor plans of hospitals",period:"unknown",cat:"hospital",drawing:"floor"},
 schools:{category:"Floor plans of schools",period:"unknown",cat:"education",drawing:"floor"},
 museums:{category:"Floor plans of museums",period:"unknown",cat:"museum",drawing:"floor"},
 houses:{category:"Floor plans of houses",period:"unknown",cat:"house",drawing:"floor"},
 public:{category:"Floor plans of public buildings",period:"unknown",cat:"public",drawing:"floor"},
 sections:{category:"Architectural sections",period:"unknown",cat:"other",drawing:"section"},
 details:{category:"Construction drawings",period:"unknown",cat:"other",drawing:"detail"},
 sheets:{category:"Architectural drawing sheets",period:"unknown",cat:"other",drawing:"sheet"},
 modern:{search:'"floor plan" ("Frank Lloyd Wright" OR "Le Corbusier" OR "Mies van der Rohe" OR "Alvar Aalto" OR "Bauhaus")',period:"modern",cat:"other",drawing:"floor"},
 contemporary:{search:'"floor plan" ("contemporary architecture" OR "modern house" OR "modern architecture")',period:"unknown",cat:"other",drawing:"floor"},
 baroque:{search:'"floor plan" "Baroque" church',period:"baroque",cat:"religious",drawing:"floor"},
 egyptian:{search:'"plan" ("Luxor temple" OR "Karnak temple" OR "Edfu temple")',period:"egyptian",cat:"temple",drawing:"floor"}
};
const named=[
["The plan of the Parthenon - Stuart James & Revett Nicholas - 1787.jpg","Partenón · planta de Stuart y Revett","Parthenon · Stuart and Revett plan","Ictino y Calícrates / Ictinus & Callicrates","greek","temple","floor"],
["Niemann section Parthenon.jpg","Partenón · sección","Parthenon · section","Ictino y Calícrates / Ictinus & Callicrates","greek","temple","section"],
["Pantheon Palladio.jpg","Panteón de Roma · planta según Palladio","Pantheon · plan after Palladio","Andrea Palladio (dibujante / draughtsman)","roman","temple","floor"],
["Pantheon, dome, section details; alcove, section and details (recto) Pantheon, rotonda, upper order, elevation and details (verso) MET DP247639.jpg","Panteón · sección de cúpula y detalles","Pantheon · dome section and details","","roman","temple","detail"],
["Pantheon, dome, section details; alcove, section and details (recto) Pantheon, rotonda, upper order, elevation and details (verso) MET DP247640.jpg","Panteón · orden superior y detalles","Pantheon · upper order and details","","roman","temple","detail"],
["Section of the dome, Florence Cathedral (Character of Renaissance Architecture).png","Cúpula de Florencia · sección","Florence Cathedral · dome section","Filippo Brunelleschi","renaissance","religious","section"],
["Part Plan, Florence Cathedral (Character of Renaissance Architecture).png","Santa Maria del Fiore · planta parcial","Florence Cathedral · partial plan","","renaissance","religious","floor"],
["Filarete ospedale.jpg","Ospedale Maggiore de Milán · planta","Ospedale Maggiore · plan","Filarete","renaissance","hospital","floor"],
["Berlin St Gertraudt Stiftung Grundriss Hauptgebaede.jpg","Hospital Gertrauden · planta","Gertrauden Hospital · plan","Friedrich Koch","nineteenth","hospital","floor"],
["Berlin St Gertraudt Stiftung AS 2.jpg","Hospital Gertrauden · detalles","Gertrauden Hospital · details","Friedrich Koch","nineteenth","hospital","detail"],
["PalladioRotondaPlan.jpg","Villa Rotonda · planta","Villa Rotonda · plan","Andrea Palladio","renaissance","house","floor"],
["Plan.choeur.cathedrale.Chartres.png","Chartres · planta del coro","Chartres · choir plan","Eugène Viollet-le-Duc (dibujante / draughtsman)","gothic","religious","floor"],
["Plan of the Romano-British Church Silchester, Hants.png","Iglesia romano-británica de Silchester · planta","Silchester Romano-British church · plan","","preromanesque","religious","floor"],
["Typical floor plan of a romanesque church (11139613695).jpg","Iglesia románica · planta típica","Romanesque church · typical plan","","romanesque","religious","floor"],
["Tomek House by Frank Lloyd Wright.svg","Casa Tomek · planta","Tomek House · plan","Frank Lloyd Wright","modern","house","floor"],
["Architectural plan of Holland House by John Thorpe, 1605.png","Holland House · planta de 1605","Holland House · 1605 plan","John Thorpe","renaissance","house","floor"],
["Architectural details of the roof of Beaune hospital, includ Wellcome V0012207.jpg","Hospital de Beaune · detalles de cubierta","Beaune Hospital · roof details","","unknown","hospital","detail"]
];
const strip=s=>String(s||"").replace(/<[^>]*>/g," ").replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/\s+/g," ").trim().slice(0,500);
function allowed(s){return /^(?:Public domain|PD(?:-[A-Za-z]+)?|CC0(?: 1\.0)?|CC BY(?:-SA)? [234](?:\.[0-9])?(?: [A-Z]{2})?)$/i.test(s)}
function wikimedia(u){try{const x=new URL(u);return x.protocol==="https:"&&/^(?:upload|thumb)\.wikimedia\.org$/.test(x.hostname)?x.href:null}catch(e){return null}}
export function normalize(p,group,exact){
 const i=p.imageinfo?.[0],m=i?.extmetadata||{},lic=strip(m.LicenseShortName?.value);
 if(!i||!allowed(lic)||!["image/jpeg","image/png","image/svg+xml","image/webp"].includes(i.mime)||i.width<250||i.height<200)return null;
 const preview=wikimedia(i.thumburl),original=wikimedia(i.url);if(!preview||!original)return null;
 const file=p.title.replace(/^File:/,""),clean=file.replace(/\.[^.]+$/,"").replace(/_/g," ");
 const credit=strip(m.Artist?.value)||strip(m.Credit?.value)||"Wikimedia Commons";
 const source="https://commons.wikimedia.org/wiki/"+encodeURIComponent(p.title.replace(/ /g,"_"));
 const fmt={"image/jpeg":"JPG","image/png":"PNG","image/svg+xml":"SVG","image/webp":"WEBP"}[i.mime];
 return {id:"commons-"+p.pageid,name:exact?.[1]||clean,en:exact?.[2]||clean,author:exact?.[3]||"",period:exact?.[4]||group.period,cat:exact?.[5]||group.cat,drawing:exact?.[6]||group.drawing,kind:"historic",license:lic,licenseUrl:strip(m.LicenseUrl?.value),credit,source,preview,files:{[fmt]:original},archive:true};
}
export async function onRequestGet(context){
 const h={"Content-Type":"application/json; charset=utf-8","X-Content-Type-Options":"nosniff","Cache-Control":"public,max-age=3600,stale-while-revalidate=86400"};
 const input=new URL(context.request.url).searchParams,key=input.get("collection")||"highlights",group=collections[key];
 if(key!=="highlights"&&!group)return new Response(JSON.stringify({error:"Unknown collection"}),{status:400,headers:h});
 const a=new URLSearchParams({action:"query",format:"json",formatversion:"2",prop:"imageinfo",iiprop:"url|size|mime|extmetadata",iiurlwidth:"640",iiextmetadatafilter:"LicenseShortName|LicenseUrl|Artist|Credit"});
 if(key==="highlights"){a.set("titles",named.map(x=>"File:"+x[0]).join("|"));a.set("redirects","1")}
 else if(group.category){a.set("generator","categorymembers");a.set("gcmtitle","Category:"+group.category);a.set("gcmtype","file");a.set("gcmlimit","40")}
 else{a.set("generator","search");a.set("gsrnamespace","6");a.set("gsrsearch",group.search);a.set("gsrlimit","30")}
 const cursor=input.get("cursor");if(cursor&&key!=="highlights"){if(cursor.length>350)return new Response("Invalid cursor",{status:400});if(group.category)a.set("gcmcontinue",cursor);else if(/^\d{1,5}$/.test(cursor))a.set("gsroffset",cursor)}
 try{const res=await fetch("https://commons.wikimedia.org/w/api.php?"+a,{headers:{"User-Agent":"BlacklinePlans/1.0 (https://blackline-cad.org/plans/; contacto@blackline-cad.org)","Accept":"application/json"},cf:{cacheEverything:true,cacheTtl:3600}});
 if(!res.ok)throw Error("HTTP "+res.status);const d=await res.json();if(d.error)throw Error(d.error.code);
 const rows=(d.query?.pages||[]).filter(p=>p.pageid>0).map(p=>normalize(p,group||{},named.find(n=>p.title?.replace(/^File:/,"").replace(/_/g," ")===n[0].replace(/_/g," ")))).filter(Boolean);
 return new Response(JSON.stringify({items:rows,cursor:d.continue?.gcmcontinue||String(d.continue?.gsroffset??"")||null}),{headers:h})
 }catch(e){return new Response(JSON.stringify({error:"Archive temporarily unavailable"}),{status:502,headers:{...h,"Cache-Control":"no-store"}})}
}
