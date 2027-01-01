/* Blackline Search · la búsqueda que se corrige sola (1 ene 2027).
   Mira si los resultados hablan de lo que se preguntó; si no alcanza, reformula, busca de nuevo y se queda sólo con lo que mejora.
   Recuerda en este navegador qué clase de reformulación sirvió; no guarda las búsquedas. */
(function(g){
"use strict";
const fold=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const STOP=new Set("a al algo ante aquel asi bajo busca buscame buscar cada como con cual cuales cualquier cuando cuanto de del desde donde dos e el ella en entre era es esa ese eso esta este esto hay hasta la las le lo los mas me mi muy mostrame mostrar necesito no nos o para pero por porque puedo que quiero quien se ser si sin sobre son su sus tan te tiene todo tu un una uno unos y ya the an and are as at be by can do does find for from give how i in is it me my need of on or please search show some that this to want was what when where which who why will with you your".split(" "));
/* Pares de la arquitectura: la misma idea en el otro idioma, o con la palabra que usa otro país. */
const PARES=[["planta","floor plan"],["plano","plan"],["casa","house"],["vivienda","housing"],["departamento","apartment"],["cocina","kitchen"],["bano","bathroom"],["dormitorio","bedroom"],["escalera","stair"],["techo","roof"],["cubierta","roofing"],["muro","wall"],["tabique","partition wall"],["ventana","window"],["puerta","door"],["corte","section"],["fachada","facade"],["losa","slab"],["viga","beam"],["columna","column"],["hormigon","concrete"],["madera","timber"],["ladrillo","brick"],["detalle constructivo","construction detail"],["instalacion","building services"],["cloacal","sewer"],["pluvial","stormwater"],["aislacion","insulation"],["bloques","blocks"],["medidas","dimensions"],["reglamento","building code"],["templo","temple"],["iglesia","church"],["arquitecto","architect"],["estadio","stadium"],["hospital","hospital"],["escuela","school"],["oficina","office"],["rampa","ramp"],["pendiente","slope"],["cimiento","foundation"],["estructura","structure"]];
const SIN=[["departamento","apartamento"],["heladera","nevera"],["pileta","piscina"],["placard","armario"],["bacha","lavabo"],["cloaca","desague"],["hormigon","concreto"],["plano","planta"],["vereda","acera"],["losa","forjado"],["cochera","garaje"]];
const terminos=q=>[...new Set((fold(q).match(/[a-z0-9ñ]+/g)||[]).filter(t=>t.length>1&&!STOP.has(t)))];
const raiz=t=>t.length>5?t.replace(/(?:es|s|as|os|ing|ed)$/,""):t.length>3?t.replace(/s$/,""):t;
/* Cada término, con las palabras que dicen lo mismo. */
const iguales=t=>{const r=raiz(t),o=new Set([r]);for(const [a,b] of [...PARES,...SIN])if(raiz(a)===r||raiz(b)===r){o.add(raiz(a));o.add(raiz(b))}return [...o]};
/** Cuánto de la pregunta está en un resultado: 0 a 1. El título vale más. */
function acierto(T,r){if(!T.length)return 1;const t=fold(r.title),c=t+" "+fold(r.content)+" "+fold(r.url).replace(/[-_/.]/g," ");let s=0;for(const v of T)s+=v.some(x=>t.includes(x))?1:v.some(x=>c.includes(x))?.75:0;return s/T.length}
/** La nota de una lista: cuántos resultados hablan de todo lo pedido, y de cuántos sitios distintos. */
function nota(q,rows){const T=terminos(q).map(iguales),B=rows.map(r=>[acierto(T,r),r]).filter(x=>x[0]>=.7),S=new Set(B.map(([,r])=>{try{return new URL(r.url).hostname}catch(e){return ""}}));return {buenos:B.length,sitios:S.size,valor:Math.min(1,B.reduce((s,x)=>s+x[0],0)/6)*.7+Math.min(1,S.size/4)*.3}}
const CLASES=["nucleo","idioma","sinonimo","corta","contexto"];
function memoria(){try{const v=JSON.parse(localStorage.getItem("blackline-search-bucle")||"{}");return v&&typeof v==="object"?v:{}}catch(e){return {}}}
function anotar(k,sirvio){try{const m=memoria(),v=m[k]||{n:0,s:0};v.n=Math.min(200,v.n+1);v.s=Math.min(200,v.s+(sirvio?1:0));m[k]=v;localStorage.setItem("blackline-search-bucle",JSON.stringify(m))}catch(e){}}
/** Otras maneras de preguntar lo mismo, la que más sirvió primero. */
function reformular(q,M=memoria()){const T=terminos(q),base=fold(q).trim(),L=[],add=(k,t)=>{t=t.replace(/\s+/g," ").trim();if(t&&t!==base&&!L.some(x=>x.q===t))L.push({k,q:t})};if(!T.length)return [];add("nucleo",T.join(" "));
 let otro=" "+T.join(" ")+" ",hubo=false;for(const [a,b] of [...PARES].sort((x,y)=>y[0].length-x[0].length)){const A=new RegExp(" "+a+"(?:e?s)? "),B=new RegExp(" "+b+"s? ");if(A.test(otro)){otro=otro.replace(A," "+b+" ");hubo=true}else if(B.test(otro)){otro=otro.replace(B," "+a+" ");hubo=true}}if(hubo)add("idioma",otro);
 for(const t of T){const p=SIN.find(x=>x.some(y=>raiz(y)===raiz(t)));if(p){add("sinonimo",T.map(x=>x===t?(raiz(p[0])===raiz(t)?p[1]:p[0]):x).join(" "));break}}
 if(T.length>3)add("corta",[...T].sort((a,b)=>b.length-a.length).slice(0,3).sort((a,b)=>T.indexOf(a)-T.indexOf(b)).join(" "));if(T.length<3&&PARES.some(p=>p.some(x=>raiz(x)===raiz(T[0]))))add("contexto",T.join(" ")+" arquitectura");
 const v=k=>{const m=M[k];return m?(m.s+1)/(m.n+2):.5-CLASES.indexOf(k)*.02};return L.sort((a,b)=>v(b.k)-v(a.k))}
/** El bucle. buscar(q) devuelve resultados; unir(a,b) los junta. Corta al alcanzar la meta, al no mejorar o a las vueltas pedidas. */
async function mejorar({q,rows,buscar,unir,meta=.72,vueltas=3,vigente=()=>true,alMejorar=()=>{}}){let n=nota(q,rows),hechas=0;const pasos=[];for(const r of reformular(q)){if(n.valor>=meta||hechas>=vueltas||!vigente())break;hechas++;let mas=[];try{mas=await buscar(r.q)}catch(e){continue}if(!vigente())break;/* Sólo entra lo que responde a la pregunta original. */const T=terminos(q).map(iguales),utiles=mas.filter(x=>acierto(T,x)>=.6),j=unir(rows,utiles),m=nota(q,j),sirvio=m.valor>n.valor+.01;anotar(r.k,sirvio);pasos.push({...r,sirvio});if(sirvio){rows=j;n=m;alMejorar(rows,r)}}return {rows,nota:n,pasos}}
/** Lo que responde mejor, arriba; dentro de lo igual, el orden que traía. */
function ordenar(q,rows){const T=terminos(q).map(iguales);return rows.map((r,i)=>[Math.round(acierto(T,r)*5),i,r]).sort((a,b)=>b[0]-a[0]||a[1]-b[1]).map(x=>x[2])}
const api={terminos,nota,acierto:(q,r)=>acierto(terminos(q).map(iguales),r),reformular,mejorar,ordenar};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else g.BlacklineBucle=api;
})(typeof window!=="undefined"?window:globalThis);
