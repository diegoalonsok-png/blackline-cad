/* Blackline · baños con sus vistas (26 dic 2026). A cada baño propio le suma, debajo de la planta, las cuatro vistas interiores
   de sus paredes: revestimiento con su despiece, artefactos de frente, puertas, ventanas, mamparas, niveles y cota total.
   Toma los artefactos de scripts/ambientes-vistas-datos.json (sacados de scripts/ambientes.py) y la planta del DXF de cada baño.
   Uso: node scripts/ambientes-vistas.mjs   → assets/ambientes/v1/amb-bano-vista-NN.{dxf,svg} y su lugar en index.json; después node scripts/ambientes-dwg.mjs amb-bano-vista */
import {readFileSync,writeFileSync} from 'node:fs';
const R=new URL('../',import.meta.url),D=new URL('assets/ambientes/v1/',R),data=JSON.parse(readFileSync(new URL('scripts/ambientes-vistas-datos.json',R),'utf8'));
/* Los baños que llevan vistas: completos, con artefactos contra las paredes. */
export const PICK=['amb-bano-01','amb-bano-02','amb-bano-03','amb-bano-05','amb-bano-07','amb-bano-08','amb-bano-10','amb-bano-12'];
const H=2.60,TILE=2.10,SLAB=.15,F=v=>Math.round(v*1e4)/1e4,dec=v=>v.toFixed(2).replace('.',',');
const SIDES=['N','E','S','W'],LET={N:'A',E:'B',S:'C',W:'D'},NAME={N:['north','norte'],E:['east','este'],S:['south','sur'],W:['west','oeste']};
/** Del plano a la vista de una pared, mirada desde adentro: u a lo largo (de izquierda a derecha), d la distancia a la pared. */
function onWall(k,W,Dp){return {N:(x,y)=>[x,Dp-y],E:(x,y)=>[Dp-y,W-x],S:(x,y)=>[W-x,y],W:(x,y)=>[y,x]}[k]}
const lenOf=(k,W,Dp)=>k==='N'||k==='S'?W:Dp;
/** La pared contra la que apoya un artefacto, por su giro: mira hacia +y girado. */
const backOf=r=>({0:'S',180:'N','-180':'N',90:'E','-90':'W',270:'W'})[String(((Math.round(r)%360)+540)%360-180)]??null;
/** Rectángulos que tapan el revestimiento en la vista: u0,z0,u1,z1. */
function draw(id){const B=data[id],{W,D:Dp,t,fx}=B,V={};
 for(const k of SIDES){const L=lenOf(k,W,Dp),M=onWall(k,W,Dp),poly=[],lines=[],glass=[],texts=[],hide=[],wet=[];let counter=0;
  const P=(l,pts,close=true)=>poly.push([l,pts.map(([u,z])=>[F(u),F(z)]),close]),Rc=(l,u0,z0,u1,z1)=>P(l,[[u0,z0],[u1,z0],[u1,z1],[u0,z1]]),at=(u,pts)=>pts.map(([a,z])=>[u+a,z]);
  const along=(x0,y0,x1,y1)=>{const a=M(x0,y0),b=M(x1,y1);return [Math.min(a[0],b[0]),Math.max(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[1],b[1])]};
  for(const [n,a] of fx){
   if(n==='shower'){const [x0,y0,x1,y1,w='N',pan=true]=a,[u0,u1,d0]=along(x0,y0,x1,y1);if(d0>.05)continue;wet.push([u0,u1]);if(pan!==false){Rc('VISTA',u0,0,u1,.05);hide.push([u0,0,u1,.05])}
    if(w===k){const u=(u0+u1)/2;P('VISTA',[[u-.012,1.10],[u+.012,1.10],[u+.012,2.04],[u-.012,2.04]]);P('VISTA',at(u,[[-.07,1.04],[.07,1.04],[.07,1.16],[-.07,1.16]]));P('VISTA',at(u,[[-.004,1.12],[.12,1.14],[.12,1.16],[-.004,1.15]]));P('VISTA',at(u,[[-.13,2.03],[.13,2.03],[.13,2.06],[-.13,2.06]]));P('VISTA',at(u,[[-.02,2.06],[.02,2.06],[.02,2.13],[-.02,2.13]]));hide.push([u-.13,1.04,u+.13,2.13])}}
   else if(n==='glass'){const [x0,y0,x1,y1]=a,[u0,u1,d0,d1]=along(x0,y0,x1,y1);if(u1-u0<.03){if(d0<.05){Rc('VIDRIO',u0-.006,.05,u0+.006,2.0)}}else if(d1-d0<.03&&d0<1.6){glass.push([u0,u1]);Rc('VIDRIO',u0,.05,u1,2.0);lines.push(['VIDRIO',[u0+(u1-u0)*.18,1.35,u0+(u1-u0)*.32,1.65]],['VIDRIO',[u0+(u1-u0)*.26,1.25,u0+(u1-u0)*.42,1.6]])}}
   else if(n==='wc'||n==='bidet'||n==='basin'||n==='towel'){const [x,y,r=0]=a;if(backOf(r)!==k)continue;const [u,d]=M(x,y);if(d>.25)continue;
    if(n==='wc'){const tank=a[3]!==false;if(tank){P('SANITARIOS',at(u,[[-.11,0],[-.13,.12],[-.18,.33],[-.19,.40],[.19,.40],[.18,.33],[.13,.12],[.11,0]]));Rc('SANITARIOS',u-.19,.40,u+.19,.43);P('SANITARIOS',at(u,[[-.18,.43],[.18,.43],[.18,.78],[.16,.80],[-.16,.80],[-.18,.78]]));Rc('SANITARIOS',u-.20,.80,u+.20,.83);Rc('GRIFERIA',u-.03,.83,u+.03,.845);hide.push([u-.2,0,u+.2,.845])}
     else{P('SANITARIOS',at(u,[[-.18,.42],[.18,.42],[.17,.30],[.12,.20],[-.12,.20],[-.17,.30]]));Rc('SANITARIOS',u-.18,.42,u+.18,.45);Rc('GRIFERIA',u-.12,1.0,u+.12,1.16);Rc('GRIFERIA',u-.1,1.03,u-.005,1.13);Rc('GRIFERIA',u+.005,1.03,u+.1,1.13);hide.push([u-.18,.2,u+.18,.45],[u-.12,1.0,u+.12,1.16])}}
    else if(n==='bidet'){P('SANITARIOS',at(u,[[-.11,0],[-.13,.12],[-.18,.33],[-.18,.38],[.18,.38],[.18,.33],[.13,.12],[.11,0]]));Rc('SANITARIOS',u-.18,.38,u+.18,.40);Rc('GRIFERIA',u-.02,.40,u+.02,.47);P('GRIFERIA',at(u,[[-.07,.465],[.07,.465],[.07,.48],[-.07,.48]]));hide.push([u-.18,0,u+.18,.48])}
    else if(n==='towel'){const w=a[3]??.55;Rc('GRIFERIA',u-w/2,1.20,u+w/2,1.225);for(const s of [-1,1])Rc('GRIFERIA',u+s*(w/2-.04)-.012,1.18,u+s*(w/2-.04)+.012,1.245);hide.push([u-w/2,1.18,u+w/2,1.245])}
    else{const w=a[3]??.5,top=fx.find(q=>q[0]==='top'&&(()=>{const [a0,a1,d0]=along(...q[1].slice(0,4));return d0<.05&&u>a0-.01&&u<a1+.01})());if(top){/* bacha bajo mesada */P('SANITARIOS',at(u,[[-w/2+.02,.85],[-w/2+.04,.72],[w/2-.04,.72],[w/2-.02,.85]]),false)}else{P('SANITARIOS',at(u,[[-w/2,.80],[w/2,.80],[w/2,.88],[-w/2,.88]]));P('SANITARIOS',at(u,[[-w/2+.04,.80],[-.07,.62],[-.06,0],[.06,0],[.07,.62],[w/2-.04,.80]]),false);P('VISTA',at(u,[[-w/2,1.10],[w/2,1.10],[w/2,1.80],[-w/2,1.80]]));P('VISTA',at(u,[[-w/2+.02,1.12],[w/2-.02,1.12],[w/2-.02,1.78],[-w/2+.02,1.78]]));hide.push([u-w/2,0,u+w/2,1.8])}
     const z=top?.89:.88;Rc('GRIFERIA',u-.02,z,u+.02,z+.19);P('GRIFERIA',at(u,[[.02,z+.15],[.11,z+.175],[.11,z+.19],[.02,z+.19]]));hide.push([u-.02,z,u+.11,z+.19])}}
   else if(n==='top'){const [x0,y0,x1,y1]=a,[u0,u1,d0,d1]=along(x0,y0,x1,y1);if(d0>.05||u1-u0<.3)continue;counter=1;/* mesada que corre por otra pared: en esta se ve sólo su costado, sin espejo */if(d1-d0>u1-u0+.05){Rc('MESADAS',u0,.85,u1,.89);Rc('MESADAS',u0+.01,.40,u1-.01,.85);hide.push([u0,.40,u1,.89]);continue}Rc('MESADAS',u0,.85,u1,.89);/* mueble suspendido con puertas */Rc('MESADAS',u0+.01,.40,u1-.01,.85);const n_=Math.max(1,Math.round((u1-u0)/.5));for(let i=1;i<n_;i++)lines.push(['MESADAS',[u0+(u1-u0)*i/n_,.40,u0+(u1-u0)*i/n_,.85]]);for(let i=0;i<n_;i++){const c=u0+(u1-u0)*(i+.5)/n_;Rc('GRIFERIA',c-.06,.78,c+.06,.795)}
    /* espejo sobre la mesada */if(d1-d0>=.35){Rc('VISTA',u0+.05,1.10,u1-.05,1.90);Rc('VISTA',u0+.07,1.12,u1-.07,1.88)}hide.push([u0,.40,u1,.89]);if(d1-d0>=.35)hide.push([u0+.05,1.10,u1-.05,1.90])}
   else if(n==='tub'){const [x,y,r=0,l=1.7,w=.75,kind='free']=a,c=Math.cos(r*Math.PI/180),s=Math.sin(r*Math.PI/180),C=[[-l/2,-w/2],[l/2,-w/2],[l/2,w/2],[-l/2,w/2]].map(([p,q])=>[x+p*c-q*s,y+p*s+q*c]),U=C.map(q=>M(...q)),u0=Math.min(...U.map(q=>q[0])),u1=Math.max(...U.map(q=>q[0])),d0=Math.min(...U.map(q=>q[1]));if(d0>1.3)continue;
    if(kind==='free'||kind==='oval'){const m=(u0+u1)/2,h=(u1-u0)/2;P('SANITARIOS',[[u0+.06,.06],[u0,.50],[u0+.02,.56],[u1-.02,.56],[u1,.50],[u1-.06,.06]].map(([u,z])=>[F(u),z]));for(const q of [u0+.12,u1-.12])Rc('SANITARIOS',q-.035,0,q+.035,.06);lines.push(['SANITARIOS',[u0+.01,.52,u1-.01,.52]]);hide.push([u0,0,u1,.56]);if(Math.abs(h)>.1&&d0<.3){Rc('GRIFERIA',m-.02,.56,m+.02,.82)}}
    else{Rc('SANITARIOS',u0,0,u1,.55);lines.push(['SANITARIOS',[u0,.50,u1,.50]]);Rc('VISTA',u0,0,u1,.08);hide.push([u0,0,u1,.55]);if(d0<.1){const m=u1-.25;Rc('GRIFERIA',m-.05,.70,m+.05,.76);Rc('GRIFERIA',m-.012,.76,m+.012,.86)}}}
   else if(n==='cut'){const [x0,y0,x1,y1]=a,on={S:y1<=1e-6,N:y0>=Dp-1e-6,W:x1<=1e-6,E:x0>=W-1e-6}[k];if(!on)continue;const [u0,u1]=along(x0,y0,x1,y1);if(u1-u0<.3)continue;
    /* ¿puerta o ventana? */const win=fx.some(q=>q[0]==='win'&&(()=>{const s_=q[1][0];if(typeof s_==='string')return s_===k&&Math.abs((k==='N'||k==='S'?q[1][1]:q[1][1])-(k==='N'?x0:k==='S'?x0:y0))<.02;return false})());
    if(win)continue;Rc('PUERTAS',u0,0,u1,2.05);Rc('PUERTAS',u0+.05,0,u1-.05,2.0);Rc('PUERTAS',u0+.09,.12,u1-.09,1.95);const hu=u1-.16;Rc('GRIFERIA',hu-.06,1.0,hu+.02,1.025);hide.push([u0,0,u1,2.05])}
   else if(n==='win'){let [s_,a0,a1,leaves=2]=a;if(typeof s_!=='string'){const [x0,y0,x1,y1]=s_;const side=y1<=1e-6?'S':y0>=Dp-1e-6?'N':x1<=1e-6?'W':x0>=W-1e-6?'E':null;if(side!==k)continue;const q=along(x0,y0,x1,y1);a0=q[0];a1=q[1];leaves=a1;leaves=a[3]??2}else{if(s_!==k)continue;const p=k==='N'?[M(a0,Dp)[0],M(a1,Dp)[0]]:k==='S'?[M(a0,0)[0],M(a1,0)[0]]:k==='E'?[M(W,a0)[0],M(W,a1)[0]]:[M(0,a0)[0],M(0,a1)[0]];a0=Math.min(...p);a1=Math.max(...p)}
    const sill=a1-a0>1.2?1.10:1.40,top=2.05;Rc('VENTANAS',a0,sill,a1,top);Rc('VENTANAS',a0+.04,sill+.04,a1-.04,top-.04);for(let i=1;i<leaves;i++){const u=a0+(a1-a0)*i/leaves;Rc('VENTANAS',u-.02,sill+.04,u+.02,top-.04)}Rc('VENTANAS',a0-.03,sill-.03,a1+.03,sill);hide.push([a0-.03,sill-.03,a1+.03,top])}}
  /* Revestimiento: hiladas de 0,30 m y juntas cada 0,60 m hasta 2,10 m, y hasta el cielorraso donde está la ducha. */
  const seg=(a,b,fixed,vert)=>{let s=[[a,b]];for(const h of hide){const [p0,q0,p1,q1]=vert?[h[1],h[0],h[3],h[2]]:h;if(fixed<=q0+1e-6||fixed>=q1-1e-6)continue;s=s.flatMap(([x,y])=>y<=p0||x>=p1?[[x,y]]:[...(x<p0?[[x,p0]]:[]),...(y>p1?[[p1,y]]:[])])}return s.filter(([x,y])=>y-x>.02)};
  const tiled=(u,z)=>z<=TILE+1e-6||wet.some(([a,b])=>u>a-1e-6&&u<b+1e-6);
  for(let z=.30;z<H-.01;z+=.30){const ranges=z<=TILE+1e-6?[[0,L]]:wet;for(const [a,b] of ranges)for(const [x,y] of seg(a,b,z,false))lines.push(['VISTA-REVEST',[x,z,y,z]])}
  for(let u=.60;u<L-.02;u+=.60){const top=wet.some(([a,b])=>u>a&&u<b)?H:TILE;for(const [x,y] of seg(0,top,u,true))lines.push(['VISTA-REVEST',[u,x,u,y]])}
  for(const [x,y] of seg(0,L,TILE,false))if(!wet.some(([a,b])=>x>=a-1e-6&&y<=b+1e-6))lines.push(['VISTA',[x,TILE,y,TILE]]);
  V[k]={L,poly,lines,glass,counter,wet:wet.length>0}}
 return V}
/* ---------- DXF ---------- */
const NEW=[['VISTA',7,25],['VISTA-CORTE',8,50],['VISTA-REVEST',9,9]];
function write(id){const B=data[id],{W,D:Dp,t}=B,V=draw(id),src=readFileSync(new URL(id+'.dxf',D),'latin1').replace(/\r\n/g,'\n').split('\n');
 const hi=src.findIndex(l=>l==='$HANDSEED');let h=parseInt(src[hi+2],16);const N=()=>(h++).toString(16).toUpperCase(),out=[],e=(...a)=>{for(let i=0;i<a.length;i+=2)out.push(String(a[i]).padStart(3,' '),String(a[i+1]))};
 const ms=(()=>{for(let i=0;i<src.length;i++)if(src[i]==='*Model_Space'&&src[i-1]==='  2'){for(let j=i;j>0;j--)if(src[j]==='BLOCK_RECORD')return src[j+2]}})(),head=(t_,l)=>e(0,t_,5,N(),330,ms,100,'AcDbEntity',8,l);
 const pl=(l,P,close=true)=>{head('LWPOLYLINE',l);e(100,'AcDbPolyline',90,P.length,70,close?1:0);for(const [x,y] of P)e(10,F(x),20,F(y))},ln=(l,s)=>{head('LINE',l);e(100,'AcDbLine',10,F(s[0]),20,F(s[1]),30,0,11,F(s[2]),21,F(s[3]),31,0)},
  tx=(s,x,y,hh,al=0)=>{head('TEXT','TEXTOS');e(100,'AcDbText',10,F(x),20,F(y),30,0,40,hh,1,s,7,'OpenSans',...(al?[72,al,11,F(x),21,F(y),31,0]:[]),100,'AcDbText',...(al?[73,2]:[]))},
  hatch=(l,loops)=>{head('HATCH',l);e(62,253,100,'AcDbHatch',10,0,20,0,30,0,210,0,220,0,230,1,2,'SOLID',70,1,71,0,91,loops.length);loops.forEach((P,i)=>{e(92,i?16:1|2,72,0,73,1,93,P.length);for(const [x,y] of P)e(10,F(x),20,F(y));e(97,0)});e(75,0,76,1,98,0)};
 /* Lugar de las vistas: dos filas de dos, debajo de las cotas de la planta. */
 const gap=1.25,row=H+2*SLAB+1.05,top0=-t-1.35-SLAB-H,X=[0,Math.max(W,Dp)+2*t+gap],place={N:[X[0],top0],E:[X[1],top0],S:[X[0],top0-row],W:[X[1],top0-row]};
 for(const k of SIDES){const v=V[k],[ox,oz]=place[k],T=([u,z])=>[ox+u,oz+z],L=v.L;
  const outer=[[-t,-SLAB],[L+t,-SLAB],[L+t,H+SLAB],[-t,H+SLAB]].map(T),inner=[[0,0],[L,0],[L,H],[0,H]].map(T);hatch('VISTA-CORTE',[outer,inner]);pl('VISTA-CORTE',outer);pl('VISTA',inner);
  for(const [l,P,c] of v.poly)pl(l,P.map(T),c);for(const [l,s] of v.lines){const a=T([s[0],s[1]]),b=T([s[2],s[3]]);ln(l,[...a,...b])}
  /* Niveles a la derecha. */const lv=[[0,'±0,00'],...(v.counter?[[.89,'+0,89']]:[]),[TILE,'+2,10'],[H,'+'+dec(H)]],ux=L+t+.18;for(const [z,s] of lv){const [x,y]=T([ux,z]);pl('VISTA',[[x,y],[x+.07,y+.08],[x-.07,y+.08]]);ln('VISTA',[x-.12,y,x+.32,y]);tx(s,x+.1,y+.03,.08)}
  /* Cota total abajo, de filo a filo de pared. */const zc=-SLAB-.32,[a0,b0]=[T([0,zc]),T([L,zc])];ln('COTAS',[a0[0],a0[1],b0[0],b0[1]]);for(const p of [a0,b0]){ln('COTAS',[p[0],p[1]+.32-.05,p[0],p[1]-.06]);ln('COTAS',[p[0]-.045,p[1]-.045,p[0]+.045,p[1]+.045])}tx(dec(L),(a0[0]+b0[0])/2,a0[1]+.05,.09,1);
  const [tx0,ty0]=T([0,-SLAB-.68]);tx('VISTA '+LET[k],tx0,ty0,.15);tx('Pared '+NAME[k][1],tx0,ty0-.2,.09)}
 /* En la planta: la llave de vistas en el lugar más libre del piso. */
 const foot=[];for(const [n,a] of B.fx){if(n==='shower'||n==='top'||n==='rect'||n==='closet')foot.push([Math.min(a[0],a[2]),Math.min(a[1],a[3]),Math.max(a[0],a[2]),Math.max(a[1],a[3])]);else if(n==='tub'){const [x,y,r=0,l=1.7,w=.75]=a,c=Math.abs(Math.cos(r*Math.PI/180)),s=Math.abs(Math.sin(r*Math.PI/180)),hx=(l*c+w*s)/2,hy=(l*s+w*c)/2;foot.push([x-hx,y-hy,x+hx,y+hy])}else if(n==='wc'||n==='bidet'||n==='basin'){const [x,y]=a;foot.push([x-.4,y-.4,x+.4,y+.4])}else if(n==='door'){const [x,y,w]=a;foot.push([x-w,y-w,x+w,y+w])}}
 let best=[W/2,Dp/2],bs=-1;for(let i=1;i<20;i++)for(let j=1;j<20;j++){const x=W*i/20,y=Dp*j/20;let m=Math.min(x,y,W-x,Dp-y);for(const f of foot){const dx=Math.max(f[0]-x,0,x-f[2]),dy=Math.max(f[1]-y,0,y-f[3]);m=Math.min(m,Math.hypot(dx,dy))}if(m>bs){bs=m;best=[x,y]}}
 const [cx,cy]=best,rk=.09;{const P=[];for(let i=0;i<24;i++){const a=i/24*Math.PI*2;P.push([cx+rk*Math.cos(a),cy+rk*Math.sin(a)])}pl('VISTA',P)}
 for(const [k,dx,dy] of [['N',0,1],['E',1,0],['S',0,-1],['W',-1,0]]){const q=[cx+dx*(rk+.11),cy+dy*(rk+.11)],s=[-dy,dx];pl('VISTA',[[q[0],q[1]],[cx+dx*rk+s[0]*.06,cy+dy*rk+s[1]*.06],[cx+dx*rk-s[0]*.06,cy+dy*rk-s[1]*.06]]);tx(LET[k],cx+dx*(rk+.2),cy+dy*(rk+.2)-.035,.07,1)}
 /* Capas nuevas en la tabla y entidades al final de ENTITIES. */
 const li=src.findIndex((l,i)=>l==='LAYER'&&src[i-2]==='TABLE'),cnt=src.indexOf(' 70',li),lay=[];for(const [n,c,w] of NEW){const id_=N();lay.push('  0','LAYER','  5',id_,'330',src[li+2],'100','AcDbSymbolTableRecord','100','AcDbLayerTableRecord','  2',n,' 70','0',' 62',String(c),'  6','Continuous','370',String(w),'390','13','347','21')}
 src[cnt+1]=String(+src[cnt+1]+NEW.length);let end=li;while(!(src[end]==='ENDTAB'&&src[end-1]==='  0'))end++;src.splice(end-1,0,...lay);
 const en=src.findIndex(l=>l==='ENTITIES');let close=en;while(!(src[close]==='ENDSEC'&&src[close-1]==='  0'))close++;src.splice(close-1,0,...out);
 const hs=src.findIndex(l=>l==='$HANDSEED');src[hs+2]=h.toString(16).toUpperCase();
 return src.join('\r\n')}
/* ---------- SVG de muestra: el mismo DXF, dibujado con los colores de las otras láminas de ambientes. ---------- */
export function svgOf(dxf){const s=dxf.replace(/\r\n/g,'\n').split('\n'),E=[];let i=s.indexOf('ENTITIES');
 while(i<s.length-1){if(s[i]==='  0'){const t=s[i+1];if(t==='ENDSEC')break;const g=[];let j=i+2;while(j<s.length-1&&s[j]!=='  0'){g.push([s[j].trim(),s[j+1]]);j+=2}E.push([t,g]);i=j}else i++}
 const X=[],Y=[],num=v=>+v,body={fill:[],line:[],text:[]};
 const SW={MUROS:2.2,'VISTA-CORTE':1.6,PISO:.5,GRIFERIA:.7,VENTANAS:.9,'VISTA-REVEST':.35,VIDRIO:.7,COTAS:.6},COL={PISO:'#8a9299','VISTA-REVEST':'#9aa1a7',VIDRIO:'#5b7f99'};
 const shapes=[];for(const [t,g] of E){const L=g.find(q=>q[0]==='8')?.[1]||'0';
  if(t==='LWPOLYLINE'){const P=[];let close=false;for(let k=0;k<g.length;k++){if(g[k][0]==='10')P.push([num(g[k][1]),num(g[k+1][1])]);if(g[k][0]==='70')close=(+g[k][1]&1)===1}shapes.push(['p',L,P,close])}
  else if(t==='LINE'){const v=c=>num(g.find(q=>q[0]===c)[1]);shapes.push(['p',L,[[v('10'),v('20')],[v('11'),v('21')]],false])}
  else if(t==='CIRCLE'){const v=c=>num(g.find(q=>q[0]===c)[1]);shapes.push(['c',L,[v('10'),v('20')],v('40')])}
  else if(t==='HATCH'){const loops=[];for(let k=0;k<g.length;k++)if(g[k][0]==='93'){const n=+g[k][1],P=[];let m=k+1;while(P.length<n&&m<g.length){if(g[m][0]==='10'){P.push([num(g[m][1]),num(g[m+1][1])]);m+=2}else m++}loops.push(P);k=m-1}shapes.push(['h',L,loops])}
  else if(t==='TEXT'){const v=c=>g.find(q=>q[0]===c)?.[1];const al=+(v('72')||0);shapes.push(['t',L,[num(al?v('11'):v('10')),num(al?v('21'):v('20'))],num(v('40')),v('1'),al])}
  else if(t==='DIMENSION'){const v=c=>num(g.find(q=>q[0]===c)[1]),a=[v('13'),v('23')],b=[v('14'),v('24')],d=[v('10'),v('20')],r=v('50')*Math.PI/180,u=[Math.cos(r),Math.sin(r)],pr=p=>{const s_=(p[0]-d[0])*u[0]+(p[1]-d[1])*u[1];return [d[0]+u[0]*s_,d[1]+u[1]*s_]},A=pr(a),B=pr(b);shapes.push(['d',L,A,B,a,b,Math.hypot(B[0]-A[0],B[1]-A[1]),[v('11'),v('21')],r])}}
 const pts=sh=>sh[0]==='p'?sh[2]:sh[0]==='h'?sh[2].flat():sh[0]==='c'?[[sh[2][0]-sh[3],sh[2][1]-sh[3]],[sh[2][0]+sh[3],sh[2][1]+sh[3]]]:sh[0]==='d'?[sh[2],sh[3],sh[4],sh[5]]:[sh[2]];for(const sh of shapes)for(const [x,y] of pts(sh)){X.push(x);Y.push(y)}
 const g0=Math.max(Math.max(...X)-Math.min(...X),Math.max(...Y)-Math.min(...Y))*.03,x0=Math.min(...X)-g0,x1=Math.max(...X)+g0,y0=Math.min(...Y)-g0,y1=Math.max(...Y)+g0,k=640/Math.max(x1-x0,y1-y0),f=v=>(Math.round(v*10)/10).toString(),P=([x,y])=>f((x-x0)*k)+' '+f((y1-y)*k),W=(x1-x0)*k,H=(y1-y0)*k,esc=t=>t.replace(/&/g,'&amp;').replace(/</g,'&lt;');
 const o=[`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(W)} ${f(H)}" width="${Math.round(W)}" height="${Math.round(H)}"><rect width="100%" height="100%" fill="#fff"/><g stroke="#14181c" fill="none" stroke-linejoin="round" stroke-linecap="round">`];
 for(const sh of shapes.filter(q=>q[0]==='h'))o.push(`<path d="${sh[2].map(l=>'M'+l.map(P).join('L')+'Z').join('')}" fill="#b7bcc0" fill-rule="evenodd" stroke="none"/>`);
 for(const sh of shapes){const w=SW[sh[1]]??1.1,c=COL[sh[1]]?` stroke="${COL[sh[1]]}"`:'';
  if(sh[0]==='p')o.push(`<path d="M${sh[2].map(P).join('L')}${sh[3]?'Z':''}" stroke-width="${w}"${c}${sh[3]&&/^(SANITARIOS|MESADAS|PUERTAS)$/.test(sh[1])?' fill="#fff"':''}/>`);
  else if(sh[0]==='c')o.push(`<circle cx="${P(sh[2]).split(' ')[0]}" cy="${P(sh[2]).split(' ')[1]}" r="${f(sh[3]*k)}" stroke-width="${w}"/>`);
  else if(sh[0]==='d'){const [,,A,B,a,b,len]=sh;o.push(`<path d="M${P(A)}L${P(B)}M${P(a)}L${P(A)}M${P(b)}L${P(B)}" stroke-width=".6"/>`);const m=[(A[0]+B[0])/2,(A[1]+B[1])/2],v=Math.abs(Math.sin(sh[8]))>.5,[px,py]=P(m).split(' ');o.push(`<text x="${px}" y="${py}" dy="-3" font-family="Helvetica,Arial,sans-serif" font-size="9" text-anchor="middle" fill="#14181c" stroke="none"${v?` transform="rotate(-90 ${px} ${py})"`:''}>${len.toFixed(2).replace('.',',')}</text>`)}
  else if(sh[0]==='t'){const [px,py]=P(sh[2]).split(' ');o.push(`<text x="${px}" y="${py}" font-family="Helvetica,Arial,sans-serif" font-size="${f(Math.max(8,sh[3]*k*1.1))}"${sh[5]===1?' text-anchor="middle"':''} fill="#14181c" stroke="none">${esc(sh[4])}</text>`)}}
 return o.join('')+'</g></svg>'}
export function build(){const idx=JSON.parse(readFileSync(new URL('index.json',D),'utf8')),made=[];
 PICK.forEach((id,i)=>{const nid='amb-bano-vista-'+String(i+1).padStart(2,'0'),B=data[id];const dxf=write(id);writeFileSync(new URL(nid+'.dxf',D),dxf,'latin1');writeFileSync(new URL(nid+'.svg',D),svgOf(dxf));
  const n=(v,s)=>v.toFixed(2).replace('.',s),it={id:nid,es:B.es+', con vistas · '+n(B.W,',')+' × '+n(B.D,',')+' m',en:B.en+', with elevations · '+n(B.W,'.')+' × '+n(B.D,'.')+' m',cat:'bathroom',type:'room',w:B.W,d:B.D,views:4};made.push(it)});
 /* index.json va como lo escribe ambientes.py (json de Python, sangría 0): se sacan las fichas viejas de vistas y las nuevas van después del último baño. */
 const num=v=>Number.isInteger(v)?v.toFixed(1):String(v),card=it=>'{\n'+Object.entries(it).map(([k,v])=>JSON.stringify(k)+': '+(typeof v==='number'?num(v):JSON.stringify(v))).join(',\n')+'\n}';
 const keep=idx.items.filter(x=>!x.id.startsWith('amb-bano-vista-')),last=keep.map(x=>x.cat).lastIndexOf('bathroom'),all=[...keep.slice(0,last+1),...made,...keep.slice(last+1)];
 writeFileSync(new URL('index.json',D),'{\n'+['schema','units','license'].map(k=>JSON.stringify(k)+': '+JSON.stringify(idx[k])).join(',\n')+',\n"items": [\n'+all.map(card).join(',\n')+'\n]\n}');return made}
if(import.meta.url===`file://${process.argv[1]}`)console.log(build().length+' baños con vistas')
