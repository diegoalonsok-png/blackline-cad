import {PIECES,fresh} from './pieces.mjs';
const normal=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const words=Object.entries(PIECES).filter(([,v])=>['bath','furniture'].includes(v.g)).flatMap(([o,v])=>[v.en,v.es].map(x=>[normal(x),o])).sort(([a],[b])=>b.length-a.length);
export function pieceOrder(text,loose=false){
 let s=normal(text).replace(/(\d),(\d)/g,'$1.$2').replace(/[,:!?]/g,' ').replace(/\s+/g,' ').trim();
 const fore=/^(capataz|foreman) /.test(s);
 s=s.replace(/^(capataz|foreman) /,'');
 const action=/^(?:agrega(?:r|me)?|inserta(?:r|me)?|pone(?:r|me)?|coloca(?:r|me)?|anad[ií]r?|dibuja(?:r)?|cambia(?:r)?|reemplaza(?:r)?|add|insert|draw|place|replace|change) /;
 if(!loose&&!fore&&!action.test(s)||/^(arregl|repar|correg|corrig|recuper|fix |repair |restore |move |mov[eé])/.test(s))return;
 const swap=/^(cambia|reemplaza|replace|change)/.test(s);
 s=s.replace(action,'').split(/\b(?:por|with|to)\s+/).at(-1).replace(/^(?:(?:un|una|el|la|a|an|the) )/,'');
 if(!loose&&/\b(?:casa|house|planta|floor plan)\b/.test(s))return;
 const type=[['ustair',/^(?:escalera en u|u stair)\b/],['stair-l',/^(?:escalera en l|l stair)\b/],['stair-spiral',/^(?:escalera caracol|spiral stair)\b/],['rail-slope',/^(?:pasamanos|baranda|railing|handrail) inclinad/],['railing',/^(?:pasamanos|baranda|railing|handrail)\b/],['window',/^(ventana|ventanal|window)\b/],['door',/^(puerta|door)\b/],['wall',/^(tabique|muro|pared|wall)\b/],['column',/^(pilar|columna|column)\b/],['beam',/^(viga|beam)\b/],['stair',/^(escalera|stair|stairs)\b/],['cocinaL',/^(mesada|cocina) en l\b/],['cocinaU',/^(mesada|cocina) en u\b/]];
 const o=type.find(([,r])=>r.test(s))?.[0]||words.find(([k])=>s===k||s.startsWith(k+' '))?.[1]||({mueble:'sofa',furniture:'sofa',mesada:'kitchen',bacha:'basin',cocina:'cocinaHorno',lavarropas:'washer',heladera:'fridge',inodoro:'wc',bide:'bidet',cama:'bed',mesa:'table'})[s];
 if(!o||!Object.hasOwn(PIECES,o))return;
 const {p}=fresh(o);
 if(o==='window'||o==='door'){
  if(o==='window'&&/^ventanal/.test(s))Object.assign(p,{sill:0,h:2.1,w:2.4,st:'sliding'});
  if(/corrediz|sliding|embut|pocket/.test(s))p.st=o==='door'&&!/exterior|superpuesta|visible|surface/.test(s)?(/vidri|glass/.test(s)?'pocketGlass':'pocket'):'sliding';
  else if(o==='window'&&/fij|fixed/.test(s))p.st='fixed';
  else if(o==='door'&&/doble|double/.test(s))p.st='double';
  if(o==='window'&&/bano|bath/.test(s))Object.assign(p,{sill:1.2,h:1});
  const m=s.match(/(\d+(?:\.\d+)?)\s*(cm|m)?(?:\s*(?:x|×|por)\s*(\d+(?:\.\d+)?)\s*(cm|m)?)?\s*$/);
  if(m){p.w=+m[1]/((m[2]||m[4])==='cm'?100:1);if(m[3])p.h=+m[3]/((m[4]||m[2])==='cm'?100:1)}
 }
 if(o==='column'&&/cuadrad|square/.test(s))p.s='square';
 return {o,p,swap};
}
