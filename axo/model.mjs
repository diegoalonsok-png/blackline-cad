import {NORDIC,MODERN,keepWallHung} from './nordic.mjs?v=1';
import {cleanProjectCover} from './project-cover.mjs?v=2';
import {cleanOpeningSchedule} from './us-opening-schedule.mjs?v=1';
import {poseLocal,sashPose,openFraction} from './opening-motion.mjs?v=1';
import {kitchenHob} from './kitchen-hob.mjs';
import {floorToilet,bidetVisual,sinkOpening,sinkDeck,recessedKitchenSink,closedToiletAsset} from './sanitary-visual.mjs?v=1';
import {cleanIfcOrigin} from './ifc-origin.mjs';
import {cleanWorkspaceDetails} from './workspace-detail-source.mjs';
import {cleanBalconies} from './balcones.mjs?v=1';import {cleanPlanImport} from './plan-import.mjs?v=2';
import {ifcStoreys,ifcStoreyAt,partStorey,ifcLevelMeta} from './ifc-levels.mjs';
import {cleanAccessGrade,nativeHouseFFL,cleanPlanDatum} from './access-grade.mjs?v=3';
import {nativeMep,mepReferenceOnly} from './mep-ifc.mjs';
import {spiralSpec,buildSpiral,isSpiral} from './spiral-stair.mjs';
import {cleanRoomFinishes,roomFinishGeometry} from './room-finish.mjs?v=5';
import {cleanExteriorMoldings,exteriorMoldingGeometry} from './exterior-molding.mjs';
import {readHouse} from './ficha.mjs?v=7';
import {cleanFamilyTypes,typedInstances} from './family-types.mjs';
import {car} from './car.mjs';
import {cleanRoomLabels,cleanRoomOverrides} from './room-use.mjs';
/* Blackline Axo · generador de modelos (23 dic 2026). Sin dependencias ni red: un pedido entra como tipo y medidas,
   y sale una lista de piezas en metros (x a la derecha, y hacia el fondo, z hacia arriba). La misma lista se dibuja,
   se mide, se exporta a STL/OBJ y pasa a CAD2D3D BIM. Diseños propios. */
import {panels,slides,plainStyle,operationOf} from './carpinteria.mjs';
import {cleanDesign} from './design.mjs';
import {stairOpenings} from './stair-openings.mjs?v=3';
import {addExtra,cleanExtra,normal,PIECES,rail} from './pieces.mjs';import {EDITABLE,stairFacts} from './escalera-editable.mjs?v=1';import {voidRails} from './baranda-hueco.mjs?v=1';
import {WHITE,A,B,C,PALE,BLACK,GLASS,GREEN,MATS,LAYERS,layerOf,openingLayer} from './colors.mjs';export {WHITE,A,B,C,PALE,BLACK,GLASS,GREEN};import {leaf} from './leaves.mjs';import {openingReveal} from './window-reveal.mjs';import {drawn} from './kit.mjs';
const TAU=Math.PI*2,rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
export class Kit{
 constructor(){this.parts=[];this.floor=0;this.area=0}
 add(p){this.parts.push({f:this.floor,...p});return p}
 /** Caja por centro en planta y base en z. */
 box(x,y,z,w,d,h,c=WHITE,o){if(w>1e-4&&d>1e-4&&h>1e-4)this.add({t:'box',x,y,z,w,d,h,c,rot:0,...o})}
 cyl(x,y,z,r,h,c=WHITE,o){this.add({t:'cyl',x,y,z,r,h,c,...o})}
 ball(x,y,z,r,c=WHITE,o){this.add({t:'ball',x,y,z,r,c,...o})}
 /** Barra entre dos puntos. */
 bar(a,b,s,c=WHITE,o){this.add({t:'bar',a,b,s,c,...o})}
 /** Perfil en el plano xz (o yz con axis 'x') extruido en la otra dirección horizontal. */
 profile(pts,at,len,c=WHITE,o){this.add({t:'profile',pts,at,len,c,axis:'y',...o})}
 slab(x,y,z,w,d,h,c=WHITE,o){this.box(x,y,z,w,d,h,c,{k:'slab',...o})}
 /** Muro recto con vanos: along 'x' o 'y'; cada vano {at,w,sill,h,door,c}. */
 wall(x,y,z,len,t,h,along='x',openings=[],c=WHITE,o={}){
  const ok=openings.filter(v=>v.w>.05&&v.h>.05&&Math.abs(v.at)+v.w/2<=len/2+1e-6).sort((p,q)=>p.at-q.at);
  this.add({t:'wall',x,y,z,len,th:t,h,along,openings:ok,c,k:'wall',...o});
 }
}
/* ---------- Muebles y objetos: origen en el centro de la planta, frente hacia -y ---------- */
/* El número de grupo va en cada modelo: la misma obra da siempre las mismas piezas, con los mismos nombres. */export const put=(k,x,y,z,rot,fn)=>{const n=k.parts.length;fn();const g='g'+(k.gid=(k.gid||0)+1),a=rot*Math.PI/180,c=Math.cos(a),s=Math.sin(a),mv=(px,py)=>[x+px*c-py*s,y+px*s+py*c];
 for(const p of k.parts.slice(n)){p.k=p.k||'furniture';p.g=g;if(p.fr){const [u,v]=mv(p.fr[0],p.fr[1]);p.fr=[u,v,p.fr[2]+rot,...p.fr.slice(3)]}if(p.t==='bar'){for(const q of ['a','b']){const [u,v]=mv(p[q][0],p[q][1]);p[q]=[u,v,p[q][2]+z]}}else if(p.t==='mesh')p.polys=p.polys.map(q=>Object.assign(q.map(v=>[...mv(v[0],v[1]),v[2]+z]),{curve:q.curve}));else if(p.t==='profile'){const b=p.base||[0,0,0,0];p.base=[...mv(b[0],b[1]),b[2]+z,b[3]+rot]}else{[p.x,p.y]=mv(p.x,p.y);p.z+=z;if(p.t==='box'||p.t==='wall')p.rot=(p.rot||0)+rot;else if(rot&&p.axis&&p.axis!=='z'){const polys=[],q={...p,x:0,y:0};faces(q,(v,_,cv)=>polys.push(Object.assign(v.map(u=>[u[0]*c-u[1]*s+p.x,u[0]*s+u[1]*c+p.y,u[2]]),{curve:cv})));for(const w of Object.keys(p))if(!['f','k','c','g','own','fr'].includes(w))delete p[w];p.t='mesh';p.polys=polys}}}};
export const FURN={
 chair(k,{w=.46,d=.48,seat=.45,back=.85,c=A}={}){for(const [u,v] of [[-1,-1],[1,-1],[-1,1],[1,1]])k.box(u*(w/2-.03),v*(d/2-.03),0,.04,.04,v>0?back:seat-.04,WHITE);k.box(0,0,seat-.04,w,d,.05,c);k.box(0,d/2-.03,back-.3,w-.08,.03,.26,c)},
 table(k,{w=1.8,d=.9,h=.75,c=WHITE}={}){k.box(0,0,h-.05,w,d,.05,c);for(const u of [-1,1])for(const v of [-1,1])k.box(u*(w/2-.07),v*(d/2-.07),0,.06,.06,h-.05,WHITE)},
 dining(k,{seats=6,c=A,loose=false,w:lw=1.8,d:ld=.9}={}){if(loose)return FURN.table(k,{w:lw,d:ld});const n=Math.max(1,Math.round(seats/2)),w=n*.65+.25;FURN.table(k,{w,d:.9});for(let i=0;i<n;i++)for(const v of [-1,1])put(k,(i-(n-1)/2)*.65,v*.62,0,v>0?0:180,()=>FURN.chair(k,{c}))},
 sofa(k,{seats=3,c=A}={}){const w=seats*.7+.4;k.box(0,0,.08,w,.9,.3,c);k.box(0,.36,.38,w,.18,.42,c);for(const u of [-1,1])k.box(u*(w/2-.1),-.06,.38,.2,.78,.22,c);for(let i=0;i<seats;i++)k.box((i-(seats-1)/2)*.7,-.08,.38,.68,.72,.14,WHITE);for(const u of [-1,1])for(const v of [-1,1])k.box(u*(w/2-.1),v*.36,0,.05,.05,.08,BLACK)},
 armchair(k,{c=B}={}){k.box(0,0,.12,.8,.8,.26,c);k.box(0,.32,.38,.8,.16,.44,c);for(const u of [-1,1])k.box(u*.33,-.06,.38,.14,.68,.2,c);k.box(0,-.07,.38,.5,.64,.1,WHITE)},
 rug(k,{w=3,d=2,c=B}={}){k.box(0,0,0,w,d,.02,c);k.box(0,0,.02,w-.3,d-.3,.005,WHITE);k.box(0,0,.025,w-.44,d-.44,.005,c)},
 lamp(k,{h=1.7,c=C}={}){k.cyl(0,0,0,.16,.03,BLACK);k.cyl(0,0,.03,.015,h-.3,BLACK);k.cyl(0,0,h-.32,.2,.3,c,{r2:.12})},
 plant(k,{h=1.2}={}){k.cyl(0,0,0,.17,.32,WHITE,{r2:.22});for(let i=0;i<7;i++){const a=i*TAU/7,r=.14+.1*(i%2);k.ball(Math.cos(a)*r,Math.sin(a)*r,.32+h*(.35+.09*(i%4)),.17,GREEN)}},
 bed(k,{w=1.6,c=B,d,pair}={}){
  if(d){
   k.box(0,0,.05,w,d,.25,WHITE);k.box(0,-.02,.3,w-.04,d-.12,.2,WHITE);
   k.box(0,-d*.16,.32,w-.02,d*.65,.22,c);k.box(0,d/2-.04,.05,w,.08,.95,c);
   for(const u of w>1.2?[-1,1]:[0])k.box(u*w/4,d/2-.35,.5,w>1.2?w/2-.12:w-.2,.42,.12,WHITE);
   if(pair)for(const u of [-1,1]){
    k.box(u*(w/2+.28),d/2-.22,0,.42,.4,.45,WHITE);
    k.cyl(u*(w/2+.28),d/2-.22,.45,.09,.24,C,{r2:.06});
   }
   return;
  }
  k.box(0,0,.05,w+.1,2.1,.25,WHITE);k.box(0,-.02,.3,w,2,.2,WHITE);k.box(0,-.37,.32,w+.04,1.34,.22,c);k.box(0,1.03,.05,w+.16,.08,.95,c);for(const u of w>1.2?[-1,1]:[0])k.box(u*w/4,.72,.5,w>1.2?w/2-.12:w-.2,.42,.12,WHITE);if(w>1.2)for(const u of [-1,1]){k.box(u*(w/2+.32),.82,0,.42,.4,.45,WHITE);k.cyl(u*(w/2+.32),.82,.45,.09,.24,C,{r2:.06})}},
 shelf(k,{w=1.8,h=2,d=.34,cols=3,rows=5,c=A,seed=3}={}){const r=rng(seed);k.box(0,d/2-.02,.01,w-.02,.02,h-.05,c);for(let i=0;i<=cols;i++)k.box((i/cols-.5)*(w-.03),0,0,.03,d,h,WHITE);for(let j=0;j<=rows;j++)k.box(0,0,j/rows*(h-.03),w,d,.03,WHITE);
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const cw=w/cols-.06,x0=(i/cols-.5)*w+.045,z=j/rows*(h-.03)+.03,m=h/rows-.07;if(r()<.22)continue;let x=0;const full=cw*(.45+.5*r());while(x<full-.03){const t=.03+r()*.03;k.box(x0+x+t/2,-.03,z,t*.94,d*.6,m*(.62+.33*r()),[A,B,C,WHITE,WHITE][Math.floor(r()*5)]);x+=t}}},
 kitchen(k,{w=3,d=.63,c=A,sink,hob,hobType='ceramic',upper=true}={}){/* Preserve the source sink/hob offsets, including explicit 'none'. */const n=Math.max(1,Math.round(w/.6)),sx=sink==null?-w*.22:sink,hx=hob==null?w*.24:hob,hasS=sink!=='none',hasH=hob!=='none',S=hasS?sinkOpening(w,d,sx):null;const W=upper?w+.02:w;k.box(0,.02,0,w,d-.07,.1,BLACK);for(let i=0;i<n;i++){const x=((i+.5)/n-.5)*w,a=x-(w/n-.015)/2,b=x+(w/n-.015)/2,y0=-(d-.03)/2,y1=(d-.03)/2;if(S&&a<S.x1&&b>S.x0){sinkDeck(k,a,b,y0,y1,.1,.76,c,S,.74)}else k.box(x,0,.1,b-a,d-.03,.76,c)}sinkDeck(k,-W/2,W/2,-d/2,d/2,.86,.04,WHITE,S);if(S)recessedKitchenSink(k,S,d);else if(hasS){k.box(sx,-.02,.88,Math.min(.7,w-.06),.4,.025,BLACK);k.cyl(sx,.2,.9,.015,.28,BLACK)}if(hasH)kitchenHob(k,{x:hx,w,d,type:hobType});if(upper&&(sink==null&&hob==null||w>=1.2))for(let i=0;i<n;i++)if(!hasH||Math.abs(((i+.5)/n-.5)*w-hx)>Math.max(.3,w/n/2))k.box(((i+.5)/n-.5)*w,.13,1.5,w/n-.015,.34,.7,WHITE);if(upper&&hasH){k.box(hx,.1,1.62,.6,.4,.1,C);k.box(hx,.18,1.72,.22,.22,.5,C)}},
 island(k,{w=2,c=B}={}){k.box(0,0,0,w-.3,.7,.86,c);k.box(0,-.08,.86,w,.95,.05,WHITE);const n=Math.max(1,Math.floor(w/.62));for(let i=0;i<n;i++){const x=(i-(n-1)/2)*.6;k.cyl(x,-.72,0,.17,.02,BLACK);k.cyl(x,-.72,.02,.02,.6,BLACK);k.cyl(x,-.72,.62,.17,.06,A)}},
 washer(k,{c=WHITE}={}){k.box(0,0,.02,.6,.58,.83,c);k.box(0,0,.85,.62,.6,.03,c);k.box(0,-.295,.7,.56,.012,.1,c);k.box(.17,-.305,.73,.12,.01,.04,BLACK);for(let i=0;i<6;i++){const a=i*Math.PI/6;k.box(0,-.3-i*.0006,.39-.2*Math.cos(a)-.02,Math.max(.06,.4*Math.sin(a)+.06),.014,.04,BLACK);k.box(0,-.3-i*.0006,.39+.2*Math.cos(a)-.02,Math.max(.06,.4*Math.sin(a)+.06),.014,.04,BLACK)}k.box(0,-.302,.24,.32,.012,.3,BLACK)},
 fridge(k,{c=WHITE}={}){k.box(0,0,.02,.7,.68,1.85,c);k.box(0,-.345,1.18,.66,.01,.66,c);k.box(-.27,-.37,.9,.02,.03,.24,BLACK);k.box(-.27,-.37,1.22,.02,.03,.24,BLACK)},
 basin(k,{w=.9,c=A,bowls=1}={}){k.box(0,0,.3,w,.46,.5,c);k.box(0,0,.8,w+.04,.5,.05,WHITE);
  // The recessed bowl is separate from the ceramic rim; every actual bowl has its own drain and bent spout.
  for(const x of bowls===2&&w>=.95?[-w*.25,w*.25]:[0]){
   k.cyl(x,-.025,.85,.205,.016,WHITE);k.cyl(x,-.025,.867,.158,.009,PALE);k.cyl(x,-.025,.876,.015,.008,BLACK);
   k.cyl(x,.18,.85,.018,.13,BLACK);k.bar([x,.18,.98],[x,.04,.98],.024,BLACK);k.cyl(x,.04,.951,.013,.029,BLACK)}
  k.box(0,.22,1.15,w,.03,.85,GLASS)},
 bidet(k,o={}){bidetVisual(k,o)},
 wc(k,{w,d,wcType}={}){
  if(wcType==='wallhung'){
   // Concealed cistern representation only; the lid is a closed white cap.
   w=w||.38;d=d||.55;const x=w*.5,ry=d*.40,cy=-d*.10;
   k.box(0,d*.39,.20,w*.82,d*.22,.20,WHITE);
   k.cyl(0,cy,.25,x*.85,.10,WHITE,{r2:ry*.92});
   k.cyl(0,cy,.35,x,.06,WHITE,{r2:ry});
   k.cyl(0,cy,.411,x*.96,.016,PALE,{r2:ry*.96});k.cyl(0,cy,.427,x*.94,.024,WHITE,{r2:ry*.94});
   k.box(0,d*.497,.95,w*.40,.006,.10,BLACK);return;
  }
  floorToilet(k,{w,d});
 },
 tub(k,{w=1.7,d=.78}={}){
  const rim=Math.min(.075,d*.13),h=.52;
  // White ceramic shell, recessed bowl (not a seat/cushion) with drain and deck-mounted faucet.
  k.box(0,0,0,w,d,.10,WHITE);k.box(0,(d-rim)/2,.10,w,rim,h-.10,WHITE);k.box(0,-(d-rim)/2,.10,w,rim,h-.10,WHITE);
  for(const u of [-1,1])k.box(u*(w-rim)/2,0,.10,rim,d-2*rim,h-.10,WHITE);
  k.box(0,0,.10,w-2*rim,d-2*rim,.075,PALE);k.cyl(0,0,.176,.027,.01,BLACK);
  const x=w/2-rim*.5,reach=Math.min(.19,w*.15);k.cyl(x,0,h,.018,.14,BLACK);k.bar([x,0,h+.14],[x-reach,0,h+.14],.024,BLACK);k.cyl(x-reach,0,h+.112,.014,.028,BLACK);
  for(const u of [-1,1])k.cyl(x,u*Math.min(d*.25,.13),h,.02,.027,BLACK)},
 shower(k,{w=.95,d=.95}={}){
  k.box(0,0,0,w,d,.08,WHITE);k.box(0,-d/2+.012,.08,w,.024,1.9,GLASS,{see:1});
  k.cyl(0,0,.081,.042,.008,BLACK);const x=w*.32,y=d/2-.055;k.cyl(x,y,.9,.015,1.15,BLACK);
  k.bar([x,y,2.04],[x,y-.22,2.04],.025,BLACK);k.cyl(x,y-.22,2.02,.10,.028,BLACK);k.box(x,y,.98,.07,.03,.07,BLACK)},

 desk(k,{w=1.6,c=A}={}){k.box(0,0,.7,w,.75,.04,WHITE);for(const u of [-1,1])for(const v of [-1,1])k.bar([u*(w/2-.12),v*.26,.7],[u*(w/2-.03),v*.34,0],.04,BLACK);k.box(w/2-.28,.04,.12,.4,.55,.56,c);k.box(-.1,.18,.74,.26,.18,.015,BLACK);k.box(-.1,.2,.86,.72,.03,.42,BLACK);k.box(-.1,.182,.89,.67,.006,.36,GLASS)},
 wardrobe(k,{w=2,c=WHITE}={}){const n=Math.max(2,Math.round(w/.5));k.box(0,.02,0,w,.56,2.3,WHITE);for(let i=0;i<n;i++){k.box(((i+.5)/n-.5)*w,-.27,.05,w/n-.02,.02,2.2,i%2?c:A);k.box(((i+(i%2?.12:.88))/n-.5)*w,-.29,1,.02,.02,.24,BLACK)}},
 tv(k,{w=1.8}={}){k.box(0,0,.12,w+.4,.42,.36,A);k.box(0,.06,.62,w,.05,w*.56,BLACK);k.box(0,.03,.65,w-.06,.012,w*.56-.06,GLASS)},
 coffee(k,{w=1.1,c=WHITE}={}){k.cyl(0,0,.34,w/2,.04,c);k.cyl(0,0,0,w*.18,.34,C)},
 tree(k,{h=5,c=GREEN}={}){k.cyl(0,0,0,h*.028,h*.45,BLACK);k.ball(0,0,h*.68,h*.27,c);k.ball(h*.14,-h*.08,h*.55,h*.17,c)},
 person(k,{c=C}={}){k.cyl(0,0,0,.13,1.05,c,{r2:.2});k.cyl(0,0,1.05,.2,.4,c,{r2:.1});k.ball(0,0,1.6,.13,WHITE)},
 car,
};
/* Muebles nórdicos (31 dic 2026): reemplazan a los anteriores en el modelo, los cortes, las vistas y las láminas. */
keepWallHung(FURN.wc);Object.assign(FURN,NORDIC);
/* ---------- Muebles detallados: el simple da la medida y el lugar; el detallado, la forma. Se prende y se apaga ---------- */
export const RICH={on:false};
const fitted=(name,o)=>{const w=o.w||0,s=o.seats||0;return {bed:()=>(o.w||1.6)<1.25?'cama-simple':(o.w||1.6)>=1.9?'cama-king':'cama-doble',sofa:()=>(o.seats||3)<=2?'sofa-dos':'sofa-tres',armchair:()=>'sillon-madera',chair:()=>'silla',table:()=>o.piano?(o.piano==='cola'?'piano-cola':'piano'):'mesa',dining:()=>o.loose?'mesa':s>6?'mesa-ocho':(s||6)>4?'mesa-seis':'mesa-puesta',coffee:()=>w&&w<=.6?'mesa-auxiliar':'mesa-ratona',desk:()=>'escritorio',wardrobe:()=>o.open?'vestidor':'placard',shelf:()=>w&&w<1.1?'':'biblioteca',tv:()=>'mueble-tv',fridge:()=>'heladera',basin:()=>o.bowls===2&&w>=.95?'vanitory-doble':'vanitory',washer:()=>'lavarropas',wc:()=>'inodoro',bidet:()=>'bide',tub:()=>'banera',shower:()=>'ducha',island:()=>'isla-cocina',plant:()=>'planta-interior',lamp:()=>'lampara-arco',kitchen:()=>o.sink!=null||o.hob!=null?'':(o.w||3)<2.4?'cocina-compacta':'cocina-lineal'}[name]?.()};
/** Los bloques que hacen falta para vestir cualquier casa. */
export const RICH_KIT=['cama-simple','cama-doble','sofa-dos','sofa-tres','sillon-madera','silla','mesa','mesa-puesta','mesa-seis','mesa-ocho','mesa-ratona','escritorio','placard','biblioteca','mueble-tv','heladera','vanitory','inodoro','bide','banera','ducha','isla-cocina','planta-interior','lampara-arco','piano','piano-cola','cama-king','mesa-auxiliar','vestidor','vanitory-doble','lavarropas','cocina-compacta','cocina-lineal','cocina-modulo','mesa-luz'].map(id=>'casa-'+id);
const span=P=>{const lo=[1/0,1/0,1/0],hi=[-1/0,-1/0,-1/0];for(const q of P)for(const t of q.polys)for(const v of t)for(let i=0;i<3;i++){if(v[i]<lo[i])lo[i]=v[i];if(v[i]>hi[i])hi[i]=v[i]}return {lo,hi}};
const lay=(k,id,x0,x1,y0,y1,tall)=>{const raw=drawn(id[0]==='@'?id.slice(1):'casa-'+id),P=id==='inodoro'?closedToiletAsset(raw):raw;if(!P?.length)return false;const {lo,hi}=span(P),a=(x1-x0)/(hi[0]-lo[0]),b=(y1-y0)/(hi[1]-lo[1]),h=tall?tall/(hi[2]-lo[2]):1;for(const q of P)k.add({t:'mesh',polys:q.polys.map(t=>t.map(v=>[x0+(v[0]-lo[0])*a,y0+(v[1]-lo[1])*b,(v[2]-lo[2])*h])),c:q.c,k:'furniture',rich:1,...(q.cv?{cv:1}:{})});return true};
/* El modelo elegido para un mueble (kit) va a su medida real: centrado en el mueble simple y apoyado en su fondo (+y), salvo lo que va suelto en el ambiente. */
const LOOSE=/^(table|dining|coffee|island|chair|plant|lamp|rug|armchair)$/;
/* Los bloques de la casa miran como los muebles de Axo (respaldo hacia +y). Los demás de la biblioteca pueden venir al revés: en los que
   tienen un respaldo claro (camas, sofás, sillas, inodoros) se mira dónde está lo alto y, si queda adelante, se da vuelta. */
const quarter=(v,q)=>{let [x,y,z]=v;for(let i=0;i<q;i++)[x,y]=[-y,x];return [x,y,z]},FACE=new Map();
const backOf=(id,name,P)=>{if(id.startsWith('casa-')||!/^(bed|sofa|armchair|chair|wc|bidet)$/.test(name))return 0;if(FACE.has(id))return FACE.get(id);const s=span(P),h=s.hi[2]-s.lo[2],m=(s.lo[1]+s.hi[1])/2,D=s.hi[1]-s.lo[1]||1;let a=0,n=0;for(const p of P)for(const t of p.polys)for(const v of t)if(v[2]-s.lo[2]>h*.75){a+=v[1];n++}const f=n&&(a/n-m)/D<-.2?2:0;FACE.set(id,f);return f};
// Ajustar las piezas locales al rectángulo del bloque antes de girarlas.
function footprint(draw,name){
 if(!['sofa','armchair','desk','wardrobe','basin'].includes(name))return draw;
 return (k,o)=>{
  if(!o.d||!o.w)return draw(k,o);
  const W={sofa:(o.seats||3)*.7+.4,armchair:.8,desk:o.w,wardrobe:o.w,basin:o.w+.04}[name];
  const D={sofa:.9,armchair:.8,desk:.75,wardrobe:.6,basin:.5}[name];
  const u=o.w/W,v=o.d/D,pt=([x,y,z])=>[x*u,y*v,z];
  draw({
   box:(x,y,z,w,d,...rest)=>k.box(x*u,y*v,z,w*u,d*v,...rest),
   bar:(a,b,...rest)=>k.bar(pt(a),pt(b),...rest),
   cyl:(x,y,z,r,h,c,opt)=>k.cyl(x*u,y*v,z,r*Math.min(u,v),h,c,opt?.r2?{...opt,r2:opt.r2*Math.min(u,v)}:opt)
  },o);
 };
}
for(const name of Object.keys(FURN)){const plain=footprint(FURN[name],name);FURN[name]=(k,o={})=>{const own=o.kit&&drawn(o.kit)?.length?o.kit:null;if(!own&&(name==='wc'&&o.wcType||name==='kitchen'&&(o.hobType!=null||o.sink!=null||o.hob!=null||o.upper===false)))return plain(k,o);const id=!own&&!MODERN.has(name)&&RICH.on&&fitted(name,o);if(!own&&(!id||!drawn('casa-'+id)?.length))return plain(k,o);
  const q=new Kit(),was=RICH.on;RICH.on=false;try{plain(q,o)}finally{RICH.on=was}const lo=[1/0,1/0],hi=[-1/0,-1/0];for(const p of solids(q.parts))faces(p,v=>{for(const w of v)for(let i=0;i<2;i++){if(w[i]<lo[i])lo[i]=w[i];if(w[i]>hi[i])hi[i]=w[i]}});
  if(own){let P=drawn(own);const q=((backOf(own,name,P)+(o.kt|0))%4+4)%4;if(q)P=P.map(p=>({...p,polys:p.polys.map(t=>t.map(v=>quarter(v,q)))}));const s=span(P),W=s.hi[0]-s.lo[0],D=s.hi[1]-s.lo[1],cx=(lo[0]+hi[0])/2,y1=LOOSE.test(name)?(lo[1]+hi[1])/2+D/2:hi[1];for(const p of P)k.add({t:'mesh',polys:p.polys.map(t=>t.map(v=>[cx-W/2+v[0]-s.lo[0],y1-D+v[1]-s.lo[1],v[2]-s.lo[2]])),c:p.c,k:'furniture',rich:1,...(p.cv?{cv:1}:{})});if(name==='bed'&&hi[0]-lo[0]>(o.w||1.6)+.6&&W>1.2)for(const v of [-1,1])lay(k,'mesa-luz',cx+v*(W/2+.27)-.21,cx+v*(W/2+.27)+.21,y1-.46,y1-.04);return}
  if(name==='bed'&&(!o.d||o.pair)){const w=(o.w||1.6)/2+(o.d?0:.08);if(hi[0]>w+.3)for(const s of [-1,1])lay(k,'mesa-luz',s*(w+.25)-.21,s*(w+.25)+.21,hi[1]-.46,hi[1]-.04);lo[0]=-w;hi[0]=w}
  if(name==='kitchen'&&(o.w||3)>3.6){const n=Math.max(1,Math.round((hi[0]-lo[0]-3)/.6)),u=(hi[0]-lo[0]-3)/n;lay(k,id,lo[0],lo[0]+3,lo[1],hi[1]);for(let i=0;i<n;i++)lay(k,'cocina-modulo',lo[0]+3+i*u,lo[0]+3+(i+1)*u,lo[1],hi[1]);return}
  if(!lay(k,id,lo[0],hi[0],lo[1],hi[1],name==='plant'||name==='lamp'?(o.h||(name==='lamp'?1.7:1.2)):0))plain(k,o)}}
const F=(k,name,x,y,rot=0,o={},z=0)=>{const n=k.parts.length;put(k,x,y,z,rot,()=>FURN[name](k,o));for(const p of k.parts.slice(n)){p.n=name;p.fr=[x,y,rot,0,name,o]}if(/^(tree|person|car)$/.test(name))for(const p of k.parts.slice(n))p.lay='site'};
/* ---------- Piezas de edificio ---------- */
// Fachada: antepecho, vidrio retirado y parantes por módulo. Devuelve nada; todo son cajas.
function facade(k,x,y,z,len,h,dir,{bay=3,ink=A,fill=.62,sill=.28,solid=()=>false,balcony=()=>false,rot=0,cx=0,cy=0}={}){
 // dir: 0 frente (-y), 1 derecha (+x), 2 fondo (+y), 3 izquierda (-x). (x,y) es el centro de la cara, hacia afuera.
 const n=Math.max(1,Math.round(len/bay)),bw=len/n,out=[[0,-1],[1,0],[0,1],[-1,0]][dir],ax=dir%2?[0,1]:[1,0],a=rot*Math.PI/180,co=Math.cos(a),si=Math.sin(a);
 const box=(u,off,zz,w,d,hh,c,o)=>{const px=x+ax[0]*u+out[0]*off,py=y+ax[1]*u+out[1]*off,rx=px-cx,ry=py-cy;k.box(cx+rx*co-ry*si,cy+rx*si+ry*co,zz,dir%2?d:w,dir%2?w:d,hh,c,{rot,...o})};
 box(0,-.1,z,len,.2,h*sill,WHITE,{k:'wall'});box(0,-.1,z+h*.9,len,.2,h*.1,WHITE,{k:'wall'});
 for(let i=0;i<n;i++){const u=(i+.5)*bw-len/2,pier=bw*(1-fill)/2,gz=z+h*sill,gh=h*(.9-sill);
  if(solid(i,n))box(u,-.1,gz,bw,.2,gh,WHITE,{k:'wall'});
  else{for(const s of [-1,1])box(u+s*(bw/2-pier/2),-.1,gz,pier,.2,gh,WHITE,{k:'wall'});box(u,-.18,gz,bw-pier*2,.04,gh,ink,{k:'window'});box(u,-.14,gz,.05,.06,gh,WHITE,{k:'window'})}
  if(balcony(i,n)){box(u,.55,z-.02,bw*.86,1.1,.14,WHITE,{k:'slab'});box(u,1.07,z+.12,bw*.86,.05,.9,C,{k:'railing'});for(const s of [-1,1])box(u+s*bw*.415,.55,z+.12,.05,1.1,.9,C,{k:'railing'})}}
}
function volume(k,{x=0,y=0,z=0,w,d,floors,fh,bay=3,ink=A,balcony,solid,twist=0,first=0,over=.25,faces=[0,1,2,3]}){
 for(let f=0;f<floors;f++){k.floor=first+f;const zz=z+f*fh,rot=twist*f/Math.max(1,floors-1);
  k.slab(x,y,zz,w+over*2,d+over*2,.28,WHITE,{rot,area:w*d});k.area+=w*d;
  for(const s of faces){const len=s%2?d:w,px=x+(s===1?w/2:s===3?-w/2:0),py=y+(s===2?d/2:s===0?-d/2:0);facade(k,px,py,zz+.28,len,fh-.28,s,{bay,ink,rot,cx:x,cy:y,balcony:(i,n)=>balcony?.(f,s,i,n),solid:(i,n)=>solid?.(f,s,i,n)})}}
 k.floor=first+floors;const top=z+floors*fh;k.slab(x,y,top,w+over*2,d+over*2,.3,WHITE,{rot:twist,k:'roof'});return top+.3;
}
const parapet=(k,x,y,z,w,d,h=.9,c=A,rot=0)=>{const a=rot*Math.PI/180;for(const [u,v,ww,dd] of [[0,-d/2+.1,w,.2],[0,d/2-.1,w,.2],[-w/2+.1,0,.2,d-.4],[w/2-.1,0,.2,d-.4]])k.box(x+u*Math.cos(a)-v*Math.sin(a),y+u*Math.sin(a)+v*Math.cos(a),z,ww,dd,h,c,{rot})};
function trees(k,r,w,d,n,keep){let left=n*14;for(let i=0;i<n&&left-->0;){const x=(r()-.5)*(w-4),y=(r()-.5)*(d-4);if(keep(x,y))continue;F(k,'tree',x,y,0,{h:3.6+r()*2.6});i++}}

const P=(key,en,es,min,max,step,unit,def)=>({key,en,es,min,max,step,unit,def});
const S=(key,en,es,def)=>({key,en,es,bool:true,def});
/* ---------- Catálogo ---------- */
export const TYPES={
 blank:{en:'Empty site',es:'Terreno vacío',group:'building',view:[35,35],params:[P('w','Site width','Ancho del terreno',4,120,1,'m',20),P('d','Site depth','Fondo del terreno',4,120,1,'m',16)],build(k,p){k.base=[p.w,p.d]}},
 plugin:{en:'Plug-in city',es:'Ciudad enchufable',group:'building',view:[35,28],params:[P('cols','Masts across','Mástiles a lo ancho',2,4,1,'',3),P('rows','Masts deep','Mástiles al fondo',1,3,1,'',2),P('floors','Levels','Niveles',4,16,1,'',9),P('span','Distance between masts','Distancia entre mástiles',9,18,1,'m',12),P('fill','Capsules in place','Cápsulas colocadas',10,100,5,'%',65),P('cranes','Cranes','Grúas',0,4,1,'',2)],
  build(k,p,r){const {cols,rows,floors:L,span,fill,cranes}=p,lh=3.4,m=1.5,cx=i=>(i-(cols-1)/2)*span,cy=j=>(j-(rows-1)/2)*span*.92,H=L*lh,inks=[A,B,C,WHITE,A,WHITE];let units=0;
   for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){const X=cx(i),Y=cy(j),top=L-((i*3+j*5)%3);k.floor=0;k.cyl(X,Y,0,3.1,.5,WHITE,{k:'footing'});
    for(let l=0;l<top;l++){k.floor=l;const z=.5+l*lh;for(const u of [-1,1])for(const v of [-1,1])k.box(X+u*m,Y+v*m,z,.26,.26,lh,WHITE,{k:'column'});for(const u of [-1,1]){k.box(X,Y+u*m,z+lh-.2,m*2,.2,.2,WHITE,{k:'beam'});k.box(X+u*m,Y,z+lh-.2,.2,m*2,.2,WHITE,{k:'beam'});const s=(l%2?1:-1);k.bar([X-m*s,Y+u*m,z],[X+m*s,Y+u*m,z+lh-.2],.12,WHITE,{k:'member'});k.bar([X+u*m,Y-m*s,z],[X+u*m,Y+m*s,z+lh-.2],.12,WHITE,{k:'member'})}
     k.box(X,Y,z,1.5,1.5,lh,l%4===3?C:PALE,{k:'wall'});
     if(l<1)continue;for(let s=0;s<4;s++){if(r()*100>fill)continue;const ink=inks[Math.floor(r()*6)],out=[[0,-1],[1,0],[0,1],[-1,0]][s],D=2.7+r()*1.3,W=3.5,off=m+.2+D/2,x=X+out[0]*off,y=Y+out[1]*off,sx=s%2;k.box(x,y,z+.25,sx?D:W,sx?W:D,2.75,ink,{k:'wall'});units++;k.area+=D*W;
      const e=off+D/2,wx=X+out[0]*e,wy=Y+out[1]*e,gl=ink===WHITE?B:WHITE;if(r()<.5){k.cyl(wx,wy,z+1.65,.82,.14,gl,{axis:sx?'x':'y',mid:1,k:'window'});k.cyl(wx+out[0]*.06,wy+out[1]*.06,z+1.65,.58,.14,BLACK,{axis:sx?'x':'y',mid:1,k:'window'})}else{k.box(wx,wy,z+.95,sx?.14:2.6,sx?2.6:.14,1.4,gl,{k:'window'});k.box(wx+out[0]*.04,wy+out[1]*.04,z+1.1,sx?.14:2.3,sx?2.3:.14,1.1,GLASS,{k:'window'});k.box(wx+out[0]*.07,wy+out[1]*.07,z+1.1,sx?.14:.08,sx?.08:.14,1.1,gl,{k:'window'})}
      k.box(X+out[0]*(m+.1),Y+out[1]*(m+.1),z+.9,sx?.4:1.3,sx?1.3:.4,1.4,BLACK)}}
    k.floor=top;const zt=.5+top*lh,q=(i+j*cols);
    if(q%3!==1||cranes<=0){k.slab(X,Y,zt,m*2+1.2,m*2+1.2,.25,WHITE);k.area+=9;if(q%2)k.ball(X,Y,zt+.25,1.9,A,{half:1,k:'roof'});else{k.cyl(X,Y,zt+.25,1.15,1.9,B);k.cyl(X,Y,zt+2.15,1.15,.7,B,{r2:.1})}}}
   // Tubos de paso y vigas diagonales entre mástiles: la malla que sostiene todo.
   for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)for(const [di,dj] of [[1,0],[0,1]]){if(i+di>=cols||j+dj>=rows)continue;const X0=cx(i),Y0=cy(j),X1=cx(i+di),Y1=cy(j+dj),len=(di?X1-X0:Y1-Y0)-m*2,mx=(X0+X1)/2,my=(Y0+Y1)/2;
    for(let l=2+((i+j)%2);l<L-3;l+=4){k.floor=l;const z=.5+l*lh;k.cyl(mx,my,z+1.4,1.05,len,(l+i)%3?WHITE:C,{axis:di?'x':'y',mid:1,k:'slab'});k.area+=len*1.8;const n=Math.max(2,Math.round(len/2));for(let q=0;q<n;q++){const u=((q+.5)/n-.5)*len;k.cyl(mx+(di?u:0),my+(dj?u:0),z+1.4,1.12,.16,BLACK,{axis:di?'x':'y',mid:1})}}
    for(let l=0;l<L-4;l+=4){k.floor=l;const z=.5+l*lh,up=(l/4+i+j)%2,e=.35;for(const v of [-1,1]){const a=[X0+(di?m:v*m),Y0+(dj?m:v*m),z+(up?4*lh:0)],b=[X1-(di?m:-v*m),Y1-(dj?m:-v*m),z+(up?0:4*lh)];k.bar(a,b,e,A,{k:'member'})}}}
   const spots=[];for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)spots.push([i,j]);const order=spots.map((s,q)=>[(q*7+1)%spots.length,s]).sort((a,b)=>a[0]-b[0]).map(v=>v[1]);
   for(let q=0;q<Math.min(cranes,spots.length);q++){const [i,j]=order[q],X=cx(i),Y=cy(j),top=L-((i*3+j*5)%3),z=.5+top*lh;k.floor=top+1;const ch=7,rot=q*137%360,a=rot*Math.PI/180,jib=span*.95,back=span*.35,dx=Math.cos(a),dy=Math.sin(a),g=.55;for(let l=0;l<4;l++){const zz=z+l*ch/4;for(const u of [-1,1])for(const v of [-1,1])k.box(X+u*g,Y+v*g,zz,.12,.12,ch/4,C);for(const u of [-1,1]){k.bar([X-g,Y+u*g,zz],[X+g,Y+u*g,zz+ch/4],.07,C);k.bar([X+u*g,Y+g,zz],[X+u*g,Y-g,zz+ch/4],.07,C)}}
    const t=z+ch,at=(u,h=0)=>[X+dx*u,Y+dy*u,t+h];k.box(X,Y,t,1.5,1.5,1.3,A,{rot});k.bar(at(-back,1.4),at(jib,1.4),.3,C);k.bar(at(0,1.4),at(0,3.8),.2,C);k.bar(at(0,3.7),at(jib*.8,1.5),.07,BLACK);k.bar(at(0,3.7),at(-back,1.5),.07,BLACK);k.box(X-dx*back,Y-dy*back,t+.4,1.2,1.2,1.1,BLACK,{rot});
    const hx=X+dx*jib*.78,hy=Y+dy*jib*.78,hz=t-2.6;k.bar([hx,hy,hz+2.6],[hx,hy,t+1.3],.06,BLACK);k.box(hx,hy,hz,3.2,2.6,2.6,q%2?A:B,{rot});k.box(hx,hy,hz+.7,3.3,1.6,1.1,GLASS,{rot})}
   k.floor=0;for(let q=0;q<3;q++){const x=cx(0)-span*.62+q*span*.75,y=cy(0)-span*.78;k.ball(x,y,.0,2.2-.35*q,[WHITE,A,WHITE][q],{half:1});k.area+=9}
   k.units=units;k.base=[span*(cols-1)+span*2.1,span*(rows-1)*.92+span*2.1]}},
 tower:{en:'Tower',es:'Torre',group:'building',view:[35,24],params:[P('floors','Floors','Pisos',3,40,1,'',16),P('w','Width','Ancho',10,40,1,'m',20),P('d','Depth','Fondo',10,40,1,'m',16),P('fh','Floor height','Altura de piso',2.6,4.5,.1,'m',3.1),P('twist','Twist','Giro',0,90,5,'°',0),S('balcony','Balconies','Balcones',true),S('pilotis','Open ground floor','Planta baja libre',true)],
  build(k,p,r){const {floors,w,d,fh,twist}=p;let z=0,n=floors;if(p.pilotis){const h=4.2;k.slab(0,0,0,w*1.15,d*1.15,.2,A);const nx=Math.max(2,Math.round(w/6)),ny=Math.max(2,Math.round(d/6));for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++)if(!i||!j||i===nx||j===ny)k.cyl((i/nx-.5)*(w-1.4),(j/ny-.5)*(d-1.4),.2,.32,h-.2,A,{k:'column'});k.box(0,0,.2,w*.42,d*.42,h-.2,GLASS,{k:'wall'});k.area+=w*d*.18;z=h;n=Math.max(1,floors-1)}
   const top=volume(k,{z,w,d,floors:n,fh,twist,first:p.pilotis?1:0,bay:3.2,ink:A,balcony:p.balcony?(f,s,i,c)=>f>0&&((f+i+s)%3===0)&&i>0&&i<c-1:null});k.floor=floors+1;parapet(k,0,0,top,w,d,1,A,twist);k.box(0,0,top,w*.34,d*.34,2.6,B,{rot:twist});k.box(0,0,top+2.6,w*.36,d*.36,.2,WHITE,{rot:twist});k.cyl(w*.1,0,top+2.8,.06,4,BLACK);k.base=[w*2.1,d*2.3];k.floor=0;trees(k,r,k.base[0],k.base[1],7,(x,y)=>Math.abs(x)<w*.62&&Math.abs(y)<d*.66)}},
 block:{en:'Courtyard block',es:'Manzana con patio',group:'building',view:[35,34],params:[P('floors','Floors','Pisos',2,12,1,'',5),P('w','Width','Ancho',24,70,1,'m',42),P('d','Depth','Fondo',24,70,1,'m',36),P('wing','Wing depth','Crujía',7,14,.5,'m',10),P('fh','Floor height','Altura de piso',2.6,4,.1,'m',3),S('balcony','Balconies','Balcones',true)],
  build(k,p,r){const {floors,w,d,fh}=p,wing=Math.min(p.wing,w/2-5,d/2-5),bal=p.balcony?(f,s,i,n)=>f>0&&(i+f)%2===0&&i>0&&i<n-1:null,step=Math.max(1,floors-1);k.slab(0,0,0,w-wing*2,d-wing*2,.12,A,{k:'slab'});
   const tops=[[0,-(d-wing)/2,w,wing,step,[0,1,2,3],A],[0,(d-wing)/2,w,wing,floors+1,[0,1,2,3],A],[-(w-wing)/2,0,wing,d-wing*2,floors,[1,3],B],[(w-wing)/2,0,wing,d-wing*2,floors,[1,3],B]];
   for(const [x,y,ww,dd,n,faces,ink] of tops){const t=volume(k,{x,y,w:ww,d:dd,floors:n,fh,faces,ink,balcony:faces.length===4?bal:null,over:0,bay:3});k.floor=n+1;parapet(k,x,y,t,ww,dd,.8,ink);for(let q=0;q<2;q++)k.box(x+(ww>dd?(q-.5)*ww*.4:0),y+(ww>dd?0:(q-.5)*dd*.4),t,2.6,2.6,2.2,WHITE)}
   k.floor=0;const cw=w-wing*2-3,cd=d-wing*2-3;for(let i=0;i<5;i++)F(k,'tree',(r()-.5)*cw*.8,(r()-.5)*cd*.8,0,{h:4+r()*2});k.cyl(0,0,.12,Math.min(cw,cd)*.16,.35,WHITE);k.cyl(0,0,.47,Math.min(cw,cd)*.14,.02,GLASS);k.base=[w*1.45,d*1.5]}},
 terraces:{en:'Stepped terraces',es:'Terrazas escalonadas',group:'building',view:[35,28],params:[P('floors','Floors','Pisos',3,14,1,'',7),P('w','Length','Largo',18,70,1,'m',36),P('step','Terrace depth','Fondo de terraza',1.5,5,.5,'m',3),P('fh','Floor height','Altura de piso',2.6,4,.1,'m',3)],
  build(k,p,r){const {floors,w,step,fh}=p,D=9+floors*step;for(let f=0;f<floors;f++){k.floor=f;const d=D-f*step,y=(D-d)/2,z=f*fh;k.slab(0,y,z,w,d,.3,WHITE);k.area+=w*(d-step);const n=Math.round(w/5.5);
    facade(k,0,y-d/2+step,z+.3,w-.6,fh-.3,0,{bay:2.75,ink:A,fill:.8,sill:.02});for(let i=0;i<=n;i++)k.box((i/n-.5)*(w-.3),y,z+.3,.3,d,fh-.3,WHITE,{k:'wall'});k.box(0,D/2-.15,z+.3,w,.3,fh-.3,WHITE,{k:'wall'});
    for(let i=0;i<n;i++){const x=((i+.5)/n-.5)*(w-.3);k.box(x,y-d/2+.35,z+.3,w/n-.6,.6,.7,C,{k:'railing'});for(let q=0;q<4;q++)k.ball(x+(q-1.5)*(w/n)*.2,y-d/2+.35,z+1.1,.36,GREEN)}}
   k.floor=floors;k.slab(0,(D-(D-floors*step))/2+step/2,floors*fh,w,D-floors*step+step,.3,WHITE,{k:'roof'});k.box(w*.3,D/2-3,floors*fh+.3,4,4,2.4,B);k.floor=0;k.base=[w*1.4,D*1.9];trees(k,r,k.base[0],k.base[1],6,(x,y)=>Math.abs(x)<w*.56&&Math.abs(y)<D*.6)}},
 factory:{en:'Sawtooth hall',es:'Nave con dientes de sierra',group:'building',view:[-35,30],params:[P('bays','Bays','Módulos',2,8,1,'',5),P('span','Bay width','Ancho de módulo',4,10,.5,'m',6),P('d','Depth','Fondo',12,50,1,'m',24),P('h','Clear height','Altura libre',4,12,.5,'m',6)],
  build(k,p,r){const {bays:n,span:s,d,h}=p,w=n*s;k.slab(0,0,0,w,d,.2,PALE);k.area+=w*d;const op=[...Array(n)].map((_,i)=>({at:(i-(n-1)/2)*s,w:s*.72,sill:i===1?0:1.1,h:i===1?h*.7:h*.45,door:i===1}));k.wall(0,-d/2+.12,.2,w,.24,h,'x',op);k.wall(0,d/2-.12,.2,w,.24,h,'x',op.map(o=>({...o,sill:1.1,h:h*.45,door:false})));for(const u of [-1,1])k.wall(u*(w/2-.12),0,.2,d-.48,.24,h,'y',[...Array(Math.round(d/5))].map((_,i,a)=>({at:(i-(a.length-1)/2)*5,w:3.4,sill:1.1,h:h*.45})));
   k.floor=1;for(let i=0;i<n;i++){const x=(i-(n-1)/2)*s;k.profile([[x-s/2,h+.2],[x+s/2,h+.2],[x+s/2,h+.4],[x-s/2+.1,h+.2+s*.52],[x-s/2,h+.2+s*.52]],-d/2,d,i%2?A:A,{k:'roof'});const m=Math.round(d/3);for(let q=0;q<m;q++)k.box(x-s/2-.02,((q+.5)/m-.5)*d,h+.55,.1,d/m-.35,s*.36,GLASS,{k:'window'})}
   k.floor=0;k.cyl(w/2+2.6,d*.25,0,1.1,h*2.3,C,{r2:.8});k.cyl(w/2+2.6,d*.25,h*2.3,.95,.4,WHITE);for(let q=0;q<2;q++){k.cyl(w/2+3,-d*.12-q*4.2,.4,1.6,h*.95,WHITE);k.cyl(w/2+3,-d*.12-q*4.2,.4+h*.95,1.6,.9,WHITE,{r2:.3})}k.box(0,-d/2-4,0,w,2.6,.06,B);F(k,'car',-w*.3,-d/2-4,0);k.base=[w+14,d+16]}},
 house:{en:'House',es:'Casa',group:'house',view:[35,46],params:[P('w','Width','Ancho',8,24,.1,'m',15),P('d','Depth','Fondo',7,18,.1,'m',10),P('floors','Floors','Pisos',1,3,1,'',1),P('beds','Bedrooms','Dormitorios',1,5,1,'',3),P('fh','Floor height','Altura de piso',2.5,4,.1,'m',2.9),S('pilotis','Raised on columns','Sobre pilotis',false),S('gable','Pitched roof','Techo a dos aguas',false),S('roof','Show the roof','Mostrar el techo',false),S('pool','Pool','Pileta',true)],
  build(k,p,r,spec){const {w,d,floors,beds,fh}=p,t=.2;let z=nativeHouseFFL(spec)??.3;if(p.pilotis){z=3;for(let i=0;i<=Math.round(w/4.5);i++)for(let j=0;j<=2;j++)k.cyl((i/Math.round(w/4.5)-.5)*(w-1.6),(j/2-.5)*(d-1.6),0,.16,z,A,{k:'column'});const n=16;for(let i=0;i<n;i++)k.box(-w/2+1.2+i*.28,-d/2-.75,i*z/n,.3,1.3,z/n+.06,A,{k:'stair'});k.slab(-w/2+1.2+n*.28+.55,-d/2-.75,z-.1,1.2,1.3,.4,A);F(k,'car',w*.18,0,180,{c:B})}else k.slab(0,0,z-.3,w+.6,d+.6,.1,A);
   for(let f=0;f<floors;f++){k.floor=f;k.slab(0,0,z-(p.pilotis||f?.3:.2),w,d,(p.pilotis||f)?.3:.2,WHITE);k.area+=w*d;const h=fh-.3,mid=d*.08,up=f>0||floors===1,first=f===0,nb=up?(floors>2?Math.ceil(beds/(floors-1)):beds):0;
    const back=[],front=[];const bw=w*.2,rooms=nb?(w-bw)/nb:0;
    if(nb){for(let i=0;i<nb;i++)back.push({at:-w/2+rooms*(i+.5),w:Math.min(1.8,rooms*.6),sill:.8,h:1.3});back.push({at:w/2-bw/2,w:.8,sill:1.4,h:.7})}else back.push({at:-w*.22,w:w*.36,sill:.05,h:2.2},{at:w*.28,w:1.6,sill:.9,h:1.1});
    front.push({at:-w*.2,w:w*.42,sill:.05,h:2.25},{at:w*.32,w:w*.2,sill:1,h:1.1});if(first)front.push({at:w*.115,w:1,sill:0,h:2.1,door:true,c:C});
    k.wall(0,-d/2+t/2,z,w,t,h,'x',front);k.wall(0,d/2-t/2,z,w,t,h,'x',back);k.wall(-w/2+t/2,0,z,d-t*2,t,h,'y',[{at:-d*.2,w:d*.25,sill:.05,h:2.2}]);k.wall(w/2-t/2,0,z,d-t*2,t,h,'y',[{at:-d*.22,w:1.4,sill:1,h:1.1}]);
    if(nb){const cor=1.1,yb=mid+cor/2,rd=d/2-t-yb;k.wall(0,yb,z,w-t*2,.1,h,'x',[...Array(nb)].map((_,i)=>({at:-w/2+rooms*(i+.5)-Math.min(.9,rooms*.25),w:.8,sill:0,h:2.05,door:true})).concat([{at:w/2-bw/2,w:.7,sill:0,h:2.05,door:true}]));
     for(let i=1;i<=nb;i++)k.wall(-w/2+rooms*i,yb+.05+(rd-.05)/2,z,rd-.05,.1,h,'y');for(let i=0;i<nb;i++){const x=-w/2+rooms*(i+.5);F(k,'bed',x,d/2-t-1.15,0,{w:i?(rooms>3?1.4:.9):1.6,c:i%2?C:B},z);if(rooms>2.9&&rd>3.4)F(k,'wardrobe',x+rooms*.12,yb+.42,180,{w:Math.min(1.5,rooms*.42)},z)}
     const x=w/2-bw/2;k.box(x,yb+rd/2+.05,z,bw-t-.1,rd-.05,.01,B);/* Desde la puerta se ve la bacha con su espejo; el inodoro va contra la pared, a un costado. */const L=w/2-bw+.05,R=w/2-t;F(k,'basin',bw<2.1?R-.4:x,d/2-t-.25,0,{w:.7},z);F(k,'wc',L+.33,yb+Math.max(1.05,rd*.45),90,{},z);if(bw>=2.1)F(k,'tub',R-.4,d/2-t-1.4,90,{},z)}
    if(first){const yl=(-d/2+(nb?mid-.5:d/2))/2;F(k,'rug',-w*.27,yl-.1,0,{w:Math.min(3.4,w*.26),d:2.2},z);F(k,'sofa',-w*.27,yl+.95,0,{seats:w>12?3:2,c:A},z);F(k,'coffee',-w*.27,yl-.15,0,{w:.9},z);F(k,'armchair',-w*.27-1.7,yl-.7,120,{},z);F(k,'dining',w*.03,yl+.2,90,{seats:w>12?6:4,c:C},z);F(k,'kitchen',w/2-t-.32,yl,-90,{w:Math.min(3.2,d*.36)},z);if(w>13)F(k,'island',w*.31,yl,-90,{w:1.7},z);F(k,'plant',-w/2+.6,-d/2+.6,0,{h:1.1},z)}
    else{F(k,'desk',-w*.3,mid-.2,0,{w:1.6,c:A},z);F(k,'chair',-w*.3-.1,mid-.95,180,{c:C},z);F(k,'shelf',w/2-t-.22,-d*.05,-90,{w:2,h:1.8,cols:3},z);F(k,'rug',w*.24,-d*.2,0,{w:2.4,d:1.8,c:B},z);F(k,'armchair',w*.24,-d*.2,-30,{c:A},z);F(k,'plant',-w/2+.6,-d/2+.6,0,{h:1.1},z)}
    if(floors>1){const n=17,rise=fh/n,sx=w*.1;if(f<floors-1)for(let i=0;i<n-2;i++)k.box(sx,-d/2+.8+i*.26,z,1,.28,(i+1)*rise,i%2?WHITE:PALE,{k:'stair'})}z+=fh}
   k.floor=floors;if(p.roof){z-=.3;if(p.gable){const h=d*.32;k.profile([[-d/2-.5,z],[d/2+.5,z],[0,z+h]],-w/2-.3,w+.6,A,{axis:'x',k:'roof'});k.box(w*.28,d*.16,z+h*.3,.8,.8,h,WHITE)}else{k.slab(0,0,z,w+.8,d+.8,.3,WHITE,{k:'roof'});parapet(k,0,0,z+.3,w+.8,d+.8,.35,A);for(let i=0;i<3;i++)k.box(-w*.25+i*1.8,0,z+.3,1.6,2.6,.12,B)}}
   k.floor=0;k.base=[w+12,d+13];k.box(w*.115,-d/2-3.3,.0,1.6,6.2,.05,WHITE);if(p.pool){const px=-w*.26,py=-d/2-3.6;k.box(px,py,0,w*.42+.8,3.6,.08,WHITE);k.box(px,py,.08,w*.42,2.8,.02,B)}trees(k,r,k.base[0],k.base[1],7,(x,y)=>Math.abs(x)<w/2+1.4&&Math.abs(y)<d/2+1.4||y<-d/2&&x<w*.25)}},
 pavilion:{en:'Vaulted pavilion',es:'Pabellón abovedado',group:'house',view:[35,30],params:[P('bays','Vaults','Bóvedas',1,6,1,'',3),P('span','Vault width','Ancho de bóveda',3,8,.5,'m',5),P('d','Depth','Fondo',6,24,.5,'m',12),P('h','Column height','Altura de columnas',2.4,6,.1,'m',3)],
  build(k,p,r){const {bays:n,span:s,d,h}=p,w=n*s;for(let i=0;i<3;i++)k.slab(0,0,i*.12,w+2.4-i*.6,d+2.4-i*.6,.12,WHITE);k.area+=w*d;const z=.36,arc=12;for(let i=0;i<=n;i++)for(const v of [-1,0,1])k.box((i-n/2)*s,v*(d/2-.4),z,.35,.35,h,A,{k:'column'});
   k.floor=1;for(let i=0;i<=n;i++)k.box((i-n/2)*s,0,z+h,.45,d,.4,WHITE,{k:'beam'});for(let i=0;i<n;i++){const x=(i-(n-1)/2)*s,R=s/2-.22,o=[],q=[];for(let a=0;a<=arc;a++){const t=Math.PI*a/arc;o.push([x+Math.cos(t)*(R+.14),z+h+.4+Math.sin(t)*(R+.14)*.72]);q.unshift([x+Math.cos(t)*R,z+h+.4+Math.sin(t)*R*.72])}k.profile([...o,...q],-d/2,d,i%2?B:A,{k:'roof',smooth:1})}
   k.floor=0;F(k,'dining',0,d*.12,0,{seats:8,c:C},z);F(k,'sofa',-w*.25,-d*.24,180,{seats:3,c:B},z);F(k,'coffee',-w*.25,-d*.24-1.2,0,{},z);for(let i=0;i<4;i++)F(k,'person',w*.2+Math.cos(i*2)*1.4,-d*.25+Math.sin(i*2),0,{c:[A,B,C][i%3]},z);k.base=[w+11,d+11];trees(k,r,k.base[0],k.base[1],7,(x,y)=>Math.abs(x)<w/2+2&&Math.abs(y)<d/2+2)}},
 living:room('Living room','Estar',5.4,4.4,(k,w,d)=>{F(k,'rug',.2,-.35,0,{w:w*.6,d:d*.5});F(k,'sofa',.2,d/2-.85,0,{seats:w>4.6?3:2});F(k,'coffee',.2,-.35,0,{});F(k,'armchair',w/2-.75,-.5,-70,{});F(k,'shelf',-w/2+.3,-.1,90,{w:Math.min(2.4,d*.5),h:2.05,cols:4});F(k,'lamp',w/2-.45,d/2-.6,0,{});F(k,'plant',-w/2+.45,d/2-.5,0,{h:1.3})}),
 kitchen:room('Kitchen','Cocina',4.8,3.8,(k,w,d)=>{F(k,'kitchen',-.35,d/2-.36,0,{w:w-1.7});F(k,'fridge',w/2-.45,d/2-.4,0,{});F(k,'island',-.1,-.35,0,{w:Math.min(2.6,w*.5)});F(k,'plant',-w/2+.45,-d/2+.6,0,{h:.9});for(const u of [-.5,.5]){k.bar([u-.1,-.4,2.6],[u-.1,-.4,1.95],.02,BLACK);k.cyl(u-.1,-.4,1.72,.19,.24,C,{r2:.05,k:'furniture'})}}),
 bedroom:room('Bedroom','Dormitorio',4.4,4,(k,w,d)=>{F(k,'rug',.1,-.25,0,{w:2.9,d:2.2,c:A});F(k,'bed',.1,d/2-1.25,0,{w:1.6});F(k,'wardrobe',-w/2+.36,-d*.12,90,{w:Math.min(2.2,d*.55)});F(k,'armchair',w/2-.7,-d/2+.8,-35,{c:C});F(k,'plant',-w/2+.4,d/2-.45,0,{h:1.1})}),
 bath:room('Bathroom','Baño',3,2.6,(k,w,d)=>{k.box(0,0,0,w,d,.01,A,{k:'slab'});F(k,'tub',w/2-.92,d/2-.48,0,{});F(k,'basin',w/2-.25,-d*.32,-90,{w:.8});F(k,'wc',-w/2+.33,d*.08,90,{});F(k,'plant',-w/2+.4,d/2-.35,0,{h:.8})}),
 office:room('Studio','Estudio',5.6,4.2,(k,w,d)=>{const n=Math.max(1,Math.floor(w/2));for(let i=0;i<n;i++){const x=(i-(n-1)/2)*2+.15;F(k,'desk',x,d/2-.55,0,{c:i%2?B:A});F(k,'chair',x-.1,d/2-1.25,180,{c:C})}F(k,'shelf',-w/2+.3,-.35,90,{w:Math.min(2.2,d*.5),h:1.8,cols:3,rows:4,seed:9});F(k,'dining',w*.14,-d/2+1.1,0,{seats:4,c:B});F(k,'lamp',w/2-.4,-.2,0,{})}),
 chair:{en:'Chair',es:'Silla',group:'object',view:[35,28],params:[P('w','Width','Ancho',38,70,1,'cm',46),P('d','Depth','Fondo',38,70,1,'cm',48),P('seat','Seat height','Altura de asiento',36,80,1,'cm',45),P('back','Overall height','Altura total',60,130,1,'cm',85)],build(k,p){FURN.chair(k,{w:p.w/100,d:p.d/100,seat:p.seat/100,back:Math.max(p.seat+12,p.back)/100});k.base=[1.1,1.1]}},
 table:{en:'Table and chairs',es:'Mesa y sillas',group:'object',view:[35,30],params:[P('seats','Seats','Lugares',2,12,2,'',6)],build(k,p){FURN.dining(k,{seats:p.seats});F(k,'plant',0,0,0,{h:.25},.75);k.base=[p.seats*.33+1.7,2.7]}},
 shelf:{en:'Shelving',es:'Biblioteca',group:'object',view:[-35,22],params:[P('w','Width','Ancho',60,400,5,'cm',200),P('h','Height','Alto',60,300,5,'cm',210),P('d','Depth','Fondo',20,60,1,'cm',34),P('cols','Columns','Columnas',1,8,1,'',4),P('rows','Shelves','Estantes',1,9,1,'',5)],build(k,p){FURN.shelf(k,{w:p.w/100,h:p.h/100,d:p.d/100,cols:p.cols,rows:p.rows});k.base=[p.w/100+.9,1.5]}},
 sofa:{en:'Sofa',es:'Sofá',group:'object',view:[35,28],params:[P('seats','Seats','Cuerpos',1,6,1,'',3)],build(k,p){F(k,'rug',0,-.5,0,{w:p.seats*.7+1.4,d:2.1});FURN.sofa(k,{seats:p.seats});F(k,'lamp',p.seats*.35+.6,.2,0,{});k.base=[p.seats*.7+2.4,3]}},
 stair:{en:'Spiral stair',es:'Escalera caracol',group:'object',view:[35,24],params:[P('h','Height','Altura',2.2,9,.1,'m',3.4),P('r','Outer radius','Radio exterior',.7,2.5,.05,'m',1.1),P('turn','Turn','Giro',180,1080,15,'°',400)],build(k,p){const s=spiralSpec('spiral',{h:p.h,w:p.r,a:p.turn,r:.18,n:Math.max(8,Math.round(p.h/.18)),innerRadius:.06,treadThickness:.05,railHeight:.95});buildSpiral(k,s,A);k.base=[p.r*3.2,p.r*3.2]}},
};
function room(en,es,W,D,fn){return {en,es,group:'interior',view:[42,33],params:[P('w','Width','Ancho',Math.max(2,Math.round(W*6)/10),Math.round(W*18)/10,.1,'m',W),P('d','Depth','Fondo',Math.max(1.8,Math.round(D*7)/10),Math.round(D*18)/10,.1,'m',D),P('h','Height','Altura',2.3,4,.1,'m',2.7)],build(k,p){const {w,d,h}=p;k.slab(0,0,-.15,w+.3,d+.3,.15,WHITE);k.area=w*d;k.wall(.075,d/2+.075,0,w+.45,.15,h,'x',[{at:w*.16,w:Math.min(2.2,w*.4),sill:1,h:Math.min(1.3,h-1.2)}]);k.wall(-w/2-.075,-.0,0,d,.15,h,'y',[{at:-d*.32,w:.85,sill:0,h:2.05,door:true,c:B}]);fn(k,w,d);k.base=null}}}
export const ORDER=['plugin','blank','house','tower','living','pavilion','block','kitchen','terraces','factory','bedroom','office','bath','chair','table','sofa','shelf','stair'];
export const INKS=['plugin','cobalt','signal','leaf','ink','stone','grain','blueline','pastel','whitecut','sketch','techgrey','amber','terracotta','sage','teal','bluepeach','oldpaper','kraft','concrete','maquette','white-shadow','plum','oldrose','graphite','atelier','nordico','bruma','pizarra','blanco','grises','linea','teatral','teatral-verde'];

/** Deja un pedido dentro de lo que cada modelo admite. */
/** De dónde salió el modelo y qué reconoció el programa: viaja con él y se imprime al pie de la lámina. */
export function cleanAudit(q){if(!q||typeof q.file!=='string')return null;const n=v=>Number.isInteger(v)&&v>=0&&v<1e5?v:0;return {file:q.file.replace(/[<>&"\x00-\x1f]/g,'').slice(0,60),walls:n(q.walls),doors:n(q.doors),windows:n(q.windows),fixed:n(q.fixed),open:n(q.open),diff:n(q.diff),date:/^\d{4}-\d\d-\d\d$/.test(q.date)?q.date:'',...(/^[0-9a-f]{64}$/.test(q.hash)?{hash:q.hash}:{})}}
export function clean(spec){
 const type=TYPES[spec?.type]?spec.type:'house',T=TYPES[type],p={};
 for(const q of T.params){let v=spec?.p?.[q.key];if(q.bool){p[q.key]=typeof v==='boolean'?v:q.def;continue}v=Number(v);if(!Number.isFinite(v))v=q.def;v=Math.min(q.max,Math.max(q.min,v));p[q.key]=+(Math.round((v-q.min)/q.step)*q.step+q.min).toFixed(3)}
 const meta=cleanLayers(spec),extra=spec?.extra?.length?typedInstances(cleanExtra(spec.extra),meta.familyTypes||[]):null;return {type,p,ink:INKS.includes(spec?.ink)?spec.ink:'plugin',seed:Number.isInteger(spec?.seed)?Math.abs(spec.seed)%99991:7,ground:['plate','hills','none'].includes(spec?.ground)?spec.ground:T.group==='interior'?'none':'plate',...(spec?.extra?.length?{extra}:{}),...meta};
}
const keys=v=>Array.isArray(v)?[...new Set(v.filter(q=>typeof q==='string').map(q=>q.slice(0,40)))].slice(0,40):[];
function cleanLayers(s){const o={},openingSchedule=cleanOpeningSchedule(s?.openingSchedule);if(openingSchedule.length)o.openingSchedule=openingSchedule;const details=cleanWorkspaceDetails(s?.detailReferences);if(details.length)o.detailReferences=details;const origin=cleanIfcOrigin(s?.ifcOrigin);if(origin)o.ifcOrigin=origin;const sourceReview=cleanPlanImport(s?.planImport);if(sourceReview)o.planImport=sourceReview;const origin_=cleanAudit(s?.audit);if(origin_)o.audit=origin_;const balconies_=cleanBalconies(s?.balconies);if(balconies_.length)o.balconies=balconies_;const own=keys(s?.layers).filter(n=>n.trim()&&!LAYERS.some(l=>l[0]===n)),hide=keys(s?.hide),lock=keys(s?.lock),skin={};for(const [k,m] of Object.entries(s?.skin||{}))if(MATS[m]&&(LAYERS.some(l=>l[0]===k)||own.includes(k)))skin[k]=m;if(own.length)o.layers=own;if(hide.length)o.hide=hide;if(lock.length)o.lock=lock;if(Object.keys(skin).length)o.skin=skin;const n=(v,a,b,d=0)=>Number.isFinite(v)?Math.min(b,Math.max(a,v)):d,tri=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)?v.map(q=>n(q,-1e4,1e4)):null;
 if(s?.planRaised===true)o.planRaised=true;const datum=cleanPlanDatum(s?.planDatum);if(datum)o.planDatum=datum;const grade=cleanAccessGrade(s);if(grade)o.accessGrade=grade;if(s?.projectCover&&typeof s.projectCover==='object')o.projectCover=cleanProjectCover(s.projectCover);
 const familyTypes=cleanFamilyTypes(s?.familyTypes);if(familyTypes.length)o.familyTypes=familyTypes;
 const labels=cleanRoomLabels(s?.roomLabels),overrides=cleanRoomOverrides(s?.roomOverrides);if(labels.length)o.roomLabels=labels;if(overrides.length)o.roomOverrides=overrides;if(s?.roomFinishes?.length){const finishes=cleanRoomFinishes(s.roomFinishes);if(finishes.length)o.roomFinishes=finishes}
 const exterior=cleanExteriorMoldings(s?.exteriorMoldings);if(exterior.length)o.exteriorMoldings=exterior;
 if(Array.isArray(s?.checks)&&s.checks.length)o.checks=s.checks.slice(0,64).filter(q=>q&&['wall','extra','piece','kind','door','loose','windowConflict','window'].includes(q.k)&&[q.x,q.y,q.z].every(Number.isFinite)).map(({k,x,y,z,w,r})=>({k,x,y,z,...(k.startsWith('window')&&Number.isFinite(w)&&w>0&&w<=30&&Number.isFinite(r)?{w,r}:{})}));
 const dz=cleanDesign(s?.design);if(dz)o.design=dz;const V=(Array.isArray(s?.views)?s.views:[]).slice(0,24).map(v=>({n:String(v?.n||'').slice(0,40),az:n(v?.az,-1e5,1e5,35),el:n(v?.el,0,90,30),zoom:n(v?.zoom,.3,40,1),pan:[n(v?.pan?.[0],-1e4,1e4),n(v?.pan?.[1],-1e4,1e4)],pivot:tri(v?.pivot),persp:!!v?.persp,eye:v?.eye&&['x','y','z','yaw','pitch'].every(k=>Number.isFinite(v.eye[k]))?{x:v.eye.x,y:v.eye.y,z:v.eye.z,yaw:v.eye.yaw,pitch:v.eye.pitch}:null}));if(V.length)o.views=V;const L=(Array.isArray(s?.levels)?s.levels:[]).slice(0,60).map(v=>({n:String(v?.n||'').slice(0,40),z:n(v?.z,-50,500)}));if(L.length)o.levels=L;return o}
/** Lo que se ve: sin las capas ocultas y con el material de cada capa. El modelo completo no cambia. */
export function shown(model){const S=model.spec,h=new Set(S.hide||[]),k=S.skin||{};if(!h.size&&!S.skin)return model;const parts=[];for(let p of model.parts){const l=layerOf(p);if(h.has(l)||l==='railings'&&h.has('stairs'))continue;if(p.t==='wall'&&p.openings.length&&(h.has('openings')||p.openings.some(o=>h.has(openingLayer(o)))))p={...p,openings:p.openings.map(o=>h.has('openings')||h.has(openingLayer(o))?{...o,void:true}:o)};const m_=k[l]||l==='railings'&&k.stairs;if(m_&&!p.m)p={...p,m:m_};parts.push(p)}return {...model,parts}}
/* Los postigos van del lado de afuera: el más alejado del centro de la planta. */
function facing(parts){const W=parts.filter(p=>p.t==='wall');if(!W.some(p=>p.openings.some(o=>o.st==='shutters')))return;const x=W.map(p=>p.x),y=W.map(p=>p.y),mx=(Math.min(...x)+Math.max(...x))/2,my=(Math.min(...y)+Math.max(...y))/2;for(const p of W){const a=(p.rot||0)*Math.PI/180,n=p.along==='x'?[-Math.sin(a),Math.cos(a)]:[Math.cos(a),Math.sin(a)],s=(p.x-mx)*n[0]+(p.y-my)*n[1]>.01?1:-1;for(const o of p.openings)if(o.st==='shutters')o.side=s}}
/* El tabique que sostiene un descanso sobra si el descanso ya apoya en un muro pegado: al lado se leería como un muro doble. */
const onWall=parts=>parts.some(p=>p.sup)?parts.filter(p=>{if(!p.sup)return true;const a=(p.rot||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);let held=0;for(const w of parts){if(w.t!=='wall'||w.z>p.z+.12||w.z+w.h<p.z+p.h-.05)continue;const b=((w.rot||0)+(w.along==='y'?90:0))*Math.PI/180;if(Math.abs(Math.sin(b-a))>.03)continue;const x=w.x-p.x,y=w.y-p.y,u=x*c+y*s,v=Math.abs(-x*s+y*c);if(v>(p.d+w.th)/2+.12)continue;held+=Math.max(0,Math.min(p.w/2,u+w.len/2)-Math.max(-p.w/2,u-w.len/2))}return held<p.w*.7}):parts;
export function build(raw){
 const spec=clean(raw),T=TYPES[spec.type],k=new Kit();T.build(k,spec.p,rng(spec.seed),spec);if(spec.extra)addExtra(k,spec.extra);k.parts=onWall(k.parts);k.parts.forEach((p,i)=>{p.g||='p'+i});const cut=stairOpenings(k.parts,spec,faces);k.parts=cut.parts;if(cut.openings.length&&spec.extra?.length)k.parts.push(...voidRails(k.parts,cut.openings,spec,(a,b,h,s)=>{const q=new Kit();rail(q,a,b,h,s,A);return q.parts}));const wantsExterior=spec.exteriorMoldings?.some(q=>q.base.on||q.band.on);const house=(spec.roomFinishes?.length||wantsExterior)?readHouse({parts:k.parts},spec):null;const exterior=wantsExterior?exteriorMoldingGeometry({parts:k.parts},house,spec.exteriorMoldings):null;const finish=spec.roomFinishes?.length?roomFinishGeometry({parts:k.parts},house,spec):null;if(finish?.parts.length)k.parts.push(...finish.parts);if(exterior?.parts.length)k.parts.push(...exterior.parts);for(const e of spec.extra||[])if(e.o==='slab')k.area+=e.p.w*e.p.d*(e.rep?.n||1);let b=bounds(k.parts);if(!k.parts.length)b={min:[-1,-1,0],max:[1,1,1]};if(k.base&&spec.extra?.length){const m=[0,1].map(i=>Math.max(Math.abs(b.min[i]),Math.abs(b.max[i]))*2+2);k.base=k.base.map((v,i)=>Math.max(v,m[i]))}
 facing(k.parts);
 const floors=spec.p.floors||(T.group==='building'||T.group==='house'?1:0),counts={};for(const p of k.parts)if(p.t==='wall')for(const o of p.openings)if(!o.void)counts[o.door?'doors':'windows']=(counts[o.door?'doors':'windows']||0)+1;
 return {spec,parts:k.parts,stairOpenings:cut.openings,stairOpeningReport:cut.stats,...(finish?{roomFinishWarnings:finish.warnings,roomFinishGraphics:finish.graphics}:{}),...(exterior?{exteriorMoldingWarnings:exterior.warnings}:{}),base:k.base===null||spec.ground==='none'?null:k.base,bounds:b,stats:{group:T.group,area:k.area,floors,height:b.max[2]-Math.min(0,b.min[2]),w:b.max[0]-b.min[0],d:b.max[1]-b.min[1],units:k.units||0,riser:k.riser||0,slope:k.slope||0,pieces:spec.extra?.length||0,...counts}};
}
/* ---------- De piezas a triángulos ---------- */
/** Los muros con vanos se reparten en cajas; el resto pasa igual. */
/** Manija en L, negra y fina, para la hoja lisa. */
const plainLever=(o,top,box)=>{if(o.w>1.4||o.w<.5)return;const s=o.hinge==='right'?-1:1,u=o.at+s*(o.w/2-.075),z=o.sill+Math.min(1,(top-o.sill)*.48),P=()=>sashPose(o,'hinged',o.at,o.sill,o.w,top-o.sill,0,0,1,s);for(const f of [-1,1]){box(u,z-.027,.054,.054,.01,BLACK,'door',f*.03,undefined,P());box(u-s*.055,z-.009,.14,.018,.016,BLACK,'door',f*.062,undefined,P())}};
export function solids(parts){
 const out=[];for(const p of parts){if(p.t!=='wall'){out.push(p);continue}
  const X=p.along==='x',R=(p.rot||0)*Math.PI/180,co=Math.cos(R),si=Math.sin(R);let own=p.own,opening=null;const box=(u,z,w,h,d,c,k,off=0,finish,pose=null)=>{const a=X?u:off,b=X?off:u;if(!(w>1e-3&&h>1e-3))return;const part={t:'box',f:p.f,x:p.x+a*co-b*si,y:p.y+a*si+b*co,z:p.z+z,w:X?w:d,d:X?d:w,h,c,rot:p.rot||0,k,g:p.g,own,...(finish?{m:finish}:{}),...(opening&&c===GLASS&&(k==='window'||k==='door')&&!pose?{reveal:openingReveal(p,opening)}:{}),...(k==='wall'&&p.m?{m:p.m,tint:p.tint}:{}),l:p.l,lay:p.lay};if(!pose){out.push(part);return}const move=([x,y,zz])=>{const dx=x-p.x,dy=y-p.y,aa=dx*co+dy*si,bb=-dx*si+dy*co,[U,V,Z]=poseLocal(pose,[X?aa:bb,X?bb:aa,zz-p.z]),A=X?U:V,B=X?V:U;return [p.x+A*co-B*si,p.y+A*si+B*co,p.z+Z]},polys=[];faces(part,(q,n,curve)=>polys.push(Object.assign(q.map(move),{curve})));out.push({...part,t:'mesh',polys,openingMoving:true})};
  // Franja maciza entre dos líneas del plano del muro: arcos y sus enjutas.
  const band=(I,E,d,c,k)=>{const V=(q,v)=>{const a=X?q[0]:v,b=X?v:q[0];return [p.x+a*co-b*si,p.y+a*si+b*co,p.z+q[1]]},polys=[],push=(q,curve)=>polys.push(Object.assign(X?q:q.reverse(),{curve})),h=d/2;for(let i=0;i+1<I.length;i++){const [a,b,e,f]=[I[i],I[i+1],E[i+1],E[i]];push([V(a,-h),V(b,-h),V(e,-h),V(f,-h)]);push([V(f,h),V(e,h),V(b,h),V(a,h)]);push([V(b,-h),V(a,-h),V(a,h),V(b,h)],1);push([V(f,-h),V(e,-h),V(e,h),V(f,h)],2)}const m=I.length-1;push([V(I[0],-h),V(E[0],-h),V(E[0],h),V(I[0],h)]);push([V(E[m],-h),V(I[m],-h),V(I[m],h),V(E[m],h)]);out.push({t:'mesh',f:p.f,c,k,g:p.g,own,polys,...(k==='wall'&&p.m?{m:p.m,tint:p.tint}:{}),l:p.l,lay:p.lay})};
  let u=-p.len/2;for(const o of p.openings){const l=o.at-o.w/2,r=o.at+o.w/2,top=Math.min(p.h,o.sill+o.h);box((u+l)/2,0,l-u,p.h,p.th,p.c,'wall');box(o.at,0,o.w,o.sill,p.th,p.c,'wall');box(o.at,top,o.w,p.h-top,p.th,p.c,'wall');
   const c=o.c??A;opening=o;own=o.own??p.own;if(o.void);else if(o.st&&o.st!==(o.door?'plain':'panes'))leaf(o,top-o.sill,p.th,p.c,box,band);else if(o.door)box(o.at,o.sill,o.w,top-o.sill,.05,c,'door',0,undefined,sashPose(o,'hinged',o.at,o.sill,o.w,top-o.sill,0,0,1,o.hinge==='right'?-1:1)),plainLever(o,top,box);else{box(o.at,o.sill,o.w,top-o.sill,.03,GLASS,'window');const n=Math.max(1,Math.round(o.w/1.1)),b=.05;for(let i=0;i<=n;i++)box(o.at+(i/n-.5)*(o.w-b),o.sill,b,top-o.sill,.08,o.own?c:A,'window');box(o.at,o.sill,o.w,b,.08,o.own?c:A,'window');box(o.at,top-b,o.w,b,.08,o.own?c:A,'window')}opening=null;own=p.own;u=r}
  box((u+p.len/2)/2,0,p.len/2-u,p.h,p.th,p.c,'wall')}
 return out;
}
const SEG=28;
/** Llama a face(v[], normal, curve) por cada cara plana (polígono convexo). `curve` agrupa las facetas de una superficie curva. */
export function faces(p,face){
 if(p.t==='mesh'){for(const q of p.polys){const n=normal(q),l=Math.hypot(...n);if(l>1e-12)face(q,n.map(v=>v/l),q.curve||p.cv)}return}
 if(p.t==='box'){const a=(p.rot||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),q=(u,v,z)=>[p.x+u*p.w/2*c-v*p.d/2*s,p.y+u*p.w/2*s+v*p.d/2*c,p.z+z*p.h],n=(u,v)=>[u*c-v*s,u*s+v*c,0];
  face([q(-1,-1,1),q(1,-1,1),q(1,1,1),q(-1,1,1)],[0,0,1]);face([q(-1,1,0),q(1,1,0),q(1,-1,0),q(-1,-1,0)],[0,0,-1]);face([q(-1,-1,0),q(1,-1,0),q(1,-1,1),q(-1,-1,1)],n(0,-1));face([q(1,-1,0),q(1,1,0),q(1,1,1),q(1,-1,1)],n(1,0));face([q(1,1,0),q(-1,1,0),q(-1,1,1),q(1,1,1)],n(0,1));face([q(-1,1,0),q(-1,-1,0),q(-1,-1,1),q(-1,1,1)],n(-1,0));return}
 if(p.t==='cyl'){const r2=p.r2??p.r,seg=p.r<.05?8:p.r<.4?16:SEG,ax=p.axis||'z',h0=p.mid?-p.h/2:0,at=(r,t,h)=>{const a=Math.cos(t)*r,b=Math.sin(t)*r;return ax==='z'?[p.x+a,p.y+b,p.z+h]:ax==='x'?[p.x+h,p.y+a,p.z+b]:[p.x+b,p.y+h,p.z+a]},cap=[[],[]],sg=p.r-r2,N=(t)=>{const a=Math.cos(t),b=Math.sin(t),l=Math.hypot(p.h,sg)||1;return ax==='z'?[a*p.h/l,b*p.h/l,sg/l]:ax==='x'?[sg/l,a*p.h/l,b*p.h/l]:[b*p.h/l,sg/l,a*p.h/l]};
  for(let i=0;i<seg;i++){const t0=i/seg*TAU,t1=(i+1)/seg*TAU;face([at(p.r,t0,h0),at(p.r,t1,h0),at(r2,t1,h0+p.h),at(r2,t0,h0+p.h)],N((t0+t1)/2),1);cap[0].unshift(at(p.r,t0,h0));cap[1].push(at(r2,t0,h0+p.h))}const up=ax==='z'?[0,0,1]:ax==='x'?[1,0,0]:[0,1,0];face(cap[1],up);face(cap[0],up.map(v=>-v));return}
 if(p.t==='ball'){const seg=p.r<.6?14:24,rows=p.half?7:p.r<.6?8:14,lo=p.half?0:-Math.PI/2;for(let j=0;j<rows;j++)for(let i=0;i<seg;i++){const a0=lo+(Math.PI/2-lo)*j/rows,a1=lo+(Math.PI/2-lo)*(j+1)/rows,t0=i/seg*TAU,t1=(i+1)/seg*TAU,q=(a,t)=>[p.x+p.r*Math.cos(a)*Math.cos(t),p.y+p.r*Math.cos(a)*Math.sin(t),p.z+p.r*Math.sin(a)],am=(a0+a1)/2,tm=(t0+t1)/2;face([q(a0,t0),q(a0,t1),q(a1,t1),q(a1,t0)],[Math.cos(am)*Math.cos(tm),Math.cos(am)*Math.sin(tm),Math.sin(am)],1)}return}
 if(p.t==='bar'){const d=p.b.map((v,i)=>v-p.a[i]),L=Math.hypot(...d)||1,u=d.map(v=>v/L),ref=Math.abs(u[2])>.99?[1,0,0]:[0,0,1],cr=(m,n)=>[m[1]*n[2]-m[2]*n[1],m[2]*n[0]-m[0]*n[2],m[0]*n[1]-m[1]*n[0]];let s=cr(ref,u);const sl=Math.hypot(...s);s=s.map(v=>v/sl);const t=cr(u,s),h=p.s/2,q=(e,a,b)=>e.map((v,i)=>v+s[i]*a*h+t[i]*b*h),R=[[-1,-1],[1,-1],[1,1],[-1,1]];
  for(let i=0;i<4;i++){const [a0,b0]=R[i],[a1,b1]=R[(i+1)%4],n=s.map((v,j)=>v*(a0+a1)/2+t[j]*(b0+b1)/2);face([q(p.a,a0,b0),q(p.a,a1,b1),q(p.b,a1,b1),q(p.b,a0,b0)],n)}face(R.map(([a,b])=>q(p.b,a,b)),u);face(R.slice().reverse().map(([a,b])=>q(p.a,a,b)),u.map(v=>-v));return}
 if(p.t==='profile'){const X=p.axis==='x';let pts=p.pts;let s=0;pts.forEach((q,i)=>{const n=pts[(i+1)%pts.length];s+=q[0]*n[1]-n[0]*q[1]});if(s<0)pts=pts.slice().reverse();
  const B0=p.base,ca=B0?Math.cos(B0[3]*Math.PI/180):1,sa=B0?Math.sin(B0[3]*Math.PI/180):0,mv=v=>B0?[B0[0]+v[0]*ca-v[1]*sa,B0[1]+v[0]*sa+v[1]*ca,v[2]+B0[2]]:v,mn=v=>[v[0]*ca-v[1]*sa,v[0]*sa+v[1]*ca,v[2]],at=(q,e)=>mv(X?[p.at+e*p.len,q[0],q[1]]:[q[0],p.at+e*p.len,q[1]]),fl=(v)=>X?v:v.slice().reverse();
  // El sentido de giro se ajusta a la normal: el perfil puede venir en cualquiera de los dos planos.
  const emit=face;face=(v,n,c)=>{const [a,b,c2]=v,u=b.map((q,i)=>q-a[i]),w=c2.map((q,i)=>q-a[i]),d=(u[1]*w[2]-u[2]*w[1])*n[0]+(u[2]*w[0]-u[0]*w[2])*n[1]+(u[0]*w[1]-u[1]*w[0])*n[2];emit(d<0?v.slice().reverse():v,n,c)};
  pts.forEach((q,i)=>{const n=pts[(i+1)%pts.length],dx=n[0]-q[0],dz=n[1]-q[1],l=Math.hypot(dx,dz);if(l<1e-9)return;const nx=dz/l,nz=-dx/l;face(fl([at(q,1),at(q,0),at(n,0),at(n,1)]).reverse(),mn(X?[0,nx,nz]:[nx,0,nz]),p.smooth&&l<p.len*.2?1:0)});
  for(const [a,b,c] of ears(pts)){face(fl([at(a,0),at(c,0),at(b,0)]),mn(X?[-1,0,0]:[0,-1,0]));face(fl([at(a,1),at(b,1),at(c,1)]),mn(X?[1,0,0]:[0,1,0]))}}
}
export function ears(pts){const v=pts.slice(),out=[],cr=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);let guard=v.length*v.length;while(v.length>3&&guard-->0){let cut=false;for(let i=0;i<v.length;i++){const a=v[(i+v.length-1)%v.length],b=v[i],c=v[(i+1)%v.length];if(cr(a,b,c)<=1e-12)continue;if(v.some(q=>q!==a&&q!==b&&q!==c&&cr(a,b,q)>=-1e-12&&cr(b,c,q)>=-1e-12&&cr(c,a,q)>=-1e-12))continue;out.push([a,b,c]);v.splice(i,1);cut=true;break}if(!cut)break}if(v.length===3)out.push(v);return out}
export function bounds(parts){const min=[1/0,1/0,1/0],max=[-1/0,-1/0,-1/0];for(const p of solids(parts))faces(p,v=>{for(const q of v)for(let i=0;i<3;i++){if(q[i]<min[i])min[i]=q[i];if(q[i]>max[i])max[i]=q[i]}});return {min,max}}
export const CAD_COLORS={teatral:['#fbf8f5','#e3d2c4','#e6cfc8','#dcc6b0','#f7f4f1','#34312f','#fbfdfd','#a7ad98'],'teatral-verde':['#ffffff','#f4f6f3','#eef1ec','#e6ece3','#ffffff','#1d3d26','#f6fbf6','#2f6138'],'white-shadow':['#fafafa','#f8f8f8','#ffffff','#f5f5f5','#ffffff','#e5e5e5','#d2d2d2','#f7f7f7'],atelier:['#fbfaf8','#cbb7a6','#d9cabd','#c2a88f','#f2efeb','#33302d','#dfe5e6','#a9ab93'],nordico:['#ffffff','#e3d6c6','#eceae7','#d9c4a8','#f6f5f3','#33312f','#e6edef','#b9c0ab'],bruma:['#f5f1ef','#e2cdbd','#e9e2df','#dcc6b4','#f8f6f5','#4a4542','#e9efee','#c3c9b8'],pizarra:['#ffffff','#cfc2ac','#b9ccd6','#a8957c','#f7f8f9','#4a5468','#dbe7ee','#8fa79a'],blanco:['#ffffff','#ffffff','#ffffff','#ffffff','#ffffff','#e9e9e9','#f3f5f6','#ffffff'],grises:['#ffffff','#e3e5e6','#f0f1f1','#d2d5d7','#f8f8f8','#4b4e51','#e8ebec','#dcdfdf'],linea:['#ffffff','#ffffff','#ffffff','#ffffff','#ffffff','#ffffff','#ffffff','#ffffff'],plugin:['#f4f4f1','#f5b400','#2459d6','#e5442e','#dfe4e2','#24282c','#bcd3e6','#6aa06a'],cobalt:['#f4f5f7','#2f55e0','#8ea6f2','#2f55e0','#dfe4f3','#1f2430','#cfd9f7','#8ea6f2'],signal:['#f6f4f3','#ea4b3c','#f2a49b','#ea4b3c','#f1dedb','#2a2020','#f7cfca','#f2a49b'],leaf:['#f4f6f2','#2f8f5b','#9cc9a5','#e2b93b','#dde8dd','#1f2a23','#cfe5d4','#5aa673'],ink:['#f5f5f5','#4a4f54','#9aa0a5','#1c1f22','#e2e4e5','#1c1f22','#cfd3d6','#8b9196'],stone:['#f8f7f4','#cdbda4','#93857b','#a89a8e','#e4e0d8','#4a4745','#cfdadd','#8f9b80'],grain:['#fbfbfa','#c9bdab','#b9ad9d','#b3a593','#ebe9e4','#303030','#d5dee0','#a9b09c'],blueline:['#f7f9fc','#8fa3c2','#6d86ac','#a9b9d1','#e4eaf2','#46608a','#d3deea','#9db0ca'],pastel:['#ffffff','#efc684','#9dbfe9','#ee9f9a','#e7e3f1','#77738c','#c3def0','#a3cfa7'],whitecut:['#f4f4f1','#cbb9a5','#dcdcd8','#c9c5be','#ecebe7','#4a4a4a','#cfd9db','#b7c0b0'],sketch:['#fafaf8','#e3bd62','#9a9a9a','#808080','#e2dfd9','#3f3f3f','#d9e0e1','#a9b19f'],techgrey:['#ffffff','#d8d8d8','#bdbdbd','#a3a3a3','#ececec','#5a5a5a','#d5dadb','#b9bdb6'],amber:['#fbfcff','#f6b443','#d3d7e6','#fbd48c','#eef0f7','#17181c','#c9d3ea','#c7cfa2'],terracotta:['#fdf8f3','#b5532f','#e7c3ac','#b5532f','#f7ebe1','#3b1a10','#dfe3e0','#a9b48a'],sage:['#fdfefc','#4f6b52','#a8c09a','#e6d7a8','#eef3ec','#22301f','#d4e4e0','#8fae80'],teal:['#ffffff','#0f6b6b','#8fc0a9','#f0a868','#eaf4f3','#0c3a3d','#cfe6ea','#8fc0a9'],bluepeach:['#ffffff','#86a9d4','#b1d0f1','#ffc69d','#f6f9fd','#3a5fae','#d8e7f6','#cfe0c3'],oldpaper:['#f6eedb','#5b4028','#c9b48b','#8a6a47','#efe5cd','#4a3421','#dcd8c4','#b9b383'],kraft:['#fffaf0','#fffaf0','#e2c9a1','#bf9d70','#f3e6cf','#2a1c10','#e7dfcf','#a5a062'],concrete:['#f4f5f5','#8b9094','#b4b9bc','#6a7075','#e6e8e9','#25282b','#d9e0e3','#b9c1b4'],maquette:['#fafafa','#0c0c0d','#e6e7e7','#d9dadb','#f6f6f6','#1b1c1e','#e9edef','#e6e7e7'],plum:['#fdfbfe','#5b3a6e','#dccfe5','#b7c4a6','#f3eef7','#2c1a38','#ddd9ec','#b7c4a6'],oldrose:['#fbf3f1','#ee9f95','#e2cfcc','#cf7f77','#f6ebe9','#1d1414','#e3dedd','#cf7f77'],graphite:['#ffffff','#3c4046','#dadde0','#7d838a','#f7f7f8','#15171a','#e1e6ea','#d5d9dc']};
/** Datos de la escalera para el intercambio BIM, con los nombres del estándar IFC. */
const stairProps=(e,m)=>{const f=stairFacts(e.p);return {Shape:e.p.shape,Underside:e.p.under,Landing:String(e.p.land),NumberOfRiser:String(f.risers),NumberOfTreads:String(f.treads),RiserHeightM:m(f.riser),TreadLengthM:m(f.going),NosingLengthM:m(e.p.nose),TreadThicknessM:m(e.p.tt),WaistThicknessM:m(e.p.wt),ModeledWidthM:m(e.p.w),ModeledHeightM:m(e.p.h)}};
/** Proyecto 3D de CAD2D3D: muros y losas nativos; lo demás, mallas agrupadas por piso, uso y color. */
export function toCAD(model){
 const col=CAD_COLORS[model.spec.ink],records=[],meshes=new Map(),levels=ifcStoreys(model.spec.levels,model.spec.levels?.length?[]:readHouse(model,model.spec)?.levels||[]);let id=1;const T=TYPES[model.spec.type],name=T.en;
 const cls={column:'column',beam:'beam',member:'other',footing:'footing',stair:'stair',railing:'railing',window:'window',door:'door',wall:'wall',slab:'slab',roof:'roof',furniture:'furniture'};
 const stairRecords=new Set(),familia=e=>e?.typeId&&(model.spec.familyTypes||[]).find(q=>q.id===e.typeId&&q.o===e.o)?.name||'';
 const loose=[];for(const p of model.parts){
  const src=p.own&&model.spec.extra?.[p.own-1],preset=src&&PIECES[src.o]?.bim;
  if(preset&&!preset.nativeMesh&&!src.p.firstRun&&!src.rep&&!src.s&&!src.m&&!src.rx&&!src.ry){
   if(stairRecords.has(p.own))continue;
   if(records.length<500){
    const {id:key,...data}=preset,{n,...params}=src.p;
    records.push({...data,...params,type:n?'stair':'railing',id:id++,styleId:key,...(n?{stepCount:n}:{}),x:src.x,y:src.y,z:src.z,rot:src.r,layerId:'0',...ifcLevelMeta(ifcStoreyAt(levels,src.z))});
    stairRecords.add(p.own);continue;
   }
  }
  if(p.t==='wall'&&records.length<500){records.push({id:id++,name:familia(src)||'Wall',type:'wall',x:p.x,y:p.y,z:p.z,w:p.len,d:p.th,h:p.h,rot:(p.rot||0)+(p.along==='x'?0:90),layerId:'0',ifcMaterial:MATS[p.m]?.[4]||'plaster',...ifcLevelMeta(partStorey(levels,p,src)),openings:p.openings.map(o=>({id:id++,kind:o.void?'opening':o.door?'door':'window',offset:o.at,w:o.w,h:Math.min(o.h,p.h-o.sill),sill:o.sill,styleId:o.st,operation:({pocket:'sliding',double:'hinged',transom:'awning',shutters:'casement',arch:'fixed',grid:'fixed',louvre:'fixed'}[operationOf(o)]||operationOf(o)),...(panels(o)?{leaves:panels(o)}:o.st==='folding'?{leaves:Math.max(2,Math.min(12,Math.round(o.w/.65/2)*2))}:o.st==='double'||o.door&&o.w>1.35?{leaves:2}:o.st==='sliding'?{leaves:Math.max(2,Math.min(4,Math.round(o.w/1.2)))}:o.st==='casement'||o.st==='shutters'?{leaves:Math.max(1,Math.min(6,Math.ceil(o.w/.85-.05)))}:{}),...(o.hinge?{hinge:o.hinge}:{}),...(o.swing?{swing:o.swing}:{})}))});continue}
  if(p.t==='box'&&p.k==='slab'&&(p.w>2&&p.d>2||p.autoStairCut)&&records.length<500){records.push({id:id++,name:familia(src)||'Slab',type:'slab',x:p.x,y:p.y,z:p.z,w:p.w,d:p.d,h:p.h,rot:p.rot||0,layerId:'0',slabKind:'floor',ifcMaterial:MATS[p.m]?.[4]||'concrete',...ifcLevelMeta(partStorey(levels,p,src)),openings:[]});continue}
  loose.push(p)}
 // Cada mueble va por separado, con su nombre: así la planta lo reconoce y se puede mover solo.
 const own=new Set(loose.filter(p=>p.own||p.n&&p.g).map(p=>p.own?'o'+p.own:'g'+p.g)),each=own.size&&own.size<130,setOf=p=>!each||['slab','roof','wall'].includes(p.k)?'':p.own?'o'+p.own:p.n&&p.g?'g'+p.g:'';
 for(const p of solids(loose)){const e=model.spec.extra?.[p.own-1],newFamily=PIECES[e?.o]?.bim?.nativeMesh,mep=p.k==='service'&&nativeMep(e),ref=mepReferenceOnly(e,p),level=ref?null:partStorey(levels,p,e),floor=level?.index??p.f,key=mep?[floor,mep.cls,e.c,'o'+p.own].join('|'):ref?[floor,'proxy',p.c,'o'+p.own].join('|'):[floor,p.k==='service'?'proxy':cls[p.k]||'other',newFamily?(p.m||'colour-'+p.c):p.c,newFamily&&p.own?'o'+p.own:setOf(p)].join('|');if(!meshes.has(key))meshes.set(key,{p,v:[],level});const v=meshes.get(key).v;faces(p,q=>{for(let i=1;i<q.length-1;i++)v.push(q[0],q[i],q[i+1])})}
 for(const [key,{p,v,level}] of meshes){const lo=[1/0,1/0,1/0],hi=[-1/0,-1/0,-1/0];for(const q of v)for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],q[i]);hi[i]=Math.max(hi[i],q[i])}const s=hi.map((h,i)=>Math.max(.001,h-lo[i])),o=[(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,lo[2]],[,c,,set]=key.split('|'),e=p.own?(model.spec.extra||[])[p.own-1]:null,nm=set&&(e?familia(e)||PIECES[e.o]?.en:{wc:'Toilet',tub:'Bathtub',basin:'Washbasin',tv:'Television'}[p.n]||p.n[0].toUpperCase()+p.n.slice(1));
  const nativeFamily=PIECES[e?.o]?.bim?.nativeMesh&&['stair','railing'].includes(p.k),d=nativeFamily&&isSpiral(e.o)?spiralSpec(e.o,e.p):null,metres=v=>String(+(v*(e?.s||1)).toFixed(5)),familyMeta=nativeFamily?{ifcNativeProps:{NativeType:e.o,NativeId:'AXO:'+p.own,Style:e.typeId||e.o,...(e.l?{Layer:e.l}:{}),...(d?{ModeledDiameterM:metres(d.diameter),ModeledHeightM:metres(d.h)}:e.o===EDITABLE?stairProps(e,metres):e.p.n?{ModeledHeightM:metres(e.p.h),ModeledLengthM:metres(e.p.w),ModeledWidthM:metres(e.p.d)}:{ModeledLengthM:metres(e.p.w),ModeledHeightM:metres(e.p.h)})},...(p.m&&MATS[p.m]?{ifcMaterial:MATS[p.m][4]}:{})}:{};
  /* Escalera recta, con descanso y barandas sueltas: viajan con sus medidas, para que el IFC las nombre como familia. */
  if(!nativeFamily&&e&&!e.rep&&['stair','railing'].includes(p.k)){if(/^u?stair$/.test(e.o)&&p.k==='stair'){const n=Math.max(e.o==='ustair'?4:2,Math.ceil(e.p.h/e.p.r-1e-6));familyMeta.ifcNativeProps={NativeType:e.o,NativeId:'AXO:'+p.own,Style:e.typeId||e.o,...(e.l?{Layer:e.l}:{}),NumberOfRiser:String(n),NumberOfTreads:String(n-1),RiserHeightM:metres(e.p.h/n),TreadLengthM:metres(e.p.d),ModeledWidthM:metres(e.p.w),ModeledHeightM:metres(e.p.h)}}else if(e.o==='railing')familyMeta.ifcNativeProps={NativeType:'railing',NativeId:'AXO:'+p.own,Style:e.typeId||e.o,...(e.l?{Layer:e.l}:{}),ModeledLengthM:metres(e.p.w),ModeledHeightM:metres(e.p.h)}}
  const mep=p.k==='service'&&nativeMep(e),meta=mep?{ifcNativeProps:{NativeType:e.o,NativeId:'AXO:'+p.own,Style:e.typeId||e.o,...(e.l?{Layer:e.l}:{}),...mep.props},...(e.mt&&MATS[e.mt]?{ifcMaterial:MATS[e.mt][4]}:{})}:mepReferenceOnly(e,p)?{ifcNativeProps:{NativeType:'mep-reference-2d',NativeId:'AXO:'+p.own,Layer:e.l}}:familyMeta;
  records.push({id:id++,name:nativeFamily&&nm&&MATS[p.m]?nm+' · '+({metal:'Steel',wood:'Timber',concrete:'Concrete',glass:'Glass'}[p.m]||MATS[p.m][0]):nm||c[0].toUpperCase()+c.slice(1)+' '+p.f,...(set?{setId:set}:{}),type:'imported3d',x:o[0],y:o[1],z:o[2],w:s[0],d:s[1],h:s[2],rot:0,layerId:'0',ifcClass:c,materialColor:nativeFamily&&MATS[p.m]&&!p.tint?MATS[p.m][3]:col[mep?e.c:p.c],...ifcLevelMeta(level),...meta,meshVertices:v.flatMap(q=>q.map((n,i)=>+Math.max(-1,Math.min(1,(n-o[i])/s[i])).toFixed(5)))})}
 return {format:'BLACKLINE-CAD3D-1',units:'m',name,records};
}
/** STL binario en milímetros. */
export function toSTL(model,scale=1000){const t=[];for(const p of solids(model.parts))faces(p,(v,n)=>{for(let i=1;i<v.length-1;i++)t.push([n,v[0],v[i],v[i+1]])});const b=new ArrayBuffer(84+t.length*50),d=new DataView(b);d.setUint32(80,t.length,true);t.forEach((q,i)=>{let o=84+i*50;for(const v of q)for(const [j,n] of v.entries()){d.setFloat32(o,q[0]===v?n:n*scale,true);o+=4}});return b}
export function toOBJ(model){const col=CAD_COLORS[model.spec.ink],out=['# Blackline Axo · metres'],mtl=[];let n=1;col.forEach((c,i)=>{const v=[1,3,5].map(k=>(parseInt(c.slice(k,k+2),16)/255).toFixed(3)).join(' ');mtl.push('newmtl ink'+i+'\nKd '+v)});let last=-1;for(const p of solids(model.parts)){if(p.c!==last){out.push('usemtl ink'+p.c);last=p.c}faces(p,v=>{for(const q of v)out.push('v '+q.map(x=>x.toFixed(4)).join(' '));out.push('f '+v.map((_,i)=>n+i).join(' '));n+=v.length})}return {obj:'mtllib model.mtl\n'+out.join('\n')+'\n',mtl:mtl.join('\n')+'\n'}}
