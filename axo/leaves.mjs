import {sashPose} from './opening-motion.mjs?v=1';
/* Blackline Axo · carpinterías (24 dic 2026). Cada estilo se arma con las medidas del vano: cambiarlo no toca el muro ni el hueco. */
import {variants,bimLeaf,modern} from './carpinteria.mjs';
import {A,BLACK,GLASS} from './colors.mjs';
export const WINDOWS=[['panes','Fixed panes','Paños fijos'],...modern(false),['fixed','Single pane','Paño entero'],['sliding','Sliding','Corrediza'],['casement','Casement','De abrir'],['transom','With fanlight','Con banderola'],['grid','Small panes','Vidrio repartido'],['arch','Arched','De arco'],['louvre','Louvres','Celosía'],['shutters','With shutters','Con postigos'],...variants(false)];
export const DOORS=[['plain','Plain','Lisa'],...modern(true),['panel','Panelled','De tableros'],['glazed','Glazed','Vidriada'],['double','Double','Doble hoja'],['half','Half glazed','Medio vidrio'],['folding','Glass folding','Plegable vidriada'],['sliding','Glazed sliding','Corrediza vidriada'],['pocket','Pocket door','Corrediza embutida'],['pocketGlass','Glazed pocket door','Embutida vidriada'],...variants(true)];
export const stylesOf=door=>door?DOORS:WINDOWS;
export const styleOf=(v,door)=>stylesOf(door).some(s=>s[0]===v)?v:stylesOf(door)[0][0];
/** Vano o: at, w, sill; alto h libre. box(u,z,ancho,alto,fondo,color,uso,corrimiento). band(dentro,fuera,fondo,color,uso) cierra una franja entre dos líneas (u,z). */
export function leaf(o,h,th,wall,box,band){
 if(bimLeaf(o,h,th,box,GLASS,BLACK))return;
 let pose=null;const emit=(u,z,w,h,d,c,k,off=0,finish)=>box(u,z,w,h,d,c,k,off,finish,pose);
 const u0=o.at,z0=o.sill,W=o.w,k=o.door?'door':'window',c=o.door?o.c??A:o.own||o.st?o.c??A:A,ring=(u,z,w,hh,b,d,off=0)=>{for(const s of [-1,1])emit(u+s*(w-b)/2,z,b,hh,d,c,k,off);emit(u,z,w-b*2,b,d,c,k,off);emit(u,z+hh-b,w-b*2,b,d,c,k,off)},glass=(u,z,w,hh,off=0)=>emit(u,z,w,hh,.014,GLASS,k,off),pull=(u,z,s=1)=>{for(const f of [-1,1])emit(u,z,.03,.14*s,.03,BLACK,k,f*.05)},row=(w,most)=>Math.max(1,Math.ceil(w/most-.05));
 // El riel y las hojas de la embutida quedan en el eje del tabique.
 if(o.door&&/^pocket/.test(o.st)){
  const n=Math.max(1,Math.min(8,Math.round(W/1.05))),w=(W-.05)/n,d=Math.min(.04,th*.34);
  emit(u0,z0+h-.05,W,.05,Math.min(.09,th*.9),BLACK,k);
  for(const sign of [-1,1])emit(u0+sign*(W-.025)/2,z0,.025,h-.05,Math.min(.095,th*.95),c,k);
  for(let i=0;i<n;i++){
   const u=u0+(i-(n-1)/2)*w,f=n===1?0:(i%2?.55:-.55)*d;
   if(o.st==='pocketGlass'){ring(u,z0+.01,w-.005,h-.065,.045,d,f);glass(u,z0+.055,w-.095,h-.155,f)}
   else emit(u,z0+.01,w-.005,h-.065,d,c,k,f);
   for(const s of [-1,1])emit(u+(i<n/2?1:-1)*(w/2-.072),z0+.94,.03,.13,.004,BLACK,k,f+s*d/2);
  }
  return;
 }
 if(o.door&&o.st==='sliding'){
  const n=Math.max(2,Math.min(12,o.leaves||Math.round(W/.9))),w=(W-.08)/n+.025;
  ring(u0,z0,W,h,.04,.1);
  for(let i=0;i<n;i++){
   const u=u0+(i-(n-1)/2)*(w-.025),f=i%2?.026:-.026;pose=sashPose(o,'sliding',u,z0+.025,w,h-.055,f,i,n,1,w-.025);
   ring(u,z0+.025,w,h-.055,.043,.04,f);
   glass(u,z0+.068,w-.086,h-.141,f);
  }pose=null;
  pull(u0-W/2+.09,z0+1);return;
 }
 if(o.door&&o.st==='folding'){/* Hojas vidriadas de unos 65 cm, de lado a lado del vano. */const n=Math.max(2,Math.min(12,Math.round(W/.65/2)*2)),w=(W-.08)/n;ring(u0,z0,W,h,.04,.1);for(let i=0;i<n;i++){const u=u0+(i-(n-1)/2)*w,f=i%2?.012:-.012;ring(u,z0+.02,w-.004,h-.06,.05,.045,f);glass(u,z0+.07,w-.104,h-.16,f)}pull(u0-W/2+.04+w*(n/2)-.03,z0+1,.8);return}
 if(o.door){const st=styleOf(o.st,1),n=st==='double'||W>1.35?2:1,w=W/n;for(let i=0;i<n;i++){const u=u0+(i-(n-1)/2)*w,side=n===2?(i?-1:1):o.hinge==='right'?-1:1,v=st==='double'?'panel':st;pose=sashPose(o,'hinged',u,z0,w,h,0,i,n,side);
   if(v==='panel'){emit(u,z0,w-.008,h,.045,c,k);for(const [a,b] of [[.08,.4],[.47,.93]])for(const s of w>.62?[-1,1]:[0]){const pw=w>.62?(w-.3)/2:w-.24;emit(u+s*(pw/2+.04),z0+h*a,pw,h*(b-a),.075,c,k)}}
   else{const low=v==='half'?h*.42:.2;ring(u,z0,w-.008,h,.1,.05);emit(u,z0+.1,w-.2,low-.1,.05,c,k);glass(u,z0+low,w-.2,h-low-.1);if(v==='half')emit(u,z0+low,w-.2,.08,.05,c,k)}
   pull(u+side*(w/2-.07),z0+Math.min(1,h*.48))}return}
 const st=styleOf(o.st);
 if(st==='arch'){const top=z0+h,rise=Math.min(W/2,h*.5)-.03,y=top-.03-rise,N=16,P=(r,i)=>{const a=Math.PI*(1-i/N);return [u0+Math.cos(a)*(W/2-r),y+Math.sin(a)*(rise-r)]},all=r=>Array.from({length:N+1},(_,i)=>P(r,i)),e=all(0);
  band(e,e.map(q=>[q[0],top]),th,wall,'wall');band(all(.06),e,.08,c,k);glass(u0,z0,W-.02,h-.02);for(const s of [-1,1])emit(u0+s*(W/2-.03),z0,.06,y-z0,.08,c,k);emit(u0,z0,W-.12,.06,.08,c,k);emit(u0,y-.025,W-.12,.05,.07,c,k);const n=row(W,.9);for(let i=1;i<n;i++)emit(u0+(i/n-.5)*W,z0+.06,.05,y-z0-.085,.07,c,k);return}
 ring(u0,z0,W,h,.045,.1);const iw=W-.09,ih=h-.09,iz=z0+.045;
 if(st==='fixed')return glass(u0,iz,iw,ih);
 if(st==='sliding'){const n=o.leaves||Math.max(2,row(iw,1.4)),w=iw/n+.03;for(let i=0;i<n;i++){const u=u0+(n>1?(i/(n-1)-.5)*(iw-w):0),f=i%2?.024:-.024;pose=sashPose(o,'sliding',u,iz,w,ih,f,i,n,1,n>1?(iw-w)/(n-1):0);ring(u,iz,w,ih,.055,.035,f);glass(u,iz+.055,w-.11,ih-.11,f)}return}
 const sash=(z,hh,most,bars)=>{const n=row(iw,most),w=iw/n;for(let i=0;i<n;i++){const u=u0+(i-(n-1)/2)*w;pose=sashPose(o,'casement',u,z,w,hh,0,i,n,i%2?-1:1);ring(u,z,w-.006,hh,.055,.06);glass(u,z+.055,w-.116,hh-.11);if(bars){const a=Math.max(2,Math.round((w-.11)/.32)),b=Math.max(2,Math.round((hh-.11)/.36));for(let j=1;j<a;j++)emit(u+(j/a-.5)*(w-.116),z+.055,.022,hh-.11,.036,c,k);for(let j=1;j<b;j++)emit(u,z+.055+(hh-.11)*j/b-.011,w-.116,.022,.034,c,k)}else if(n>1||hh>.7)pull(u+(i%2?-1:1)*(w/2-.028),z+hh*.42,.8)}pose=null};
 if(st==='transom'){const t=Math.max(.2,ih*.27);emit(u0,iz+ih-t-.045,iw,.045,.09,c,k);glass(u0,iz+ih-t,iw,t);return sash(iz,ih-t-.045,.8)}
 if(st==='louvre'){const n=Math.max(2,Math.round(ih/.11));for(let i=0;i<n;i++)emit(u0,iz+ih*(i+.5)/n-.012,iw,.024,.085,c,k);return glass(u0,iz,iw,ih,.03)}
 sash(iz,ih,.8,st==='grid');
 if(st==='shutters'){const w=W/2,d=(o.side||-1)*(th/2+.025);for(const s of [-1,1]){const u=u0+s*(W/2+w/2+.01);ring(u,z0,w,h,.06,.035,d);const n=Math.max(3,Math.round((h-.12)/.13));for(let i=0;i<n;i++)emit(u,z0+.06+(h-.12)*(i+.5)/n-.03,w-.12,.06,.022,c,k,d)}}
}
