/* Blackline Axo · cuerpo que camina (24 dic 2026). Superficie continua de proporciones reales, de un solo color, con el ciclo de marcha
   de una persona: cadera, rodilla, tobillo y brazos. Los pies apoyan: la altura de la pelvis sale del pie que está abajo. */
const D=Math.PI/180,N=16,TAU=Math.PI*2;
// Ángulos a lo largo de un ciclo (0 = apoya el talón), en grados. Flexión positiva.
const HIP=[[0,27],[.12,22],[.3,4],[.5,-17],[.6,-10],[.74,14],[.88,29]],KNEE=[[0,4],[.14,17],[.38,5],[.5,12],[.6,38],[.72,61],[.86,28],[.95,5]],FOOT=[[0,1],[.07,-6],[.42,10],[.52,2],[.62,-19],[.76,0],[.9,3]];
const curve=(K,t)=>{t=((t%1)+1)%1;let i=K.length-1;while(i>0&&K[i][0]>t)i--;const n=K.length,g=j=>{const q=K[(j%n+n)%n];return [q[0]+Math.floor(j/n),q[1]]},a=g(i-1),b=g(i),c=g(i+1),d=g(i+2),h=c[0]-b[0],u=(t-b[0])/h,m0=(c[1]-a[1])/(c[0]-a[0])*h,m1=(d[1]-b[1])/(d[0]-b[0])*h;return (2*u**3-3*u*u+1)*b[1]+(u**3-2*u*u+u)*m0+(3*u*u-2*u**3)*c[1]+(u**3-u*u)*m1};
const add=(a,b,k=1)=>a.map((v,i)=>v+b[i]*k),mix=(a,b,u)=>a.map((v,i)=>v+(b[i]-v)*u);
/** Une anillos [centro, eje ancho, eje fondo, ancho, fondo, cuadratura] con triángulos y tapa las puntas. */
function loft(rings,out,pick){const P=rings.map(([c,u,v,a,b,q=2.2])=>Array.from({length:N},(_,i)=>{const t=i/N*TAU,x=Math.cos(t),y=Math.sin(t),e=2/q;return add(add(c,u,a*Math.sign(x)*Math.abs(x)**e),v,b*Math.sign(y)*Math.abs(y)**e)})),put=(t,i)=>(pick?pick(i):out).push(t);
 for(let j=0;j+1<P.length;j++)for(let i=0;i<N;i++){const k=(i+1)%N;put([P[j][i],P[j][k],P[j+1][k]],i);put([P[j][i],P[j+1][k],P[j+1][i]],i)}
 for(const [p,c] of [[P[0],rings[0][0]],[P.at(-1),rings.at(-1)[0]]])for(let i=0;i<N;i++)put([c,p[i],p[(i+1)%N]],i)}
/** Partes de una figura en (x,y,z). phase en radianes: un ciclo son dos pasos. amp 0 = parada. */
export function body(x,y,z,yaw,phase,{amp=1,tall=1,ink=3,woman=false,hair=0}={}){
 const f=[Math.sin(yaw),Math.cos(yaw)],r=[Math.cos(yaw),-Math.sin(yaw)],cyc=phase/TAU,W=woman?.93:1,o={t:'mesh',k:'person',c:ink,f:0,cv:1};
 // Marco local: adelante, costado (derecha), arriba.
 const legs=[-1,1].map(s=>{const t=cyc+(s>0?0:.5),h=curve(HIP,t)*amp*D+(1-amp)*1*D,k=(curve(KNEE,t)*amp+(1-amp)*2)*D,a=curve(FOOT,t)*amp*D,hip=[0,s*.088,0],dir=q=>[Math.sin(q),0,-Math.cos(q)],knee=add(hip,dir(h),.435),sh=h-k,ank=add(knee,dir(sh),.415),ft=sh+a,toe=[Math.cos(ft),0,Math.sin(ft)],dn=[Math.sin(ft),0,-Math.cos(ft)];return {s,hip,knee,ank,toe,dn,low:Math.min(...[[-.055,.085],[.17,.085]].map(([u,d])=>ank[2]+toe[2]*u+dn[2]*d))}});
 const base=-Math.min(legs[0].low,legs[1].low),sway=-Math.cos(cyc*TAU)*.0+Math.sin(cyc*TAU)*.018*amp,turn=Math.cos(cyc*TAU)*5*D*amp,T=(p,q=0)=>{const c=Math.cos(q),n=Math.sin(q),a=p[0]*c+p[1]*n,b=p[1]*c-p[0]*n+sway;return [x+(f[0]*a+r[0]*b)*tall,y+(f[1]*a+r[1]*b)*tall,z+(p[2]+base)*tall]};
 const parts=[],flush=(l,q=0)=>parts.push({...o,polys:l.map(t=>t.map(v=>T(v,q)))}),X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
 // Pantalón: cada pierna con su mitad de la pelvis, así queda la costura al medio.
 const half=[[],[]];loft([[-.075,.105,.095],[-.02,.17,.118],[.045,.168,.114],[.085,.14*W,.095]].map(([h,a,b])=>[[-.008,0,h],Y,X,a,b,2.4]),null,i=>half[Math.cos((i+.5)/N*TAU)>0?1:0]);
 for(const [n,L] of legs.entries()){const {hip,knee,ank}=L,up=(a,b)=>{const d=add(a,b,-1),l=Math.hypot(...d);return d.map(v=>v/l)},t=up(hip,knee),q=up(knee,ank),m=mix(t,q,.5),fw=v=>[v[2],0,-v[0]],R=(c,v,a,b,k=0)=>[add(c,fw(v),k),Y,fw(v),a,b],side=add(hip,[0,L.s*.006,0]);
  loft([R(add(side,t,.02),t,.086,.1),R(add(side,t,-.07),t,.083,.092,.004),R(mix(hip,knee,.45),t,.072,.08,.006),R(mix(hip,knee,.8),t,.06,.066,.006),R(knee,m,.056,.062,.006),R(mix(knee,ank,.18),q,.055,.06,-.004),R(mix(knee,ank,.38),q,.056,.062,-.012),R(mix(knee,ank,.7),q,.05,.054,-.008),R(mix(knee,ank,.97),q,.049,.056,-.004)],half[n]);flush(half[n]);
  const S=(u,h,a,b)=>[add(add(ank,L.toe,u),L.dn,h),Y,L.dn,a,b,2.6],shoe=[];loft([S(-.072,.05,.022,.024),S(-.058,.04,.034,.043),S(0,.03,.038,.055),S(.06,.046,.043,.038),S(.12,.057,.047,.027),S(.165,.063,.04,.021),S(.192,.066,.02,.014)],shoe);flush(shoe)}
 // Remera con mangas. El torso gira al revés que la cadera.
 const shirt=[],C=(h,a,b,k=0,q=2.5)=>[[k,0,h],Y,X,a*W,b,q],hip2=woman?1.06:1;loft([C(0,.192*hip2,.142,-.004),C(.09,.18*(woman?1.03:1),.13,-.002),C(.21,.163*(woman?.93:1),.115,.004),C(.33,.176,.121,.006),C(.41,.186,.119,0),C(.46,.18,.106,-.008),C(.495,.155,.09,-.014),C(.522,.112,.075,-.016),C(.541,.074,.065,-.014),C(.55,.058,.058,-.012)],shirt);
 for(const s of [-1,1]){const t=cyc+(s>0?0:.5),sw=(-Math.cos((t-.02)*TAU)*21-3)*amp*D,el=(13+(1-Math.cos((t-.02)*TAU))*9*amp)*D,out=(woman?6:8)*D,sh=[-.008,s*.182*W,.475],dir=(q,e)=>[Math.sin(q)*Math.cos(e),s*Math.sin(e),-Math.cos(q)*Math.cos(e)],d1=dir(sw,out),e=add(sh,d1,.285),d2=dir(sw+el,out*.35),w=add(e,d2,.245),d3=dir(sw+el*1.15,0),ax=(v)=>{const a=[-v[2],0,v[0]],l=Math.hypot(...a);return a.map(q=>q/l)},R=(c,v,a,b)=>[c,Y,ax(v),a,b],m=mix(d1,d2,.5),k=woman?.9:1;
  loft([R(add(sh,[0,-s*.045,.006]),d1,.04,.055),R(add(sh,d1,.005),d1,.052*k,.06*k),R(add(sh,d1,.06),d1,.057*k,.063*k),R(add(sh,d1,.165),d1,.054*k,.06*k)],shirt);
  const arm=[];loft([R(add(sh,d1,.13),d1,.043*k,.049*k),R(add(sh,d1,.2),d1,.042*k,.048*k),R(e,m,.038*k,.042*k),R(add(e,d2,.07),d2,.04*k,.045*k),R(add(e,d2,.16),d2,.03*k,.032*k),R(w,d2,.022*k,.027*k),R(add(w,d3,.045),d3,.02,.041),R(add(w,d3,.09),d3,.018,.04),R(add(w,d3,.14),d3,.015,.031),R(add(w,d3,.178),d3,.008,.014)],arm);
  const th=add(add(w,d3,.03),ax(d3),.032);loft([R(th,d3,.011,.014),R(add(add(th,d3,.035),ax(d3),.014),d3,.011,.012),R(add(add(th,d3,.066),ax(d3),.016),d3,.006,.007)],arm);flush(arm,-turn*1.2)}
 flush(shirt,-turn*1.2);
 // Cuello y cabeza en una pieza.
 const H=(h,a,b,k=0,q=2.1)=>[[k,0,h],Y,X,a,b,q],head=[];loft([H(.52,.056,.058,-.012),H(.575,.052,.056,-.004),H(.605,.052,.062,.006),H(.622,.052,.076,.018),H(.65,.062,.087,.014),H(.69,.069,.094,.008),H(.73,.073,.097,.003),H(.766,.07,.093,-.003),H(.796,.059,.079,-.007),H(.818,.042,.056,-.009),H(.83,.022,.03,-.01),H(.834,.006,.008,-.01)],head);
 if(hair===1)loft([H(.545,.05,.02,-.085),H(.575,.078,.034,-.075),H(.63,.092,.06,-.05),H(.7,.09,.082,-.028),H(.77,.085,.096,-.012),H(.825,.064,.076,-.012),H(.855,.02,.026,-.014)],head);
 if(hair===2){loft([H(.7,.081,.085,-.03),H(.77,.082,.1,-.012),H(.825,.062,.078,-.012),H(.852,.02,.026,-.014)],head);loft([H(.79,.03,.03,-.115),H(.76,.036,.032,-.135),H(.68,.032,.028,-.142),H(.59,.016,.016,-.132)],head)}
 flush(head,-turn*.3);return parts}
