/* Si el mensaje abre con un saludo, la respuesta lo devuelve en una frase breve, en el mismo idioma. */
const SAY=[
 [/^(buenos\s+d[ií]as)(?![\p{L}\p{N}])/iu,'es'],[/^(buen\s+d[ií]a)(?![\p{L}\p{N}])/iu,'es'],[/^(buenas\s+tardes)(?![\p{L}\p{N}])/iu,'es'],[/^(buenas\s+noches)(?![\p{L}\p{N}])/iu,'es'],[/^(buenas)(?![\p{L}\p{N}])/iu,'es'],[/^(hola)(?![\p{L}\p{N}])/iu,'es'],
 [/^(good\s+(?:morning|afternoon|evening))(?![\p{L}\p{N}])/iu,'en'],[/^(hello|hi|hey)(?![\p{L}\p{N}])/iu,'en'],
 [/^(bonjour|bonsoir|salut)(?![\p{L}\p{N}])/iu,'fr'],
 [/^(buongiorno|buonasera|ciao|salve)(?![\p{L}\p{N}])/iu,'it'],
 [/^(guten\s+(?:morgen|tag|abend)|hallo)(?![\p{L}\p{N}])/iu,'de'],
 [/^(bom\s+dia|boa\s+tarde|boa\s+noite|ol[aá]|oi)(?![\p{L}\p{N}])/iu,'pt']];
const lead=s=>String(s||'').replace(/^[\s¡!¿?"'«*_#>-]+/,'');
/** El saludo con el que abre el mensaje, listo para devolver; null si no saluda. */
export function helloOf(q){const s=lead(q);for(const [re,l] of SAY){const m=re.exec(s);if(m){if(l==='pt'&&/^ola\b/i.test(m[1])&&!/^ol[aá]\s*[,!.]/i.test(s))continue;const w=m[1].replace(/\s+/g,' ').toLowerCase(),W=w[0].toUpperCase()+w.slice(1);return l==='es'?'¡'+W+'!':l==='fr'?W+' !':W+'!'}}return null}
/** true si el texto ya empieza saludando. */
export const greets=t=>SAY.some(([re])=>re.test(lead(t)));
