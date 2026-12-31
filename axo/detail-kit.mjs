/* Blackline Axo · dibujante de detalles constructivos paramétricos (30 dic 2026).
   Geometría en metros, a tamaño real. Los textos, las cotas y los rayados se calculan en milímetros de papel según la escala,
   así un detalle se lee igual a 1:5, 1:10 o 1:20. Cada región tiene su unidad y su nomenclatura:
   AR → centímetros, EU → milímetros, US → pies y pulgadas (al dieciseisavo). Dibujos propios; referencias a verificar, no planos de obra. */
export const IN=.0254,FT=.3048;
const R8=v=>Math.round(v*1e6)/1e6,gcd=(a,b)=>b?gcd(b,a%b):a;
/** Metros a pies y pulgadas al 1/16: 3'-0", 7 1/4", 5/8". */
export function feetInches(m){
 const s=m<0?'-':'';let n=Math.round(Math.abs(m)/IN*16),f='';if(n>=192){f=Math.floor(n/192)+"'-";n%=192}
 const i=Math.floor(n/16),r=n%16,g=r?gcd(r,16):1,q=r?r/g+'/'+16/g:'';
 return s+f+(i||!q||f?i:'')+(q?(i||f?' ':'')+q:'')+'"';
}
/** Medida comercial en pulgadas: las exactas al 1/16 quedan; las que vienen de una medida métrica se redondean a 1/8 o 1/4. */
export function nominalInches(m){const n=m/IN*16;if(Math.abs(n-Math.round(n))<.012*16)return feetInches(m);const q=m<IN?2:4;return feetInches(Math.max(1,Math.round(n/q))*q*IN/16)}
/** Medida sola (cotas) o con su unidad (referencias), según la región. */
export function measure(m,region='AR',lang='es',unit=false){
 if(region==='US')return nominalInches(m);
 if(region==='EU')return String(+(m*1000).toFixed(m<.01?1:0))+(unit?'\u00a0mm':'');
 const dec=s=>lang==='es'?String(s).replace('.',','):String(s);
 if(unit&&m<.0095)return dec(+(m*1000).toFixed(1))+'\u00a0mm';
 return dec(+(m*100).toFixed(1))+(unit?'\u00a0cm':'');
}
const G={hatch:'#8b9299',ink:'#15191d',mid:'#33393f',soft:'#6f767d'};
export const MATERIALS={
 conc:{fill:'#e8eaec',h:'conc',l:'CONC',w:.4},brick:{fill:'#f4e3d9',h:'diag',l:'MASN',w:.4},hollow:{fill:'#f4e3d9',h:'none',l:'MASN',w:.35},
 render:{fill:'#f6f6f5',h:'sand',l:'FNSH',w:.18},gyp:{fill:'#f8f8f8',h:'sand2',l:'FNSH',w:.18},screed:{fill:'#f0f0ef',h:'sand',l:'FNSH',w:.2},
 light:{fill:'#f3f3f2',h:'bubble',l:'FNSH',w:.2},eps:{fill:'#f3f1da',h:'cross',l:'INSL',w:.18},batt:{fill:'#ffffff',h:'none',l:'INSL',w:.13},
 wood:{fill:'#f8f2e7',h:'grain',l:'WOOD',w:.35},stud:{fill:'#f8f2e7',h:'none',l:'WOOD',w:.35},ply:{fill:'#f5ecdc',h:'ply',l:'WOOD',w:.18},
 steel:{fill:'#4b5258',h:'none',l:'METL',w:.13},alu:{fill:'#80888f',h:'none',l:'METL',w:.13},rubber:{fill:'#1c2024',h:'none',l:'MEMB',w:.09},memb:{fill:'#1c2024',h:'none',l:'MEMB',w:.09},
 seal:{fill:'#3a4046',h:'none',l:'MEMB',w:.09},glass:{fill:'#dbeaf4',h:'none',l:'GLAZ',w:.18},tile:{fill:'#fbfbfb',h:'none',l:'FNSH',w:.25},stone:{fill:'#e9e9e7',h:'sand',l:'FNSH',w:.3},
 earth:{fill:'#ffffff',h:'earth',l:'SOIL',w:.09},fill:{fill:'#f7f7f6',h:'sand2',l:'SOIL',w:.13},gravel:{fill:'#ffffff',h:'gravel',l:'SOIL',w:.13},cer:{fill:'#efe6df',h:'none',l:'FNSH',w:.25},white:{fill:'#ffffff',h:'none',l:'CUTS',w:.25}
};
export class View{
 constructor(o){Object.assign(this,o);this.k=this.scale/1000;this.P=[];this.N=[];this.T=[];this.US=this.region==='US';this.EU=this.region==='EU';this.AR=!this.US&&!this.EU;this.es=this.lang==='es';this.seed=7}
 mm(n){return n*this.k}
 /** Valor métrico o de Estados Unidos. */
 n(a,b){return this.US?b:a}
 L(es,en){return this.es?es:en}
 m(v){return measure(v,this.region,this.lang,true)}
 layer(l){return this.US?'A-DETL-'+l:'DET-'+l}
 rnd(){this.seed=(this.seed*16807)%2147483647;return this.seed/2147483647}
 // ── transformaciones: desplazar, girar (grados) y espejar
 at({x=0,y=0,r=0,mx=false,my=false},fn){this.T.push({x,y,c:Math.cos(r*Math.PI/180),s:Math.sin(r*Math.PI/180),mx,my});try{fn(this)}finally{this.T.pop()}return this}
 p([x,y]){for(let i=this.T.length;i--;){const t=this.T[i];if(t.mx)x=-x;if(t.my)y=-y;[x,y]=[t.x+x*t.c-y*t.s,t.y+x*t.s+y*t.c]}return [R8(x),R8(y)]}
 // ── primitivas
 _line(a,b,w,color,layer,dash){if(Math.hypot(a[0]-b[0],a[1]-b[1])>1e-6)this.P.push({t:'line',a,b,w,color,layer:this.layer(layer),...(dash?{dash:true}:{})})}
 line(pts,w=.13,{layer='LINE',color=G.ink,dash=false}={}){for(let i=1;i<pts.length;i++)this._line(this.p(pts[i-1]),this.p(pts[i]),w,color,layer,dash);return this}
 loop(pts,w=.25,o){return this.line([...pts,pts[0]],w,o)}
 circle(x,y,r,w=.18,{layer='LINE',color=G.ink}={}){this.P.push({t:'circle',c:this.p([x,y]),r,w,color,layer:this.layer(layer)});return this}
 arc(x,y,r,a0,a1,w=.13,o){const n=Math.max(6,Math.ceil(Math.abs(a1-a0)/6)),q=[];for(let i=0;i<=n;i++){const a=(a0+(a1-a0)*i/n)*Math.PI/180;q.push([x+r*Math.cos(a),y+r*Math.sin(a)])}return this.line(q,w,o)}
 fill(loops,color,layer='PATT'){this.P.push({t:'fill',loops:loops.map(l=>l.map(q=>this.p(q))),color,layer:this.layer(layer)});return this}
 dot(x,y,r,color=G.ink){const q=[];for(let i=0;i<14;i++)q.push([x+r*Math.cos(i*Math.PI/7),y+r*Math.sin(i*Math.PI/7)]);return this.fill([q],color,'RBAR')}
 text(x,y,s,h=2.3,{b=false,al=false,rot=0,layer='TEXT'}={}){this.P.push({t:'text',p:this.p([x,y]),s:String(s),h:this.mm(h),rot,al,b,w:.18,color:G.ink,layer:this.layer(layer)});return this}
 // ── materiales
 mat(name,pts,{holes=[],w,noHatch=false}={}){const m=MATERIALS[name],loops=[pts,...holes];this.fill(loops,m.fill,m.l);if(!noHatch)this.hatch(m.h,loops);for(const q of loops)this.loop(q,w??m.w,{layer:m.l});return this}
 rect(name,x0,y0,x1,y1,o){if(x1<x0)[x0,x1]=[x1,x0];if(y1<y0)[y0,y1]=[y1,y0];return this.mat(name,[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],o)}
 box(x0,y0,x1,y1,w=.18,o){return this.loop([[x0,y0],[x1,y0],[x1,y1],[x0,y1]],w,o)}
 /** Recortes de una recta contra un contorno, por paridad. En coordenadas ya transformadas. */
 scan(L,ang,gap,fn){const a=ang*Math.PI/180,u=[Math.cos(a),Math.sin(a)],n=[-u[1],u[0]],D=(p,q)=>p[0]*q[0]+p[1]*q[1],N=L.flat().map(p=>D(p,n));let i=0;for(let h=(Math.floor(Math.min(...N)/gap)+.5)*gap;h<Math.max(...N);h+=gap,i++){const hit=[];for(const P of L)for(let j=0;j<P.length;j++){const a_=P[j],b_=P[(j+1)%P.length],da=D(a_,n)-h,db=D(b_,n)-h;if((da>0)===(db>0))continue;const t=da/(da-db);hit.push(D([a_[0]+t*(b_[0]-a_[0]),a_[1]+t*(b_[1]-a_[1])],u))}hit.sort((x,y)=>x-y);for(let j=0;j+1<hit.length;j+=2)if(hit[j+1]-hit[j]>gap*.05)fn(hit[j],hit[j+1],q=>[R8(u[0]*q+n[0]*h),R8(u[1]*q+n[1]*h)],i)}}
 hatch(kind,loops){
  if(kind==='none')return;const L=loops.map(l=>l.map(q=>this.p(q))),mm=q=>this.mm(q),put=(a,b,w=.07)=>this._line(a,b,w,G.hatch,'PATT'),X=L[0].map(q=>q[0]),Y=L[0].map(q=>q[1]),b=[Math.min(...X),Math.min(...Y),Math.max(...X),Math.max(...Y)];
  const inside=(x,y)=>{let c=false;for(const P of L)for(let i=0,j=P.length-1;i<P.length;j=i++)if((P[i][1]>y)!==(P[j][1]>y)&&x<(P[j][0]-P[i][0])*(y-P[i][1])/(P[j][1]-P[i][1])+P[i][0])c=!c;return c};
  /* Puntos repartidos sin orden visible, siempre los mismos. */
  const scatter=(step,fn)=>{const nx=Math.ceil((b[2]-b[0])/step),ny=Math.ceil((b[3]-b[1])/step);if(nx*ny>9000)step*=Math.sqrt(nx*ny/9000);for(let y=b[1]+step/2,j=0;y<b[3];y+=step,j++)for(let x=b[0]+(j%2?step:step/2);x<b[2]+step;x+=step){const px=x+(this.rnd()-.5)*step*.8,py=y+(this.rnd()-.5)*step*.8;if(inside(px,py))fn(px,py)}},
  shape=(x,y,r,n,rot=0,w=.07)=>{const q=[];for(let i=0;i<n;i++){const a=rot+i*2*Math.PI/n,s=r*(.8+.35*this.rnd());q.push([R8(x+s*Math.cos(a)),R8(y+s*Math.sin(a))])}if(q.every(p=>inside(...p)))for(let i=0;i<n;i++)put(q[i],q[(i+1)%n],w)},
  speck=(x,y,r=.1)=>this.P.push({t:'dot',p:[R8(x),R8(y)],w:r,color:G.hatch,layer:this.layer('PATT')});
  if(kind==='diag')this.scan(L,45,mm(1.5),(s,e,q)=>put(q(s),q(e),.09));
  else if(kind==='cross'){for(const a of [45,-45])this.scan(L,a,mm(1.5),(s,e,q)=>put(q(s),q(e),.05))}
  else if(kind==='ply')this.scan(L,(b[2]-b[0]>b[3]-b[1])?60:30,mm(.9),(s,e,q)=>put(q(s),q(e)));
  else if(kind==='grain')this.scan(L,28,mm(.62),(s,e,q,i)=>{const n=Math.max(1,Math.ceil((e-s)/mm(2.2)));let a=q(s);for(let j=1;j<=n;j++){const z=q(s+(e-s)*j/n),d=j<n?mm(.16)*Math.sin(i*.55+j*1.3):0,c=[R8(z[0]-d*.47),R8(z[1]+d*.88)];if((i+j)%7!==3)put(a,c);a=c}});
  else if(kind==='conc'){scatter(mm(1.25),(x,y)=>speck(x,y,.09+.07*this.rnd()));scatter(mm(4.2),(x,y)=>shape(x,y,mm(.62),3,this.rnd()*6,.09))}
  else if(kind==='sand')scatter(mm(.75),(x,y)=>speck(x,y,.09));
  else if(kind==='sand2')scatter(mm(1.4),(x,y)=>speck(x,y,.08));
  else if(kind==='bubble')scatter(mm(1.7),(x,y)=>shape(x,y,mm(.45),6));
  else if(kind==='gravel')scatter(mm(1.9),(x,y)=>shape(x,y,mm(.8),7,this.rnd()*6,.1));
  else if(kind==='earth')scatter(mm(6.5),(x,y)=>{const s=mm(1.9),v=this.rnd()>.5;for(let i=0;i<3;i++){const o=i*mm(.65),A=v?[x-s/2+o,y-s/2]:[x-s/2,y-o],B=v?[x+s/2+o,y+s/2]:[x+s/2,y-o];if(inside(...A)&&inside(...B))put(A.map(R8),B.map(R8),.09)}});
 }
 /** Lana entre dos caras: la curva clásica de la aislación. */
 batt(x0,y0,x1,y1){this.fill([[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]],'#f8f5e6','INSL');const v=y1-y0>x1-x0,W=v?x1-x0:y1-y0,H=v?y1-y0:x1-x0,st=Math.max(W*.27,this.mm(.9)),n=Math.max(2,Math.round(H/st)),q=[];const z=W>this.mm(14)?20:8;for(let i=0;i<=n*z;i++){const a=i/z*Math.PI,o=W*(.5-.46*Math.cos(a)),l=H*i/(n*z)+Math.sin(2*a)*H/n*.36;q.push(v?[x0+o,Math.max(y0,Math.min(y1,y0+l))]:[Math.max(x0,Math.min(x1,x0+l)),y0+o])}return this.line(q,.09,{layer:'INSL',color:G.soft}).box(x0,y0,x1,y1,.13,{layer:'INSL'})}
 /** Escuadría cortada, con su cruz. */
 stud(x0,y0,x1,y1){return this.rect('stud',x0,y0,x1,y1).line([[x0,y0],[x1,y1]],.09,{layer:'WOOD'}).line([[x0,y1],[x1,y0]],.09,{layer:'WOOD'})}
 rebar(pts,r=.004){for(const [x,y] of pts)this.dot(x,y,r);return this}
 /** Perfil hueco extruido. */
 tube(x0,y0,x1,y1,t=.002,m='alu'){if(x1<x0)[x0,x1]=[x1,x0];if(y1<y0)[y0,y1]=[y1,y0];return this.mat(m,[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],{holes:[[[x0+t,y0+t],[x1-t,y0+t],[x1-t,y1-t],[x0+t,y1-t]]]})}
 /** Chapa o perfil abierto: la poligonal con su espesor. */
 prof(pts,t=.002,m='alu'){const l=[],r=[],n=pts.length,h=t/2;for(let i=0;i<n;i++){const a=pts[Math.max(0,i-1)],b=pts[i],c=pts[Math.min(n-1,i+1)],u=i?[b[0]-a[0],b[1]-a[1]]:[c[0]-b[0],c[1]-b[1]],v=i<n-1?[c[0]-b[0],c[1]-b[1]]:u,U=Math.hypot(...u),V=Math.hypot(...v),n1=[-u[1]/U,u[0]/U],n2=[-v[1]/V,v[0]/V],s=[n1[0]+n2[0],n1[1]+n2[1]],d=Math.max(.35,1+n1[0]*n2[0]+n1[1]*n2[1]);l.push([b[0]+s[0]*h/d,b[1]+s[1]*h/d]);r.push([b[0]-s[0]*h/d,b[1]-s[1]*h/d])}return this.mat(m,[...l,...r.reverse()])}
 /** Vidrio doble vertical con separador y sellos. x: cara exterior. */
 igu(x,y0,y1,{a=.004,c=.012,b=.004,ends=[1,1]}={}){this.rect('glass',x,y0,x+a,y1).rect('glass',x+a+c,y0,x+a+c+b,y1);if(ends[0])this.rect('alu',x+a,y0+.003,x+a+c,y0+.010).rect('rubber',x+a,y0,x+a+c,y0+.003);if(ends[1])this.rect('alu',x+a,y1-.010,x+a+c,y1-.003).rect('rubber',x+a,y1-.003,x+a+c,y1);return this}
 screw(x,y,l,{r=0,h=.004}={}){return this.at({x,y,r},()=>{this.mat('steel',[[-.002,-h],[0,-h],[0,h],[-.002,h]]);this.line([[0,-h*.4],[l*.9,-h*.4],[l,0],[l*.9,h*.4],[0,h*.4]],.1,{layer:'METL'});for(let q=l*.25;q<l*.9;q+=h*.8)this.line([[q,-h*.6],[q+h*.4,h*.6]],.09,{layer:'METL'})})}
 bolt(x,y,l,{r=0,d=.012}={}){return this.at({x,y,r},()=>{this.mat('steel',[[-d*.7,-d],[0,-d],[0,d],[-d*.7,d]]);this.box(0,-d/2,l,d/2,.13,{layer:'METL'});this.mat('steel',[[l-d,-d],[l-d*.2,-d],[l-d*.2,d],[l-d,d]])})}
 /** Línea de corte con quiebre; una cara blanca tapa el borde. */
 brk(a,b,ext=2){const L=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/L,(b[1]-a[1])/L],n=[-u[1],u[0]],e=this.mm(ext),z=this.mm(1.5),q=(s,o)=>[a[0]+u[0]*s+n[0]*o,a[1]+u[1]*s+n[1]*o];return this.line([q(-e,0),q(L/2-z*.7,0),q(L/2-z*.25,z*1.3),q(L/2+z*.25,-z*1.3),q(L/2+z*.7,0),q(L+e,0)],.13,{layer:'ANNO'})}
 // ── cotas, niveles y referencias
 tick(x,y){const s=this.mm(.8);return this.line([[x-s,y-s],[x+s,y+s]],.3,{layer:'DIMS'})}
 dimH(x0,x1,y,{off,lab}={}){const e=this.mm(1.3),w=.09,o={layer:'DIMS'};this.line([[x0-e,y],[x1+e,y]],w,o);for(const x of [x0,x1]){this.line([[x,y-e],[x,off===undefined?y+e:off]],w,o);this.tick(x,y)}const s=lab??measure(x1-x0,this.region,this.lang),h=2.1,wide=String(s).length*this.mm(h)*.56<x1-x0;return wide?this.text((x0+x1)/2,y+this.mm(.8),s,h,{al:true,layer:'DIMS'}):this.text(x1+this.mm(1.8),y+this.mm(.8),s,h,{layer:'DIMS'})}
 dimV(y0,y1,x,{off,lab}={}){const e=this.mm(1.3),w=.09,o={layer:'DIMS'};this.line([[x,y0-e],[x,y1+e]],w,o);for(const y of [y0,y1]){this.line([[x-e,y],[off===undefined?x+e:off,y]],w,o);this.tick(x,y)}const s=lab??measure(y1-y0,this.region,this.lang),h=2.1,wide=String(s).length*this.mm(h)*.56<y1-y0;return wide?this.text(x-this.mm(.8),(y0+y1)/2,s,h,{al:true,rot:90,layer:'DIMS'}):this.text(x-this.mm(1.6)-String(s).length*this.mm(h)*.56,(y0+y1)/2-this.mm(.8),s,h,{layer:'DIMS'})}
 chainH(X,y,off){for(let i=1;i<X.length;i++)this.dimH(X[i-1],X[i],y,{off});return this}
 chainV(Y,x,off){for(let i=1;i<Y.length;i++)this.dimV(Y[i-1],Y[i],x,{off});return this}
 level(x,y,es,en){const s=this.mm(1.7);this.line([[x,y],[x-s,y+s],[x+s,y+s],[x,y]],.13,{layer:'DIMS'}).line([[x-s,y+s],[x+this.mm(15),y+s]],.09,{layer:'DIMS'});return this.text(x+s*1.3,y+s+this.mm(.7),this.L(es,en),2.1,{layer:'DIMS'})}
 arrow(a,b,w=.13){const L=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/L,(b[1]-a[1])/L],s=this.mm(1.6);this.line([a,b],w,{layer:'ANNO'});return this.line([[b[0]-u[0]*s-u[1]*s*.35,b[1]-u[1]*s+u[0]*s*.35],b,[b[0]-u[0]*s+u[1]*s*.35,b[1]-u[1]*s-u[0]*s*.35]],w,{layer:'ANNO'})}
 /** Referencia: {a}, {b}… se reemplazan por la medida en la unidad de la región. */
 note(x,y,es,en,v={}){this.N.push({p:this.p([x,y]),s:this.L(es,en).replace(/\{(\w)\}/g,(m,q)=>q in v?this.m(v[q]):m)});return this}
 bounds(P=this.P){const b=[1e9,1e9,-1e9,-1e9],put=q=>{b[0]=Math.min(b[0],q[0]);b[1]=Math.min(b[1],q[1]);b[2]=Math.max(b[2],q[0]);b[3]=Math.max(b[3],q[1])};for(const p of P){if(p.t==='line'){put(p.a);put(p.b)}else if(p.t==='fill')p.loops.flat().forEach(put);else if(p.t==='circle'){put([p.c[0]-p.r,p.c[1]-p.r]);put([p.c[0]+p.r,p.c[1]+p.r])}else if(p.t==='dot')put(p.p);else{const w=p.s.length*p.h*.54,d=p.al?w/2:0;if(p.rot){put([p.p[0]-p.h,p.p[1]-d]);put([p.p[0],p.p[1]+w-d])}else{put([p.p[0]-d,p.p[1]-p.h*.2]);put([p.p[0]+w-d,p.p[1]+p.h])}}}return b}
 /** Ubica las referencias en una columna a la derecha, en orden, sin cruces ni textos pisados. */
 labels(){if(!this.N.length)return;const b=this.bounds(),h=2.3,lead=this.mm(3.1),gap=this.mm(1.9),x=b[2]+this.mm(9),knee=b[2]+this.mm(2.5),wrap=s=>{const o=[];let l='';for(const w of s.split(' ')){if(l&&(l+' '+w).length>40){o.push(l);l=w}else l+=(l?' ':'')+w}o.push(l);return o},Q=this.N.map(n=>({...n,l:wrap(n.s)})).sort((a,c)=>c.p[1]-a.p[1]||c.p[0]-a.p[0]);
  const H=q=>q.l.length*lead,tot=Q.reduce((n,q)=>n+H(q)+gap,0);let y=Math.min(b[3]+this.mm(1),1e9);const Y=[];for(const q of Q){const want=q.p[1]+this.mm(.8);const top=Math.min(want,y);Y.push(top);y=top-H(q)-gap}
  /* Si se fue por debajo del dibujo, la columna sube entera lo necesario. */const low=Math.min(b[1],(b[1]+b[3])/2-tot/2);let i=Q.length-1,lim=low;for(;i>=0;i--){const bot=Y[i]-H(Q[i]);if(bot>=lim)break;Y[i]=lim+H(Q[i]);lim=Y[i]+gap}
  Q.forEach((q,i)=>{const yt=Y[i],ly=yt+this.mm(.8)-this.mm(0);q.l.forEach((s,j)=>this.P.push({t:'text',p:[R8(x),R8(yt-j*lead)],s,h:this.mm(h),rot:0,al:false,w:.18,color:G.ink,layer:this.layer('TEXT')}));const e=[R8(knee),q.p[1]],f=[R8(x-this.mm(4)),R8(ly)],g=[R8(x-this.mm(1)),R8(ly)];this._line(q.p,e,.09,G.ink,'ANNO');this._line(e,f,.09,G.ink,'ANNO');this._line(f,g,.09,G.ink,'ANNO');const r=this.mm(.42),c=[];for(let a=0;a<10;a++)c.push([R8(q.p[0]+r*Math.cos(a*Math.PI/5)),R8(q.p[1]+r*Math.sin(a*Math.PI/5))]);this.P.push({t:'fill',loops:[c],color:G.ink,layer:this.layer('ANNO')})})}
}
const shift=(p,dx,dy)=>{const m=q=>[R8(q[0]+dx),R8(q[1]+dy)];return p.t==='line'?{...p,a:m(p.a),b:m(p.b)}:p.t==='fill'?{...p,loops:p.loops.map(l=>l.map(m))}:p.t==='circle'?{...p,c:m(p.c)}:{...p,p:m(p.p)}};
/** Arma el detalle: filas de vistas {es,en,draw}. Las de una fila comparten la línea de base y=0. */
export function compose(rows,{scale,region='AR',lang='es'}){
 const out=[],mm=scale/1000;let top=0;
 for(const row of rows){const V=row.map(v=>{const d=new View({scale,region,lang});v.draw(d);const art=d.bounds();d.labels();return {v,d,art,b:d.bounds()}}),hi=Math.max(...V.map(q=>q.b[3])),lo=Math.min(...V.map(q=>q.b[1])),dy=top-hi;let x=0;
  for(const q of V){const dx=x-q.b[0];for(const p of q.d.P)out.push(shift(p,dx,dy));let w=q.b[2]-q.b[0];if(q.v.es){const s=(lang==='es'?q.v.es:q.v.en).toUpperCase(),ax=x+q.art[0]-q.b[0],ty=dy+lo-8*mm,tw=s.length*3*mm*.68;out.push({t:'text',p:[R8(ax),R8(ty)],s,h:3*mm,rot:0,al:false,b:true,w:.25,color:G.ink,layer:q.d.layer('TITL')},{t:'line',a:[R8(ax),R8(ty-1.3*mm)],b:[R8(ax+tw),R8(ty-1.3*mm)],w:.3,color:G.ink,layer:q.d.layer('TITL')});w=Math.max(w,ax-x+tw)}x+=w+14*mm}
  top=dy+lo-(row.some(v=>v.es)?20:12)*mm}
 return out;
}
/* Escalas por región. En EE. UU., pulgadas de papel por pie. */
export const US_SCALES={4:'3″ = 1′-0″',8:'1-1/2″ = 1′-0″',12:'1″ = 1′-0″',16:'3/4″ = 1′-0″',24:'1/2″ = 1′-0″',48:'1/4″ = 1′-0″'};
export const DETAIL_SCALES={US:[4,8,12,16,24,48],AR:[5,10,15,20,25,50,75,100],EU:[5,10,15,20,25,50,75,100]};
export const scaleLabel=(k,region)=>region==='US'&&US_SCALES[k]||'1:'+k;
/** La escala equivalente de la otra norma: 1:50 ↔ 1/4″ = 1′-0″. */
const PAIRS=[[5,4],[10,8],[15,12],[20,16],[25,24],[50,48],[75,96],[100,96],[125,128],[150,192],[200,192],[500,480],[250,240]];
export const regionScale=(k,region)=>{k=+k;if(region==='US'){const q=PAIRS.find(p=>p[0]===k);return q?q[1]:k}if(PAIRS.some(p=>p[0]===k))return k;const q=[[4,5],[8,10],[12,15],[16,20],[24,25],[32,50],[48,50],[64,75],[96,100],[128,125],[192,200],[240,250],[480,500]].find(p=>p[0]===k);return q?q[1]:k};
/** Texto métrico de los detalles de catálogo llevado a pulgadas y pies: «12 cm» → «4 3/4"». */
export const imperialText=s=>String(s).replace(/(\d+(?:[.,]\d+)?)\s*[×x]\s*(\d+(?:[.,]\d+)?)\s*(cm|mm|m)\b/g,(m,a,b,u)=>[a,b].map(v=>nominalInches(parseFloat(v.replace(',','.'))*{cm:.01,mm:.001,m:1}[u])).join(' × ')).replace(/(\d+(?:[.,]\d+)?)\s*(cm|mm|m)\b(?!²|³)/g,(m,a,u)=>nominalInches(parseFloat(a.replace(',','.'))*{cm:.01,mm:.001,m:1}[u])).replace(/dimensions in (?:m|metres)/g,'dimensions in feet and inches');
/* ── DXF editable (metros), con capas y espesores. ── */
const ascii=s=>String(s).replace(/\u00a0/g,' ').replace(/[^\x20-\x7e]/g,c=>'\\U+'+c.charCodeAt(0).toString(16).toUpperCase().padStart(4,'0'));
/** Une los tramos seguidos de igual pluma en polilíneas. */
function chains(P){const out=[],same=(a,b)=>Math.abs(a[0]-b[0])<1e-7&&Math.abs(a[1]-b[1])<1e-7;let c=null;for(const q of P){if(q.t==='line'&&c&&c.layer===q.layer&&c.w===q.w&&c.dash===!!q.dash&&!c.closed&&same(c.pts.at(-1),q.a)){if(same(c.pts[0],q.b))c.closed=true;else c.pts.push(q.b);continue}if(q.t==='line'){c={t:'chain',layer:q.layer,w:q.w,dash:!!q.dash,closed:false,pts:[q.a,q.b]};out.push(c)}else{c=null;out.push(q)}}return out}
/** DXF 2000 completo: capas con espesor, tipos de línea, sombreados sólidos y el detalle dentro de un bloque editable. Unidades del dibujo: metros, o pulgadas en EE. UU. */
export function primitivesDXF(P,{us=false,name='DETALLE'}={}){
 const o=[],p=(...a)=>{for(const v of a)o.push(String(v))},Z=us?1/IN:1,f=n=>+(n*Z).toFixed(us?5:6),lw=w=>[0,5,9,13,15,18,20,25,30,35,40,50,53,60,70].reduce((a,b)=>Math.abs(b-w*100)<Math.abs(a-w*100)?b:a),tc=c=>parseInt(c.slice(1),16),layers=[...new Set(P.map(q=>q.layer))];let hn=0x100;const h=()=>(hn++).toString(16).toUpperCase(),blk='BLACKLINE_'+String(name).toUpperCase().replace(/[^A-Z0-9]+/g,'_').slice(0,60),b=f_(P);
 function f_(P){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;const u=q=>{x0=Math.min(x0,q[0]);y0=Math.min(y0,q[1]);x1=Math.max(x1,q[0]);y1=Math.max(y1,q[1])};for(const q of P){if(q.t==='line'){u(q.a);u(q.b)}else if(q.t==='fill')q.loops.flat().forEach(u);else if(q.p)u(q.p)}return [x0,y0,x1,y1]}
 const X=x=>f(x-b[0]),Y=y=>f(y-b[1]),MS='1F',PS='1B',BR='70',T={VPORT:'8',LTYPE:'5',LAYER:'2',STYLE:'3',VIEW:'6',UCS:'7',APPID:'9',DIMSTYLE:'A',BLOCK_RECORD:'1'},table=(n,c,body)=>{p(0,'TABLE',2,n,5,T[n],330,0,100,'AcDbSymbolTable',70,c);if(n==='DIMSTYLE')p(100,'AcDbDimStyleTable');body();p(0,'ENDTAB')},rec=(n,own,cls,...r)=>p(0,n,n==='DIMSTYLE'?105:5,own,330,T[n],100,'AcDbSymbolTableRecord',100,cls,...r);
 p(0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$DWGCODEPAGE',3,'ANSI_1252',9,'$INSUNITS',70,us?1:6,9,'$MEASUREMENT',70,us?0:1,9,'$LUNITS',70,us?4:2,9,'$LUPREC',70,us?4:3,9,'$LTSCALE',40,1,9,'$EXTMIN',10,0,20,0,30,0,9,'$EXTMAX',10,f(b[2]-b[0]),20,f(b[3]-b[1]),30,0,9,'$HANDSEED',5,'FFFFF',0,'ENDSEC',0,'SECTION',2,'CLASSES',0,'ENDSEC',0,'SECTION',2,'TABLES');
 table('VPORT',1,()=>rec('VPORT',h(),'AcDbViewportTableRecord',2,'*Active',70,0,10,0,20,0,11,1,21,1,12,f((b[2]-b[0])/2),22,f((b[3]-b[1])/2),13,0,23,0,14,1,24,1,15,1,25,1,16,0,26,0,36,1,17,0,27,0,37,0,40,f((b[3]-b[1])*1.1),41,1.6,42,50,43,0,44,0,50,0,51,0,71,0,72,100,73,1,74,3,75,0,76,0,77,0,78,0));
 table('LTYPE',4,()=>{for(const n of ['ByBlock','ByLayer','Continuous'])rec('LTYPE',h(),'AcDbLinetypeTableRecord',2,n,70,0,3,n==='Continuous'?'Solid line':'',72,65,73,0,40,0);const d=f(.9*(P.k||.01)),g=f(.6*(P.k||.01));rec('LTYPE',h(),'AcDbLinetypeTableRecord',2,'BL_DASHED',70,0,3,'__ __ __',72,65,73,2,40,+(d+g).toFixed(6),49,d,74,0,49,-g,74,0)});
 table('LAYER',layers.length+1,()=>{rec('LAYER','10','AcDbLayerTableRecord',2,'0',70,0,62,7,6,'Continuous',370,-3,390,'F');for(const l of layers)rec('LAYER',h(),'AcDbLayerTableRecord',2,l,70,0,62,/PATT/.test(l)?9:/GLAZ/.test(l)?4:/DIMS|ANNO/.test(l)?8:/WOOD/.test(l)?33:/MASN/.test(l)?23:/INSL/.test(l)?52:7,6,'Continuous',370,/CUTS|CONC|MASN|WOOD/.test(l)?35:/PATT|DIMS|ANNO/.test(l)?9:18,390,'F')});
 table('STYLE',1,()=>rec('STYLE',h(),'AcDbTextStyleTableRecord',2,'Standard',70,0,40,0,41,1,50,0,71,0,42,2.5,3,'arial.ttf',4,''));
 table('VIEW',0,()=>{});table('UCS',0,()=>{});table('APPID',1,()=>rec('APPID',h(),'AcDbRegAppTableRecord',2,'ACAD',70,0));table('DIMSTYLE',1,()=>rec('DIMSTYLE',h(),'AcDbDimStyleTableRecord',2,'Standard',70,0));
 table('BLOCK_RECORD',3,()=>{for(const [n,k] of [['*Model_Space',MS],['*Paper_Space',PS],[blk,BR]])rec('BLOCK_RECORD',k,'AcDbBlockTableRecord',2,n)});p(0,'ENDSEC',0,'SECTION',2,'BLOCKS');
 const ent=(t,own,layer,...r)=>p(0,t,5,h(),330,own,100,'AcDbEntity',8,layer,...r),open=(n,k)=>{ent('BLOCK',k,'0',100,'AcDbBlockBegin',2,n,70,0,10,0,20,0,30,0,3,n,1,'')},close=k=>ent('ENDBLK',k,'0',100,'AcDbBlockEnd');
 open('*Model_Space',MS);close(MS);open('*Paper_Space',PS);close(PS);open(blk,BR);
 for(const q of chains(P)){
  if(q.t==='chain'){const L=['370',lw(q.w)],d=q.dash?[6,'BL_DASHED']:[];if(q.pts.length===2)ent('LINE',BR,q.layer,...d,...L,100,'AcDbLine',10,X(q.pts[0][0]),20,Y(q.pts[0][1]),30,0,11,X(q.pts[1][0]),21,Y(q.pts[1][1]),31,0);else{ent('LWPOLYLINE',BR,q.layer,...d,...L,100,'AcDbPolyline',90,q.pts.length,70,q.closed?1:0,43,0);for(const v of q.pts)p(10,X(v[0]),20,Y(v[1]))}}
  else if(q.t==='circle')ent('CIRCLE',BR,q.layer,370,lw(q.w),100,'AcDbCircle',10,X(q.c[0]),20,Y(q.c[1]),30,0,40,f(q.r));
  else if(q.t==='dot')ent('POINT',BR,q.layer,100,'AcDbPoint',10,X(q.p[0]),20,Y(q.p[1]),30,0);
  else if(q.t==='text')ent('TEXT',BR,q.layer,100,'AcDbText',10,X(q.p[0]),20,Y(q.p[1]),30,0,40,f(q.h),1,ascii(q.s),...(q.rot?[50,90]:[]),7,'Standard',...(q.al?[72,1,11,X(q.p[0]),21,Y(q.p[1]),31,0]:[]),100,'AcDbText');
  else if(q.t==='fill'&&q.color!=='#ffffff'){ent('HATCH',BR,q.layer,62,254,420,tc(q.color),100,'AcDbHatch',10,0,20,0,30,0,210,0,220,0,230,1,2,'SOLID',70,1,71,0,91,q.loops.length);q.loops.forEach((l,i)=>{p(92,i?18:3,72,0,73,1,93,l.length);for(const v of l)p(10,X(v[0]),20,Y(v[1]));p(97,0)});p(75,0,76,1,98,0)}
 }
 close(BR);p(0,'ENDSEC',0,'SECTION',2,'ENTITIES');ent('INSERT',MS,'0',100,'AcDbBlockReference',2,blk,10,0,20,0,30,0);
 p(0,'ENDSEC',0,'SECTION',2,'OBJECTS',0,'DICTIONARY',5,'C',330,0,100,'AcDbDictionary',281,1,3,'ACAD_GROUP',350,'D',3,'ACAD_PLOTSTYLENAME',350,'E',0,'DICTIONARY',5,'D',330,'C',100,'AcDbDictionary',281,1,0,'ACDBDICTIONARYWDFLT',5,'E',330,'C',100,'AcDbDictionary',281,1,3,'Normal',350,'F',100,'AcDbDictionaryWithDefault',340,'F',0,'ACDBPLACEHOLDER',5,'F',330,'E',0,'ENDSEC',0,'EOF');return o.join('\r\n')+'\r\n';
}
