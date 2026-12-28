/* Línea doméstica compartida por Blocks y Axo. Medidas reales en metros.
   Caja centrada en planta, z de apoyo. Misma geometría para insertar y exportar. */
export const collection={};
const W=0,O=1,B=2,R=3,G=4,K=5,V=6,F=7;
function model(id,cat,es,en,draw){
 const g=['kitchen','bath'].includes(cat)?'bath':'furniture';
 collection[id]={cat,es,en,g,c:O,params:[],build(k,p,c){
  const opt={k:'furniture'},b=(x,y,z,w,d,h,i=O)=>k.box(x,y,z,w,d,h,i===O?c:i,opt),
   disk=(x,y,z,r,h,i=K)=>k.cyl(x,y,z,r,h,i===O?c:i,opt);
  draw(b,disk);
 }};
}
const legs=(b,w,d,h,t=.045)=>{for(const i of [-1,1])for(const j of [-1,1])b(i*(w-t)/2,j*(d-t)/2,0,t,t,h,K)};
function run(b,x,y,w,side=false,top=true){
 const at=(u,v,z,l,d,h,i)=>side?b(x-v,y+u,z,d,l,h,i):b(x+u,y+v,z,l,d,h,i);
 at(0,0,0,w-.06,.5,.1,K);at(0,.015,.1,w,.57,.755,G);
 const n=Math.max(1,Math.round(w/.55));
 for(let i=0;i<n;i++){
  const u=(i+.5)*w/n-w/2;
  at(u,-.28,.105,w/n-.009,.02,.744,O);at(u,-.3,.774,.18,.02,.016,K);
 }
 if(top)at(0,0,.855,w,.63,.045,W);
}
function hob(b,d,x,y,z=.9){
 b(x,y,z,.57,.5,.015,K);
 for(const i of [-1,1])for(const j of [-1,1]){d(x+i*.14,y+j*.112,z+.015,i===j?.092:.074,.008,G);d(x+i*.14,y+j*.112,z+.023,.043,.006,K)}
}
function sink(b,d,x,y,z=.9){
 b(x,y,z,.47,.36,.012,G);b(x,y,z+.012,.41,.306,.006,K);d(x,y,z+.018,.024,.004,G);
 d(x,y+.22,z,.014,.24);b(x,y+.14,z+.22,.028,.16,.025,K);d(x,y+.06,z+.18,.014,.06);
}
model('cocinaL','kitchen','Cocina en L con anafe','L kitchen with hob',(b,d)=>{
 run(b,0,.84,3);run(b,-1.185,-.315,1.68,true);sink(b,d,-.44,.84);hob(b,d,.78,.84);
});
model('cocinaU','kitchen','Cocina en U con bacha','U kitchen with sink',(b,d)=>{
 run(b,0,.88,3.3);run(b,-1.335,-.315,1.76,true);run((x,y,...a)=>b(-x,y,...a),-1.335,-.315,1.76,true);sink(b,d,0,.88);hob(b,d,1.335,-.33);
});
model('mesadaLarga','kitchen','Mesada lineal con alacenas','Long fitted kitchen',(b,d)=>{
 run(b,0,0,4.2);sink(b,d,-.82,0);hob(b,d,.84,0);
 for(let i=-3;i<4;i++)b(.6*i,.135,1.51,.592,.34,.68,i===1?K:W);
 b(.6,.045,1.455,.6,.53,.055,G);
});
model('islaDesayuno','kitchen','Isla con barra y banquetas','Breakfast island with stools',(b,d)=>{
 run(b,0,.17,2.25);b(0,-.325,.855,2.25,.36,.045,W);
 for(const x of [-.72,0,.72]){d(x,-.61,0,.19,.035);d(x,-.61,.035,.035,.57);d(x,-.61,.605,.18,.055,F)}
});
model('anafe','kitchen','Anafe de cuatro hornallas','Four burner hob',(b,d)=>hob(b,d,0,0,0));
model('cocinaHorno','kitchen','Cocina con horno','Freestanding range',(b,d)=>{
 b(0,0,0,.6,.6,.87,G);b(0,-.305,.12,.55,.02,.53,K);b(0,-.318,.2,.46,.012,.36,V);
 b(0,-.34,.625,.5,.05,.03,K);for(let i=-2;i<=2;i++)b(.11*i,-.315,.75,.05,.04,.05,K);hob(b,d,0,0,.87);
});
model('torreHornos','kitchen','Torre de horno y microondas','Oven and microwave tower',b=>{
 b(0,.025,0,.65,.56,2.18);for(const [z,h] of [[.08,.58],[1.75,.42]])b(0,-.27,z,.64,.04,h,W);
 for(const [z,h] of [[.67,.57],[1.25,.49]]){b(0,-.27,z,.615,.055,h,K);b(0,-.301,z+.05,.52,.012,h-.16,V);b(0,-.328,z+h-.085,.54,.045,.025,G)}
});
model('heladeraDoble','kitchen','Heladera de dos puertas','French door refrigerator',b=>{
 b(0,.04,0,.91,.64,1.87,K);b(0,-.32,.05,.9,.08,.55,G);
 for(const i of [-1,1]){b(i*.226,-.32,.615,.444,.08,1.25,G);b(i*.055,-.38,.79,.024,.05,.73,K)}
 b(0,-.38,.52,.72,.04,.025,K);
});
model('waterHeater','kitchen','Termotanque','Water heater',(b,d)=>{
 d(0,0,.06,.24,1.22,W);d(0,0,.015,.22,.05,K);d(0,0,1.28,.22,.04,G);
 d(0,0,1.32,.07,.12,K);b(0,-.236,.21,.15,.024,.1,K);b(0,-.25,.21,.07,.008,.03,B);
});
model('laundrySink','kitchen','Pileta de lavadero','Laundry sink',(b,d)=>{
 b(0,0,.06,.58,.53,.58,W);b(0,0,.64,.59,.55,.04,G);
 for(const x of [-1,1]){b(x*.27,0,.68,.06,.55,.21,W);b(0,x*.245,.68,.48,.06,.21,W)}
 d(0,.24,.89,.018,.21,K);b(0,.16,1.07,.034,.17,.03,K);d(0,0,.68,.04,.008,K);
});
model('dresser','bed','Cómoda de seis cajones','Six-drawer chest',b=>{
 legs(b,1.14,.44,.11);b(0,.02,.11,1.18,.46,.69,W);b(0,0,.8,1.2,.5,.035,O);
 for(const x of [-.295,.295])for(let i=0;i<3;i++){
  b(x,-.22,.115+i*.23,.58,.025,.22,O);b(x,-.24,.25+i*.23,.18,.02,.018,K);
 }
});
model('lavadero','kitchen','Mueble de lavadero con pileta','Laundry cabinet with sink',(b,d)=>{
 run(b,.33,0,.8);sink(b,d,.33,0);b(-.4,0,.855,.66,.63,.045,W);b(-.715,0,0,.03,.63,.855,W);
 b(-.39,.02,0,.58,.56,.83,W);b(-.39,-.28,.69,.57,.04,.1,G);
 for(let i=0;i<20;i++){const a=i*Math.PI/10;b(-.39+.18*Math.cos(a),-.28,.39+.18*Math.sin(a),.06,.036,.06,K)}
});
model('vanitoryDoble','bath','Vanitory de doble bacha','Double vanity',(b,d)=>{
 run(b,0,0,1.65);for(const i of [-1,1]){sink(b,d,.41*i,0);b(.41*i,.3,1.15,.72,.03,.87,V)}
});
model('tocador','bath','Lavatorio de apoyo y espejo','Vessel basin and mirror',(b,d)=>{
 legs(b,.85,.51,.74);b(0,0,.74,.9,.56,.052);d(0,0,.792,.185,.115,W);d(0,0,.907,.148,.005,G);d(.21,.19,.792,.016,.215);b(.16,.19,.986,.12,.03,.022,K);b(0,.26,1.07,.8,.026,.94,V);
});
model('duchaFija','bath','Ducha con paño fijo','Walk-in shower',(b,d)=>{
 b(0,0,0,1.5,.9,.06,G);b(-.31,-.44,.06,.88,.018,2,V);b(-.75,0,.06,.022,.9,2,V);b(-.31,-.44,2.06,.9,.032,.026,K);d(-.67,0,.06,.018,2.12);b(-.5,0,2.154,.37,.028,.026,K);d(-.32,0,2.12,.136,.034);
});
model('columnaBano','bath','Columna de baño con nicho','Bathroom linen tower',b=>{
 b(0,0,0,.46,.4,.84);b(0,.19,.84,.46,.02,.53,G);for(const i of [-1,1])b(.215*i,0,.84,.03,.4,.53);
 b(0,0,1.37,.46,.4,.74,W);b(0,0,1.09,.42,.38,.022);b(.17,-.21,.65,.02,.024,.16,K);
});
for(const i of [-1,1])model(i<0?'sofaIzq':'sofaDer','sofas',i<0?'Sofá con chaise izquierda':'Sofá con chaise derecha',i<0?'Left chaise sofa':'Right chaise sofa',b=>{
 b(0,.32,.09,2.84,.98,.2,G);b(.9*i,-.48,.09,.88,.65,.2,G);
 for(const j of [-1,0,1]){b(j*.89,j===i?0:.32,.29,.874,j===i?1.3:.66,.155,B);b(j*.89,.702,.34,.87,.19,.48,B)}
 for(const j of [-1,1])b(1.39*j,.32,.14,.14,.96,.47,B);
});
model('sillonMadera','sofas','Butaca de madera y lino','Timber lounge chair',b=>{
 legs(b,.79,.75,.56,.055);b(0,0,.25,.72,.69,.155,G);b(0,.31,.405,.69,.14,.42,G);for(const i of [-1,1])b(i*.373,0,.56,.078,.82,.048);
});
model('mesaNido','tables','Mesas nido circulares','Nested coffee tables',(b,d)=>{
 for(const [x,y,r,h,c] of [[-.22,0,.41,.41,O],[.39,.16,.275,.29,W]]){d(x,y,0,r*.61,h,K);d(x,y,h,r,.044,c)}
});
model('mesaListones','tables','Mesa con bases de listones','Slatted pedestal table',b=>{
 b(0,0,.72,2.35,1,.055);for(const s of [-1,1])for(let i=-3;i<=3;i++)b(.7*s,i*.092,0,.21,.056,.72,K);
});
model('rackBajo','furniture','Rack bajo de listones','Slatted media console',b=>{
 legs(b,2,.39,.15);b(0,0,.15,2.08,.43,.36,K);b(0,0,.51,2.1,.45,.026);
 for(let i=-22;i<=22;i++)b(i*.045,-.225,.15,.025,.02,.355);
});
model('bibliotecaAbierta','furniture','Biblioteca modular abierta','Open modular bookcase',b=>{
 for(let i=0;i<6;i++)b(0,0,i*.38,1.94,.34,.03);
 for(let i=0;i<5;i++)for(const x of [-.95,.95,(i%2?.26:-.26)])b(x,0,i*.38+.03,.036,.34,.35,K);
});
model('placardPuente','bed','Placard puente con escritorio','Bridge wardrobe and desk',b=>{
 for(const s of [-1,1]){b(s*1.01,0,0,.58,.59,2.33,W);b(s*.815,-.31,.75,.018,.04,.62,K)}
 b(0,0,1.8,1.44,.59,.53);b(0,0,.73,1.44,.6,.04);b(0,.28,.77,1.44,.04,1.03,G);
});
model('camaCucheta','bed','Cama cucheta con escalera','Bunk bed with ladder',b=>{
 legs(b,2.04,.96,1.78,.06);
 for(const z of [.21,1.39]){b(0,0,z,2,.92,.1);b(0,0,z+.1,1.95,.89,.14,W);b(.72,0,z+.24,.36,.65,.074,G)}
 b(.23,-.46,1.72,1.54,.04,.11);for(const x of [-.95,-.53])b(x,-.5,0,.04,.055,1.8);
 for(let i=1;i<=5;i++)b(-.74,-.5,i*.285,.42,.05,.034,K);
});
model('escritorioL','office','Escritorio en L con cajonera','L desk with pedestal',b=>{
 b(0,.43,.73,1.9,.68,.045);b(-.65,-.34,.73,.6,.86,.045);b(.89,.43,0,.045,.65,.73,K);
 b(-.65,.46,0,.54,.56,.73,K);b(-.65,-.72,0,.56,.044,.73,K);
 for(let i=0;i<3;i++)b(-.65,.16,.05+i*.225,.52,.04,.216,G);
});
model('parrilla','land','Parrilla con leñero','Grill with firewood storage',b=>{
 for(const s of [-1,1])b(.76*s,0,0,.1,.82,2.06,G);
 b(0,.37,0,1.42,.08,2.06,G);b(0,0,.79,1.42,.82,.085,K);b(0,0,1.64,1.42,.82,.42,K);b(0,.17,2.06,.65,.44,.42,K);
 for(let i=-13;i<=13;i++)b(.05*i,0,.975,.014,.66,.016,K);
 for(const s of [-1,1])b(0,s*.31,.875,1.42,.035,.1,K);
});
model('bancoPatio','land','Banco de jardín con canteros','Planter bench',(b,d)=>{
 for(const i of [-1,1]){b(.99*i,0,0,.55,.56,.57,G);d(.99*i,0,.57,.21,.14,F);d(.99*i,0,.71,.14,.13,F)}
 for(let i=-2;i<=2;i++)b(0,.105*i,.415,1.43,.084,.048);
});
