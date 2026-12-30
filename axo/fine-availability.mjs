/* Verify the exact catalogue thumbnail and the real converted model before offering a card.
   Only the caller's visible/explicit batch is checked. The model stays in the
   existing kit cache; no object is placed during availability checks. */
import {thumb} from './fine.mjs';
import {need,drawn} from './kit.mjs';
export function usableGeometry(parts){
 return Array.isArray(parts)&&parts.some(p=>Array.isArray(p.polys)&&p.polys.some(tri=>{if(!Array.isArray(tri)||tri.length!==3||!tri.every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)))return false;const [a,b,c]=tri,u=b.map((v,i)=>v-a[i]),w=c.map((v,i)=>v-a[i]);return Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])>1e-10}));
}
export async function verifyFineAsset(id,{get=fetch,decode=createImageBitmap,load=need,read=drawn}={}){
 try{
  const r=await get(thumb(id));if(!r.ok)return {status:'unavailable',reason:r.status===404?'missing-preview':'temporary-preview'};
  const type=(r.headers.get('Content-Type')||'').split(';')[0];if(!/^image\/(?:png|jpeg|webp)$/.test(type))return {status:'unavailable',reason:'invalid-preview'};
  const blob=await r.blob();if(blob.size<20||blob.size>2000000)return {status:'unavailable',reason:'invalid-preview'};
  let image;try{image=await decode(blob);if(image.width<8||image.height<8)return {status:'unavailable',reason:'invalid-preview'}}finally{image?.close?.()}
  const key='ph:'+id;await load([{o:'kit',id:key}]);if(!usableGeometry(read(key)))return {status:'unavailable',reason:'empty-model'};
  return {status:'available',blob};
 }catch{return {status:'unavailable',reason:'temporary-or-invalid-model'}}
}
