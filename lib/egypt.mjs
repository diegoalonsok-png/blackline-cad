// Ficha de un rey, una reina o un príncipe de Egipto: datos del recuadro de Wikipedia y los cinco nombres reales con sus jeroglíficos.
// Sirve para cualquiera que tenga artículo; no hay ninguna lista de nombres propios.
import {wiki} from "./topic.mjs";
const ENT={nbsp:" ",amp:"&",lt:"<",gt:">",ndash:"–",mdash:"—",quot:'"',thinsp:" "};
/** Separa por «|» sólo en el nivel exterior de una plantilla. */
function split(s){const out=[];let d=0,l=0,h=0,from=0;for(let i=0;i<s.length;i++){const t=s.slice(i,i+2);if(s.startsWith("<hiero>",i))h=1;else if(s.startsWith("</hiero>",i))h=0;if(h)continue;if(t==="{{"){d++;i++}else if(t==="}}"){d--;i++}else if(t==="[["){l++;i++}else if(t==="]]"){l--;i++}else if(s[i]==="|"&&!d&&!l){out.push(s.slice(from,i));from=i+1}}out.push(s.slice(from));return out}
/** Los recuadros («infobox», «ficha de») del comienzo del artículo: [{kind,args}]. */
export function boxes(text){
 const out=[],s=String(text||"").replace(/<!--[\s\S]*?-->/g,"");
 for(const m of s.matchAll(/\{\{\s*(infobox[^|}\n]*|ficha de [^|}\n]*)/gi)){let d=0,i=m.index;for(;i<s.length;i++){const t=s.slice(i,i+2);if(t==="{{"){d++;i++}else if(t==="}}"){d--;i++;if(!d)break}}
  const [kind,...rest]=split(s.slice(m.index+2,i-1)),args={};for(const a of rest){const e=a.indexOf("=");if(e>0)args[a.slice(0,e).trim().toLowerCase()]=a.slice(e+1).trim()}out.push({kind:kind.trim().toLowerCase(),args})}
 return out;
}
/** Texto de un campo, con «\n» entre renglones y \u0001n\u0002 donde va cada grupo de jeroglíficos. */
export function read(value,signs=[],refs=new Set()){
 let s=String(value||"").replace(/<!--[\s\S]*?-->/g,"");
 s=s.replace(/<hiero>([\s\S]*?)<\/hiero>/gi,(_,x)=>"\u0001"+(signs.push(x.trim())-1)+"\u0002");
 s=s.replace(/<ref\b[^>]*\/>/gi,"").replace(/<ref\b[^>]*>[\s\S]*?<\/ref>/gi,"");
 for(let i=0;i<60&&s.includes("{{");i++){const before=s;s=s.replace(/\{\{((?:(?!\{\{|\}\})[\s\S])*)\}\}/g,(_,body)=>{
  const [name,...a]=split(body),k=name.trim().toLowerCase(),plain=a.filter(x=>!/^\s*[a-z_-]+\s*=/i.test(x));
  if(/^(?:sfnp?|harvn?b?p?|harvnp|harvtxt)$/.test(k)){const who=[],pages=a.map(x=>x.match(/^\s*pp?\s*=\s*([\s\S]+)/)?.[1]).find(Boolean);for(const x of plain)if(x.trim())who.push(x.trim());if(who.length)refs.add(who.slice(0,-1).join(", ")+" "+who.at(-1)+(pages?", "+pages.trim():""));return ""}
  // Un nombre en el que falta un signo (va como dibujo aparte) no se muestra a medias.
  if(/^infobox pharaoh\//.test(k)){const v=a.find(x=>/^\s*(?:nomen|prenomen|horus|nebty|golden)\s*=/i.test(x))||"";return /\[\[(?:file|image):/i.test(v)?"":"\n"+v.replace(/^[^=]*=/,"")+"\n"}
  if(/^infobox|^ficha/.test(k))return "";
  if(/^(?:circa|c\.?|ca)$/.test(k))return "c. "+plain.join("–");if(k==="spnd"||k==="snd")return " – ";
  if(/^(?:plainlist|ubl|unbulleted list|hlist|flatlist|lista desplegable|collapsible list|br separated entries)$/.test(k))return "\n"+plain.join("\n")+"\n";
  if(/^(?:center|nowrap|small|nobold|transl|transliteration|lang|langx|lang-egy|lit|nobr|script)/.test(k))return plain.at(-1)||"";
  return "";
 });if(s===before)break}
 return s.replace(/\[\[(?:file|image|archivo|imagen):(?:[^\[\]]|\[\[[^\]]*\]\])*\]\]/gi,"").replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g,"$1").replace(/\[\[([^\]]*)\]\]/g,"$1").replace(/\[https?:\S+\s?([^\]]*)\]/g,"$1")
  .replace(/<br\s*\/?>|<\/?(?:p|div|li|ul)[^>]*>/gi,"\n").replace(/<[^>]*>/g,"").replace(/&([a-z]+);/gi,(m,k)=>ENT[k.toLowerCase()]??" ").replace(/&#\d+;/g," ").replace(/[ \t\u00a0]+/g," ").replace(/\n[ ]*\*+\s*/g,"\n").replace(/^\s*\*+\s*/,"");
}
const lines=s=>s.split("\n").map(x=>x.trim()).filter(x=>x&&!/^[()[\]\s.,;:?-]*$/.test(x));
const bare=s=>s.replace(/'{2,}/g,"").replace(/\s+([,.;)])/g,"$1").replace(/\(\s*\)/g,"").trim();
const NAMES=[["horus"],["nebty"],["golden"],["prenomen"],["nomen"]];
/** Un nombre real puede tener varias formas a lo largo del reinado: [{text:[{t,i}],signs}]. */
function forms(value,own,signs,refs){
 const out=[];let now={text:[],signs:null};const close=()=>{if(now.text.length||now.signs)out.push(now);now={text:[],signs:null}};
 for(const line of lines(read(value,signs,refs)))for(const part of line.split(/(\u0001\d+\u0002)/)){
  const m=part.match(/^\u0001(\d+)\u0002$/);if(m){if(now.signs)close();now.signs=signs[+m[1]];close();continue}
  const t=bare(part);if(t.length<2||/^(?:and|or|y|o)$/i.test(t)||/^\W+$/.test(t))continue;if(now.text.length>=5)continue;now.text.push({t:t.slice(0,220),i:/^'{2}[^']/.test(part.trim())});
 }
 close();
 if(own){const k=read(own,signs,refs).match(/\u0001(\d+)\u0002/);if(k){const free=out.find(x=>!x.signs);if(free)free.signs=signs[+k[1]];else out.unshift({text:[],signs:signs[+k[1]]})}}
 // Un signo suelto sin texto acompaña a la forma anterior si a ella le falta el suyo.
 return out.filter(x=>x.text.length||x.signs).slice(0,4);
}
const FACTS={en:[["Reign",["reign"]],["Dynasty",["dynasty"]],["Predecessor",["predecessor"]],["Successor",["successor"]],["Father",["father"]],["Mother",["mother"]],["Consort",["consort","spouse","wife","husband"]],["Children",["children","issue"]],["Born",["birth_date"]],["Died",["death_date"]],["Burial",["burial","place of burial","burial_place","tomb"]],["Monuments",["monuments"]],["Religion",["religion"]]],
 es:[["Reinado",["reinado"]],["Dinastía",["dinastía","dinastia"]],["Predecesor",["predecesor"]],["Sucesor",["sucesor"]],["Padre",["padre"]],["Madre",["madre"]],["Consorte",["consorte","cónyuge"]],["Descendencia",["descendencia","hijos"]],["Nacimiento",["fecha de nacimiento"]],["Fallecimiento",["fecha de defunción","fecha de fallecimiento"]],["Entierro",["lugar de entierro","lugar de sepultura"]],["Religión",["religión"]]]};
const say=v=>lines(read(v).replace(/\u0001\d+\u0002/g,"")).map(bare).filter(Boolean).join(" · ").replace(/:\s*·\s*/g,": ").replace(/([,;]| (?:or|and|o|y|u)) · /g,"$1 ").slice(0,420);
export function facts(text,lang){
 const all=boxes(text).filter(b=>!/hieroglyph/.test(b.kind)),main=all.sort((a,b)=>Object.keys(b.args).length-Object.keys(a.args).length)[0];if(!main)return null;
 const pick=ks=>ks.map(k=>main.args[k]).find(v=>v&&say(v));
 return {title:say(pick(lang==="es"?["título","titulo"]:["role","style","title","succession"])||""),caption:say(pick(lang==="es"?["epígrafe","pie de imagen"]:["caption"])||""),rows:FACTS[lang].map(([label,ks])=>[label,say(pick(ks)||"")]).filter(r=>r[1])};
}
export function names(text){
 const all=boxes(text),king=all.find(b=>b.kind==="infobox pharaoh"),signs=[],refs=new Set();
 if(king){const list=NAMES.map(([k])=>({key:k,forms:forms(king.args[k]||king.args[k+"_name"],king.args[k+"_hiero"],signs,refs)}));if(list.some(x=>x.forms.length))return {royal:true,list,refs:[...refs].slice(0,6)}}
 // Reinas, príncipes y funcionarios tienen un solo nombre.
 for(const b of all){
  if(/hieroglyph/.test(b.kind)&&b.args.name){const f=forms(b.args.name,"",signs,refs)[0];if(f){for(const k of ["name transcription","name explanation"]){const t=bare(say(b.args[k]||""));if(t)f.text.push({t,i:k.endsWith("transcription")})}return {royal:false,list:[{key:"name",forms:[f]}],refs:[...refs].slice(0,6)}}}
  if(b.args.egyptian_name||b.args["egyptian name"]){const f=forms(b.args.egyptian_name||b.args["egyptian name"],"",signs,refs);if(f.length>1&&f[0].signs&&!f[0].text.length&&!f[1].signs)f.splice(0,2,{text:f[1].text,signs:f[0].signs});if(f.length)return {royal:false,list:[{key:"name",forms:f}],refs:[...refs].slice(0,6)}}
 }
 return null;
}
export const EGYPT=/\b(?:fara[oó]n|faraona|pharaoh|(?:ancient )?egypt(?:ian)?|egipto|egipci[oa]s?)\b/i;
const text=h=>h.replace(/<style[\s\S]*?<\/style>|<sup[^>]*class="[^"]*reference[\s\S]*?<\/sup>|<span[^>]*display:\s*none[^>]*>[\s\S]*?<\/span>|<!--[\s\S]*?-->/gi,"").replace(/<br\s*\/?>|<\/(?:li|p|div)>/gi,"\n").replace(/<[^>]*>/g,"").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n)).replace(/&#x([\da-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16))).replace(/&([a-z]+);/gi,(m,k)=>ENT[k.toLowerCase()]??" ").replace(/\[\s*(?:\d+|[a-z]|nota \d+|note \d+|cita requerida|citation needed|editar[^\]]*)\s*\]/gi,"").split("\n").map(x=>x.replace(/[\s\u00a0\u200b]+/g," ").trim()).filter(Boolean).join(" · ").replace(/([,;:]) · /g,"$1 ").replace(/ · ([),.;])/g,"$1").trim();
/** Filas del recuadro ya armado del artículo, de cualquier tema: [[rótulo, valor]]. Trae también lo que la enciclopedia toma de Wikidata. */
export function table(html){
 const s=String(html||""),at=s.search(/<table[^>]*class="[^"]*infobox/i);if(at<0)return {rows:[],caption:""};let d=0,end=s.length;for(const m of s.slice(at).matchAll(/<table\b|<\/table>/gi)){d+=m[0][1]==="/"?-1:1;if(!d){end=at+m.index;break}}
 const box=s.slice(at,end),rows=[],seen=new Set();for(const r of box.split(/<tr\b/i).slice(1)){const h=r.match(/<th\b[^>]*>([\s\S]*?)<\/th>\s*<td\b[^>]*>([\s\S]*)/i);if(!h||/<th\b/i.test(h[2]))continue;const k=text(h[1]),v=text(h[2].replace(/<\/td>[\s\S]*$/i,""));if(!k||!v||k.length>48||seen.has(k)||/^(?:firma|signature|website|sitio web|p[aá]gina web)$/i.test(k))continue;seen.add(k);rows.push([k,v.length>260?v.slice(0,260).replace(/\s\S*$/,"")+"…":v])}
 const c=box.match(/class="[^"]*(?:infobox-caption|\bpie\b)[^"]*"[^>]*>([\s\S]*?)<\/div>/i);return {rows:rows.slice(0,16),caption:c?text(c[1]).slice(0,240):""};
}
/** Secciones principales del artículo, cada una con su comienzo. */
export function outline(extract){
 const out=[];for(const part of String(extract||"").split(/\n(?===[^=])/).slice(1)){const m=part.match(/^==\s*(.+?)\s*==\s*\n?([\s\S]*)/);if(!m||/^(?:notas?|referencias|bibliograf|v[eé]ase|enlaces|fuentes|galer[ií]a|notes?|references|bibliography|see also|external|further|sources|citations|gallery)/i.test(m[1]))continue;
  const body=m[2].replace(/^=+.*=+\s*$/gm,"").split(/\n+/).map(x=>x.replace(/\s+/g," ").trim()).filter(x=>x.length>60);if(!body.length)continue;let t=body[0];if(t.length<320&&body[1])t+=" "+body[1];if(t.length>760)t=t.slice(0,760).replace(/([.!?])\s[^.!?]*$/,"$1");out.push({title:m[1].slice(0,90),text:t.slice(0,800)})}return out.slice(0,9);
}
/** Ficha de cualquier artículo: recuadro, secciones y, si es de Egipto, los nombres reales. */
export async function card({title,lang,en,es,egypt},{signal,fetcher=fetch}={}){
 const h=lang+".wikipedia.org",[a,b,c]=(await Promise.allSettled([wiki(h,{action:"parse",page:title,prop:"text",section:"0",redirects:"1",disableeditsection:"1",disablelimitreport:"1"},signal,fetcher),wiki(h,{action:"query",prop:"extracts",explaintext:"1",exlimit:"1",redirects:"1",titles:title},signal,fetcher),egypt?sheet({en,es,lang},{signal,fetcher}):null])).map(x=>x.status==="fulfilled"?x.value:null);
 const t=table(a?.parse?.text),full=b?.query?.pages?.[0]?.extract||"",sections=outline(full),rows=t.rows.length>=3?t.rows:c?.rows||t.rows;
 return rows.length||sections.length||c?.names?{lang,title:c?.title||"",caption:t.caption||c?.caption||"",rows,names:c?.names||null,source:c?.source||null,sections}:null;
}
/** Junta el recuadro en el idioma de la página con la titulatura, que la edición en inglés documenta con su bibliografía. */
export async function sheet({en,es,lang},{signal,fetcher=fetch}={}){
 const get=async(l,title)=>{if(!title)return "";const d=await wiki(l+".wikipedia.org",{action:"query",prop:"revisions",rvprop:"content",rvslots:"main",rvsection:"0",titles:title,redirects:"1"},signal,fetcher);return d.query?.pages?.[0]?.revisions?.[0]?.slots?.main?.content||""};
 const [a,b]=(await Promise.allSettled([get("en",en),lang==="es"?get("es",es):""])).map(x=>x.status==="fulfilled"?x.value:"");
 if(!a&&!b)return null;const own=lang==="es"&&b?facts(b,"es"):null,other=a?facts(a,"en"):null,use=own?.rows.length>=3?own:other||own,titulary=a?names(a):null;
 return use?.rows.length||titulary?{lang:use===own&&own?"es":"en",title:use?.title||"",caption:use?.caption||"",rows:use?.rows||[],names:titulary,source:en||null}:null;
}
