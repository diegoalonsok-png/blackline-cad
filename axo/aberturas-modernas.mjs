/* Blackline Axo · puertas y ventanas modernas (31 dic 2026): hojas lisas de piso a techo, perfiles finos negros, madera listonada y manijas
   minimalistas (barra, manija en L sobre roseta cuadrada, uñero de alto completo). Se arman con las medidas del vano y abren de verdad. */
import {sashPose} from './opening-motion.mjs?v=1';
const W0=0,WOOD=3,K=5;
export const MODERN_DOORS=[
 ['mod-lisa','Modern · flush, long bar pull','Moderna · lisa con barra larga',.9,2.4,0,'swing'],
 ['mod-lineas','Modern · flush, black inlays, square lever','Moderna · lisa con filetes negros y manija en L',.9,2.1,0,'swing'],
 ['mod-listones','Modern · vertical oak slats, full-height pull','Moderna · listones de roble y uñero de alto completo',1,2.4,0,'swing'],
 ['mod-pivote','Modern · wide pivot entrance','Moderna · acceso pivotante ancho',1.3,2.6,0,'pivot'],
 ['mod-vidrio','Modern · slim black frame, clear glass','Moderna · vidrio con marco negro fino',.9,2.4,0,'swing'],
 ['mod-reticula','Modern · black steel grid','Moderna · retícula de acero negro',.9,2.3,0,'swing'],
 ['mod-visor','Modern · oak with side light strip','Moderna · roble con visor vertical',1,2.2,0,'swing'],
 ['mod-doble','Modern · double steel and glass','Moderna · doble hoja de acero y vidrio',1.6,2.4,0,'double'],
 ['mod-granero','Modern · sliding on exposed black rail','Moderna · corrediza de riel negro a la vista',1,2.2,0,'sliding']];
export const MODERN_WINDOWS=[
 ['mod-panorama','Modern · panoramic, minimal frame','Moderna · panorámica de marco mínimo',2.4,1.6,.6,'fixed'],
 ['mod-corredera','Modern · slim sliding','Moderna · corrediza de perfil fino',2.4,2.2,.05,'double-sliding'],
 ['mod-oscilo','Modern · tilt and turn, slim handle','Moderna · oscilobatiente de manija fina',.9,1.5,.7,'tilt-turn'],
 ['mod-fija-lateral','Modern · fixed with side vent','Moderna · paño fijo con hoja lateral',1.8,1.4,.8,'fixed-casement'],
 ['mod-acero','Modern · black steel grid','Moderna · retícula de acero negro',1.6,1.6,.7,'fixed'],
 ['mod-cajon','Modern · projecting oak box','Moderna · cajón de roble saliente',1.5,1.5,.6,'fixed'],
 ['mod-banda','Modern · high horizontal band','Moderna · banda horizontal alta',2.4,.5,1.8,'fixed']];
export const modernId=(st,door)=>(door?MODERN_DOORS:MODERN_WINDOWS).find(q=>q[0]===st)||null;
export const modernSpec=q=>({pat:'plain',tone:/oak|roble/i.test(q[1]+q[2])?'oak':'black',kind:{double:'double','double-sliding':'sliding',sliding:'sliding',pivot:'plain',swing:'plain','tilt-turn':'casement','fixed-casement':'fixed-casement'}[q[6]]||q[6],leaves:/double|fixed-/.test(q[6])?2:1,op:q[6],w:q[3],h:q[4],sill:q[5],mod:q[0]});
/** box(u,z,ancho,alto,fondo,color,uso,corrimiento,acabado,pose) */
export function modernLeaf(st,o,h,th,box,glass){const W=o.w,Z=o.sill||0,k=o.door?'door':'window';let pose=null;const e=(u,z,w,hh,d,c,f=0,x)=>{if(w>.002&&hh>.002)box(u,z,w,hh,d,c,k,f,x,pose)},ring=(u,z,w,hh,b,d,c,f=0)=>{for(const s of [-1,1])e(u+s*(w-b)/2,z,b,hh,d,c,f);e(u,z,w-2*b,b,d,c,f);e(u,z+hh-b,w-2*b,b,d,c,f)},pane=(u,z,w,hh,f=0)=>e(u,z,w,hh,.012,glass,f);
 /* Manijas: barra separada de la hoja, en L sobre roseta cuadrada, o uñero embutido. */
 const bar=(u,z,L,t=.022)=>{for(const f of [-1,1]){e(u,z,t,L,.02,K,f*(t+.045));for(const a of [.12,.88])e(u,z+L*a-.01,.014,.02,.05,K,f*.045)}},lever=(u,z,s)=>{for(const f of [-1,1]){e(u,z-.027,.054,.054,.008,K,f*.03);e(u,z-.009,.018,.018,.04,K,f*.05);e(u-s*.06,z-.009,.14,.018,.014,K,f*.07)}},grip=(u,z,L)=>{for(const f of [-1,1])e(u,z,.034,L,.006,K,f*.0235)};
 if(o.door){const two=st==='mod-doble',n=two?2:1,w=W/n,slab=.044;if(st!=='mod-granero'){for(const s of [-1,1])e(o.at+s*(W-.018)/2,Z,.018,h,Math.min(.07,th*.6),K);e(o.at,Z+h-.018,W-.036,.018,Math.min(.07,th*.6),K)}
  for(let i=0;i<n;i++){const u=o.at+(i-(n-1)/2)*w,side=n===2?(i?-1:1):o.hinge==='right'?-1:1,lw=w-(n===2?.02:.04),lh=h-.028,z=Z+.006,f0=st==='mod-granero'?Math.max(0,th/2+.03):0,edge=u+side*(lw/2-.075),mid=z+Math.min(1.02,lh*.48);pose=sashPose(o,st==='mod-pivote'?'pivot':st==='mod-granero'?'sliding':two?'double':'hinged',u,z,lw,lh,f0,i,n,side);
   if(st==='mod-vidrio'||two||st==='mod-reticula'){ring(u,z,lw,lh,.032,.036,K);pane(u,z+.032,lw-.064,lh-.064);if(st==='mod-reticula'){for(const a of [1/3,2/3])e(u+(a-.5)*(lw-.064),z+.032,.016,lh-.064,.026,K);for(let j=1;j<5;j++)e(u,z+.032+(lh-.064)*j/5-.008,lw-.064,.016,.026,K)}else e(u,mid-.12,lw-.064,.03,.03,K);two?bar(u+side*(lw/2-.06),mid-.35,.8):lever(edge,mid,side)}
   else if(st==='mod-listones'){e(u,z,lw,lh,slab*.7,WOOD);const N=Math.max(6,Math.round(lw/.052));for(let j=0;j<N;j++){const x=u-lw/2+lw*(j+.5)/N;if(Math.abs(x-edge)<.035)continue;for(const f of [-1,1])e(x,z,lw/N*.62,lh,.016,WOOD,f*slab*.5)}grip(edge,z+.002,lh-.004)}
   else if(st==='mod-visor'){const x=u-side*lw*.2,g=.13;for(const [a,b] of [[u-lw/2,x-g/2],[x+g/2,u+lw/2]])e((a+b)/2,z,b-a,lh,slab,WOOD);e(x,z,g,lh*.08,slab,WOOD);e(x,z+lh*.92,g,lh*.08,slab,WOOD);ring(x,z+lh*.08,g,lh*.84,.012,slab*1.1,K);pane(x,z+lh*.08+.012,g-.024,lh*.84-.024);bar(edge,mid-.4,1)}
   else if(st==='mod-pivote'){e(u,z,lw,lh,.06,o.c??WOOD);for(let j=1;j<5;j++)for(const f of [-1,1])e(u,z+lh*j/5-.003,lw,.006,.004,K,f*.031);bar(u+side*(lw/2-.13),z+.25,lh-.5,.03)}
   else if(st==='mod-granero'){e(u,z,lw+.06,lh,.036,WOOD,f0);for(const s of [-1,1])e(u+s*lw*.32,z+lh-.12,.035,.24,.012,K,f0+.024);bar(edge,mid-.3,.6)}
   else{e(u,z,lw,lh,slab,o.c??W0);if(st==='mod-lineas'){for(const a of [.2,.4,.6,.8])for(const f of [-1,1])e(u,z+lh*a-.003,lw,.006,.004,K,f*slab*.52);lever(edge,mid,side)}else bar(edge,mid-.55,1.25)}
  }pose=null;if(st==='mod-granero')e(o.at+W*.45*(o.hinge==='right'?-1:1)*0,Z+h+.03,W*1.9,.04,.012,K,Math.max(0,th/2+.045));return}
 const b=.03,d=Math.min(.07,th*.6),i0=Z+b,iw=W-2*b,ih=h-2*b;if(st==='mod-cajon'){const D=th+.22,f=-(o.side||1)*-.11;for(const s of [-1,1])e(o.at+s*(W+.05)/2,Z-.05,.05,h+.1,D,WOOD,f);for(const z of [Z-.05,Z+h])e(o.at,z,W,.05,D,WOOD,f)}
 ring(o.at,Z,W,h,b,d,K);
 if(st==='mod-corredera'){const n=2,w=iw/n+.02;for(let i=0;i<n;i++){const u=o.at+(i-.5)*(iw-w),f=i?.018:-.018;pose=sashPose(o,'sliding',u,i0,w,ih,f,i,n,1,iw-w);ring(u,i0,w,ih,.022,.028,K,f);pane(u,i0+.022,w-.044,ih-.044,f)}pose=null;return}
 if(st==='mod-oscilo'||st==='mod-fija-lateral'){const v=st==='mod-oscilo'?iw:Math.min(.7,iw*.34),x=o.at+iw/2-v/2;if(v<iw){pane(o.at-v/2,i0,iw-v,ih);e(o.at+iw/2-v,i0,.026,ih,d,K)}pose=sashPose(o,'casement',x,i0,v,ih,0,0,1,1);ring(x,i0,v-.004,ih,.034,.05,K);pane(x,i0+.034,v-.072,ih-.068);e(x+v/2-.02,i0+ih*.42,.016,.13,.014,K,.045);pose=null;return}
 pane(o.at,i0,iw,ih);if(st==='mod-acero'){const a=Math.max(2,Math.round(iw/.42)),c=Math.max(2,Math.round(ih/.45));for(let j=1;j<a;j++)e(o.at+(j/a-.5)*iw,i0,.014,ih,.03,K);for(let j=1;j<c;j++)e(o.at,i0+ih*j/c-.007,iw,.014,.03,K)}else if(iw>2.2)for(let j=1,m=Math.round(iw/1.5);j<m;j++)e(o.at+(j/m-.5)*iw,i0,.012,ih,.02,K)}
