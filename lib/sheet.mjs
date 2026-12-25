// Planillas: el modelo propone columnas y datos; las cuentas las hace este programa y quedan como fórmulas de Excel.
export const col=i=>{let s="";for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s};
const TYPES=["text","number","money","percent","date"],clean=(s,n)=>String(s??"").replace(/[\u0000-\u001f]+/g," ").replace(/\*\*|`/g,"").trim().slice(0,n);
/** «1.234,50», «1,234.50», «12 %» → número; lo que no es un número queda como está. */
export function num(v){if(typeof v==="number")return Number.isFinite(v)?v:null;let s=String(v??"").trim().replace(/^(?:US\$|AR\$|\$|€|£|USD|ARS|EUR)\s*|\s*(?:%|€|USD|ARS|EUR)$/g,"");if(!/^-?[\d.,\s]*\d$/.test(s))return null;s=s.replace(/\s/g,"");const c=s.lastIndexOf(","),d=s.lastIndexOf(".");
 if(c>-1&&d>-1)s=c>d?s.replace(/\./g,"").replace(",","."):s.replace(/,/g,"");else if(c>-1)s=/^-?\d{1,3}(,\d{3}){2,}$/.test(s)?s.replace(/,/g,""):s.replace(",",".");else if(/^-?\d{1,3}(\.\d{3}){2,}$/.test(s))s=s.replace(/\./g,"");return s!==""&&Number.isFinite(+s)?+s:null}
/** Una fórmula sólo puede nombrar columnas entre corchetes, números, + - * / y paréntesis. */
export function parse(f,names){const out=[],s=String(f||"").replace(/^=/,"").replace(/[×·]/g,"*").replace(/÷/g,"/");let i=0,depth=0,want=true;
 while(i<s.length){const r=s.slice(i);let m;if(m=r.match(/^\s+/)){i+=m[0].length;continue}
  if(want&&(m=r.match(/^\[([^\]]{1,80})\]/))){const k=names.findIndex(n=>n.toLowerCase()===m[1].trim().toLowerCase());if(k<0)return null;out.push({c:k});want=false}
  else if(want&&(m=r.match(/^\d+(?:\.\d+)?/))){out.push({n:+m[0]});want=false}else if(want&&(m=r.match(/^\(/))){depth++;out.push({o:"("})}else if(want&&(m=r.match(/^-/)))out.push({o:"neg"});
  else if(!want&&(m=r.match(/^\)/))){if(--depth<0)return null;out.push({o:")"})}else if(!want&&(m=r.match(/^[-+*/]/))){out.push({o:m[0]});want=true}else return null;i+=m[0].length}
 return out.length&&!want&&!depth?out:null}
export function value(tokens,row){let i=0;const atom=()=>{const t=tokens[i++];if(t.o==="neg")return -atom();if(t.o==="("){const v=sum();i++;return v}return t.n??(num(row[t.c])??0)},prod=()=>{let v=atom();while(tokens[i]?.o==="*"||tokens[i]?.o==="/"){const o=tokens[i++].o,w=atom();v=o==="*"?v*w:v/w}return v},sum=()=>{let v=prod();while(tokens[i]?.o==="+"||tokens[i]?.o==="-"){const o=tokens[i++].o,w=prod();v=o==="+"?v+w:v-w}return v};const v=sum();return Number.isFinite(v)?+v.toFixed(10):null}
export const excel=(tokens,r)=>tokens.map(t=>t.o?t.o==="neg"?"-":t.o:t.n??col(t.c)+r).join("");
/** Lo que devuelve el modelo, reducido a lo que una planilla puede llevar, con las cuentas hechas. */
export function book(j){const sheets=(Array.isArray(j?.sheets)?j.sheets:[]).slice(0,6).map((s,k)=>{
  const cols=(Array.isArray(s?.columns)?s.columns:[]).slice(0,16).map(c=>({name:clean(typeof c==="string"?c:c?.name,60),type:TYPES.includes(c?.type)?c.type:"text",formula:clean(c?.formula,240),total:c?.total===true})).filter(c=>c.name),names=cols.map(c=>c.name);
  for(const [i,c] of cols.entries()){const f=c.formula&&parse(c.formula,names);if(f&&!f.some(t=>t.c>=i)){c.tokens=f;if(c.type==="text")c.type="number"}else delete c.tokens;delete c.formula;if(c.type==="text"||c.type==="date"||c.type==="percent")c.total=false}
  const rows=(Array.isArray(s?.rows)?s.rows:[]).slice(0,200).filter(Array.isArray).map(r=>{const row=cols.map((c,i)=>{const v=r[i];if(c.tokens)return null;if(["number","money","percent"].includes(c.type)){const n=num(v);return n===null?clean(v,300):c.type==="percent"&&/%/.test(String(v))?n/100:n}return clean(v,300)});for(const [i,c] of cols.entries())if(c.tokens)row[i]=value(c.tokens,row);return row}).filter(r=>r.some(v=>v!==null&&v!==""));
  return {name:clean(s?.name,31).replace(/[\[\]:*?\/\\']/g," ").trim()||"Hoja "+(k+1),columns:cols,rows,totals:cols.map((c,i)=>c.total?+rows.reduce((a,r)=>a+(num(r[i])??0),0).toFixed(10):null)}}).filter(s=>s.columns.length&&s.rows.length);
 const seen=new Set();for(const s of sheets){let n=s.name,i=2;while(seen.has(n.toLowerCase()))n=s.name.slice(0,27)+" "+i++;s.name=n;seen.add(n.toLowerCase())}
 const title=clean(j?.title,140);return title&&sheets.length?{title,note:clean(j?.note,400),sheets}:null}
/** Números escritos por el modelo que no están en los datos que dio la persona. */
export function foreign(b,given){const G=new Set((String(given).match(/\d[\d.,]*\d|\d/g)||[]).map(num).filter(x=>x!==null)),bad=new Set();for(const s of b.sheets)for(const r of s.rows)r.forEach((v,i)=>{if(s.columns[i].tokens||s.columns[i].type==="text"||s.columns[i].type==="date"||typeof v!=="number")return;const w=s.columns[i].type==="percent"?+(v*100).toFixed(8):v;if(!G.has(v)&&!G.has(w)&&!(Number.isInteger(v)&&v<=r.length+s.rows.length&&i===0))bad.add(s.columns[i].name)});return [...bad]}
