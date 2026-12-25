// Casa del patio: vivienda de dos plantas con caja de madera en voladizo, terraza, pileta y jardín. Dibujo propio.
import {builder,finish,GL,grey,linen,oak,dark,white,sage,terra,sofa,chair,bed,lounger,turn} from './kit.mjs';
export function patio(){
const G=.30,L1=3.40,TOP=6.30;const lv=z=>z<0.2?null:z<L1-.45?{name:'Planta baja',elevation:G}:z<TOP-.2?{name:'Planta alta',elevation:L1}:{name:'Cubierta',elevation:TOP};
const B=builder(lv),{R,nid,mat,faces,put,slab,wall,win,door,kit,plant,car}=B;
/* ---------- terreno ---------- */
slab('Césped',-13,13,-15.5,9.5,-.25,.25,'grass',3,{level:null});
slab('Vereda de acceso',1.3,3.5,-15.5,-5.2,0,.06,'concrete-polished',2,{level:null,openings:[0,1,2,3].map(i=>({id:nid(),kind:'opening',offset:0,offsetY:-3.1+i*2.06,w:2.2,d:.10,sill:0,h:.06}))});
slab('Entrada de autos',4.7,8.9,-15.5,-6.4,0,.06,'gravel',2,{level:null});slab('Cochera',4.45,9,-6.4,3.9,0,.10,'concrete-polished',3,{level:null});
/* ---------- zócalo, terraza y pileta ---------- */
slab('Platea',-8.4,4.4,-4.3,4.4,0,.20,'concrete',3);slab('Piso de planta baja',-8,4,-4,4,.20,.10,'wood-light',2.4);
slab('Deck',-10.8,.6,-8.3,-4.3,0,.24,'deck',1.6,{level:null});slab('Umbral',.6,4.4,-5.6,-4.3,0,.24,'travertine',2,{level:null});
const px0=-10.2,px1=-2.2,py0=-12.1,py1=-8.9,t=.4;
slab('Fondo de pileta',px0,px1,py0,py1,-.02,.05,'color-blue-light',1,{level:null});
for(const q of [[px0-t,px1+t,py0-t,py0],[px0-t,px1+t,py1,py1+t+.2],[px0-t,px0,py0,py1],[px1,px1+t,py0,py1]])slab('Borde de pileta',...q,0,.24,'travertine',1.6,{level:null});
kit('Agua',(px0+px1)/2,(py0+py1)/2,.03,0,[[0,0,0,px1-px0,py1-py0,.13,GL]],null);
/* ---------- planta baja ---------- */
const H0=L1-.30-G;
wall('Frente vidriado',[-8,-4],[1.05,-4],G,H0,.18,'plaster',[win(-2.27,4.3,.02,H0-.12,3,'sliding'),win(2.17,4.3,.02,H0-.12,3,'sliding')]);
wall('Acceso',[1.05,-4],[4,-4],G,H0,.18,'wood-walnut',[door(-.25,1.25,2.55,{operation:'pivot',styleId:'bl-carp3-walnut'}),win(.95,.7,.02,2.53)],{s:1.4});
wall('Fondo',[4,4],[-8,4],G,H0,.22,'plaster',[win(3.6,3.0,1.05,1.15,3,'sliding'),win(-.6,1.6,.02,2.4),win(-4.6,.8,1.5,.7,1,'awning')],{s:3});
wall('Lateral oeste',[-8,4],[-8,-4],G,H0,.22,'stone',[win(1.5,2.4,.4,2.0,2)],{s:2.2});
wall('Muro de piedra',[4.1,-6.9],[4.1,4],0,L1,.34,'stone',[],{s:2.2,level:{name:'Planta baja',elevation:G}});wall('Muro de piedra alto',[4.1,-6.9],[4.1,4],L1,TOP+.75-L1,.34,'stone',[{id:900,kind:'opening',offset:3.45,w:1.0,sill:0,h:2.2}],{s:2.2,level:{name:'Planta alta',elevation:L1}});
wall('Tabique de servicio',[.9,1.55],[3.9,1.55],G,H0,.12,'plaster',[door(-.9,.8,2.1)]);wall('Tabique de cocina',[-3.2,1.55],[-3.2,3.9],G,H0,.12,'plaster',[],{});
slab('Escalón',.8,3.2,-6.2,-5.6,0,.12,'travertine',2,{level:null});
/* ---------- entrepiso y planta alta: caja de madera en voladizo ---------- */
const X0=-3.6,X1=9.2,Y0=-6.7,Y1=3.9;
slab('Entrepiso',-8.3,X0,-4.6,4.2,L1-.30,.30,'plaster',3,{level:{name:'Planta alta',elevation:L1}});
slab('Losa en voladizo',X0,X1,Y0,Y1+.3,L1-.30,.26,'plaster',3,{level:{name:'Planta alta',elevation:L1},openings:[{id:nid(),kind:'opening',offset:-1.12,offsetY:3.55,w:4.1,d:1.15,sill:0,h:.3}]});
slab('Piso de planta alta',X0+.1,X1-.15,-5.6,2.35,L1-.04,.04,'wood-oak',2.4,{level:{name:'Planta alta',elevation:L1}});
slab('Piso de terraza',-8.1,X0,-4.4,4,L1,.05,'travertine',1.8,{level:{name:'Planta alta',elevation:L1}});
const H1=TOP-L1;
wall('Frente alto',[X0,-5.7],[X1,-5.7],L1,H1,.18,'wood-walnut',[win(-3.7,4.0,.02,H1-.35,3,'sliding'),win(-.1,1.8,.02,H1-.35,2,'sliding'),win(2.65,2.0,.02,H1-.35,2,'sliding'),win(5.15,.7,.02,H1-.35)],{s:1.5,rot:90,inside:'back'});
wall('Lateral este',[X1-.1,-5.7],[X1-.1,Y1],L1,H1,.20,'wood-walnut',[win(-1.4,3.2,1.0,1.1,3,'sliding'),win(3.2,.8,1.3,.8,1,'awning')],{s:1.5,rot:90});
wall('Fondo alto',[X1,Y1-.1],[X0,Y1-.1],L1,H1,.20,'plaster',[win(-4.2,1.6,1,1.2,2),win(-.2,1.0,1.5,.7,1,'awning'),win(4.2,3.6,.9,1.4,3)],{s:3});
wall('Salida a terraza',[X0+.1,Y1],[X0+.1,-5.7],L1,H1,.20,'wood-walnut',[win(1.7,3.4,.02,2.35,3,'sliding')],{s:1.5,rot:90});
/* Los tres dormitorios y el baño abren al pasillo, que cruza el muro de piedra por un paso. */
wall('Dormitorio principal',[1.35,-5.6],[1.35,1.2],L1,H1,.12,'plaster',[]);wall('Pasillo',[X0+.2,1.2],[X1-.2,1.2],L1,H1,.12,'plaster',[door(2.05,.85,2.1),door(.66,.85,2.1),door(-2.4,.85,2.1)]);
wall('Baño alto',[5.4,1.2],[5.4,Y1-.2],L1,H1,.12,'plaster',[door(-.55,.75,2.1)]);
/* Marco blanco que abraza la caja: es lo que dibuja la fachada. */
slab('Marco lateral oeste',X0,X0+.26,Y0,-5.6,L1-.04,H1+.04,'plaster',3,{level:{name:'Planta alta',elevation:L1}});slab('Marco lateral este',X1-.26,X1,Y0,-5.6,L1-.04,H1+.04,'plaster',3,{level:{name:'Planta alta',elevation:L1}});
/* ---------- cubierta ---------- */
slab('Losa de cubierta',X0,X1,Y0,Y1+.3,TOP,.28,'plaster',3,{kind:'roof'});slab('Grava de cubierta',X0+.35,X1-.35,Y0+.35,Y1,TOP+.28,.03,'gravel',2.5,{kind:'roof'});
for(const q of [[X0,X1,Y0,Y0+.2],[X0,X1,Y1+.1,Y1+.3],[X0,X0+.2,Y0+.2,Y1+.1],[X1-.2,X1,Y0+.2,Y1+.1]])slab('Pretil',...q,TOP+.28,.22,'plaster',3,{kind:'roof'});
{const p=[];for(let i=0;i<5;i++)for(let j=0;j<2;j++){const x=-2.7+i*1.12,y=-.95+j*1.9;p.push([x,y,.16,1.06,1.75,.045,0x1f3247],[x,y,.205,1.0,1.69,.004,0x2f4c69],[x,y,.2095,.012,1.69,.003,0x9fb3c1]);for(let k=-2;k<3;k++)p.push([x,y+k*.33,.2095,1.0,.010,.003,0x9fb3c1]);p.push([x-.4,y,0,.04,1.6,.16,0x8d979c])}kit('Paneles solares',5.4,-.8,TOP+.31,0,p)}
/* ---------- terraza alta y pérgola ---------- */
const rail=(x,y,rot,w)=>put({name:'Baranda de vidrio',type:'railing',x,y,z:L1+.05,rot,w,d:.05,h:1.0,railRise:0,railStyle:'glass',postSpacing:1.4},{name:'Planta alta',elevation:L1});
rail(-6,-4.45,0,4.5);rail(-8.2,-.2,90,8.5);rail(-6,4.05,0,4.5);
{const p=[];for(const [x,y] of [[-2.05,-1.7],[2.05,-1.7]])p.push([x,y,0,.10,.10,2.6,0x2b3237]);for(const y of [-1.7,1.7])p.push([0,y,2.6,4.3,.09,.18,0x2b3237]);for(const x of [-2.1,2.1])p.push([x,0,2.6,.09,3.4,.18,0x2b3237]);for(let i=0;i<19;i++)p.push([-1.95+i*.2167,0,2.63,.045,3.35,.13,0xa8794c]);kit('Pérgola',-8.3,-6.2,.24,0,p,null)}
/* Parasoles verticales de madera junto al acceso */
{const p=[];for(let i=0;i<13;i++)p.push([-1.02+i*.17,0,0,.05,.16,2.86,0x9a6b43]);kit('Parasol de acceso',3.0,-6.45,.24,0,p.slice(6),null);kit('Celosía de la cochera',6.7,3.85,.1,0,Array.from({length:26},(_,i)=>[-2.2+i*.176,0,0,.05,.12,2.98,0x9a6b43]),null)}
{const p=[[0,0,0,.14,.14,3.0,0x2b3237]];kit('Columna',8.85,-6.2,.1,0,p,null)}
/* ---------- escalera ---------- */
put({name:'Escalera',type:'stair',x:-.1+1.75-.5,y:3.2,z:G,rot:0,w:4.0,d:1.0,h:L1-G,styleId:'stair-wood',stepCount:18,stairLayout:'straight',stairBuild:'open',rails:'right',railStyle:'glass',railHeight:.95},{name:'Planta baja',elevation:G});
/* ---------- equipamiento ---------- */
const PB={name:'Planta baja',elevation:G},PA={name:'Planta alta',elevation:L1};
kit('Alfombra',-5.3,-1.6,G,0,[[0,0,0,3.6,2.8,.02,0xe3dccd]],PB);kit('Sofá en L',-5.3,-.35,G+.02,0,sofa(3.0,grey,true),PB);
kit('Mesa baja',-5.6,-1.95,G+.02,0,[[0,0,.30,1.2,.7,.05,oak,.02],[0,0,.05,1.0,.5,.03,oak],[-.5,-.27,0,.04,.04,.30,dark],[.5,-.27,0,.04,.04,.30,dark],[-.5,.27,0,.04,.04,.30,dark],[.5,.27,0,.04,.04,.30,dark],[.2,.05,.35,.30,.22,.04,white],[-.3,-.05,.35,.12,.12,.16,sage,.05]],PB);
for(const [x,a] of [[-7.1,60],[-3.5,-50]])kit('Sillón',x,-2.4,G+.02,a+180,[[0,0,.16,.78,.74,.20,sage,.06],[0,.30,.30,.78,.16,.46,sage,.07],[-.34,0,.30,.12,.70,.26,sage,.05],[.34,0,.30,.12,.70,.26,sage,.05],[0,-.05,.34,.54,.56,.14,sage,.06],...[-1,1].flatMap(p=>[-1,1].map(q=>[p*.32,q*.3,0,.035,.035,.16,oak]))],PB);
kit('Mesa de comedor',-1.2,-1.7,G,0,[[0,0,.70,2.4,1.0,.05,oak,.02],[-.9,0,0,.08,.7,.70,dark],[.9,0,0,.08,.7,.70,dark],[0,0,.75,.32,.32,.09,white,.04],[0,0,.84,.10,.10,.20,sage,.04]],PB);
for(const x of [-.75,0,.75])for(const s of [-1,1])kit('Silla',-1.2+x,-1.7+s*.72,G,s>0?0:180,chair(linen),PB);
for(const x of [-1.9,-1.2,-.5])kit('Lámpara colgante',x,-1.7,G+1.55,0,[[0,0,0,.26,.26,.20,dark,.09],[0,0,.20,.012,.012,H0-1.75,dark]],PB);
kit('Isla de cocina',-5.4,1.5,G,0,[[0,0,0,2.6,.9,.88,0x4a5a52,.01],[0,0,.88,2.75,1.05,.05,white,.012],[.6,.05,.93,.55,.40,.01,dark],[-.7,0,.93,.34,.24,.05,oak,.02],...[-.9,-.3,.3,.9].flatMap(x=>[[x,-.95,.62,.36,.36,.05,oak,.02],[x-.13,-1.08,0,.025,.025,.62,dark],[x+.13,-1.08,0,.025,.025,.62,dark],[x-.13,-.82,0,.025,.025,.62,dark],[x+.13,-.82,0,.025,.025,.62,dark]])],PB);
{const p=[[.25,0,.08,3.9,.6,.80,0x4a5a52],[.25,0,.88,3.9,.64,.04,white],[-2.05,0,.02,.7,.64,2.45,0xb48a5e],[.2,-.02,.92,.6,.42,.02,dark],[-1.2,0,.90,.62,.40,.03,0xbfc6c8],[-1.2,.2,.93,.03,.03,.30,0xbfc6c8],[-1.2,.09,1.21,.03,.24,.03,0xbfc6c8]];for(let i=0;i<6;i++)p.push([-1.3+i*.62,-.305,.12,.60,.012,.72,0x55675e]);kit('Mesada',-5.46,3.55,G,0,p,PB)}
kit('Biblioteca y pantalla',2.92,1.28,G,0,[[0,0,.25,1.9,.40,.36,oak],[0,.06,.95,1.25,.05,.75,0x14181b],[.8,.06,.61,.30,.24,.9,oak],[.8,-.05,.9,.22,.16,.2,terra],[-.8,0,.61,.22,.22,.34,sage,.06]],PB);
kit('Perchero',2.0,-2.6,G,0,[[0,0,0,1.6,1.1,.015,0x9b8d78]],PB);
kit('Cama principal',-1.55,-.05,L1,0,bed(1.8,sage),PA);kit('Alfombra',-1.45,-1.1,L1,0,[[0,0,0,3.0,2.0,.02,0xe3dccd]],PA);kit('Cama simple',2.47,-.05,L1,0,bed(.9,terra).filter((q,i)=>i<4||q[0]<0||i===4+3),PA);kit('Cama simple',6.65,-.05,L1,0,bed(1.0,0x6f8794),PA);
kit('Escritorio',8.4,-3.2,L1,-90,[[0,0,.70,1.6,.65,.04,oak,.01],[-.74,0,0,.05,.6,.70,dark],[.74,0,0,.05,.6,.70,dark],[0,.15,.84,.62,.03,.36,0x14181b],[0,.15,.74,.05,.05,.12,dark]],PA);kit('Silla',7.8,-3.2,L1,90,chair(sage),PA);
kit('Placard',3.1,-5.3,L1,0,[],PA);R.pop();
/* Desde la puerta se ve la bacha con su espejo; el inodoro, contra la pared del fondo. */
kit('Lavatorio',8.72,1.7,L1,-90,[[0,0,.45,.8,.48,.40,oak],[0,0,.85,.82,.52,.04,white],[0,-.02,.89,.44,.34,.10,white,.04],[-.1,.23,1.15,.5,.03,.8,0xb9c9cf]],PA);kit('Bañera',8.18,3.2,L1,0,[[0,0,0,1.6,.75,.55,white,.12]],PA);kit('Inodoro',6.25,3.24,L1,0,[[0,.1,0,.36,.5,.40,white,.07],[0,.36,.1,.38,.16,.68,white,.04]],PA);
/* ---------- exterior ---------- */
for(const x of [-1.3,-.3])kit('Reposera',x,-10.4,.0,x<-1?8:-4,lounger,null);
kit('Juego de terraza',-8.3,-6.2,.24,0,[[0,0,.62,1.7,.9,.04,oak,.015],[-.7,0,0,.06,.6,.62,dark],[.7,0,0,.06,.6,.62,dark]],null);for(const x of [-.45,.45])for(const s of [-1,1])kit('Silla',-8.3+x,-6.2+s*.72,.24,s>0?0:180,chair(dark),null);
kit('Sofá de exterior',-3.6,-5.9,.24,0,sofa(2.4,linen,false),null);kit('Fogonero',-3.6,-7.4,.24,0,[[0,0,0,.95,.95,.34,0x6f716d,.04],[0,0,.34,.55,.55,.03,dark]],null);
kit('Sofá de terraza alta',-6.4,2.6,L1+.05,0,sofa(2.2,grey,false),PA);kit('Mesa baja',-6.4,1.3,L1+.05,0,[[0,0,0,.8,.8,.32,oak,.03]],PA);
{const p=[];for(const x of [-1.6,0,1.6])p.push([x,0,0,1.45,.45,.5,0xdedad0,.02],[x,0,.46,1.35,.36,.05,0x4d4034]);kit('Canteros de terraza',-6,-4.05,L1+.05,0,p,PA)}
for(const x of [-7.9,-7.4,-6.9,-6.2,-5.7,-5.1,-4.6,-4.1])plant('ent-gramineas',x,-4.05,.75,.75,L1+.5,PA);
car(6.7,-2.6,90,'#5d6b70');
/* Verde: dibujos propios de la biblioteca de entorno */
plant('ent-platano',-11.2,6.4,7.4,9.6);plant('ent-tilo',11.0,5.6,5.6,8.2);plant('ent-abedul',-11.8,-3.6,3.8,7.8);plant('ent-abedul',-12.2,-6.2,3.2,6.6);plant('ent-olivo',-.6,-13.6,3.8,4.0);plant('ent-cipres',11.6,-2.2,1.5,7.6);plant('ent-cipres',11.6,-4.8,1.5,7.1);plant('ent-cipres',11.6,-7.4,1.5,7.4);plant('ent-tilo',-3,7.8,5,7.4);
for(let i=0;i<9;i++)plant('ent-gramineas',.55+(i%2)*.3,-14.8+i*.98,1.0,.8+(i%3)*.12);for(let i=0;i<7;i++)plant('ent-boj',4.2,-14.6+i*1.15,1.1,.8);for(let i=0;i<8;i++)plant('ent-adelfa',-12.1+(i%2)*.4,-13.8+i*1.0,1.5,1.25);
for(const [x,y] of [[.2,-4.9],[4.75,-5.6]])kit('Maceta',x,y,.24,0,[[0,0,0,.55,.55,.55,0x565c5e,.05],[0,0,.5,.46,.46,.06,0x4d4034]],null);plant('ent-adelfa',.2,-4.9,1.1,1.25,.75);plant('ent-boj',4.75,-5.6,.9,.9,.75);
plant('ent-pareja',2.4,-9.2,1.15,1.76,.06);plant('ent-mujer-bolso',-4.9,-7.7,.58,1.68,.24);
turn(B,[['Pasillo',0,'left','out'],['Pasillo',1,'right','out'],['Pasillo',2,'right','out'],['Baño alto',0,'right','out']]);
return finish('Casa del patio',B);
}
