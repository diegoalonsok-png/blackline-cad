/* Blackline Axo · piezas comunes de los detalles: muros de cada región, dinteles, pisos, vistas de carpintería. */
import {IN,FT} from './detail-kit.mjs';
export const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
/** Capas del muro exterior de cada región, de afuera hacia adentro. */
export const LAYERS={
 AR:[['render',.02,'Revoque exterior hidrófugo {a}','Water-repellent exterior render {a}'],['hollow',.18,'Muro de ladrillo cerámico hueco {a}','Hollow clay block wall {a}'],['render',.015,'Revoque interior a la cal {a}','Interior lime plaster {a}']],
 EU:[['render',.008,'Revoque base con malla y terminación {a}','Reinforced base coat and finish {a}'],['eps',.10,'Aislación térmica exterior EPS {a}','External EPS insulation {a}'],['hollow',.175,'Muro de bloque cerámico {a}','Clay block wall {a}'],['gyp',.015,'Enlucido de yeso {a}','Gypsum plaster {a}']],
 US:[['siding',.75*IN,'Tablas de revestimiento traslapadas {a}','Lap siding, {a}'],['ply',.5*IN,'Placa estructural OSB {a} con barrera de agua y aire','OSB sheathing {a} with WRB / air barrier'],['batt',5.5*IN,'Montantes 2×6 con aislación en manta','2×6 studs with batt insulation'],['gyp',.625*IN,'Placa de yeso {a}','Gypsum board {a}']]};
export const wt=d=>LAYERS[d.region].reduce((n,q)=>n+q[1],0);
/** Cara exterior e interior del núcleo resistente. */
export const core=d=>{let x=0;for(const q of LAYERS[d.region]){if(q[0]==='hollow'||q[0]==='batt')return [x,x+q[1]];x+=q[1]}return [0,x]};
/** Hiladas en corte, de abajo hacia arriba, con su junta. */
export function courses(d,x0,x1,y0,y1,{h=.18,j=.012,mat='brick',cells=0,from=y0}={}){d.fill([[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]],'#eceae6','MASN');
 for(let y=from;y<y1-.002;y+=h+j){const a=Math.max(y,y0),b=Math.min(y+h,y1);if(b-a<.004)continue;d.rect(mat,x0,a,x1,b,{w:.2});if(cells&&b-a>h*.98){const w=(x1-x0),t=.011,r=2,cw=(w-t*(cells+1))/cells,ch=(h-t*(r+1))/r;for(let i=0;i<cells;i++)for(let k=0;k<r;k++){const X=x0+t+i*(cw+t),Y=a+t+k*(ch+t);d.mat('white',[[X,Y],[X+cw,Y],[X+cw,Y+ch],[X,Y+ch]],{w:.1})}}}
 return d.line([[x0,y0],[x0,y1]],.35,{layer:'MASN'}).line([[x1,y0],[x1,y1]],.35,{layer:'MASN'})}
/** Muro exterior en corte vertical, con la cara de afuera en x. top/bot: soleras en los muros de entramado. */
export function wall(d,y0,y1,{x=0,top=false,bot=false,notes=true,at=.5,from}={}){const L=LAYERS[d.region];let a=x;const N=L.length;
 L.forEach(([m,t,es,en],i)=>{const b=a+t;
  if(m==='hollow')courses(d,a,b,y0,y1,{h:.18,cells:d.EU?4:3,mat:'hollow',from:from??y0});
  else if(m==='batt'){const p=1.5*IN,lo=y0+(bot?p:0),hi=y1-(top?2*p:0);d.batt(a,lo,b,hi);if(bot)d.stud(a,y0,b,y0+p);if(top){d.stud(a,hi,b,hi+p);d.stud(a,hi+p,b,y1)}}
  else if(m==='siding'){const e=.15;for(let y=y1;y>y0+.001;y-=e){const c=Math.max(y0,y-e),q=(y-c)/e;d.mat('wood',[[a,c],[a+t*.62,c],[b,y],[b-t*.38*q-.001,y]],{w:.18,noHatch:true})}d.line([[b-.001,y0],[b-.001,y1]],.3,{layer:'MEMB',dash:true})}
  else d.rect(m,a,y0,b,y1);
  if(notes)d.note((a+b)/2,y0+(y1-y0)*(at+.36*(i/(N-1)-.5)),es,en,{a:t});a=b});
 return a-x}
/** Muro interior de apoyo: ladrillo hueco revocado, o entramado con placa en EE. UU. x1 es la cara terminada. */
export function backing(d,x0,x1,y0,y1,f=.015){if(d.US){const g=.5*IN;d.batt(x0,y0+1.5*IN,x1-g,y1).stud(x0,y0,x1-g,y0+1.5*IN);return d.rect('gyp',x1-g,y0,x1,y1)}courses(d,x0,x1-f,y0,y1,{h:.18,cells:2,mat:'hollow'});return f?d.rect('render',x1-f,y0,x1,y1):d}
/** Muro en planta: capas en y (la de afuera abajo). studs: pies derechos en los extremos. */
export function wallPlan(d,x0,x1,{y=0,studs=[],notes=true,at=.5}={}){const L=LAYERS[d.region];let a=y;
 L.forEach(([m,t,es,en],i)=>{const b=a+t;if(m==='hollow'){d.rect('brick',x0,a,x1,b)}else if(m==='batt'){d.batt(x0,a,x1,b);for(const s of studs)d.stud(s,a,s+1.5*IN,b)}else if(m==='siding')d.rect('wood',x0,a,x1,b,{noHatch:true});else d.rect(m,x0,a,x1,b);if(notes)d.note(x0+(x1-x0)*at,(a+b)/2,es,en,{a:t});a=b});return a-y}
/** Dintel: viga de hormigón con armadura, o viga doble de madera en EE. UU. y0 = cara de abajo. */
export function lintel(d,y0,{x=0,notes=true,h}={}){const [a,b]=core(d);if(d.US){const H=h??7.25*IN,w=1.5*IN,m=.5*IN;d.stud(x+a,y0,x+a+w,y0+H).rect('ply',x+a+w,y0,x+a+w+m,y0+H).stud(x+a+w+m,y0,x+a+2*w+m,y0+H).rect('eps',x+a+2*w+m,y0,x+b,y0+H);if(notes)d.note(x+a+w*.6,y0+H*.5,'Dintel doble 2×8 con placa y aislación','Double 2×8 header with plywood and insulation');return H}
 const H=h??.20;d.rect('conc',x+a,y0,x+b,y0+H);const c=.03;d.box(x+a+c-.006,y0+c-.006,x+b-c+.006,y0+H-c+.006,.18,{layer:'RBAR'}).rebar([[x+a+c,y0+c],[x+b-c,y0+c],[x+a+c,y0+H-c],[x+b-c,y0+H-c]],.005);if(notes)d.note(x+(a+b)/2,y0+H*.55,'Dintel de hormigón armado {a}','Reinforced concrete lintel {a}',{a:H});return H}
/** Losa de hormigón con armadura. */
export function slab(d,x0,x1,y0,t,{bars=true}={}){d.rect('conc',x0,y0,x1,y0+t);if(bars){d.line([[x0+.01,y0+.025],[x1-.01,y0+.025]],.25,{layer:'RBAR'});const q=[];for(let x=x0+.05;x<x1-.02;x+=.15)q.push([x,y0+.032]);d.rebar(q,.004)}return d}
/** Capas horizontales desde y hacia arriba: [material, espesor, es, en]. */
export function stack(d,x0,x1,y,L,{notes=true,at=.35,step=.09}={}){let a=y;const w=x1-x0;L.forEach(([m,t,es,en],i)=>{const b=a+t;if(m==='batt')d.batt(x0,a,x1,b);else if(m==='tile'){d.rect('tile',x0,a,x1,b);for(let x=x0+.3;x<x1-.03;x+=.3)d.line([[x,a],[x,b]],.18,{layer:'FNSH'})}else if(m==='boards'){d.rect('wood',x0,a,x1,b);for(let x=x0+.12;x<x1-.02;x+=.12)d.line([[x,a],[x,b]],.18,{layer:'WOOD'})}else if(m==='film')d.line([[x0,a+.001],[x1,a+.001]],.35,{layer:'MEMB',dash:true});else d.rect(m,x0,a,x1,b);if(notes&&es)d.note(x0+w*cl(at+step*i,.05,.96),(a+b)/2,es,en,{a:t});a=b});return a}
/** Suelo natural con borde libre. */
export const ground=(d,pts)=>{d.fill([pts],'#ffffff','SOIL');d.hatch('earth',[pts]);return d};
/** Paño vidriado en vista, con su reflejo. */
export function glassElev(d,x0,y0,x1,y1){d.fill([[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]],'#e3eff7','GLAZ').box(x0,y0,x1,y1,.18,{layer:'GLAZ'});const w=x1-x0,h=y1-y0,s=Math.min(w,h)*.42;for(const o of [0,.12]){const x=x0+w*.22+s*o,y=y0+h*.52-s*o;d.line([[x,y],[x+s*.55,y+s*.55]],.09,{layer:'GLAZ',color:'#7f9db3'})}return d}
/** Marco en vista: ingletes en las esquinas. */
export function frameElev(d,x0,y0,x1,y1,t,{w=.25,bottom=true}={}){d.box(x0,y0,x1,y1,w);const yb=bottom?y0+t:y0;d.line([[x0+t,yb],[x0+t,y1-t],[x1-t,y1-t],[x1-t,yb]],.18);if(bottom)d.line([[x0+t,yb],[x1-t,yb]],.18);for(const [a,b] of [[[x0,y1],[x0+t,y1-t]],[[x1,y1],[x1-t,y1-t]],...(bottom?[[[x0,y0],[x0+t,yb]],[[x1,y0],[x1-t,yb]]]:[])])d.line([a,b],.13);return d}
export function handle(d,x,y,s=1){d.box(x-.02,y-.09,x+.02,y+.07,.13).circle(x,y,.012,.13);return d.box(x,y-.009,x+s*.12,y+.009,.18)}
/** Revoque o muro alrededor de un vano, en vista. */
export function openingWall(d,x0,y0,x1,y1,m,floor){const L=[[x0-m,y0],[x0,y0],[x0,y1],[x1,y1],[x1,y0],[x1+m,y0],[x1+m,y1+m],[x0-m,y1+m]];if(floor)d.hatch('diag',[L]);else d.hatch('diag',[[[x0-m,y0-m],[x1+m,y0-m],[x1+m,y1+m],[x0-m,y1+m]],[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]]);return floor?d.line([[x0-m-.12,0],[x1+m+.12,0]],.5):d}
export {IN,FT};
