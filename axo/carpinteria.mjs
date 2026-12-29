import {FIN,DOOR_OPS,DOOR_PAT,WIN_OPS,WIN_PAT} from './catalogo-bim.mjs';
const lookup=[new Map(),new Map()];
export function variants(door){
 const out=[];
 for(const [op,es,en,w,h,sill] of (door?DOOR_OPS:WIN_OPS)){
  const leaves=op.startsWith('four')?4:op.startsWith('triple')?3:op.startsWith('double')||op==='double'?2:1;
  const kind=/pocket/.test(op)?'pocket':/sliding/.test(op)?'sliding':/fold/.test(op)?'folding':door?op==='double'?'double':'plain':/casement|tilt-turn/.test(op)?'casement':/awning|hopper/.test(op)?'transom':op;
  for(const [pat,ps,pe] of (door?DOOR_PAT:WIN_PAT))for(const [tone,ts,te] of FIN){
   if(pat==='louver'&&!['swing','double','double-fold','triple-fold','four-fold'].includes(op)||op==='hopper'&&pat!=='plain')continue;
   const id='bl-carp3-'+op+'-'+tone+'-'+pat;
   lookup[+door].set(id,{pat,tone,kind,leaves,op});
   out.push([id,[en,pe,te].join(' · '),[es,ps,ts].join(' · '),w,h,door?0:sill]);
  }
 }
 return out;
}
export const bimOf=o=>lookup[+!!o.door].get(o.st);
export const plainStyle=o=>bimOf(o)?.kind||o.st;
export const slides=o=>/^(pocket|sliding)/.test(plainStyle(o));
export const panels=o=>bimOf(o)?.leaves||o.leaves||(/^pocket/.test(o.st)?Math.max(1,Math.round(o.w/1.05)):0);
export function bimLeaf(o,h,th,box,glass,black){
 const spec=bimOf(o);if(!spec)return false;
 const {pat,tone,kind,leaves,op}=spec,k=o.door?'door':'window';
 const m='bim_'+tone,c=({white:0,black:5,oak:2,bronze:3,teak:2,walnut:5})[tone];
 const W=o.w,n=leaves,w=W/n,b=Math.min(o.frame??.046,w*.12,h*.1),z=o.sill;
 const rail=(u,y,x,d,a,f=0)=>box(u,y,x,d,a,c,k,f,m);
 for(let i=0;i<n;i++){
  const u=o.at-W/2+w*(i+.5),f=kind==='sliding'&&n>1?(i%2?1:-1)*Math.min(.024,th*.21):0;
  const t=Math.min(.04,th*.46),ww=w-2*b,hh=h-2*b;
  for(const s of [-1,1])rail(u+s*(w-b)/2,z,b,h,t,f);
  rail(u,z,ww,b,t,f);rail(u,z+h-b,ww,b,t,f);
  if(!o.door||pat.startsWith('glazed')){
   box(u,z+b,ww,hh,.012,glass,k,f);
   const [,x=1,y=1]=/g(\d)x(\d)/.exec(pat)||[];
   for(let j=1;j<x;j++)rail(u+ww*(j/x-.5),z+b,.018,hh,t*.7,f);
   for(let j=1;j<y;j++)rail(u,z+b+hh*j/y-.009,ww,.018,t*.7,f);
  }else{
   rail(u,z+b,ww,hh,t*.7,f);
   const rows=pat==='panel'?3:pat==='shaker'?1:pat==='louver'?Math.max(2,Math.round(h/.1)):0;
   for(let j=0;j<rows;j++)rail(u,z+b+hh*j/rows+.012,ww-.035,hh/rows-.024,t*1.2,f);
   if(['fluted','slat'].includes(pat)){
    const N=Math.max(2,Math.round(ww/(pat==='slat'?.07:.035)));
    for(let j=0;j<N;j++)rail(u+ww*((j+.5)/N-.5),z+b,ww/N*.55,hh,t*1.2,f);
   }
  }
  if(op!=='fixed'){
   const pull=slides(o),bottom=/awning|hopper|pivot-h/.test(op);
   const side=o.door&&leaves===1&&o.hinge==='right'?-1:i%2?-1:1;
   for(const dir of [-1,1])box(bottom?u:u+side*(w/2-b*.74),z+(bottom?op==='hopper'?h-b:b:Math.min(1,h*.5)),bottom?.11:.022,Math.min(bottom?.018:pull?.14:.085,h*.45),.015,black,k,f+dir*t*.55);
  }
 }
 return true;
}
