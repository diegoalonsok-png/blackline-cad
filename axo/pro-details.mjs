/* Blackline Axo · biblioteca de detalles constructivos por región (30 dic 2026). */
import {compose} from './detail-kit.mjs';
import {OPENINGS} from './pro-details-openings.mjs';
import {ENVELOPE} from './pro-details-envelope.mjs';
import {USA} from './pro-details-usa.mjs';
export const PRO_CATEGORIES={openings:['Doors & windows','Puertas y ventanas'],sections:['Wall sections','Cortes de muro completos'],walls:['Walls & facades','Muros y fachadas'],foundations:['Foundations','Fundaciones'],roofs:['Roofs','Cubiertas'],floors:['Floors & balconies','Pisos y balcones'],stairs:['Stairs & railings','Escaleras y barandas'],wet:['Bathroom & kitchen','Baño y cocina'],structure:['Structure','Estructura']};
export const PRO_DETAILS=[...OPENINGS,...ENVELOPE,...USA];
const cache=new Map();
/** Primitivas de un detalle para una escala, región e idioma. */
export function buildPro(id,{scale,region='AR',lang='es'}){const key=[id,scale,region,lang].join('|');if(!cache.has(key)){const q=PRO_DETAILS.find(q=>q.id===id);if(!q)return null;if(cache.size>90)cache.delete(cache.keys().next().value);cache.set(key,compose(q.rows,{scale,region,lang}))}return cache.get(key)}
export const nativeScale=(q,region)=>q.scales[region==='US'?1:0];
/** Filas para la barra de detalles. */
export const proRows=({region='AR',lang='es'}={})=>PRO_DETAILS.map(q=>{const k=nativeScale(q,region);return {id:q.id,es:q.es,en:q.en,tags:[...q.tags,q.cat,...PRO_CATEGORIES[q.cat]],scale:'1:'+k,group:'pro',only:q.only,cat:q.cat,status:'schematic-reference',region,lang,build:(scale,ctx={})=>buildPro(q.id,{scale,region:ctx.region||region,lang:ctx.lang||lang}),get primitives(){return buildPro(q.id,{scale:k,region,lang})}}});
