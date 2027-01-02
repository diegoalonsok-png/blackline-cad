import {ordered,STYLES} from '../styles/plan-catalogue.mjs?v=1';
const flat=q=>String(q||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const titles=STYLES.flatMap(st=>[st.es,st.en].map(name=>[flat(name),st.id])).sort((a,b)=>b[0].length-a[0].length);
const aliases=[
  [/\b(?:croquis a pluma|pen sketch|lineas pasadas)\b/,'pen-sketch'],
  [/\b(?:birome azul|blue ballpoint|croquis de obra)\b/,'blue-biro'],
  [/\b(?:grabado azul|blue engraving)\b/,'blue-engraving'],
  [/\b(?:todo rayado|hatched all over)\b/,'full-hatch'],
  [/\b(?:corte blanco|sombra gris plena|white cut)\b/,'grey-section'],
  [/\b(?:tinta y aguada|ink (?:and )?(?:watercolou?r )?wash)\b/,'ink-wash'],
  [/\b(?:lapiz blanco|white pencil)\b/,'white-pencil'],
  [/\b(?:acuarela\w*|watercolou?rs?|lavado de tinta)\b/,'wash'],
  [/\b(?:(?:tinta|lapicera|boligrafo|birome|croquis|pluma) (?:en )?azul|blue (?:ink|pen|sketch))\b/,'blue-sketch'],
  [/\b(?:grabado|engraving|etching|aguafuerte)\b/,'etching'],
  [/\b(?:rayado a (?:tinta|pluma)|tinta (?:negra|china|rayada)|pluma|ink hatching|pen and ink|hatched ink)\b/,'ink-hatching'],
  [/\b(?:maqueta|long shadow|sombra larga)\b/,'maquette'],
  [/\b(?:croquis|boceto|sketch|lapiz|pencil|a mano alzada|freehand)\b/,'pencil']
];
export function namedLook(q){
  const s=flat(q);
  return titles.find(([name])=>(' '+s+' ').includes(' '+name+' '))?.[1]||aliases.find(([match])=>match.test(s))?.[1];
}
/** A local gallery request. Keep file conversion, writing, model and cover requests separate. */
export function aestheticRequest(q,{plan=false,gallery=false}={}) {
  const s=flat(q);
  if (!s||s.length>240||/\b(?:portada|caratula|cover|chat|pintura de muro|fachadas?|render|fotos?|photos?|jpg|jpeg|png|webp|pdf|svg|export\w*|imprim\w*|descarg\w*|guarda\w*|download|save|print|plot|word|excel|informe|report|presupuesto|materiales|3d|axo|ifc|m2|dormitorios?|bedrooms?|bloques?|blocks?|capas?|layers?)\b/.test(s))return null;
  if(/^(?:que (?:es|estilo tiene|significa)|como |what (?:is|style is)|how |explic|defin|quien |who )/.test(s))return null;
  if(/^(?:abri|abrir|open|go to|ir a) (?:blackline )?styles$/.test(s))return null;
  if(gallery){
    const number=s.match(/^(?:(?:usa|elegi|aplica|aplicame|quiero|poneme|use|apply|choose|try) )?(?:(?:la|el|the) )?(?:(?:opcion|estilo|numero|muestra|option|style|number) )?(\d{1,2})$/);
    if(number)return {number:+number[1]};
    if(/^(?:ahora |volver a |volver al |volve al |volve a |back to )?(?:el )?(?:original|sin estilo|dibujo tecnico|technical drawing|no style)$/.test(s))return {style:''};
  }
  const show=/\b(?:aesth?etics?|estilos? (?:aesthetic|esteticos?)|muestr\w* de estilos|style (?:gallery|samples?|options?)|drawing styles|galeria de estilos|estilos de dibujo|estilos de muestra)\b/.test(s)
    || /\b(?:(?:mostra\w*|muestra\w*|elegi\w*|cambia\w*|cambiar|ver|compar\w*|quiero|proba\w*|choose|change|preview|show|see|compare|try)\b.{0,38}\b(?:estilos?|styles?)|^(?:estilos|styles)$)/.test(s);
  const style=namedLook(s);
  const short=s.replace(/^(?:(?:ahora|now) )?(?:(?:en|a|con|el|la|estilo|in|use|try|the|style) )?/,'');
  if((plan||gallery)&&style&&titles.some(([name])=>name===short))return {style};
  if(!show&&!(style&&(plan||gallery)&&/^(?:ahora |en |a |con |una? |el |la |mas |estilo |ahora en |now |in |use |try |a |an )?(?:acuarela|tinta|pluma|croquis|boceto|lapiz|grabado|birome|maqueta|watercolou?r|pencil|sketch|blue (?:ink|engraving|ballpoint)|pen (?:and ink|sketch)|engraving|corte blanco|todo rayado|ink wash)\b/.test(s))&&
    !(style&&(plan||/\b(?:planta|plano|floor plan|drawing|cad)\b/.test(s))&&/\b(?:pasal[ao]|hace\w*|convert\w*|aplica\w*|transform\w*|pone\w*|dibuja\w*|turn|make|apply|change|draw)\b/.test(s)))return null;
  if(!gallery&&/\b(?:disena|crea|creame|nueva|nuevo|new|create)\b/.test(s))return null;
  return style?{style}:{};
}
export function chooseLook(request,styles,previous=''){
  if(request.number!=null)return ordered(styles)[request.number-1]?.id??null;
  return request.style??previous;
}
