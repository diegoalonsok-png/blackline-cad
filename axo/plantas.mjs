/* Axo · plantas de la casa: cuáles hay y a cuál pertenece cada pieza, para apagarlas de a una en el 3D. */
const low=p=>{if(p.t==='bar')return Math.min(p.a[2],p.b[2]);if(p.t==='mesh'){let z=1/0;for(const q of p.polys)for(const v of q)if(v[2]<z)z=v[2];return z}return Number.isFinite(p.z)?(p.t==='cyl'&&p.mid?p.z-(p.r||0):p.z):0};
const high=p=>{if(p.t==='bar')return Math.max(p.a[2],p.b[2]);if(p.t==='mesh'){let z=-1/0;for(const q of p.polys)for(const v of q)if(v[2]>z)z=v[2];return z}return (p.z||0)+(p.h||0)};
/** Alturas de piso, de abajo hacia arriba. Una planta tiene por lo menos tres muros que nacen a esa altura. */
export function floorsOf(parts){
 const G=[];for(const p of parts)if(p.t==='wall'&&p.len>.25&&p.h>1.2){const g=G.find(q=>Math.abs(q.z-p.z)<.45);if(g){g.n++;g.z=Math.min(g.z,p.z)}else G.push({z:p.z,n:1})}
 return G.filter(q=>q.n>=3).sort((a,b)=>a.z-b.z).map(q=>q.z);
}
/** La losa va con el piso que sostiene, y el techo con la última planta. */
export function floorIndex(p,F){
 const flat=/^(slab|roof|beam)$/.test(p.k||''),z=flat?high(p)+.02:low(p)+.35;let i=0;while(i+1<F.length&&z>=F[i+1]-(flat?.16:0))i++;return i;
}
export const without=(parts,F,off)=>off.size?parts.filter(p=>!off.has(floorIndex(p,F))):parts;
export const floorName=(i,F,t)=>{const base=F.findIndex(z=>z>-.6);const n=i-Math.max(0,base);return n<0?t('Basement','Subsuelo'):n===0?t('Ground floor','Planta baja'):F.length-Math.max(0,base)===2?t('Upper floor','Planta alta'):t('Floor ','Piso ')+n};
