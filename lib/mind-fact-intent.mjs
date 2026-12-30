// A small set of stable, verifiable questions. Current facts stay in the
// normal live path; no assumptions about a named entity.
const fold=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const rules=[
 ['designer',/^(?:qui[eé]n\s+(?:diseñ[oó]|proyect[oó])|who\s+designed)\s*(.*)$/i],
 ['author',/^(?:qui[eé]n\s+escribi[oó]|who\s+wrote)\s*(.*)$/i],
 ['founder',/^(?:qui[eé]n\s+fund[oó]|who\s+founded)\s*(.*)$/i],
 ['opening',/^(?:cu[aá]ndo\s+se\s+inaugur[oó]|en\s+qu[eé]\s+año\s+se\s+inaugur[oó]|when\s+was\s+)(.*?)(?:\s+inaugurated|\s+opened)?$/i],
 ['launch',/^(?:cu[aá]ndo\s+(?:se\s+)?lanz[oó]|en\s+qu[eé]\s+año\s+(?:se\s+)?lanz[oó]|when\s+did)\s*(.*?)(?:\s+launch)?$/i],
 ['publication',/^(?:cu[aá]ndo\s+se\s+public[oó]|en\s+qu[eé]\s+año\s+se\s+public[oó])\s*(.*)$/i],
 ['definition',/^(?:qu[eé]\s+es|what\s+is)\s+(.*)$/i]
];
export function stableFact(q,previous=null){
 let raw=String(q||'').trim().replace(/^[¿¡]+|[?!]+$/g,'').replace(/^(?:y|and|entonces|then)\s+/i,'');
 if(/\b(?:actual|actualmente|hoy|ahora|latest|current|today|right now|mi|mis|my|our)\b/i.test(fold(raw)))return null;
 for(const [aspect,pattern] of rules){const m=raw.match(pattern);if(!m)continue;
  if(aspect==='opening'&&/^when was/i.test(raw)&&!/(inaugurated|opened)$/i.test(raw))continue;
  if(aspect==='launch'&&/^when did/i.test(raw)&&!/launch$/i.test(raw))continue;
  let subject=m[1].trim().replace(/^(?:el|la|los|las|the)\s+/i,'');
  if(!subject&&previous?.subject)subject=previous.subject;
  if(!subject||subject.length>120||/[\n@<>]/.test(subject)||/\d{8}/.test(subject))return null;
  const question=m[1].trim()?raw:raw+' '+subject;
  return {aspect,subject,question};
 }return null;
}
export function refineFact(f){const terms={designer:'arquitecto autor diseño historia',author:'autor escritor obra',founder:'fundador historia',opening:'fecha inauguración historia',launch:'fecha lanzamiento efectivo',publication:'primera publicación edición',definition:'definición'};return (f.subject+' '+terms[f.aspect]).slice(0,300)}
