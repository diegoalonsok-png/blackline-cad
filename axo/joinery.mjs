/* Blackline · planilla de carpinterías dibujada (24 dic 2026): cada tipo de puerta y ventana en vista y en planta, a 1:50, con código, medidas y cómo abre.
   Devuelve trazos en milímetros de papel, con el origen arriba a la izquierda y la y hacia abajo; el CAD 3D y Axo sólo los pasan a su hoja. */
import {marks} from './marks.mjs';
const T=.15,MAXROWS=18;
/** rows: de openingTypes(). num: medida a texto. most: ancho máximo en mm. {title,note,W,H,prims:[{t:'line'|'text'|'circle',…}],left} o null. */
export function joinery(rows,es,num,most=190,ratio=globalThis.BlacklineUnits?.us?48:50){const us=ratio===48,K=1000/ratio,PV=globalThis.BlacklinePlanView,L=(e,s)=>es?s:e,list=rows.filter(r=>r.w>.2&&r.h>.2).slice(0,MAXROWS);if(!list.length||!PV)return null;const P=[],line=(a,b,c,d,w=.13,dash=0)=>P.push({t:'line',a:[a,b],b:[c,d],w,dash}),text=(x,y,s,h,o={})=>P.push({t:'text',p:[x,y],s,h,...o}),box=(x0,y0,x1,y1,w)=>{line(x0,y0,x1,y0,w);line(x1,y0,x1,y1,w);line(x1,y1,x0,y1,w);line(x0,y1,x0,y0,w)},tick=(x,y)=>line(x-.8,y+.8,x+.8,y-.8,.25);
 const cells=list.map(r=>{const operation=r.op==='double'?'hinged':r.op==='transom'?'awning':r.op==='shutters'?'casement':['grid','arch','louvre'].includes(r.op)?'fixed':r.op,leaves=r.op==='double'?Math.max(2,r.leaves):r.leaves,o={kind:r.kind,offset:0,w:r.w,h:r.h,sill:r.sill||0,operation,leaves,hinge:'left',swing:'out'},plan=PV.opening({x:0,y:0,r:0,t:T},o),deep=Math.max(T,...plan.flatMap(l=>l.pts.map(p=>-p[1])))*K;return {r,o,plan,deep,W:Math.max(r.w*K+28,40)}});
 const lines=[];for(const c of cells){const q=lines.at(-1);if(q&&q.W+c.W<=most){q.l.push(c);q.W+=c.W}else lines.push({l:[c],W:c.W})}
 const W=Math.max(...lines.map(q=>q.W),70);let y=6;for(const q of lines){const top=Math.max(...q.l.map(c=>c.o.sill+c.o.h))*K,deep=Math.max(...q.l.map(c=>c.deep)),yB=y+13+top,yP=yB+9,H=13+top+9+T*K/2+deep+15;let x=0;
  for(const c of q.l){const {r,o}=c,cx=x+(c.W-8)/2+1,X=u=>cx+u*K,Y=z=>yB-z*K,a=X(-o.w/2),b=X(o.w/2),z0=o.sill,z1=o.sill+o.h;
   P.push({t:'circle',c:[x+5.5,y+5.5],r:3.6,w:.25});text(x+5.5,y+6.4,r.id,2.5,{al:'c',b:1});
   line(x+3,yB,x+c.W-3,yB,.35);if(o.sill>.02)text(x+3,yB+2.6,L('F.F.L.','N.P.T.'),1.5);
   box(a,Y(z1),b,Y(z0),.35);const f=.05,n=Math.max(1,o.leaves||1),S=(o.w-2*f)/n;box(X(-o.w/2+f),Y(z1-f),X(o.w/2-f),Y(z0+(o.kind==='door'?0:f)),.13);for(let i=1;i<n;i++){const u=-o.w/2+f+S*i;line(X(u),Y(z1-f),X(u),Y(z0+(o.kind==='door'?0:f)),.18)}
   if(r.op==='grid'){for(let u=.35;u<o.w-.1;u+=.35)line(X(-o.w/2+u),Y(z1-f),X(-o.w/2+u),Y(z0+f),.1);for(let v=.35;v<o.h-.1;v+=.35)line(X(-o.w/2+f),Y(z0+v),X(o.w/2-f),Y(z0+v),.1)}
   for(const m of marks({walls:[{x:0,y:0,r:0,w:50,z:0,h:20,op:[o]}],dir:[0,1]}))for(let i=0;i+1<m.p.length;i++)line(X(m.p[i][0]),Y(m.p[i][2]),X(m.p[i+1][0]),Y(m.p[i+1][2]),m.t==='dash'?.1:.35,m.t==='dash'?1:0);
   const yd=Y(z1)-3.5;line(a,yd,b,yd,.1);tick(a,yd);tick(b,yd);text((a+b)/2,yd-1,num(o.w),2.5,{al:'c'});const xd=b+5;for(const [p,s] of [[z0,z1],...(z0>.02?[[0,z0]]:[])]){line(xd,Y(p),xd,Y(s),.1);tick(xd,Y(p));tick(xd,Y(s));text(xd-.8,(Y(p)+Y(s))/2,num(s-p),2.5,{al:'c',rot:90})}
   // planta: muro a los lados y la hoja con su giro
   for(const s of [-1,1]){const u0=X(s*o.w/2),u1=u0+s*5;line(u0,yP-T*K/2,u1,yP-T*K/2,.3);line(u0,yP+T*K/2,u1,yP+T*K/2,.3);line(u0,yP-T*K/2,u0,yP+T*K/2,.3)}
   for(const l of c.plan){const q2=l.closed?[...l.pts,l.pts[0]]:l.pts;for(let i=0;i+1<q2.length;i++)line(X(q2[i][0]),yP-q2[i][1]*K,X(q2[i+1][0]),yP-q2[i+1][1]*K,.1,l.dash?1:0)}
   const yt=y+H-8.5,fit=(s,h)=>Math.min(h,(c.W-5)/(s.length*.56));text(x+3,yt,r.type,fit(r.type,2.1),{b:1});const s=L('Qty ','Cant. ')+r.n+' · '+num(o.w)+' × '+num(o.h);text(x+3,yt+3.4,s,fit(s,1.9));box(x,y,x+c.W,y+H-2,.13);x+=c.W}
  y+=H}
 return {title:L('DOOR AND WINDOW TYPES, ','PLANILLA DE CARPINTERÍAS, ')+(us?`1/4\" = 1'-0\"`:'1:'+ratio),note:L('The tip of the dashed line marks the handle; its base, the hinges.','La punta del punteado marca la manija; su base, las bisagras.'),W,H:y+3,prims:P,left:rows.length-list.length}}
