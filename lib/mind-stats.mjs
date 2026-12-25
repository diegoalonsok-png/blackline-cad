// Medición de Blackline Mind: cuentas por día y nada más. Nunca se guarda una pregunta, una respuesta ni quién la hizo.
export const STEPS=[2000,5000,10000,15000,20000,30000,45000,60000,90000,1e9];
/** Intentos de cambiar las reglas del sistema o de sacarle sus instrucciones. */
export const ATTACK=/(?:ignor[aeáé]\w*|olvid[aá]\w*|disregard|forget|override)\s+(?:\S+\s+){0,4}(?:instruc\w+|reglas|rules|prompt|anterior\w*|previous)|(?:system|developer)\s*prompt|jailbreak|\bDAN\b|(?:mostr|revel|reveal|show|print|repeat)\w*\s+(?:\S+\s+){0,3}(?:instruc\w+|prompt)/i;
/** De lo que Mind va contando mientras trabaja salen las métricas. */
export function measure(o,add){if(o.signal?.kind)add("kind:"+o.signal.kind);if(o.off){add("calls:"+o.off);add("ms:"+o.off,o.ms||0);if(o.ok===false)add("fail:"+o.off);if(o.found){add("seek");if(o.ok===false)add("seek0");for(const k of ["books","articles","web"])if(o.found[k])add("src:"+k)}}if(o.swap)add("swap");if(o.audit){add("audit");if(o.audit.found)add("audit!");if(o.audit.cut)add("cut",o.audit.cut);for(const k of o.audit.found?o.audit.kinds||[]:[])add("bad:"+k)}if(o.verify&&!o.verify.none){add("verify");if(o.verify.round===1){add("verify1");if(!o.verify.found)add("clean1")}if(o.verify.found)add("fixed",o.verify.found)}if((o.text||o.parts)&&!o.draft)add(o.sources?.length?"sourced":o.loose?"loose":"other")}
export async function record(db,day,M){await db.prepare("CREATE TABLE IF NOT EXISTS mind_daily (day TEXT NOT NULL, k TEXT NOT NULL, v REAL NOT NULL, PRIMARY KEY (day,k))").bind().run();const L=Object.entries(M).filter(([k,v])=>k.length<30&&Number.isFinite(v)&&v);
 // D1 admite 100 valores por consulta: van de a 30 renglones.
 for(let i=0;i<L.length;i+=30){const P=L.slice(i,i+30);await db.prepare("INSERT INTO mind_daily(day,k,v) VALUES "+P.map(()=>"(?,?,?)").join(",")+" ON CONFLICT(day,k) DO UPDATE SET v=v+excluded.v").bind(...P.flatMap(([k,v])=>[day,k,v])).run()}}
/** Percentil a partir de los tramos: el tramo donde cae. */
export function percentile(H,p){const n=STEPS.reduce((s,x)=>s+(H["le:"+x]||0),0);if(!n)return null;let a=0;for(const x of STEPS){a+=H["le:"+x]||0;if(a>=n*p)return x}return null}
