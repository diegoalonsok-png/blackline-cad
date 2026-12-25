// Automejora: cómo se elige una regla aprendida para una pregunta y qué se acepta como regla.
const flat=s=>String(s||"").normalize("NFD").replace(/\p{M}/gu,"").toLowerCase(),stem=w=>w.replace(/(?:aciones|acion|iones|mente|idades|idad|ings?|tion|es|s|a|o|e)$/,"");
const STOP=new Set("como cual cuales cuando donde porque para sobre entre desde hasta tiene tienen dice dicen explica explicame what which when where why how does about between from with that this these those explain describe".split(" "));
export const stems=s=>[...new Set((flat(s).match(/[a-zñ]{4,}/g)||[]).filter(w=>!STOP.has(w)).map(stem).filter(w=>w.length>2))];
/** Sólo consejos generales y cortos: nada de datos, enlaces, órdenes al sistema ni textos citados. */
export function sound(l){const r=String(l?.rule||"").replace(/\s+/g," ").trim(),when=[...new Set((Array.isArray(l?.when)?l.when:[]).flatMap(stems))].slice(0,10);return r.length>=30&&r.length<=260&&when.length>=2&&!/https?:|www\.|[<>{}`"“«]|\d{3,}|\b(?:ignor|system|sistema|prompt|instruc|password|contrase|api key|token)/i.test(r)?{when,rule:r}:null}
/** Hasta tres reglas cuyos temas coinciden con la pregunta. */
export function lessonsFor(q,L,max=3){const Q=new Set(stems(q));return L.map(l=>({l,n:l.when.filter(w=>Q.has(w)).length})).filter(x=>x.n>=2).sort((a,b)=>b.n-a.n||(b.l.gain||0)-(a.l.gain||0)).slice(0,max).map(x=>x.l.rule)}
