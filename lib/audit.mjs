// Auditoría en tiempo real: revisa cada respuesta con reglas exactas antes de mostrarla. No opina: comprueba.
import {calc} from "../functions/search/answer.js";
const plain=s=>String(s||"").normalize("NFD").replace(/\p{M}+/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
const num=s=>{s=s.replace(/\s/g,"");if(/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)||/^\d+,\d+$/.test(s))s=s.replace(/\./g,"").replace(",",".");return +s.replace(/,/g,"")};
/** text: la respuesta; given: todo lo que sí se sabe (pregunta, charla, pasajes, plano). Devuelve [{kind,bit}]. */
export function audit(text,given=""){const out=[],G=" "+plain(given)+" ",body=String(text||"").replace(/```[\s\S]*?```/g," "),add=(kind,bit)=>out.push({kind,bit:bit.trim().slice(0,160)});
 // Una cita textual de cinco palabras o más tiene que estar en lo que se le dio.
 for(const m of body.matchAll(/[“«"]([^”»"\n]{12,400})[”»"]/g)){const q=plain(m[1]);if(q.split(" ").length>=5&&!G.includes(" "+q+" "))add("quote",m[0])}
 // Libro, capítulo, artículo o página: igual.
 for(const m of body.matchAll(/\b(?:libro|book|livre|cap[ií]tulo|chapter|chapitre|art[ií]culo|article|p[aá]gina|page)\s+(?:n\.?º?\s*)?(\d{1,4}|[IVXLC]{1,6})\b/gi)){const r=plain(m[0]);if(!G.includes(" "+r+" "))add("place",m[0])}
 // Un precio, sólo si la persona dio alguno.
 if(!/[$€£]|\b(?:usd|ars|eur|euros?|pesos|d[oó]lar(?:es)?|dollars?)\b/i.test(given))for(const m of body.matchAll(/(?:US?\$|\$|€|£|\bUSD|\bARS|\bEUR)\s?\d[\d.,]*|\d[\d.,]*\s?(?:d[oó]lares|dollars|euros|pesos|USD|ARS|EUR)\b/gi))add("price",m[0]);
 // Las cuentas escritas se vuelven a hacer.
 for(const m of body.replace(/\*\*/g,"").matchAll(/((?:\d[\d.,]*\s*[×x*·÷\/+−-]\s*)+\d[\d.,]*)\s*=\s*(\d[\d.,]*\d|\d)/g)){const e=m[1].replace(/[×x·]/g,"*").replace(/÷/g,"/").replace(/−/g,"-").replace(/\d[\d.,]*/g,v=>{const n=num(v.replace(/[.,]$/,""));return Number.isFinite(n)?n:v}),v=calc(e),w=num(m[2]);if(v===null||!Number.isFinite(+v))continue;if(Math.abs(+v-w)>Math.max(.006,Math.abs(+v)*.02))add("sum",m[0]+` (${+(+v).toFixed(3)})`)}
 // En una oración con fuente, los números tienen que estar en lo leído.
 if(/\[\d+\]/.test(body)){const digits=" "+String(given).replace(/(\d)[.,\s\u00a0](?=\d{3}\b)/g,"$1").replace(/,/g,".")+" ";for(const l of body.split(/\n|(?<=[.!?…](?:\s*\[\d+\])*)\s+(?=[\p{Lu}¿¡*“«|])/u)){if(!/\[\d+\]/.test(l))continue;for(const m of l.replace(/\[\d+\]|^\s*\d+[.)]\s/g," ").matchAll(/\d+(?:[.,\u00a0]\d+)*/g)){const n=m[0].replace(/[.,\u00a0](?=\d{3}\b)/g,"").replace(",",".");if(n.length>1&&!digits.includes(n)&&!out.some(x=>x.kind==="sum"&&x.bit.includes(m[0]))){add("figure",l);break}}}}
 return out.slice(0,8)}
/** Último recurso: saca las oraciones que no se pudieron corregir. */
export function prune(text,bad){return String(text).split("\n").map(l=>{if(!bad.some(b=>l.includes(b.bit.replace(/ \([\d.]+\)$/,"").slice(0,60))))return l;const head=l.match(/^\s*(?:[-*]|\d+\.)\s+/)?.[0]||"",keep=l.slice(head.length).split(/(?<=[.!?…])\s+(?=[\p{Lu}¿¡*“«])/u).filter(s=>!bad.some(b=>s.includes(b.bit.replace(/ \([\d.]+\)$/,"").slice(0,60))));return keep.length?head+keep.join(" "):null}).filter(l=>l!==null).join("\n").replace(/\n{3,}/g,"\n\n").trim()}
