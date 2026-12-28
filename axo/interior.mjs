import {PIECES} from './pieces.mjs';
import {collection} from './coleccion.mjs';
import {build,faces,solids,bounds} from './model.mjs';
// Blocks y el importador OBJ del CAD usan Z vertical, igual que Axo.
const colors=['#f5f1e7','#c49362','#425e85','#ab5847','#b4b1a9','#303436','#b6d3de','#70916c'];
function triangles(parts){
 const v=[],f=[],ink=[];
 for(const p of solids(parts))faces(p,points=>{
  const i=v.length;for(const [x,y,z] of points)v.push([-x,-y,z]);
  for(let j=1;j+1<points.length;j++){f.push([i,i+j,i+j+1]);ink.push(colors[p.c]||colors[0])}
 });
 return {v,f,colors:ink};
}
export function interior(){
 return Object.entries({...collection,...Object.fromEntries(Object.entries(PIECES).filter(([,v])=>v.bim))}).map(([o,{es,en,cat}])=>{
  const {parts}=build({type:'blank',ground:'none',extra:[{o}]});
  const {min,max}=bounds(parts),[w,d,h]=max.map((a,i)=>+(a-min[i]).toFixed(4));
  return {id:'interior-'+o.toLowerCase(),name:es,en,cat:cat||'other',dimension:'3D',kind:'mesh',w,d,h,
   tags:'interior axo hogar casa home',formats:['OBJ','STL','DXF','3DS'],author:'Blackline CAD',
   build:()=>triangles(parts)};
 });
}
