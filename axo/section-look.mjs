/* Cut graphic treatments from existing AXO/Styles palettes. Presentation only. */
import {LOOKS} from './looks.js?v=8';
export const SECTION_GRAPHICS=[
 ['material','Technical materials','Materiales técnicos'],
 ['palette','Palette cut tones','Tonos de corte de la paleta'],
 ['poche','Solid pochè','Poché macizo'],
 ['white','White cut, ink outlines','Corte blanco, contornos de tinta']
];
export const validSectionGraphic=k=>SECTION_GRAPHICS.some(q=>q[0]===k);
const hex=v=>/^#[0-9a-f]{6}$/i.test(v||'');
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
const mix=(a,b,t)=>'#'+rgb(a).map((v,i)=>Math.round(v*(1-t)+rgb(b)[i]*t).toString(16).padStart(2,'0')).join('');
const luminance=c=>rgb(c).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
/** null means the exact pre-existing material rendering. No model or geometry changes. */
export function sectionGraphics(kind,look){
 if(!validSectionGraphic(kind)||kind==='material')return null;
 const L=Object.hasOwn(LOOKS,look)?LOOKS[look]:LOOKS.techgrey;
 const paper=hex(L.paper)?L.paper:'#ffffff',line=hex(L.line)?L.line:'#151515',cut=hex(L.cut)?L.cut:L.shade;
 const inks=L.inks,solid=kind==='poche'?line:kind==='white'?LOOKS.techgrey.paper:null;
 const fills=solid?Object.fromEntries(['neutral','concrete','masonry','wood','insulation'].map(k=>[k,solid])):{
  neutral:cut,concrete:mix(cut,paper,.28),masonry:mix(inks[4],cut,.3),wood:inks[1],insulation:inks[0]
 };
 /* Paletas de una sola tinta: los materiales se separan con grises de la propia línea. */if(kind==='palette'&&new Set(Object.values(fills)).size<2)Object.assign(fills,{concrete:mix(cut,line,.06),masonry:mix(cut,line,.14),insulation:mix(cut,line,.03)});
 const hatches=Object.fromEntries(Object.entries(fills).map(([k,c])=>[k,luminance(c)<.20?'#ffffff':line]));
 return {kind,look:Object.hasOwn(LOOKS,look)?look:'techgrey',fills,hatches,line,window:inks[6],door:inks[1]};
}
