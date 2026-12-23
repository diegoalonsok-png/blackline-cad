// Respuestas que no necesitan la web: cuentas, porcentajes, unidades, hora en otra ciudad y días que faltan.
// Todo se calcula en este navegador. Si la frase no se entiende entera, no responde nada: una respuesta inventada es peor.
(function(root){
"use strict";
const fold=s=>String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const FILL=new Set("si sumo sumar suma sumas cuanto cuanta cuantos es son da dan el la los las de resultado calcula calcular calculame hace seria al a resto resta restar multiplico multiplicar multiplica divido dividir divide igual y que me decime por favor what is whats how much are the of calculate compute equals equal result add if i subtract multiply divide please do you get s".split(" "));
function number(t,es){
 const c=t.lastIndexOf(","),d=t.lastIndexOf(".");
 if(c>=0&&d>=0)t=c>d?t.replace(/\./g,"").replace(",","."):t.replace(/,/g,"");
 else if(c>=0)t=(t.match(/,/g).length>1||(!es&&/^\d{1,3},\d{3}$/.test(t)))?t.replace(/,/g,""):t.replace(",",".");
 else if(d>=0&&t.match(/\./g).length>1)t=t.replace(/\./g,"");
 return /^\d*\.?\d+$|^\d+\.$/.test(t)?Number(t):NaN;
}
// Analizador propio: suma, resta, producto, división, potencia, raíz, porcentaje y paréntesis. No usa eval.
function solve(tokens){
 let i=0,ops=0;const peek=()=>tokens[i],next=()=>tokens[i++];
 function sum(){let v=product();while(peek()==="+"||peek()==="-"){const o=next();ops++;const start=i;let w=product();if(tokens[i-1]==="%"&&i-start===2)w=v*w;v=o==="+"?v+w:v-w}return v}
 function product(){let v=unary();for(;;){const o=peek();if(o==="*"||o==="/"){next();ops++;const w=unary();v=o==="*"?v*w:v/w}else return v}}
 function unary(){if(peek()==="-"){next();return -unary()}if(peek()==="+"){next();return unary()}return power()}
 function power(){let v=post();if(peek()==="^"){next();ops++;v=Math.pow(v,unary())}return v}
 function post(){let v=atom();for(;;){if(peek()==="%"){next();ops++;v/=100}else if(peek()==="²"){next();ops++;v*=v}else if(peek()==="³"){next();ops++;v=v*v*v}else return v}}
 function atom(){const t=next();if(typeof t==="number")return t;if(t==="("){const v=sum();if(next()!==")")throw 0;return v}if(t==="√"){ops++;return Math.sqrt(unary())}throw 0}
 const v=sum();if(i!==tokens.length||!ops||!Number.isFinite(v))throw 0;return v;
}
function show(v,es){const a=Math.abs(v);if(a&&(a>=1e15||a<1e-6))return v.toExponential(6).replace(/\.?0+e/,"e").replace("e+","e").replace("e"," × 10^").replace(".",es?",":".");return new Intl.NumberFormat(es?"es-AR":"en-US",{maximumSignificantDigits:12,maximumFractionDigits:10}).format(Number(v.toPrecision(12)))}
function calc(q,es){
 let s=" "+fold(q).replace(/[?¿!¡=]/g," ")+" ";
 if(/\d{1,4}[/-]\d{1,2}[/-]\d{2,4}/.test(s))return null;
 s=s.replace(/\braiz cuadrada (?:de |del )?|\bsquare root (?:of )?|\bsqrt\b/g," √ ").replace(/\bal cuadrado\b|\bsquared\b/g," ² ").replace(/\bal cubo\b|\bcubed\b/g," ³ ").replace(/\belevado a(?: la)?\b|\bto the power of\b|\*\*/g," ^ ")
  .replace(/\b(?:dividido|dividida|divided)(?: por| entre| by)?\b|\bentre\b|\bover\b/g," / ").replace(/\b(?:multiplicado|multiplicada|multiplied) (?:por|by)\b|\bpor(?! favor| ciento)\b|\btimes\b/g," * ").replace(/\bmas\b|\bplus\b/g," + ").replace(/\bmenos\b|\bminus\b/g," - ")
  .replace(/\bpor ?ciento\b|\bpercent\b/g," % ").replace(/%\s*(?:de|del|of)\b/g," % * ").replace(/(\d)\s*x\s*(?=[\d(])/g,"$1 * ").replace(/[×·]/g," * ").replace(/[÷:]/g," / ").replace(/[−–]/g," - ");
 const tokens=[],shown=[];
 for(const m of s.matchAll(/\d[\d.,]*|[a-zñ]+|\S/g)){
  let t=m[0];
  if(/^\d/.test(t)){t=t.replace(/[.,]+$/,"");const n=number(t,es);if(Number.isNaN(n))return null;tokens.push(n);shown.push(show(n,es));}
  else if(/^[a-zñ]+$/.test(t)){if(!FILL.has(t))return null}
  else if("+-*/^%()²³√".includes(t)){tokens.push(t);shown.push({"*":"×","/":"÷","-":"−"}[t]||t)}
  else if(!/[.,;]/.test(t))return null;
 }
 if(tokens.length<2)return null;
 try{const v=solve(tokens);const text=shown.join(" ").replace(/\( /g,"(").replace(/ \)/g,")").replace(/ ([%²³])/g,"$1").replace(/√ /g,"√").replace(/% × /g,es?"% de ":"% of ");return {kind:"calc",label:text+" =",value:show(v,es),copy:String(Number(v.toPrecision(12)))}}catch(e){return null}
}
const U={}; // unidad → [magnitud, factor, símbolo]
const add=(kind,factor,symbol,names)=>{for(const n of names.split("|"))U[n]=[kind,factor,symbol]};
add("l",.001,"mm","mm|milimetro|milimetros|millimeter|millimeters|millimetre|millimetres");add("l",.01,"cm","cm|centimetro|centimetros|centimeter|centimeters|centimetre|centimetres");add("l",1,"m","m|metro|metros|meter|meters|metre|metres");add("l",1e3,"km","km|kilometro|kilometros|kilometer|kilometers|kilometre|kilometres");add("l",.0254,"in","in|inch|inches|pulgada|pulgadas|\"");add("l",.3048,"ft","ft|foot|feet|pie|pies|'");add("l",.9144,"yd","yd|yard|yards|yarda|yardas");add("l",1609.344,"mi","mi|mile|miles|milla|millas");
add("a",1e-4,"cm²","cm2|cm²");add("a",1,"m²","m2|m²|metro cuadrado|metros cuadrados|square meter|square meters|square metre|square metres|sqm");add("a",1e6,"km²","km2|km²");add("a",1e4,"ha","ha|hectarea|hectareas|hectare|hectares");add("a",4046.8564224,"ac","acre|acres");add("a",.09290304,"ft²","ft2|ft²|sq ft|sqft|square foot|square feet|pie cuadrado|pies cuadrados");
add("v",.001,"mL","ml|mililitro|mililitros|milliliter|milliliters");add("v",1,"L","l|lt|litro|litros|liter|liters|litre|litres");add("v",1e3,"m³","m3|m³|metro cubico|metros cubicos|cubic meter|cubic meters|cubic metre|cubic metres");add("v",3.785411784,"gal (US)","gal|gallon|gallons|galon|galones");add("v",28.316846592,"ft³","ft3|ft³|cubic foot|cubic feet|pie cubico|pies cubicos");
add("p",1e-3,"g","g|gr|gramo|gramos|gram|grams");add("p",1,"kg","kg|kilo|kilos|kilogramo|kilogramos|kilogram|kilograms");add("p",1e3,"t","t|tonelada|toneladas|tonne|tonnes|metric ton|metric tons");add("p",.45359237,"lb","lb|lbs|pound|pounds|libra|libras");add("p",.028349523125,"oz","oz|ounce|ounces|onza|onzas");
add("s",1/3.6,"km/h","km/h|kmh|kph");add("s",1,"m/s","m/s");add("s",.44704,"mph","mph|mi/h");add("s",1852/3600,"kn","kn|knot|knots|nudo|nudos");
add("d",1,"B","byte|bytes");add("d",1e3,"kB","kb");add("d",1e6,"MB","mb|mega|megas");add("d",1e9,"GB","gb|giga|gigas");add("d",1e12,"TB","tb|tera|teras");add("d",1048576,"MiB","mib");add("d",1073741824,"GiB","gib");
add("r",1,"Pa","pa|pascal|pascales|pascals");add("r",1e3,"kPa","kpa");add("r",1e6,"MPa","mpa");add("r",1e5,"bar","bar|bares|bars");add("r",6894.757293168,"psi","psi");add("r",98066.5,"kgf/cm²","kgf/cm2|kg/cm2|kg/cm²");
add("e",1,"J","j|joule|joules|julio|julios");add("e",3.6e6,"kWh","kwh");add("e",4184,"kcal","kcal|calorias|kilocalorias|calories");add("e",1055.05585262,"BTU","btu");
add("w",1,"W","w|watt|watts|vatio|vatios");add("w",1e3,"kW","kw");add("w",745.6998715823,"hp","hp|horsepower");add("w",735.49875,"CV","cv|caballos|caballos de vapor");
add("t","c","°C","c|°c|celsius|centigrados|grados centigrados|grados celsius|degrees celsius|grados c");add("t","f","°F","f|°f|fahrenheit|grados fahrenheit|degrees fahrenheit|grados f");add("t","k","K","k|kelvin");
const NAMES=Object.keys(U).sort((a,b)=>b.length-a.length).map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|");
const CONV=new RegExp("^(?:.*?\\b(?:cuanto es|cuantos? son|convertir|convierte|converti|pasar|pasa|convert|what is|how much is|how many \\S+ (?:in|are)|cuant[oa]s \\S+(?: cuadrad[oa]s)? (?:son|hay en|tiene)) )?(-?[\\d.,]+) ?("+NAMES+") (?:a|en|to|in|into|son cuantos|cuantos|=) ?("+NAMES+")$");
const ASK=new RegExp("^(?:how many|cuant[oa]s) ("+NAMES+") (?:are |is |there are |hay |son |tiene |tienen )?(?:in |en )?(?:are |is )?(?:una? |an |a )?(-?[\\d.,]+)? ?("+NAMES+")$");
function units(q,es){
 const s=fold(q).replace(/[?¿!¡]/g," ").replace(/\s+/g," ").trim();let m=CONV.exec(s),n,a,b;
 if(m)[,n,a,b]=m;else if((m=ASK.exec(s)))[,b,n="1",a]=m;else return null;
 const neg=n[0]==="-",v=number(n.replace("-","").replace(/[.,]+$/,""),es)*(neg?-1:1),x=U[a],y=U[b];if(Number.isNaN(v)||x[0]!==y[0]||x===y)return null;
 let r;if(x[0]==="t"){const c=x[1]==="c"?v:x[1]==="f"?(v-32)/1.8:v-273.15;if(c<-273.15)return null;r=y[1]==="c"?c:y[1]==="f"?c*1.8+32:c+273.15}else{if(v<0)return null;r=v*x[1]/y[1]}
 r=Number(r.toPrecision(8));return {kind:"unit",label:show(v,es)+" "+x[2]+" =",value:show(r,es)+" "+y[2],copy:String(r)};
}
const CITY={"tokio":"Asia/Tokyo","nueva york":"America/New_York","londres":"Europe/London","paris":"Europe/Paris","roma":"Europe/Rome","berlin":"Europe/Berlin","moscu":"Europe/Moscow","pekin":"Asia/Shanghai","beijing":"Asia/Shanghai","ciudad de mexico":"America/Mexico_City","mexico":"America/Mexico_City","mexico city":"America/Mexico_City","san pablo":"America/Sao_Paulo","buenos aires":"America/Argentina/Buenos_Aires","argentina":"America/Argentina/Buenos_Aires","espana":"Europe/Madrid","spain":"Europe/Madrid","barcelona":"Europe/Madrid","japon":"Asia/Tokyo","japan":"Asia/Tokyo","china":"Asia/Shanghai","india":"Asia/Kolkata","miami":"America/New_York","washington":"America/New_York","san francisco":"America/Los_Angeles","los angeles":"America/Los_Angeles","chile":"America/Santiago","uruguay":"America/Montevideo","colombia":"America/Bogota","peru":"America/Lima","italia":"Europe/Rome","italy":"Europe/Rome","francia":"Europe/Paris","france":"Europe/Paris","alemania":"Europe/Berlin","germany":"Europe/Berlin","reino unido":"Europe/London","uk":"Europe/London","portugal":"Europe/Lisbon","lisboa":"Europe/Lisbon","ginebra":"Europe/Zurich","estambul":"Europe/Istanbul","el cairo":"Africa/Cairo","cairo":"Africa/Cairo","sidney":"Australia/Sydney","singapur":"Asia/Singapore","seul":"Asia/Seoul"};
function clock(q,es,now){
 const m=/^(?:que )?(?:hora|time|current time|what time|what is the time|whats the time)(?: is it| es| actual| hay| son| now)*(?: en| in)(?: el| la)? ([a-z .'-]+?)(?: ahora| now)?$/.exec(fold(q).replace(/[?¿!¡]/g,"").replace(/\s+/g," ").trim());if(!m)return null;
 const c=m[1].trim(),z=CITY[c]||(Intl.supportedValuesOf?Intl.supportedValuesOf("timeZone").find(x=>fold(x.split("/").pop().replace(/_/g," "))===c):null);if(!z)return null;
 const l=es?"es-AR":"en-US";return {kind:"time",label:new Intl.DateTimeFormat(l,{timeZone:z,weekday:"long",day:"numeric",month:"long"}).format(now)+" · "+z.split("/").pop().replace(/_/g," "),value:new Intl.DateTimeFormat(l,{timeZone:z,hour:"numeric",minute:"2-digit",hour12:!es}).format(now)};
}
const MONTH={};"enero january|febrero february|marzo march|abril april|mayo may|junio june|julio july|agosto august|septiembre september setiembre|octubre october|noviembre november|diciembre december".split("|").forEach((g,i)=>g.split(" ").forEach(n=>MONTH[n]=i));
function days(q,es,now){
 const s=fold(q).replace(/[?¿!¡,]/g,"").replace(/\s+/g," ").trim(),m=/^(?:cuantos dias (?:faltan|quedan) (?:para|hasta)|(?:how many )?days (?:until|till|to)|how many days (?:are )?(?:left )?(?:until|till|to))(?: el| la| the)? (.+)$/.exec(s);if(!m)return null;
 let d,o,y,t=m[1];const x=/^(\d{1,2}) (?:de )?([a-z]+)(?: (?:de |del )?(\d{4}))?$/.exec(t),w=/^([a-z]+) (\d{1,2})(?:st|nd|rd|th)?(?: (\d{4}))?$/.exec(t);
 if(/^(?:navidad|christmas)$/.test(t))[d,o]=[25,11];else if(/^(?:ano nuevo|new year|new years|new years day)$/.test(t))[d,o]=[1,0];else if(x&&x[2] in MONTH)[d,o,y]=[+x[1],MONTH[x[2]],x[3]];else if(w&&w[1] in MONTH)[d,o,y]=[+w[2],MONTH[w[1]],w[3]];else return null;
 const today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());let when=Date.UTC(y?+y:now.getFullYear(),o,d);if(new Date(when).getUTCDate()!==d)return null;if(!y&&when<today)when=Date.UTC(now.getFullYear()+1,o,d);
 const n=Math.round((when-today)/864e5);if(n<0)return null;return {kind:"days",label:new Intl.DateTimeFormat(es?"es-AR":"en-US",{dateStyle:"full",timeZone:"UTC"}).format(when),value:n===0?(es?"Es hoy":"It is today"):show(n,es)+(es?n===1?" día":" días":n===1?" day":" days")};
}
root.BlacklineInstant={answer(q,lang,now=new Date()){const es=lang==="es"||/[¿ñ]|\b(?:cuanto|cuantos|cuanta|sumo|hora|dias|pulgadas|raiz|por ciento)\b/.test(fold(q));if(!q||q.length>160)return null;return units(q,es)||clock(q,es,now)||days(q,es,now)||calc(q,es)}};
})(typeof globalThis==="undefined"?window:globalThis);
