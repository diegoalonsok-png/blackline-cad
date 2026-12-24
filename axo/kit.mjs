/* Blackline Axo · bloques 3D de la paleta (24 dic 2026). La pieza guarda sólo el nombre del bloque: el dibujo se baja una vez, por
   categoría, así un modelo lleno de muebles sigue siendo un archivo chico. */
import {unpack,parts} from './convert.mjs';
const BASE='/axo/blocks3d/',V='?v=1',polys=new Map(),bins=new Map();let list=null;
const get=async(f,k)=>{const r=await fetch(BASE+f+V);if(!r.ok)throw Error('net');return r[k]()};
export const catalogue=()=>list||=get('index.json','json').then(j=>({...j,by:new Map(j.items.map(i=>[i.id,i]))})).catch(e=>{list=null;throw e});
export const sprite=cat=>BASE+cat+'.webp'+V;
const bin=cat=>{if(!bins.has(cat))bins.set(cat,get(cat+'.bin','arrayBuffer').then(b=>new Uint16Array(b)).catch(e=>{bins.delete(cat);throw e}));return bins.get(cat)};
/** Partes de un bloque ya bajado: tinta, si es curva y sus triángulos. */
export const drawn=id=>polys.get(id);
export const keep=(id,by)=>polys.set(id,parts(by));
const ids=(l,out=new Set())=>{for(const e of l||[]){if(e?.o==='kit'&&!polys.has(e.id))out.add(e.id);if(e?.o==='bool')ids([e.a,e.b],out)}return out};
export const missing=l=>[...ids(l)];
/** Baja lo que falte. Un bloque que ya no existe queda vacío y no se vuelve a pedir. */
export async function need(l){const want=missing(l);if(!want.length)return false;const far=want.filter(i=>i.startsWith('ph:')),near=want.filter(i=>!i.startsWith('ph:'));if(far.length){const F=await import('./fine.mjs');await Promise.all(far.map(async i=>polys.set(i,parts(await F.bringFine(i.slice(3)))))) }if(!near.length)return true;const C=await catalogue();for(const id of near){const i=C.by.get(id);if(!i){polys.set(id,[]);continue}const d=await bin(i.cat);let n=0;for(const [,v,t] of i.head)n+=(v+t)*3;polys.set(id,parts(unpack(i,d.subarray(i.o,i.o+n))))}return true}
