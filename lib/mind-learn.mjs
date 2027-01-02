/* Blackline Mind aprende de su uso (2 ene 2027).
   Guarda sólo cuentas sobre fuentes públicas: cuántas veces una página o un sitio fue citado
   y cuántas veces quien leyó la respuesta la marcó útil o no útil. No guarda preguntas, textos,
   direcciones IP ni nada de quien pregunta. Con esas cuentas, la próxima búsqueda ordena mejor:
   sube lo que sirvió y baja lo que no. El código no se reescribe solo: eso sigue pasando por revisión y pruebas. */
const MAX=8;
/** Las claves públicas de una fuente: su sitio y su página (sin consulta ni datos de sesión). */
export function keysOf(url){let u;try{u=new URL(String(url||""))}catch{return []}
 if(u.protocol!=="https:"||u.username||u.password||u.hostname.length>120)return [];
 const host=u.hostname.replace(/^www\./,"").toLowerCase(),page=(host+u.pathname.replace(/\/+$/,"")+(/vitruvius-digital-library\.org$/.test(host)?u.hash:"")).slice(0,200);
 return ["host:"+host,"url:"+page]}
/** Un voto válido: +1, −1 o 0 (sólo citada), con hasta ocho fuentes. */
export function vote(body){const v=Number(body?.vote);if(![1,-1,0].includes(v))return null;
 const keys=[...new Set((Array.isArray(body?.sources)?body.sources:[]).slice(0,MAX).flatMap(keysOf))];return keys.length?{v,keys}:null}
/** Cuánto mueve lo aprendido a una fuente: poco, acotado, y sólo con votos suficientes. */
export function bonus(r){if(!r)return 0;const up=+r.up||0,down=+r.down||0,cited=+r.cited||0;
 const vote=(up-down)/(up+down+4),use=Math.min(cited,60)/60;return Math.max(-.08,Math.min(.08,vote*.08))+use*.02}
/** Lo aprendido para una fuente: la página pesa más que el sitio. */
export function learned(url,rows){const [h,p]=keysOf(url);if(!h)return 0;return bonus(rows.get(p))*.7+bonus(rows.get(h))*.3}
export const TABLE="CREATE TABLE IF NOT EXISTS mind_learn (key TEXT PRIMARY KEY, up INTEGER NOT NULL DEFAULT 0, down INTEGER NOT NULL DEFAULT 0, cited INTEGER NOT NULL DEFAULT 0, day TEXT NOT NULL)";
export async function save(db,{v,keys},day=new Date().toISOString().slice(0,10)){await db.prepare(TABLE).bind().run();
 const col=v>0?"up":v<0?"down":"cited";await db.prepare("INSERT INTO mind_learn(key,"+col+",day) VALUES "+keys.map(()=>"(?,1,?)").join(",")+" ON CONFLICT(key) DO UPDATE SET "+col+"="+col+"+1, day=excluded.day").bind(...keys.flatMap(k=>[k,day])).run()}
export async function load(db,urls){const keys=[...new Set(urls.flatMap(keysOf))].slice(0,90),out=new Map();if(!db||!keys.length)return out;
 try{const r=await db.prepare("SELECT key,up,down,cited FROM mind_learn WHERE key IN ("+keys.map(()=>"?").join(",")+")").bind(...keys).all();for(const x of r.results||[])out.set(x.key,x)}catch{}return out}
