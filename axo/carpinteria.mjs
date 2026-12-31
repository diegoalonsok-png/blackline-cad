import {sashPose,openFraction,openingMotion} from './opening-motion.mjs?v=1';
import {MODERN_DOORS,MODERN_WINDOWS,modernSpec,modernLeaf} from './aberturas-modernas.mjs?v=1';
import {FIN,DOOR_OPS,DOOR_PAT,WIN_OPS,WIN_PAT} from './catalogo-bim.mjs';
// Added native closed-state families; the generated CAD/BIM source catalogue is unchanged.
// Each operation has actual parts and/or drafting symbols; no animated kinematics are claimed.
export const DOOR_MODELS=[...DOOR_OPS,['sectional','Portón seccional de cochera','Sectional garage',2.70,2.20,'seccional']];
export const WINDOW_MODELS=[...WIN_OPS,['sash','Guillotina de dos hojas','Double-hung sash',1.00,1.40,.85,'guillotina'],['fixed-casement','Fijo + batiente','Fixed + casement',1.50,1.20,.90,'combinada'],['fixed-awning','Fijo + proyectante','Fixed + awning',1.20,1.20,.90,'combinada']];
const lookup=[new Map(),new Map()];
/** Modernas: primeras en la lista de estilos. */
export const modern=door=>(door?MODERN_DOORS:MODERN_WINDOWS).map(q=>{lookup[+door].set(q[0],modernSpec(q));return q.slice(0,6)});
export function variants(door){
 const out=[];
 for(const [op,es,en,w,h,sill] of (door?DOOR_MODELS:WINDOW_MODELS)){
  const leaves=op.startsWith('four')?4:op.startsWith('triple')?3:op.startsWith('double')||op==='double'||['sash','fixed-casement','fixed-awning'].includes(op)?2:1;
  const kind=/pocket/.test(op)?'pocket':/sliding/.test(op)?'sliding':/fold/.test(op)?'folding':door?op==='double'?'double':op==='sectional'?'sectional':'plain':/casement|tilt-turn/.test(op)?'casement':/awning|hopper/.test(op)?'transom':op;
  for(const [pat,ps,pe] of (door?DOOR_PAT:WIN_PAT))for(const [tone,ts,te] of FIN){
   if(pat==='louver'&&!['swing','double','double-fold','triple-fold','four-fold'].includes(op)||op==='hopper'&&pat!=='plain'||op==='sectional'&&!['plain','panel','glazed'].includes(pat))continue;
   const id='bl-carp3-'+op+'-'+tone+'-'+pat;
   lookup[+door].set(id,{pat,tone,kind,leaves,op,w,h,sill:door?0:sill});
   out.push([id,[en,pe,te].join(' · '),[es,ps,ts].join(' · '),w,h,door?0:sill]);
  }
 }
 return out;
}
export const bimOf=o=>lookup[+!!o.door].get(o.st);
export const plainStyle=o=>bimOf(o)?.kind||o.st;
export const slides=o=>/^(pocket|sliding)/.test(plainStyle(o));
export const panels=o=>bimOf(o)?.leaves||o.leaves||(/^pocket/.test(o.st)?Math.max(1,Math.round(o.w/1.05)):0);
export function operationOf(o){
 const p=bimOf(o)?.op;
 if(p){
  if(/pocket/.test(p))return 'pocket';
  if(/sliding/.test(p))return 'sliding';
  if(/fold/.test(p))return 'folding';
  if(/vaiven/.test(p))return 'double-acting';
  if(p==='pivot-h')return 'pivot-horizontal';
  if(p==='double')return 'double';
  if(p==='swing')return 'hinged';
  if(p.startsWith('fixed-'))return p;
  if(/tilt-turn/.test(p))return 'tilt-turn';
  if(/casement/.test(p))return 'casement';
  if(/awning/.test(p))return 'awning';
  return p;
 }
 if(o.door){if(/^pocket/.test(o.st))return 'pocket';if(o.st==='sliding'||o.st==='folding'||o.st==='double')return o.st;return o.w>1.35?'double':'hinged'}
 return !o.st||o.st==='panes'?'fixed':o.st;
}
export function bimLeaf(o,h,th,box,glass,black){
 const spec=bimOf(o);if(!spec)return false;
 if(spec.mod){modernLeaf(spec.mod,o,h,th,box,glass);return true}
 const {pat,tone,kind,leaves,op}=spec,k=o.door?'door':'window',m='bim_'+tone,c=({white:0,black:5,oak:2,bronze:3,teak:2,walnut:5})[tone];
 let pose=null;const emit=(u,z,w,h,d,c,k,f=0,finish)=>box(u,z,w,h,d,c,k,f,finish,pose);const W=o.w,Z=o.sill,n=leaves,t=Math.min(.04,th*.46),rail=(u,z,w,h,d,f=0)=>{if(w>0&&h>0&&d>0)emit(u,z,w,h,d,c,k,f,m)},metal=(u,z,w,h,d,f=0)=>{if(w>0&&h>0&&d>0)emit(u,z,w,h,d,black,k,f)};
 const bFor=(w,h)=>Math.min(o.frame??.046,w*.12,h*.1);
 // Each pane has its true individual frame, closed glass/panel and optional hardware.
 function pane(u,z,w,hh,f,mode,side=1,i=0,n=1,pitch=w){pose=sashPose(o,mode,u,z,w,hh,f,i,n,side,pitch);
  const b=bFor(w,hh),ww=w-2*b,h0=hh-2*b;if(!(ww>0&&h0>0))return;
  for(const s of [-1,1])rail(u+s*(w-b)/2,z,b,hh,t,f);
  rail(u,z,ww,b,t,f);rail(u,z+hh-b,ww,b,t,f);
  if(!o.door||pat.startsWith('glazed')){
   emit(u,z+b,ww,h0,.012,glass,k,f);
   const [,x=1,y=1]=/g(\d)x(\d)/.exec(pat)||[];
   for(let j=1;j<x;j++)rail(u+ww*(j/x-.5),z+b,.018,h0,t*.7,f);
   for(let j=1;j<y;j++)rail(u,z+b+h0*j/y-.009,ww,.018,t*.7,f);
  }else if(pat==='louver'){
   const N=Math.max(3,Math.round(h0/.095));for(let j=0;j<N;j++)rail(u,z+b+h0*j/N,ww,h0/N*.78,t*.9,f);
  }else{
   rail(u,z+b,ww,h0,t*.7,f);
   const rows=pat==='panel'?3:pat==='shaker'?1:0;
   for(let j=0;j<rows;j++)rail(u,z+b+h0*j/rows+.012,ww-.035,h0/rows-.024,t*1.2,f);
   if(['fluted','slat'].includes(pat)){const N=Math.max(2,Math.round(ww/(pat==='slat'?.07:.035)));for(let j=0;j<N;j++)rail(u+ww*((j+.5)/N-.5),z+b,ww/N*.55,h0,t*1.2,f)}
  }
  if(mode==='fixed'){pose=null;return}
  const sideX=u+side*(w/2-b*.72),hingeX=u-side*(w/2-b*.72),vertical=['awning','hopper','pivot-horizontal','sash'].includes(mode);
  for(const dir of [-1,1]){
   const front=f+dir*t*.55;
   metal(vertical?u:sideX,z+(vertical?(mode==='hopper'?hh-b:mode==='sash'?hh*.48:b):Math.min(1,hh*.5)),vertical?Math.min(.11,w*.35):.022,Math.min(vertical?.018:/sliding|pocket/.test(mode)?.14:.085,hh*.45),.015,front);
   if(/^(hinged|double|casement|tilt-turn|folding)$/.test(mode))for(const zf of [.2,.78])metal(hingeX,z+hh*zf,.022,Math.min(.075,hh*.14),.022,front);
   if(mode==='double-acting')for(const zf of [b,hh-b])metal(hingeX,z+zf-.012,.06,.026,.03,front);
   if(mode==='awning'||mode==='hopper'||mode==='tilt-turn')for(const x of [-1,1])metal(u+x*w*.28,z+(mode==='hopper'?b:hh-b)-.012,.052,.026,.02,front);
   if(mode==='pivot'||mode==='pivot-horizontal'){
    if(mode==='pivot')for(const zf of [b,hh-b])metal(u+(o.hinge==='right'?-1:1)*w*.18,z+zf-.012,.065,.026,.025,front);
    else for(const x of [-1,1])metal(u+x*(w/2-b),z+hh*.5-.025,.026,.05,.025,front);
   }
  }pose=null;
 }
 if(op==='sectional'){
  const b=bFor(W,h),ww=W-2*b,N=Math.max(3,Math.round((h-b)/.42)),hh=(h-b)/N;
  for(const s of [-1,1])rail(o.at+s*(W-b)/2,Z,b,h,Math.min(.09,th),0);
  rail(o.at,Z+h-b,ww,b,Math.min(.09,th),0);
  for(let j=0;j<N;j++){
   const z=Z+j*hh;
   if(pat==='glazed'&&j===N-2){rail(o.at,z,ww,.025,t);rail(o.at,z+hh-.03,ww,.025,t);for(const s of [-1,1])rail(o.at+s*(ww-.04)/2,z+.025,.04,hh-.055,t);if(ww>.08&&hh>.055)emit(o.at,z+.025,ww-.08,hh-.055,.012,glass,k,0)}
   else {rail(o.at,z,ww,hh-.012,t);if(pat==='panel')for(const s of [-1,1])rail(o.at+s*ww*.25,z+.035,ww*.43,hh-.08,t*1.25)}
   if(j)metal(o.at,z-.006,ww,.012,.012,t*.5);
  }
  return true;
 }
 if(!o.door&&openFraction(o)){const b=Math.min(o.frame??.046,W*.08,h*.08),depth=Math.min(.09,th*.8);for(const s of [-1,1])rail(o.at+s*(W-b)/2,Z,b,h,depth);rail(o.at,Z,W-2*b,b,depth);rail(o.at,Z+h-b,W-2*b,b,depth)}
 if(op==='sash'||op==='fixed-awning'){
  const hh=h/2;
  if(op==='sash'){pane(o.at,Z,W,hh+.018,-Math.min(.025,th*.2),'sash',1,0,2,hh-.018);pane(o.at,Z+hh-.018,W,hh+.018,Math.min(.025,th*.2),'sash',1,1,2,hh-.018)}
  else{pane(o.at,Z,W,h*.64,0,'fixed');pane(o.at,Z+h*.64,W,h*.36,0,'awning',1,1,2)}
  return true;
 }
 const w=W/n,mode=operationOf(o);
 if(/sliding|pocket/.test(kind)){
  const b=bFor(W,h),face=o.door&&kind==='sliding'&&n===1?Math.max(0,th/2-t/2):0;rail(o.at,Z+h-b,W,b,Math.min(.09,th*.9),face);if(!o.door)rail(o.at,Z,W,b,Math.min(.09,th*.9));
 }
 for(let i=0;i<n;i++){
  const u=o.at-W/2+w*(i+.5),f=o.door&&kind==='sliding'&&n===1?Math.max(0,th/2-t/2):/sliding|pocket/.test(kind)&&n>1?(i%2?1:-1)*Math.min(.024,th*.21):0,side=o.door&&n===1&&o.hinge==='right'?-1:i%2?-1:1;
  pane(u,Z,w,h,f,op==='fixed-casement'?(i===0?'fixed':'casement'):mode,side,i,n,w);
 }
 return true;
}
