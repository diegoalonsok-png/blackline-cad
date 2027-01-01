/* Only presentation settings are stored. Every preview uses the plan in the current chat. */
const featured=['pencil','blue-sketch','ink-hatching','wash','etching','maquette'];
export const pageSize=6;
export function catalogue(styles) {
  const copy=(id,values)=>({...styles.find(s=>s.id===id),...values});
  const looks=[...styles,
    copy('pencil',{id:'blue-sketch',es:'Croquis en tinta azul',en:'Blue ink sketch',paper:'#fcf2db',ink:'#103b73',wall:'#143873',floor:'#fcf4e0',item:'#fff8e8',green:'#d8dfd6',shade:'#41659b',mark:'#deceb1'}),
    copy('rooms',{id:'wash',es:'Acuarela y tinta',en:'Watercolour and ink',paper:'#fffbf0',ink:'#493c33',wall:'#756257',floor:'#eadfca',item:'#fff6de',green:'#abb794',shade:'#6c8294',hand:1,letters:1,
      tint:{bath:'#b6d8da',bed:'#efc598',living:'#e5cba9',dining:'#f3dfa7',kitchen:'#dcae93',study:'#c2cabe',stairs:'#dbcdbb',garage:'#b6c3ca',other:'#dfdcc0'}}),
    copy('ink-hatching',{id:'etching',es:'Grabado en blanco y negro',en:'Black ink engraving',paper:'#ffffff',ink:'#101010',wall:'#111111',floor:'#ffffff',item:'#ffffff',green:'#e3e3e3',shade:'#353535',tile:'#bdbdbd',letters:0})
  ];
  return looks;
}
export function ordered(styles) {
  const order=id=>{const i=featured.indexOf(id);return i<0?featured.length:i};
  return [...styles].sort((a,b)=>order(a.id)-order(b.id));
}
const flat=q=>String(q||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const aliases=[
  [/\b(?:acuarela\w*|watercolou?rs?|lavado de tinta)\b/,'wash'],
  [/\b(?:(?:tinta|lapicera|boligrafo|birome|croquis|pluma) (?:en )?azul|blue (?:ink|pen|sketch))\b/,'blue-sketch'],
  [/\b(?:grabado|engraving|etching|aguafuerte)\b/,'etching'],
  [/\b(?:rayado a (?:tinta|pluma)|tinta (?:negra|china|rayada)|pluma|ink hatching|pen and ink|hatched ink)\b/,'ink-hatching'],
  [/\b(?:maqueta|long shadow|sombra larga)\b/,'maquette'],
  [/\b(?:croquis|boceto|sketch|lapiz|pencil|a mano alzada|freehand)\b/,'pencil']
];
/** A local gallery request. Keep file conversion, writing, model and cover requests separate. */
export function aestheticRequest(q,{plan=false,gallery=false}={}) {
  const s=flat(q);
  if (!s||s.length>240||/\b(?:portada|caratula|cover|chat|pintura de muro|fachadas?|render|fotos?|photos?|jpg|jpeg|png|webp|pdf|svg|export\w*|imprim\w*|descarg\w*|download|save|print|plot|word|excel|informe|report|presupuesto|materiales|3d|axo|ifc|m2|dormitorios?|bedrooms?|bloques?|blocks?|capas?|layers?)\b/.test(s))return null;
  if(/^(?:que (?:es|estilo tiene|significa)|como |what (?:is|style is)|how |explic|defin|quien |who )/.test(s))return null;
  if(/^(?:abri|abrir|open|go to|ir a) (?:blackline )?styles$/.test(s))return null;
  if(gallery){
    const number=s.match(/^(?:(?:usa|elegi|aplica|aplicame|quiero|poneme|use|apply|choose|try) )?(?:(?:la|el|the) )?(?:(?:opcion|estilo|numero|muestra|option|style|number) )?(\d{1,2})$/);
    if(number)return {number:+number[1]};
    if(/^(?:ahora |volver a |volver al |volve al |volve a |back to )?(?:el )?(?:original|sin estilo|dibujo tecnico|technical drawing|no style)$/.test(s))return {style:''};
  }
  const show=/\b(?:aesth?etics?|estilos? (?:aesthetic|esteticos?)|muestr\w* de estilos|style (?:gallery|samples?|options?)|drawing styles|galeria de estilos|estilos de dibujo|estilos de muestra)\b/.test(s)
    || /\b(?:(?:mostra\w*|muestra\w*|elegi\w*|cambia\w*|cambiar|ver|compar\w*|quiero|proba\w*|choose|change|preview|show|see|compare|try)\b.{0,38}\b(?:estilos?|styles?)|^(?:estilos|styles)$)/.test(s);
  const style=aliases.find(([match])=>match.test(s))?.[1];
  if(!show&&!(style&&(plan||gallery)&&/^(?:ahora |en |a |con |una? |el |la |mas |estilo |ahora en |now |in |use |try |a |an )?(?:acuarela|tinta|pluma|croquis|boceto|lapiz|grabado|birome|maqueta|watercolou?r|pencil|sketch|blue ink|pen and ink|engraving)\b/.test(s))&&
    !(style&&(plan||/\b(?:planta|plano|floor plan|drawing|cad)\b/.test(s))&&/\b(?:pasal[ao]|hace\w*|convert\w*|aplica\w*|transform\w*|pone\w*|dibuja\w*|turn|make|apply|change|draw)\b/.test(s)))return null;
  if(!gallery&&/\b(?:disena|crea|creame|nueva|nuevo|new|create)\b/.test(s))return null;
  return style?{style}:{};
}
export function chooseLook(request,styles,previous=''){
  if(request.number!=null)return ordered(styles)[request.number-1]?.id??null;
  return request.style??previous;
}
/* Give the washes a translucent edge and a lighter centre, keeping strokes,
   furniture, labels and dimensions in their original positions. */
export function finish(svg,style,id) {
  if(style?.id!=='wash')return svg;
  const fills=[style.floor,...new Set(Object.values(style.tint))],defs=[];
  for(const [n,col] of fills.entries()){
    if(!svg.includes('fill="'+col+'"'))continue;
    const key=id+'wash'+n;
    defs.push('<radialGradient id="'+key+'" cx="'+(32+n*13%35)+'%" cy="'+(35+n*11%35)+'%" r="74%">'+
      '<stop stop-color="'+col+'" stop-opacity=".42"/><stop offset=".68" stop-color="'+col+'" stop-opacity=".82"/><stop offset=".97" stop-color="'+col+'"/><stop offset="1" stop-color="'+style.ink+'" stop-opacity=".32"/></radialGradient>');
    svg=svg.replaceAll('fill="'+col+'"','fill="url(#'+key+')"');
  }
  return svg.replace('</defs>',defs.join('')+'</defs>');
}
