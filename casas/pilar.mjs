// Casa Pilar, paramétrica: pabellón de una planta levantado de su plano DWG. Los ejes 1 a 10, los muros, los patios y
// los bordes de las tres losas salen del dibujo; altura, alero, espesor, módulo y revestimiento se pueden cambiar.
import {builder,finish,GL,grey,linen,oak,dark,white,sage,terra,sofa,chair,bed,lounger,turn} from './kit.mjs';
export const PARAMS=[
 {k:'alero',es:'Vuelo del alero',en:'Roof overhang',min:0,max:3.6,step:.05,def:2.05,u:'m'},
 {k:'altura',es:'Altura interior',en:'Ceiling height',min:2.3,max:4,step:.05,def:2.6,u:'m'},
 {k:'losa',es:'Espesor de losa',en:'Roof thickness',min:.15,max:.7,step:.01,def:.35,u:'m'},
 {k:'modulo',es:'Módulo entre ejes',en:'Structural bay',min:3.9,max:5.8,step:.01,def:4.71,u:'m'},
 {k:'muro',es:'Revestimiento',en:'Cladding',def:'wood-walnut',options:[['wood-walnut','Madera oscura','Dark timber'],['wood-oak','Madera clara','Light timber'],['brick','Ladrillo','Brick'],['stone','Piedra','Stone'],['concrete-form','Hormigón visto','Board-marked concrete'],['plaster','Revoque blanco','White render']]},
 {k:'techo',es:'Mostrar los techos',en:'Show the roofs',def:true,toggle:true}];
export function clean(p={}){const o={};for(const q of PARAMS){const v=p[q.k];o[q.k]=q.toggle?(v===undefined?q.def:!!v):q.options?(q.options.some(x=>x[0]===v)?v:q.def):Number.isFinite(+v)&&v!==''&&v!==null&&v!==undefined?Math.min(q.max,Math.max(q.min,+v)):q.def}return o}
/* Losas: borde del muro y vuelo dibujado de cada lado; el vuelo cambia en proporción al parámetro. */
export function roofs(p){const f=p.alero/2.05,K=p.modulo/4.71,x=v=>v*K;return[
 {name:'Losa de dormitorios',x0:x(.03)-1.58*f,x1:x(16.46),y0:-3.70-.55*f,y1:3.53+1.96*f},
 {name:'Losa del estar',x0:x(16.46),x1:x(32.66)+1.46*f,y0:-3.70-.52*f,y1:4.91+2.05*f},
 {name:'Losa de la cocina',x0:x(16.30)-1.12*f,x1:x(26.75)+1.12*f,y0:-11.56-.45*f,y1:-3.70-.52*f,cut:{x0:x(23.17),y1:-5.84+.38*f}}]}
export function pilar(params){
const p=clean(params),K=p.modulo/4.71,X=v=>v*K,H=p.altura,G=.14,M=p.muro,W=.20,PB={name:'Planta baja',elevation:G};
const B=builder(z=>z<.05?null:z<G+H-.05?PB:{name:'Cubierta',elevation:+(G+H).toFixed(2)}),{nid,slab:slab0,wall:wall0,win,door,kit,plant,car}=B;
const slab=(n,x0,x1,...r)=>slab0(n,X(x0),X(x1),...r),sx=M==='brick'?1.6:M==='stone'?2.2:M==='plaster'?3:1.5,rot=/^wood/.test(M)?90:0;
const wall=(n,a,b,m=M,ops=[],k={})=>wall0(n,[X(a[0]),a[1]],[X(b[0]),b[1]],k.z??G,k.h??H,k.t??W,m,ops,{s:m===M?sx:3,rot:m===M?rot:0,...k});
const L=(a,b)=>Math.abs(b-a)*K;
/* paño vidriado de piso a techo que ocupa todo el tramo */
const glass=(n,a,b,leaves,op='sliding',k={})=>{const horiz=a[1]===b[1],w=(horiz?L(a[0],b[0]):Math.abs(b[1]-a[1]))-.04;return wall(n,a,b,'plaster',[win(0,w,(k.sill??.01),Math.min(H-.03,k.head??H-.03)-(k.sill??.01),leaves,op,k.pct?{openPercent:k.pct}:{})],{t:.12})};
/* ---------- terreno, jardín y solados ---------- */
slab('Césped',-7.6,37.2,-17.5,14,-.25,.25,'grass',3);
slab('Platea de la casa',-.05,18.5,-3.32,3.53,0,G,'concrete-polished',2.5,{level:PB});slab('Platea del estar',18.5,34.67,-3.39,5.78,0,G,'concrete-polished',2.5,{level:PB});slab('Platea de cocina',16.3,26.85,-11.56,-3.32,0,G,'concrete-polished',2.5,{level:PB});
slab('Piso de dormitorios',.23,18.4,-3.12,3.32,G,.015,'wood-oak',2.2,{level:PB});slab('Piso del estar',18.56,27.8,-3.1,4.78,G,.015,'wood-oak',2.2,{level:PB});slab('Piso de cocina',16.5,26.6,-11.05,-3.3,G,.015,'terrazzo',1.6,{level:PB});
slab('Terraza de dormitorios',2.88,14.79,3.53,5.78,0,G,'travertine',2,{level:null});slab('Terraza de pileta',14.79,18.5,3.53,11.57,0,G,'travertine',2,{level:null});slab('Borde sur de pileta',18.5,34.67,5.78,7.38,0,G,'travertine',2,{level:null});slab('Borde norte de pileta',18.46,34.67,11.38,11.57,0,G,'travertine',2,{level:null});slab('Borde este de pileta',32.59,34.67,7.38,11.38,0,G,'travertine',2,{level:null});
slab('Fondo de pileta',18.46,32.59,7.38,11.38,.005,.02,'color-blue-light',1,{level:null});
kit('Agua',X((18.46+32.59)/2),9.38,.03,0,[[0,0,0,X(14.13),4,.08,GL]],null);
slab('Escalinata alta',16.6,18.4,-5.84,-3.81,0,.10,'travertine',2,{level:null});slab('Escalinata',15.7,16.6,-5.84,-3.81,0,.05,'travertine',2,{level:null});
slab('Playa de autos',-5.2,3.0,-17.5,-7.2,0,.05,'gravel',2.5,{level:null});slab('Umbral de servicio',7.98,9.5,-4.33,-3.32,0,.10,'wood-oak',1.4,{level:null});
for(let i=0;i<13;i++)slab('Durmiente',2.4+i*1.02,2.66+i*1.02,-6.6+(i%2)*.35+(i>5?.55:0),-5.25+(i%2)*.35+(i>5?.55:0),0,.05,'concrete',1.5,{level:null});
/* ---------- patio oeste ---------- */
const HP={h:Math.min(H,2.4),z:0};wall('Muro de patio oeste',[-5.11,5.25],[-5.11,-3.32],M,[],HP);wall('Muro de patio norte',[4.84,5.15],[-5.01,5.15],M,[],HP);wall('Muro de patio sur',[-5.01,-3.22],[.03,-3.22],M,[],HP);
slab('Grava del patio',-5.01,-.39,-3.12,5.05,0,.04,'gravel',2,{level:null});
/* ---------- dormitorio principal ---------- */
const bay=3.0;wall('Fachada oeste',[.13,3.43],[.13,-.02],M,[win(0,2.5,.45,Math.min(1.75,H-.6),2,'sliding')]);glass('Salida al patio',[.13,-.02],[.13,-3.12],2,'sliding',{pct:0});
wall('Fachada norte · suite',[4.92,3.43],[.03,3.43]);wall('Fachada sur',[.03,-3.22],[7.98,-3.22]);
wall('Eje 2',[4.88,3.43],[4.88,-1.68],'plaster',[door((3.43+1.68)/2-.95,1.0,2.1,{operation:'sliding'})],{t:.14});
glass('Patio de baño principal',[7.9,2.62],[4.95,2.62],2,'fixed');wall('Ducha',[6.85,2.55],[6.85,-1.68],'plaster',[door(.13,.75,2.1)],{t:.10});wall('Placares al pasillo',[4.95,-1.68],[7.9,-1.68],'plaster',[],{t:.12});
/* ---------- dormitorios 2 y 3 ---------- */
wall('Eje 3',[7.95,3.43],[7.95,-1.68],'plaster',[],{t:.16});wall('Eje 5',[13.2,3.43],[13.2,-1.68],'plaster',[],{t:.16});
for(const [n,a,b,c,d] of [['2',7.95,9.55,13.2,11.8],['3',13.2,14.79,18.46,17.0]]){
 wall('Baño '+n,[b,3.43],[b,-1.68],'plaster',[door(1.95,.8,2.1,{operation:'sliding'})],{t:.14});glass('Patio de baño '+n,[b-.05,2.75],[a+.08,2.75],1,'fixed');
 glass('Ventanal dormitorio '+n,[d,3.43],[b+.05,3.43],3);wall('Fachada norte · dormitorio '+n,[c,3.43],[d,3.43]);
 wall('Pasillo · dormitorio '+n,[a+.05,-1.68],[c-.05,-1.68],'plaster',[door(X(b+.62-(a+c)/2),.8,2.1)],{t:.12})}
wall('Eje 7',[18.46,3.43],[18.46,-1.68],M);glass('Lateral del estar',[18.46,4.85],[18.46,3.43],1,'fixed');
/* ---------- estar: ocho hojas y columnas ---------- */
glass('Ventanal del estar 1',[23.17,4.85],[18.46,4.85],4);glass('Ventanal del estar 2',[27.88,4.85],[23.17,4.85],4,'sliding',{pct:45});
for(const x of [23.17,27.88,32.59])kit('Columna',X(x),4.55,G,0,[[0,0,0,.24,.24,H,0xe9e6de,.11]],PB);
wall('Eje 9',[27.88,1.95],[27.88,-1.68],M);glass('Puerta de galería',[27.88,-1.68],[27.88,-3.12],1);glass('Ventanal sobre galería',[27.88,4.85],[27.88,1.95],2);
/* ---------- fachada sur vidriada y acceso ---------- */
wall('Acceso de servicio',[7.98,-3.22],[9.6,-3.22],M,[door(-.15,.9,2.1)]);glass('Galería sur',[9.6,-3.5],[18.2,-3.5],5,'fixed');wall('Antepecho este',[18.2,-3.42],[18.56,-3.42]);
wall('Acceso principal',[18.46,-3.75],[18.46,-5.9],M,[door(0,1.7,Math.min(H-.1,2.45),{operation:'pivot',styleId:'bl-carp3-walnut'})]);
wall('Toilette oeste',[21.3,-3.15],[21.3,-5.0],M);wall('Toilette sur',[21.3,-4.95],[23.17,-4.95],M);wall('Toilette este',[23.17,-3.15],[23.17,-4.95],M);wall('Toilette frente',[21.3,-3.15],[23.17,-3.15],'plaster',[door(.3,.75,2.1)],{t:.1});glass('Patio del hall',[21.3,-5.0],[21.3,-5.84],1,'fixed');
glass('Ventanal sur del estar',[23.25,-3.5],[27.8,-3.5],3,'fixed');
/* ---------- cocina ---------- */
glass('Cocina oeste',[16.4,-6.0],[16.4,-11.46],3,'fixed');glass('Cocina norte',[16.5,-5.98],[18.4,-5.98],1,'fixed');glass('Cocina sur',[16.4,-11.46],[19.95,-11.46],2,'fixed');
const small=o=>win(o,.8,1.0,1.1);wall('Cocina · fachada sur',[19.95,-11.15],[26.75,-11.15],M,[small(X(21.6-23.35)),small(X(22.6-23.35)),small(X(24.35-23.35))]);wall('Cocina · fachada norte',[26.75,-5.94],[21.2,-5.94],M,[small(X(23.975-24.35))]);
wall('Cocina · fachada este',[26.65,-11.15],[26.65,-5.94],M,[door(-2.05,.95,2.1,{styleId:'bl-carp3-black-glazed'}),win(-.95,.9,1.0,1.1)]);wall('Despensa',[23.17,-7.2],[23.17,-11.05],'plaster',[],{t:.14});
/* ---------- quincho ---------- */
wall('Eje 10',[32.6,2.6],[32.6,-1.68],M);wall('Baño de quincho',[29.45,1.9],[29.45,-1.68],'plaster',[door(.95,.75,2.1)],{t:.12});wall('Baño de quincho norte',[27.95,1.9],[29.45,1.9],'plaster',[],{t:.12});wall('Baño de quincho sur',[27.95,-1.62],[29.45,-1.62],'plaster',[win(.3,.5,1.5,.6)],{t:.12});
kit('Parrilla y mesada',X(32.2),.45,G,90,[[0,0,0,3.5,.62,.88,0x6d706d],[0,0,.88,3.55,.66,.05,0x2f3438],[1.2,0,.93,.95,.6,H-.95,0x8b5a43],[1.2,-.305,1.0,.75,.02,.55,0x151718],[-.6,0,.90,.55,.4,.04,0xbfc6c8]],PB);
/* ---------- techos ---------- */
if(p.techo){const z=G+H,t=p.losa,put=(n,a,b,c,d,o)=>{slab0(n,a,b,c,d,z,t,'plaster',3,{kind:'roof',...o});slab0(n+' · grava',a+.25,b-.25,c+.25,d-.25,z+t,.02,'gravel',2.5,{kind:'roof'})};
 for(const r of roofs(p)){if(!r.cut)put(r.name,r.x0,r.x1,r.y0,r.y1);else{put(r.name,r.x0,r.x1,r.y0,r.cut.y1);put('Losa del acceso',r.x0,r.cut.x0,r.cut.y1,r.y1)}}
 kit('Tanque y chimenea',X(22),-7.6,z+t,0,[[0,0,0,2.2,1.6,.9,0xdedbd2],[X(10.2),8.05,0,.9,.7,1.1,0xdedbd2]],{name:'Cubierta',elevation:+z.toFixed(2)})}
/* ---------- equipamiento ---------- */
const at=(n,x,y,r,parts,z=G+.015)=>kit(n,X(x),y,z,r,parts,PB);
at('Cama principal',3.75,1.6,-90,bed(1.9,sage));at('Cama dormitorio 2',12.05,1.45,-90,bed(1.7,terra));at('Cama dormitorio 3',17.3,1.45,-90,bed(1.7,0x6f8794));
const desk=[[0,0,.70,2.2,.55,.04,oak,.01],[-1,0,0,.05,.5,.70,dark],[1,0,0,.05,.5,.70,dark],[.4,.1,.74,.5,.03,.34,0x14181b]];
at('Escritorio',.6,1.4,90,desk);at('Escritorio',11.9,-1.3,180,desk);at('Escritorio',17.2,-1.3,180,desk);at('Silla',1.2,1.6,-90,chair(sage));at('Silla',12.5,-.6,0,chair(sage));at('Silla',17.8,-.6,0,chair(sage));
{const q=[];for(let i=0;i<9;i++)q.push([-3+i*.75,0,0,.73,.55,Math.min(2.35,H-.1),oak,.008]);kit('Placard del pasillo',X(3.55),-2.82,G,0,q.map(v=>[v[0]*K,v[1],v[2],v[3]*K,...v.slice(4)]),PB)}
const bath=[[0,0,.45,1.3,.48,.36,oak],[0,0,.81,1.35,.52,.04,white],[0,0,.85,.42,.34,.10,white,.04],[0,.25,1.15,1.2,.03,.85,0xb9c9cf]],wc=[[0,.1,0,.36,.5,.40,white,.07],[0,.36,.1,.38,.16,.68,white,.04]];
at('Lavatorio principal',5.35,.6,90,bath);/* Al abrir la puerta de un baño se ve el lavatorio con su espejo; el inodoro va contra la pared (1 cm) y fuera de la línea de la puerta. */
at('Lavatorio 2',8.31,-.92,90,bath);at('Lavatorio 3',13.56,-.92,90,bath);at('Inodoro',7.38,-1.17,180,wc);at('Inodoro',8.48,.5,90,wc);at('Inodoro',13.73,.5,90,wc);at('Inodoro',21.75,-4.4,180,wc);at('Lavatorio de toilette',22.6,-4.63,180,[[0,0,.45,.6,.4,.36,oak],[0,0,.81,.62,.42,.04,white],[0,0,.85,.34,.28,.10,white,.04],[0,.2,1.15,.6,.03,.85,0xb9c9cf]]);at('Lavatorio de quincho',28.21,-.84,90,[[0,0,.45,.6,.4,.36,oak],[0,0,.81,.62,.42,.04,white],[0,0,.85,.34,.28,.10,white,.04],[0,.2,1.15,.6,.03,.85,0xb9c9cf]]);at('Inodoro',28.43,1.39,90,wc);at('Bañera',7.35,1.75,90,[[0,0,0,1.6,.8,.55,white,.12]]);
at('Alfombra',20.55,3.05,0,[[0,0,0,3.0,2.6,.02,0xe3dccd]]);at('Sofá',20.6,3.95,0,sofa(2.4,grey,false),G+.03);at('Sillón',19.45,2.7,90,sofa(1.05,linen,false),G+.03);at('Mesa baja',20.75,2.7,0,[[0,0,.05,1.0,.6,.28,oak,.03]],G+.03);
at('Mesa de comedor',25.3,2.9,0,[[0,0,.70,2.9,1.15,.05,oak,.02],[-1.1,0,0,.08,.8,.70,dark],[1.1,0,0,.08,.8,.70,dark],[0,0,.75,.36,.36,.09,white,.04]]);
for(const x of [-.9,0,.9])for(const s of [-1,1])kit('Silla',X(25.3)+x,2.9+s*.82,G+.015,s>0?0:180,chair(linen),PB);for(const s of [-1,1])kit('Silla',X(25.3)+s*1.75,2.9,G+.015,s>0?-90:90,chair(linen),PB);
for(const x of [-.8,0,.8])kit('Lámpara colgante',X(25.3)+x,2.9,G+Math.min(1.6,H-.9),0,[[0,0,0,.28,.28,.20,dark,.09],[0,0,.20,.012,.012,Math.max(.1,H-Math.min(1.6,H-.9)-.2),dark]],PB);
{const q=[],h=Math.min(2.2,H-.15);q.push([0,0,0,6.3,.55,.06,oak],[0,0,h,6.3,.55,.05,oak]);for(let i=0;i<=8;i++)q.push([-3.15+i*.7875,0,.06,.04,.55,h-.06,oak]);for(let j=1;j<5;j++)q.push([0,.05,j*h/5,6.3,.42,.03,oak]);for(let i=0;i<26;i++)q.push([-3+i*.236,.02,(1+i%4)*h/5+.03,.12,.24,.20+(i%3)*.05,[terra,sage,linen,0x6f8794,dark][i%5]]);at('Biblioteca',23.17,-1.33,0,q)}
at('Hogar',23.17,.7,90,[[0,0,0,1.8,.36,H,0xdedbd2],[0,-.18,.45,1.2,.02,.5,0x15181a],[0,.18,.45,1.2,.02,.5,0x15181a]],G);
at('Isla de cocina',19.65,-8.65,90,[[0,0,0,1.6,.85,.88,0x4a5a52,.01],[0,0,.88,1.7,.95,.05,white,.012],[0,0,.93,.6,.52,.012,dark]]);
at('Mesada en U',17.1,-8.5,90,[[0,0,0,4.6,.62,.86,0x4a5a52],[0,0,.86,4.65,.66,.05,white],[.9,0,.88,.9,.42,.04,0xbfc6c8],[-2.0,-.95,0,.62,1.6,.86,0x4a5a52],[-2.0,-.95,.86,.66,1.65,.05,white]]);
at('Barra',21.6,-9.2,90,[[0,0,0,3.6,.7,.98,oak,.01],[0,0,.98,3.75,.85,.05,white,.012]]);for(const y of [-10.1,-9.2,-8.3])at('Banqueta',22.4,y,0,[[0,0,.62,.36,.36,.05,oak,.02],[0,0,0,.05,.05,.62,dark],[0,0,0,.34,.34,.02,dark]]);
at('Despensa',24.0,-9.3,90,[[0,0,0,3.4,.6,2.1,oak,.01]]);at('Heladeras',19.95,-10.75,0,[[-.38,0,0,.74,.7,1.95,0xc3c9cb,.02],[.38,0,0,.74,.7,1.95,0xc3c9cb,.02]]);
/* ---------- exterior ---------- */
for(const [x,y,r] of [[16.2,10.6,-90],[16.2,9.6,-90],[29.2,6.3,35],[30.6,6.3,35]])kit('Reposera',X(x),y,G,r,lounger,null);
for(const [x,y,r] of [[23.3,6.1,20],[24.7,6.1,-25]])kit('Sillón de exterior',X(x),y,G,r+180,sofa(1.05,linen,false),null);kit('Sillón de patio',X(-3),0,.04,120,sofa(1.05,sage,false),null);
car(X(-2.6),-11.2,-90,'#6d2f2a');car(X(.4),-11.2,-90,'#5d6b70');
const t=(id,x,y,w,h,z)=>plant(id,X(x),y,w,h,z);
t('ent-platano',8.2,-9.6,6.6,8.2);t('ent-tilo',11.2,-8.6,4.6,6.6);t('ent-olivo',13.2,-10.4,4.2,4.4);t('ent-olivo',-3.9,-1.7,3.4,4.2,.04);t('ent-abedul',-4.2,4.0,2.6,5.4,.04);t('ent-boj',-4.3,1.8,1.2,1.0,.04);t('ent-adelfa',-3.6,-2.7,1.3,1.1,.04);
t('ent-tilo',30.4,-9.6,5.4,7.4);t('ent-boj',29.4,-6.4,1.4,1.1);t('ent-adelfa',24.4,-4.9,1.2,1.0);t('ent-adelfa',25.6,-4.8,1.4,1.1);t('ent-boj',26.8,-4.6,1.0,.8);t('ent-abedul',35.6,-2.0,3.0,6.8);t('ent-platano',36,8,6.4,8.6);t('ent-cipres',-6.6,-6,1.4,7.4);t('ent-cipres',-6.6,-8.6,1.4,7);t('ent-cipres',-6.6,-11.2,1.4,7.2);
for(let i=0;i<4;i++)t('ent-gramineas',5.3+i*.75,3.05,.8,1.1,G);for(const x of [8.4,9.1,13.7,14.3])t('ent-gramineas',x,3.1,.7,1.0,G);for(let i=0;i<8;i++)t('ent-gramineas',-4.7+i*.5,4.7,.8,.9,.04);
t('ent-mujer-bolso',22.0,6.4,.58,1.68,G);t('ent-pareja',12.6,-5.1,1.15,1.76,.05);
turn(B,[['Ducha',0,'right','in'],['Pasillo · dormitorio 2',0,'left','in'],['Pasillo · dormitorio 3',0,'left','in'],['Acceso de servicio',0,'left','in'],['Toilette frente',0,'left','out'],['Cocina · fachada este',0,'left','in'],['Baño de quincho',0,'left','out']]);
return finish('Casa Pilar',B);
}
