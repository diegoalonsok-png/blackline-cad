// In-browser retrieval. The static public catalogue is shared by standard and
// private search. No storage, network calls or query rewriting in this module.
(function(root){
"use strict";
const fold=s=>String(s??"").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().trim();
const words=s=>fold(s).match(/[\p{L}\p{N}]+/gu)||[];
const unique=xs=>[...new Set(xs)];
const ignore=new Set(words("el la los las de del con para ver visualizar ensename encontrar encontrame mostrarme pasame conseguir porfa buscame bajar muestrame podria podrias podes mostraras tendras haces fotos foto imagen imagenes fotografia fotografias images image photo photos picture pictures see looking im would like want need could you y en al por es son hace un una unos unas que como cual me puedes podes quiero necesito dame mostrar mostrame busca buscar busco descargar gratis libre archivo archivos dibujo dibujos arquitectura arquitectonico arquitectonica arquitectonicas cad cad2d3d blackline the an a or and for of with on in to please show find download free drawing drawings file files floor architectural architecture how do i can what is usando usar use using"));
const groups=[
 "casa casas house houses vivienda viviendas residencial hogares home homes",
 "departamento departamentos apartamento apartamentos depto deptos apartment apartments flat",
 "monoambiente monoambientes studio", "planta plantas plano planos plan plans floorplan floorplans",
 "bloque bloques block blocks modelos modelo models model objeto objetos objects object",
 "comando comandos command commands atajo atajos shortcut shortcuts alias",
 "dormitorio dormitorios habitaciones habitacion hab habs cuarto cuartos pieza piezas recamara recamaras alcoba alcobas dorm dorms bedroom bedrooms",
 "bano banos bathrooms bathroom bath baths","cocina cocinas kitchen kitchens",
 "estar living salon sala salas","comedor dining","oficina oficinas office offices",
 "escalera escaleras stair stairs staircase","biblioteca bibliotecas library libraries",
 "iglesia iglesias church churches", "templo templos temple temples",
 "corte cortes seccion secciones section sections", "fachada fachadas alzado alzados elevation elevations facade facades",
 "detalle detalles detail details","constructivo constructivos construccion construction",
 "garaje garajes garage cochera cocheras parking","jardin garden","piscina pileta swimming pool",
 "pabellon pabellones pavilion pavilions", "roma rome","panteon pantheon","partenon parthenon",
 "renacimiento renaissance renacentista", "gotico gotica gothic","romano romana roman romanos",
 "abertura aberturas carpinteria carpinterias opening openings", "puerta puertas door doors", "ventana ventanas ventanales ventanal window windows",
 "corrediza corredizas corredizo corredizos corredera correderas deslizante deslizantes desliza deslizan deslice deslicen sliding slider",
 "doble dobles double", "vidrio vidriada vidriado glass glazed", "metal metalica metalico",
 "madera timber wood wooden","mobiliario muebles mueble furniture",
 "bidet bide bidets", "inodoro inodoros wc retrete retretes toilet toilets","lavatorio lavatorios lavabo lavabos basin basins",
 "ducha duchas shower showers","bacha bachas sink sinks","banera banadera baneras banaderas tub bathtub",
 "sanitario sanitarios artefactos fixtures","heladera heladeras refrigerator fridge","cama camas bed beds",
 "silla sillas chair chairs","mesa mesas table tables","redonda redondo circular round",
 "sofa sofas sillon sillones armchair armchairs couch","escritorio escritorios desk desks",
 "lampara lamparas lamp lamps","arbol arboles tree trees","auto autos coche coches automovil vehiculo vehiculos car cars vehicle vehicles",
 "linea lineas lines line", "muro muros wall walls pared paredes","capa capas layer layers",
 "cota cotas acotar dimension dimensions","recortar recorta recorte trim trims","desfase equidistancia offset paralela paralelas parallel",
 "girar rotar rotate","escalar escala scale","imprimir impresion imprime plot print prints",
 "crea crear create creates","insertar inserta insert inserts","copiar copia copy copies",
 "exportar exporta export exports","importar importa import imports","abrir open abre","guardar guarda save",
 "medir mide measure measures","borrar elimina eliminar erase delete","texto text","polilinea polilineas polyline polylines"
];
const roots=new Map();
for(const group of groups){
 const tokens=words(group);
 for(const token of tokens)roots.set(token,tokens[0]);
}
const concept=t=>roots.get(t)||t;
const tokenize=s=>unique(words(s).filter(t=>!ignore.has(t)).map(concept));
const categories={
 house:"casa",apartment:"departamento",kitchen:"cocina",bathroom:"bano",bedroom:"dormitorio",living:"estar comedor",office:"oficina",
 education:"escuela education school",religious:"religiosa",museum:"museo museum",temple:"templo",library:"biblioteca",
 construction:"constructivo",hospital:"hospital",commercial:"commercial comercial",industrial:"industrial",
 chairs:"silla mobiliario",tables:"mesa mobiliario",sofas:"sofa mobiliario",furniture:"mobiliario",bath:"sanitario bano",
 doors:"puerta abertura",windows:"ventana abertura",bed:"dormitorio mobiliario",lighting:"iluminacion lighting",land:"vegetacion paisajismo landscape",
 vehicle:"auto",symbols:"simbolos symbols"
};
const views={floor:"planta",section:"corte",elevation:"fachada",detail:"detalle",sheet:"lamina sheet"};
const numbers={un:1,una:1,uno:1,one:1,dos:2,two:2,tres:3,three:3,cuatro:4,four:4,cinco:5,five:5,seis:6,six:6};
const countPattern=new RegExp("\\b("+Object.keys(numbers).join("|")+"|[0-9]{1,2})[ -]+(dormitorios?|habitacion(?:es)?|habs?|cuartos?|piezas?|recamaras?|alcobas?|dorms?|bedrooms?|banos?|bath(?:room)?s?)\\b","g");
const units="(?:m(?:ts?|etros?)?\\s*(?:2|cuadrados?)|sq\\.?\\s*m|sqm|square met(?:er|re)s?)";
const rangePattern=new RegExp("\\b(?:entre |between )?(\\d+(?:\\.\\d+)?)\\s*(?:"+units+")?\\s*(?:-|a|y|to|and)\\s*(\\d+(?:\\.\\d+)?)\\s*"+units+"\\b");
const areaPattern=new RegExp("\\b(?:(hasta|up to|menos de|under|desde|al menos|at least|mas de|over|exactamente|exactly)\\s+)?(\\d+(?:\\.\\d+)?)\\s*"+units+"\\b");
const formats=new Set(words("dwg dxf obj stl 3ds glb svg png jpg pdf json webp tif"));
const trimArea=n=>Math.round(n*100)/100;
const typeWords=new Set(words("casa departamento monoambiente templo biblioteca bano cocina dormitorio estar comedor oficina iglesia hospital escuela"));
const controls=new Set(["bloque","planta","comando","2d","3d"]);
const num=Number;
const itemTerms=new Set(words("abertura puerta ventana inodoro bidet ducha banera lavatorio bacha heladera cama silla mesa sofa mobiliario escritorio lampara arbol auto sanitario"));
const actionTerms=new Set(words("recortar desfase girar escalar imprimir copiar exportar importar insertar crear borrar guardar abrir medir cota"));
const hints={
 TRIM:"recortar linea cortar segmento", OFFSET:"linea paralela desplazar", DOORADD:"insertar colocar abrir puerta ventana muro",
 LAYER:"crear administrar editar gestionar capas", WALL:"dibujar hacer trazar crear muros", DIMLINEAR:"acotar linea medida",
 PLOT:"imprimir dibujo escala lamina", PDFIMPORT:"importar pdf", EPDF:"exportar pdf", EXPLODE:"explotar desarmar bloque",
 ARQASSIST:"ia casa planta generar diseñar inteligencia artificial", BIM5D:"presupuesto computo costos", INSERT:"insertar bloque"
};

const areas={treinta:30,cuarenta:40,cincuenta:50,sesenta:60,setenta:70,ochenta:80,noventa:90,cien:100,doscientos:200,trescientos:300};
const areaWords=new RegExp("\\b("+Object.keys(areas).join("|")+")(?=\\s+(?:m2|mts2|metros?\\b))","g");
// Lo que la persona pide que se haga («buscame», «conseguir», «y entregalo en dwg o dxf») no es parte de lo que busca.
const asking=/\b(?:(?:me |nos )?(?:podes|puedes|podrias|podras|can you|could you|please|por favor|porfa)|busc(?:a|ar|ame|arme|o|ando)|encontr(?:a|ar|ame|arme)|consegu(?:i|ir|ime|irme)|consig(?:o|ue|ueme)|obten(?:er|e|eme)|necesit(?:o|amos)|quier(?:o|e)|quisiera|dame|darme|pasame|pasar(?:me)?|ver|tener|hacerme|mand(?:a|ame|arme)|envi(?:a|ame|arme)|entreg(?:a|ar|ame|arme|alo|ala|alos|alas|arlo|arla|arlos|arlas)|mostr(?:a|ar|ame|arme)|baj(?:ar|ame|arme|arlos?|arlas?)|descarg(?:a|ar|arlos?|arlas?|ame)|ejemplos? de|modelos? de|opciones de|tipos de|algun(?:os|as|a)?|archivos?|formatos?|que (?:sea|sean|tenga|tengan)|find(?: me)?|search(?: for)?|look for|get(?: me)?|give me|show me|send(?: me)?|i (?:need|want)|download(?:able)?|examples? of|models? of|options for|files?|formats?|them)\b/g;
const strip=q=>{const t=q.replace(asking," ").replace(/\b(dwg|dxf|obj|stl|3ds|glb|svg|png|jpg|pdf)(?:\s*(?:,|\/|y\/o|o|u|or|y|and|e)\s*(?=(?:dwg|dxf|obj|stl|3ds|glb|svg|png|jpg|pdf)\b))/g,"$1 ").replace(/(?:^|\s)(?:y|o|and|or|las?|los|en|in|as|como)(?=\s*(?:$|dwg|dxf|obj|stl|svg|pdf))/g," ").replace(/^\s*(?:y|o|and|or)\s+|\s+(?:y|o|and|or)\s*$/g," ");return words(t).some(x=>x.length>1)?t:q};
function parse(query,scope="all"){
 let q=fold(query).replace(/(\d),(?=\d)/g,"$1.").replace(/floor\s*plans?\b/g,"planta").replace(/\ben forma de\b/g,"en");
 const f={scope,raw:q};
 q=q.replace(/\b(?:que se (?:abren?|desplazan?) (?:al costado|lateralmente|horizontalmente)|que se (?:desliza[n]?|deslice[n]?)|that slide[s]? (?:sideways|horizontally))\b/g,"corrediza")
    .replace(/\b(?:en|tipo) (?:forma de )?(ele|u|hache|te)\b/g,(_,letter)=>"en "+({ele:"l",hache:"h",te:"t",u:"u"})[letter])
    .replace(/\b(?:en |de )?(?:dos dimensiones|two dimensions)\b/g,"2d")
    .replace(/\b(?:en |de )?(?:tres dimensiones|three dimensions)\b/g,"3d")
    .replace(areaWords,value=>String(areas[value]));
 // A length by itself is not a surface. Only infer colloquial units for
 // residential searches, never lot widths, heights or multi-axis dimensions.
 if(/\b(casas?|viviendas?|deptos?|departamentos?|apartamentos?)\b/.test(q)&&
    !/\b(frente|fondo|ancho|largo|altura|terreno|lote|por \d+|x)\b/.test(q))
   q=q.replace(/\b(\d{2,4})\s*(metros?|mts?)\b(?!\s*(?:cuadrados?|2(?!\s+(?:dorm|hab|cuarto|bano|pieza))))/g,"$1 m2");
 if(!/\b(?:casas?|viviendas?|deptos?|departamentos?|houses?|apartments?|con|with)\b/.test(q))
   q=q.replace(/\b(?:un|una|one) (bano|bathroom|dormitorio|bedroom)\b/g,"$1");
 if(/\b(escala|scale)\b/.test(q))q=q.replace(/\b1\s*:\s*\d+\b/," ");
 q=q.replace(rangePattern,(_,a,b)=>{f.min=Math.min(num(a),num(b));f.max=Math.max(num(a),num(b));return " "});
 q=q.replace(areaPattern,(_,op,n)=>{
   if(["hasta","up to","menos de","under"].includes(op))f.max=num(n)-(["menos de","under"].includes(op)?.001:0);
   else if(["desde","al menos","at least","mas de","over"].includes(op))f.min=num(n)+(["mas de","over"].includes(op)?.001:0);
   else {f.area=num(n);f.exact=!!op}
   return " ";
 });
 q=q.replace(countPattern,(_,value,key)=>{f[concept(key)==="bano"?"baths":"beds"]=numbers[value]??Number(value);return " "});
 q=q.replace(/\b(?:en |tipo |forma )([luht])\b|\b([luht])[- ]shaped\b/g,(_,a,b)=>{f.shape=a||b;return " "});
 const terms=tokenize(strip(q));
 const has=t=>terms.includes(t);
 f.dim=has("3d")&&!has("2d")?"3D":has("2d")&&!has("3d")?"2D":null;
 f.formats=terms.filter(t=>formats.has(t)).map(t=>t.toUpperCase());
 f.any=f.formats.length>1&&/\b[a-z0-9]{3}\s*(?:\/|,|o|or|y\/o)\s*[a-z0-9]{3}\b/.test(q);
 f.numeric=[f.beds,f.baths,f.area,f.min,f.max].some(x=>x!=null);
 f.view=has("corte")?"section":has("fachada")?"elevation":has("detalle")?"detail":has("planta")?"floor":null;
 f.command=has("comando")||terms.some(t=>actionTerms.has(t))||/\b(como|how|para que sirve|atajos?|shortcut|teclas?)\b/.test(q);
 f.block=has("bloque")||f.dim==="3D"||(!f.view&&!f.command&&terms.some(t=>itemTerms.has(t)));
 f.plan=!!(f.numeric||f.shape||f.view||has("casa")||has("departamento")||has("monoambiente"));
 f.terms=terms.filter(t=>!controls.has(t)&&!formats.has(t)&&!["corte","fachada","detalle"].includes(t));
 // «Árboles y autos» son dos pedidos en uno: sirve cualquiera de los dos.
 f.either=words(q).some((t,i,a)=>/^(?:y|o|and|or|e|u)$/.test(t)&&itemTerms.has(concept(a[i-1]))&&itemTerms.has(concept(a[i+1])));
 f.commandTerms=terms.filter(t=>t!=="comando");
 f.catalogue=!!(f.plan||f.block||f.dim||f.formats.length||has("comando")||/\b(cad2d3d|arqassist|cad)\b/.test(q));
 return f;
}

function create(data){
 const items=[],byId=new Map(),frequency=new Map();
 function add(type,x){
   const cmd=type==="commands",plan=type==="plans";
   const aliases=cmd?[x.id,...x.aliases].map(fold):[];
   const primary=new Set(tokenize(cmd?aliases.join(" "):[x.es,x.en,x.author,x.scheme].join(" ")));
   const extra=cmd?[x.es,x.en,...x.labels,hints[x.id]]:[categories[x.cat],x.tags,plan?views[x.view]:""];
   const all=new Set([...primary,...tokenize(extra.join(" "))]);
   const entry={x,type,primary,all,aliases};
   items.push(entry);
   byId.set(fold(x.id),entry);
   for(const t of all)frequency.set(t,(frequency.get(t)||0)+1);
 }
 for(const k of ["plans","blocks","commands"])for(const x of data[k])add(k,x);
 const idf=t=>Math.log(1+(items.length+1)/((frequency.get(t)||0)+1));
 function search(query,scope="all"){
   const p=parse(query,scope);
   const rows=[];
   if(!p.raw||scope==="web")return {rows,p};
   const exact=byId.get(p.raw);
   if(scope==="all"&&/^(?:¿|\s)*(?:quien|cuando|donde|por que|who|when|where|why)\b/.test(p.raw)){
     p.catalogue=false;return {p,rows};
   }
   if(exact&&(scope==="all"||scope===exact.type)&&(!["plan","block","bano","cocina","inodoro","mobiliario"].includes(p.raw)||scope==="commands")){
     return {p,rows:[{type:exact.type,item:exact.x,score:100}]};
   }
   const hardScope=scope!=="all";
   const commandHint=p.command||scope==="commands";
   for(const {x,type,primary,all,aliases} of items){
     if(hardScope&&scope!==type)continue;
     const cmd=type==="commands",plan=type==="plans";
     let delta=0,bonus=0;
     if(cmd){
       if(p.numeric||p.shape||(!commandHint&&(p.block||p.plan||p.dim||p.formats.length)))continue;
       const exactAlias=aliases.includes(p.raw);
       const matchAlias=p.commandTerms.some(t=>primary.has(t)&&t.length>=3);
       if(x.id==="INODORO"&&p.raw!=="inodoro"&&scope!=="commands")continue;
       if(!commandHint&&!exactAlias&&!matchAlias&&!(p.commandTerms.length===1&&primary.has(p.commandTerms[0])))continue;
       if(!commandHint&&!exactAlias&&p.commandTerms.length>1)continue;
       if(p.raw.length===1&&!hardScope)continue;
       if(!commandHint&&p.terms.some(t=>typeWords.has(t)||itemTerms.has(t)))continue;
       bonus=exactAlias?32:matchAlias?16:0;
       if(commandHint)bonus+=12;
       if(exactAlias){rows.push({item:x,type,score:bonus+50});continue}
     }else{
       if(p.formats.length&&!p.formats[p.any?"some":"every"](t=>x.formats.includes(t)))continue;
       if(!hardScope&&p.command&&!p.plan)continue;
       if(plan){
         if(p.dim==="3D"||(!hardScope&&p.block&&!p.plan))continue;
         if(p.view&&x.view!==p.view)continue;
         if(p.terms.includes("casa")&&x.cat!=="house")continue;
         if(p.terms.includes("departamento")&&x.cat!=="apartment")continue;
         if(p.terms.length===1&&["bano","cocina","dormitorio"].includes(p.terms[0])&&!["bathroom","bedroom","kitchen"].includes(x.cat))continue;
         if(p.shape&&!new RegExp("\\ben "+p.shape+"\\b").test(fold(x.scheme+" "+x.es)))continue;
         if(p.beds!=null&&p.beds!==x.beds||p.baths!=null&&p.baths!==x.baths)continue;
         if((p.area!=null||p.min!=null||p.max!=null)&&!(x.area>0))continue;
         if(x.area<p.min||x.area>p.max)continue;
         if(p.area!=null){
           delta=trimArea(x.area-p.area);
           if(delta&&(p.exact||Math.abs(delta)>p.area*.25))continue;
           bonus+=delta?20-50*Math.abs(delta)/p.area:35;
         }
         if(x.kind==="cad")bonus+=3;
         if(x.kind==="native")bonus+=1;
         if(x.kind==="historic"&&!p.plan&&!hardScope&&!x.author&&!x.tags)continue;
         if(x.view==="floor")bonus+=1;
       }else{
         if(p.numeric||p.shape||p.dim&&p.dim!==x.dim||(!hardScope&&p.plan&&!p.block))continue;
         if(x.id.startsWith("sel-"))bonus+=3;
         if(x.cat==="doors"&&p.terms.includes("puerta")||x.cat==="windows"&&p.terms.includes("ventana"))bonus+=3;
         if(x.cat==="symbols")bonus-=2;
         if(p.block||p.dim)bonus+=4;
         if(x.dim==="2D"&&!p.dim)bonus+=1;
       }
       if(x.image)bonus+=.5;
     }
     const terms=cmd?p.commandTerms:p.terms;
     if(!terms.length){
       if(cmd&&!(scope==="commands"||/\b(comandos?|commands?)\b/.test(p.raw)))continue;
       if(!cmd&&(!p.catalogue||p.command))continue;
     }
     // Object and drawing qualifiers must be present. A room count is never
     // inferred from the total number of rooms or from a site dimension.
     let hit=0,score=0;
     for(const t of terms){
       if(!all.has(t))continue;
       hit++;score+=idf(t)*(primary.has(t)?1.65:1);
     }
     if(terms.length&&(!hit||hit/terms.length<(cmd&&commandHint||!cmd&&p.either?.3:1)))continue;
     if(!cmd&&!hardScope&&!p.catalogue&&terms.length===1&&!typeWords.has(terms[0])&&!primary.has(terms[0]))continue;
     if(cmd&&hit<terms.length){
       if(!terms.some(t=>primary.has(t))&&hit<2)continue;
       score-=14*(terms.length-hit);
     }
     if(cmd&&terms.length>1&&hit===terms.length)score+=25;
     if(cmd&&hints[x.id]&&terms.every(t=>tokenize(hints[x.id]).includes(t)))score+=10;
     if(cmd&&p.commandTerms[0]&&primary.has(p.commandTerms[0]))score+=10;
     rows.push({item:x,type,score:score+bonus,delta});
   }
   rows.sort((a,b)=>a.delta!=null&&b.delta!=null&&p.area!=null?
     Math.abs(a.delta)-Math.abs(b.delta)||b.score-a.score:b.score-a.score);
   if(rows[0]?.type==="commands"&&rows[0].score>25){
     const cutoff=rows[0].score-20;
     return {p,rows:rows.filter(x=>x.type!=="commands"||x.score>=cutoff)};
   }
   return {p,rows};
 }
 return {search};
}
const api={create,parse};
if(typeof module!=="undefined"&&module.exports)module.exports=api;
else root.BlacklineCadSearch=api;
})(typeof window==="undefined"?{}:window);
