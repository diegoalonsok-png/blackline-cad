/* Blackline Axo · las casas de ejemplo del CAD3D como modelos de Axo (25 dic 2026). Los muros, las aberturas, las losas, los artefactos y los muebles
   salen de los mismos datos (/casas): si la casa cambia allá, cambia acá. Todo queda como piezas editables. */
import {WHITE,A,B,C,PALE,BLACK,GLASS,GREEN} from './colors.mjs';
const SKIN={'wood-walnut':'cladding','wood-oak':'wood',brick:'brick',stone:'stone','concrete-form':'concrete',plaster:'plaster'};
/* Muebles que Axo sabe dibujar: conservan su nombre, así que cada ambiente se reconoce por lo que tiene adentro. El resto pasa como cajas. */
const OWN=[[/^Cama/,o=>['bed',{w:Math.min(2,Math.max(1.4,o.w-1.1))}]],[/^Inodoro/,()=>['wc',{}]],[/^Bañera/,()=>['tub',{}]],[/^Lavatorio/,o=>['basin',{w:Math.max(.5,Math.min(1.4,o.w))}]],[/^Sofá/,()=>['sofa',{seats:3}]],[/^Sillón/,()=>['armchair',{}]],[/^Mesa de comedor/,o=>['table',{w:o.w,d:o.d}]],[/^Silla/,()=>['chair',{}]],[/^Mesa baja/,o=>['coffee',{w:o.w}]],[/^Alfombra/,o=>['rug',{w:o.w,d:o.d}]],[/^Escritorio/,o=>['desk',{w:o.w}]],[/^Isla/,o=>['island',{w:o.w}]],[/^Placard|^Despensa/,o=>['wardrobe',{w:o.w}]],[/^Heladera/,()=>['fridge',{}]]];
const hex=v=>typeof v==='string'?parseInt(v.slice(1),16):v;
/* La tinta de Axo más parecida a un color. */
function ink(v){const n=hex(v),r=n>>16&255,g=n>>8&255,b=n&255,hi=Math.max(r,g,b),lo=Math.min(r,g,b);if(hi<70)return BLACK;if(hi-lo<26)return hi>205?WHITE:PALE;if(b===hi&&b-r>20)return GLASS;if(g===hi)return GREEN;return r>200&&g<120?C:A}
const box=(p,k='furniture')=>({t:'box',x:p[0],y:p[1],z:p[2],w:p[3],d:p[4],h:p[5],c:ink(p[6]),rot:0,k,f:0});
/** Registros del CAD3D → piezas de Axo. Los techos van en su capa, para prenderlos y apagarlos. */
export function pieces(records,{site=true}={}){const out=[],add=(o,r,p,k={})=>out.push({o,x:r.x,y:r.y,z:r.z||0,r:((r.rot||0)%360+360)%360,p,...k});
 for(const r of records){
  if(r.type==='wall'){const mt=SKIN[r.ifcMaterial];add('wall',r,{w:r.w,h:r.h,t:r.d},{c:WHITE,...(mt&&mt!=='plaster'?{mt}:{}),op:(r.openings||[]).map(o=>({at:o.offset||0,w:o.w,sill:o.sill||0,h:o.h,...(o.kind==='door'?{door:true,...(o.hinge?{hinge:o.hinge}:{}),...(o.swing?{swing:o.swing}:{})}:o.kind==='void'?{void:true}:{})}))});continue}
  if(r.type==='slab'){if(!site&&(r.z||0)<0)continue;if(r.slabKind==='roof'){if(!/grava/.test(r.name))add('flatroof',r,{w:r.w,d:r.d,h:r.h,b:0},{c:WHITE,l:'Techos'});continue}
   if(/^Césped/.test(r.name))continue;const mt=/wood/.test(r.ifcMaterial)?'wood':/travertine|terrazzo/.test(r.ifcMaterial)?'tile':'';add('slab',r,{w:r.w,d:r.d,h:Math.max(.03,r.h)},{c:/blue/.test(r.ifcMaterial)?GLASS:WHITE,...(mt?{mt,tint:1}:{})});continue}
  if(r.type==='imported3d'){if(r.name==='Auto'&&site)add('car',{...r,z:Math.max(0,r.z-.1)},{},{c:out.some(q=>q.o==='car')?PALE:B});continue}
  if(r.type!=='block3d')continue;const id=String(r.blockId||'');
  if(id.startsWith('ent-')){if(!site||/mujer|pareja/.test(id))continue;if(/gramineas|boj|adelfa/.test(id))add('plant',r,{h:Math.min(2,Math.max(.4,r.h))});else add('tree',r,{h:r.h});continue}
  const own=OWN.find(q=>q[0].test(r.name||''));if(own){const [o,p]=own[1](r);add(o,r,p);continue}
  if(r.detailSpec?.parts)add('group',r,{},{n:r.name,parts:r.detailSpec.parts.map(p=>box(p,/Columna/.test(r.name)?'column':'furniture'))});
 }
 // Centrada en el origen, para que el terreno quede alrededor de la casa.
 const W=out.filter(q=>q.o==='wall'),X=W.map(q=>q.x),Y=W.map(q=>q.y),cx=(Math.min(...X)+Math.max(...X))/2,cy=(Math.min(...Y)+Math.max(...Y))/2;/* El verde que queda lejos de la casa agranda el terreno y achica el dibujo. */const far=q=>q.x<Math.min(...X)-3||q.x>Math.max(...X)+3||q.y<Math.min(...Y)-3||q.y>Math.max(...Y)+3;for(let i=out.length-1;i>=0;i--)if(/^(?:tree|plant|car)$/.test(out[i].o)&&far(out[i]))out.splice(i,1);for(const q of out){q.x=+(q.x-cx).toFixed(4);q.y=+(q.y-cy).toFixed(4)}
 return out}
export const HOUSES=[
 {k:'pilar',en:'Pilar house',es:'Casa Pilar',view:[-38,24],load:async p=>{const m=await import('../casas/pilar.mjs');return m.pilar(p||{})}},
 {k:'patio',en:'Courtyard house',es:'Casa del patio',view:[35,28],load:async p=>{const m=await import('../casas/patio.mjs');return (m.patio||m.default||Object.values(m).find(f=>typeof f==='function'&&f.length<2&&f.name!=='clean'))(p||{})}}];
/** Pedido listo para mostrar: {type:'blank', extra}. */
export async function house(k,params,o){const h=HOUSES.find(q=>q.k===k);if(!h)return null;const d=await h.load(params);return {type:'blank',ground:'plate',extra:pieces(d.records,o),view:h.view}}
