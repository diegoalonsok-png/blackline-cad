/* Blackline · ambientes de un nivel a partir de sus muros (24 dic 2026). Lo usan la lámina de corte del CAD 3D y la ficha de Axo.
   Se inunda la planta desde afuera; cada recinto cerrado es un ambiente. El nombre sale de lo que tiene adentro. */
import {evidenceOf} from './room-use.mjs';
const KINDS=[
 ['garage','Garage','Cochera',/\bautos?\b|\bcars?\b|coche|cochera|garage/i],
 ['bath','Bathroom','Baño',/inodoro|\bwc\b|toilet|\bba[ñn]o|bath|ducha|shower|ba[ñn]era|\btub\b|bidet|vanitory/i],
 ['bed','Bedroom','Dormitorio',/\bcamas?\b|\bbeds?\b/i],
 ['living','Living room','Estar',/sof[aá]|\bsofa\b|couch/i],
 ['dining','Dining','Comedor',/comedor|dining/i],
 ['kitchen','Kitchen','Cocina',/cocina|kitchen|mesada|heladera|fridge|anafe|\bstove\b/i],
 ['study','Study','Estudio',/escritorio|\bdesk\b/i],
 ['stairs','Stairs','Escalera',/escalera|\bstairs?\b|\bspiral\b/i]];
export const kindsIn=names=>KINDS.filter(k=>names.some(n=>k[3].test(n))).map(k=>k[0]);
export function nameOf(kinds,area,ratio){
 const has=k=>kinds.includes(k),K=k=>KINDS.find(q=>q[0]===k);let list;
 if(has('garage'))list=['garage'];else if(has('bed'))list=['bed'];else if(has('bath')&&!has('living')&&(!has('kitchen')||area<9))list=['bath'];
 else list=['living','dining','kitchen'].filter(has);
 if(!list.length&&has('study'))list=['study'];if(!list.length&&has('stairs'))list=['stairs'];
 if(!list.length)return area<9&&ratio>2.2||area<4||ratio>4.5?{en:'Hall',es:'Paso'}:{en:'Room',es:'Ambiente'};
 const low=(s,i)=>i?s.toLowerCase():s;return {en:list.map((k,i)=>low(K(k)[1],i)).join(', '),es:list.map((k,i)=>low(K(k)[2],i)).join(', ')};
}
/** walls: {x,y,r° ,w largo,t espesor}. things: {x,y,n nombre}. Devuelve los ambientes con superficie útil, de arriba hacia abajo. */
/** Muebles y artefactos de interior que quedaron fuera de todo ambiente: señal de que el contorno se escapa. */
export const strays=(rooms,things)=>things.filter(t=>/\b(?:bed|cama|wc|toilet|inodoro|bidet|basin|lavatorio|shower|ducha|tub|kitchen|cocina|sofa|dining|comedor)\b/i.test(String(t.n||''))&&!rooms.at?.(t.x,t.y)).length;
/** Dos lecturas: la de los muros y, si deja cosas afuera, otra que además cierra con vidrios, marcos y pasos. Queda la que deja menos afuera. */
export function roomsIn(walls,things,glass=[],bars=[],finishRects=false){const A=roomsOf(walls,things,{finishRects}),a=strays(A,things);if(a<2&&A.length)return A;const B=roomsOf([...walls,...glass.map(g=>({...g,t:Math.max(.06,Math.min(.15,g.t||0))}))],things,{close:true,bars,finishRects});return strays(B,things)<a||!A.length&&B.length?B:A}
/** Tramos de carpintería del plano (vidrios, marcos, ventanas) que cierran un ambiente aunque no haya muro. */
export const barsOf=segs=>{const long=segs.filter(q=>Math.hypot(q[2]-q[0],q[3]-q[1])>.2&&/vidri|glas|carp|marco|ventan|window|abertura|frame|mamp/i.test(q[4]||''));long.wet=segs.filter(q=>/ba.{1,2}o\b|sanit|bath|plumb/i.test(q[4]||'')).map(q=>[(q[0]+q[2])/2,(q[1]+q[3])/2]);return long};
export function roomsOf(walls,things=[],{close=false,bars=[],finishRects=false}={}){
 if(walls.length<3||walls.length>900)return [];
 const ends=walls.flatMap(w=>{const a=w.r*Math.PI/180,c=Math.cos(a)*w.w/2,s=Math.sin(a)*w.w/2;return [[w.x-c,w.y-s],[w.x+c,w.y+s]]});
 const x0=Math.min(...ends.map(q=>q[0]))-1,y0=Math.min(...ends.map(q=>q[1]))-1,W=Math.max(...ends.map(q=>q[0]))+1-x0,H=Math.max(...ends.map(q=>q[1]))+1-y0,s=Math.max(.05,Math.max(W,H)/900),nx=Math.ceil(W/s),ny=Math.ceil(H/s),G=new Int32Array(nx*ny);
 // El muro se alarga medio espesor: cierra las esquinas que no llegan a tocarse.
 for(const w of walls){const a=w.r*Math.PI/180,c=Math.cos(a),q=Math.sin(a),L=w.w/2+Math.min(.14,w.t*.7),T=Math.max(w.t/2,s*.75),bx=Math.abs(c)*L+Math.abs(q)*T,by=Math.abs(q)*L+Math.abs(c)*T;
  for(let j=Math.max(0,Math.floor((w.y-by-y0)/s));j<=Math.min(ny-1,Math.ceil((w.y+by-y0)/s));j++)for(let i=Math.max(0,Math.floor((w.x-bx-x0)/s));i<=Math.min(nx-1,Math.ceil((w.x+bx-x0)/s));i++){const dx=x0+(i+.5)*s-w.x,dy=y0+(j+.5)*s-w.y;if(Math.abs(dx*c+dy*q)<=L&&Math.abs(-dx*q+dy*c)<=T)G[j*nx+i]=-1}}
 // Puntas de muro que quedan a menos de 45 cm de otro: ahí no hay paso, es un encuentro mal cerrado. Se tapa para que el ambiente no se escape.
 const block=(x,y)=>{const i=Math.floor((x-x0)/s),j=Math.floor((y-y0)/s);for(const [u,v] of [[0,0],[1,0],[0,1]])if(i+u<nx&&j+v<ny&&i>=0&&j>=0)G[(j+v)*nx+i+u]=-1};
 walls.forEach((w,k)=>{for(const e of [ends[k*2],ends[k*2+1]]){let best=null,d=.45;for(const q of walls){if(q===w)continue;const a=q.r*Math.PI/180,c=Math.cos(a),n=Math.sin(a),u=(e[0]-q.x)*c+(e[1]-q.y)*n,v=-(e[0]-q.x)*n+(e[1]-q.y)*c,U=Math.max(-q.w/2,Math.min(q.w/2,u)),V=Math.max(-q.t/2,Math.min(q.t/2,v)),D=Math.hypot(u-U,v-V);if(D<1e-6){best=null;break}if(D<d){d=D;best=[q.x+U*c-V*n,q.y+U*n+V*c]}}
  if(best)for(let t=0;t<=1;t+=s/2/d)block(e[0]+(best[0]-e[0])*t,e[1]+(best[1]-e[1])*t)}});
 const thin=new Set();if(close)for(const [ax,ay,bx,by] of bars){const n=Math.ceil(Math.hypot(bx-ax,by-ay)/s*2);for(let k=0;k<=n;k++){const i=Math.floor((ax+(bx-ax)*k/n-x0)/s),j=Math.floor((ay+(by-ay)*k/n-y0)/s);if(i<1||j<1||i>=nx-1||j>=ny-1)continue;for(const c of [j*nx+i,j*nx+i+1])if(!G[c]){G[c]=-1;thin.add(c)}}}
 // La carpintería que no llega a tocar el muro se prolonga hasta 35 cm.
 if(close)for(const [ax,ay,bx,by] of bars){const L=Math.hypot(bx-ax,by-ay);for(const [ex,ey,g] of [[ax,ay,-1],[bx,by,1]]){const ux=(bx-ax)/L*g,uy=(by-ay)/L*g,put=[];let open=false;for(let t=s*.5;t<.35;t+=s/2){const i=Math.floor((ex+ux*t-x0)/s),j=Math.floor((ey+uy*t-y0)/s);if(i<1||j<1||i>=nx-1||j>=ny-1)break;const c=j*nx+i;if(G[c]){if(!open)continue;for(const k of put)for(const e of [k,k+1,k+nx])if(!G[e]){G[e]=-1;thin.add(e)}break}open=true;put.push(c)}}}
 // Caras de los muros a escuadra: ahí se apoyan las cotas de cada ambiente.
 const FX=[],FY=[];for(const w of walls){const a=w.r*Math.PI/180,c=Math.abs(Math.cos(a)),n=Math.abs(Math.sin(a));if(Math.min(c,n)>.01)continue;const X=c>.5?w.w/2:w.t/2,Y=c>.5?w.t/2:w.w/2;FX.push([w.x-X,w.y-Y,w.y+Y],[w.x+X,w.y-Y,w.y+Y]);FY.push([w.y-Y,w.x-X,w.x+X],[w.y+Y,w.x-X,w.x+X])}
 const face=(F,v,a,b)=>{let o=null,d=s*1.9;for(const f of F)if(f[2]>a+.05&&f[1]<b-.05&&Math.abs(f[0]-v)<d){d=Math.abs(f[0]-v);o=f[0]}return o};
 /* Rectángulos libres más grandes de un ambiente (hasta tres, para los que tienen alas). wx, wy: medida entre muros; null si ese lado queda abierto. */
 const free=(id,i0,i1,j0,j1,M=G,turns=3)=>{const w=i1-i0+1,done=new Uint8Array(w*(j1-j0+1)),L=[];for(let turn=0;turn<turns;turn++){const h=new Int32Array(w+1);let B=null;for(let j=j0;j<=j1;j++){for(let i=0;i<w;i++)h[i]=M[j*nx+i0+i]===id&&!done[(j-j0)*w+i]?h[i]+1:0;const st=[];for(let i=0;i<=w;i++){let at=i;while(st.length&&st.at(-1)[1]>=h[i]){const [p,q]=st.pop();if(!B||q*(i-p)>B.n)B={n:q*(i-p),i:p,w:i-p,j:j-q+1,h:q};at=p}st.push([at,h[i]])}}
   if(!B||B.w*s<1||B.h*s<1||turn&&(B.n*s*s<6||Math.min(B.w,B.h)*s<1.8))break;for(let j=B.j;j<B.j+B.h;j++)done.fill(1,(j-j0)*w+B.i,(j-j0)*w+B.i+B.w);const X0=x0+(i0+B.i)*s,X1=X0+B.w*s,Y0=y0+B.j*s,Y1=Y0+B.h*s,a=face(FX,X0,Y0,Y1),b=face(FX,X1,Y0,Y1),c=face(FY,Y0,X0,X1),d=face(FY,Y1,X0,X1);
   L.push({x0:a??X0,x1:b??X1,y0:c??Y0,y1:d??Y1,wx:a!==null&&b!==null?b-a:null,wy:c!==null&&d!==null?d-c:null,cells:B.n})}return L};
 const out=[];let id=0;const Q=new Int32Array(nx*ny);
 /* Pasos sin puerta (45 cm a 1,75 m, en la prolongación de un muro): separan ambientes sólo si de los dos lados queda un lugar de verdad, no un pasillo. */
 if(close){out.pair=[];
  /* Lectura con cierres: cada punta de muro, vidrio o columna se prolonga hasta lo que tiene enfrente. Se cierran todos los pasos a la vez, se mira qué lugar quedó a cada lado y se reabren los que no separan nada. */
  const cand=[];walls.forEach((w,k)=>{const a=w.r*Math.PI/180;for(const g of [-1,1])for(const off of [0,-.35,.35]){const ux=Math.cos(a)*g,uy=Math.sin(a)*g,e=ends[k*2+(g>0?1:0)],ex=e[0]-uy*off*w.t,ey=e[1]+ux*off*w.t,cells=[];let t=0,open=0,hit=false;for(;t<3.9;t+=s*.6){const i=Math.floor((ex+ux*t-x0)/s),j=Math.floor((ey+uy*t-y0)/s);if(i<4||j<4||i>=nx-4||j>=ny-4)break;const c=j*nx+i;if(G[c]){if(open){hit=true;break}if(t>.2)break;continue}open+=s*.6;cells.push([i,j])}if(hit&&open>=.12&&open<=3.4&&cells.length>1){cand.push({open,cells,ux:-uy,uy:ux});break}}});
  // Dos prolongaciones del mismo paso son un solo cierre: queda la más corta.
  cand.sort((a,b)=>a.open-b.open);{const near=new Uint8Array(nx*ny),L=cand.splice(0);for(const q of L){if(q.cells.filter(([i,j])=>near[j*nx+i]).length>q.cells.length*.4)continue;cand.push(q);for(const [i,j] of q.cells)for(let v=-3;v<4;v++)for(let u=-3;u<4;u++)near[(j+v)*nx+i+u]=1}}
  for(const q of cand){q.put=[];for(const [i,j] of q.cells)for(const [u,v] of [[0,0],[1,0],[0,1]]){const c=(j+v)*nx+i+u;if(!G[c]||G[c]===-3)q.put.push(c)}for(const c of q.put)G[c]=-3}
  // Lugares que quedan con todo cerrado.
  const M=new Int32Array(nx*ny),P=[null],up=[0],root=k=>{while(up[k]!==k)k=up[k];return k};for(let c0=0;c0<G.length;c0++){if(G[c0]||M[c0])continue;const m=P.length,r={area:0,edge:false,home:false,wc:false,wet:false,bed:false,cook:false};P.push(r);up.push(m);let a=0,b=0;Q[b++]=c0;M[c0]=m;while(a<b){const c=Q[a++],i=c%nx,j=(c-i)/nx;if(!i||!j||i===nx-1||j===ny-1)r.edge=true;for(const e of [i?c-1:c,i<nx-1?c+1:c,j?c-nx:c,j<ny-1?c+nx:c])if(!G[e]&&!M[e]){M[e]=m;Q[b++]=e}}r.area=b*s*s}
  const USE={wc:/\bwc\b|toilet|inodoro/i,wet:/basin|lavator|shower|ducha|\btub\b/i,bed:/\bbed\b|cama/i,cook:/kitchen|cocina/i,home:/\b(?:bed|cama|wc|toilet|bidet|basin|shower|tub|kitchen|cocina|sofa|dining|comedor)\b/i},at=(x,y)=>{const i=Math.floor((x-x0)/s),j=Math.floor((y-y0)/s);for(const [u,v] of [[0,0],[4,0],[-4,0],[0,4],[0,-4]])if(i+u>=0&&j+v>=0&&i+u<nx&&j+v<ny&&M[(j+v)*nx+i+u])return P[M[(j+v)*nx+i+u]]};
  for(const t of things){const r=at(t.x,t.y);if(r)for(const k in USE)if(USE[k].test(String(t.n||'')))r[k]=true}for(const [x,y] of bars.wet||[]){const r=at(x,y);if(r&&!r.edge&&!r.wc)r.wet=true}
  const side=(q,g)=>{const [i,j]=q.cells[q.cells.length>>1];for(let d=2;d<9;d++){const c=Math.round(j+q.uy*d*g)*nx+Math.round(i+q.ux*d*g);if(M[c])return M[c];if(G[c]===-1)return 0}return 0},join=(a,b)=>{const x=P[a],y=P[b];x.area+=y.area;for(const k of ['edge','home','wc','wet','bed','cook'])x[k]=x[k]||y[k];up[b]=a};
  for(const q of cand){q.a=side(q,1);q.b=side(q,-1)}cand.sort((a,b)=>b.open-a.open);
  // Primero entre lugares de adentro; después, lo que da afuera: ahí sólo se cierra lo que tiene uso de interior o un vano del ancho de una puerta.
  for(const outside of [false,false,true,true])for(const q of cand){if(!q.a||!q.b||q.open<=.4)continue;const a=root(q.a),b=root(q.b),A=P[a],B=P[b];if(a===b||(A.edge||B.edge)!==outside)continue;
   if(outside){const I=A.edge?B:A;if(A.edge&&B.edge||I.area<1.1||(I.home?I.area>160:q.open>1.1))join(a,b);continue}
   // El baño compartimentado (inodoro de un lado, lavatorio o ducha del otro) es un solo baño.
   const one=A.area+B.area<=7.5&&!A.bed&&!B.bed&&(A.wc&&B.wet&&!B.wc||B.wc&&A.wet&&!A.wc);if(one||A.area<1.1||B.area<1.1||q.open>1.35&&!(A.area>=8&&B.area>=8&&A.cook!==B.cook))join(a,b)}
  const keep=new Set();for(const q of cand){const a=q.a&&root(q.a),b=q.b&&root(q.b);if(q.open<=.4||a!==b){for(const c of q.put)keep.add(c);if(a&&b&&a!==b){const at=g=>{const [i,j]=q.cells[q.cells.length>>1];for(let d=2;d<9;d++){const c=Math.round(j+q.uy*d*g)*nx+Math.round(i+q.ux*d*g);if(M[c])return c}return 0};out.pair.push([at(1),at(-1)])}}}
  for(const q of cand)for(const c of q.put)if(!keep.has(c))G[c]=0;
 }else{const mark=new Int32Array(nx*ny);let stamp=0;out.pair=[];const pour=(c0,stop)=>{if(G[c0])return null;const m=++stamp;let a=0,b=0,i0=nx,i1=0,j0=ny,j1=0;Q[b++]=c0;mark[c0]=m;while(a<b){const c=Q[a++],i=c%nx,j=(c-i)/nx;if(c===stop||!i||!j||i===nx-1||j===ny-1)return null;i0=Math.min(i0,i);i1=Math.max(i1,i);j0=Math.min(j0,j);j1=Math.max(j1,j);for(const e of [c-1,c+1,c-nx,c+nx])if(!G[e]&&mark[e]!==m){mark[e]=m;Q[b++]=e}}
   if(b*s*s<6)return null;const q=free(m,i0,i1,j0,j1,mark,1)[0];return q&&Math.min(q.x1-q.x0,q.y1-q.y0)>=2};let tries=0;
  walls.forEach((w,k)=>{const a=w.r*Math.PI/180;for(const g of [-1,1]){if(tries>80)return;const ux=Math.cos(a)*g,uy=Math.sin(a)*g,e=ends[k*2+(g>0?1:0)],cells=[];let t=0,open=0;for(;t<2.4;t+=s*.6){const i=Math.floor((e[0]+ux*t-x0)/s),j=Math.floor((e[1]+uy*t-y0)/s);if(i<2||j<2||i>=nx-2||j>=ny-2){open=99;break}const c=j*nx+i;if(G[c]){if(open)break;if(t>.45){open=99;break}continue}open+=s*.6;cells.push([i,j])}
    if(open<.45||open>1.75||t>=2.4)continue;tries++;const put=[],mid=cells[cells.length>>1],px=Math.round(-uy*3),py=Math.round(ux*3),A=(mid[1]+py)*nx+mid[0]+px,B=(mid[1]-py)*nx+mid[0]-px;for(const [i,j] of cells)for(const [u,v] of [[0,0],[1,0],[0,1]]){const c=(j+v)*nx+i+u;if(!G[c]){G[c]=-3;put.push(c)}}
    if(!(pour(A,B)&&pour(B,A)))for(const c of put)G[c]=0;else out.pair.push([A,B])}})}
 for(let c0=0;c0<G.length;c0++){if(G[c0])continue;id++;let a=0,b=0;Q[b++]=c0;G[c0]=id;let sx=0,sy=0,edge=false,i0=nx,i1=0,j0=ny,j1=0;
  while(a<b){const c=Q[a++],i=c%nx,j=(c-i)/nx;sx+=i;sy+=j;if(!i||!j||i===nx-1||j===ny-1)edge=true;i0=Math.min(i0,i);i1=Math.max(i1,i);j0=Math.min(j0,j);j1=Math.max(j1,j);if(i&&!G[c-1]){G[c-1]=id;Q[b++]=c-1}if(i<nx-1&&!G[c+1]){G[c+1]=id;Q[b++]=c+1}if(j&&!G[c-nx]){G[c-nx]=id;Q[b++]=c-nx}if(j<ny-1&&!G[c+nx]){G[c+nx]=id;Q[b++]=c+nx}}
  const area=b*s*s;if(edge||area<.9)continue;
  // El rótulo va en la celda del ambiente más cercana a su centro (en una L el centro puede caer afuera).
  const mx=sx/b,my=sy/b;let best=c0,d=1e18;for(let k=0;k<b;k++){const c=Q[k],i=c%nx,j=(c-i)/nx,v=(i-mx)**2+(j-my)**2;if(v<d){d=v;best=c}}const bi=best%nx,bj=(best-bi)/nx,wd=(i1-i0+1)*s,dp=(j1-j0+1)*s;
  out.push({id,x:x0+(bi+.5)*s,y:y0+(bj+.5)*s,area,w:wd,d:dp,ratio:Math.max(wd,dp)/Math.max(.1,Math.min(wd,dp)),names:[],spans:free(id,i0,i1,j0,j1),n:b});const r=out.at(-1),p=r.spans[0];if(p&&p.wx&&p.wy&&p.cells>b*.985)r.area=p.wx*p.wy;if(p&&p.cells>b*.3){r.x=(p.x0+p.x1)/2;r.y=(p.y0+p.y1)/2}}
 if(close)for(const r of out){let wall=0,all=0;for(let c=nx;c<G.length-nx;c++){if(G[c]!==r.id)continue;for(const e of [c-1,c+1,c-nx,c+nx])if(G[e]!==r.id){all++;if(G[e]===-1&&!thin.has(e))wall++}}r.solid=all?wall/all:1}
 for(const t of things){const i=Math.floor((t.x-x0)/s),j=Math.floor((t.y-y0)/s);if(i<0||j<0||i>=nx||j>=ny)continue;let g=G[j*nx+i];if(g<=0)for(const [u,v] of [[4,0],[-4,0],[0,4],[0,-4]]){const c=(j+v)*nx+i+u;if(G[c]>0){g=G[c];break}}out.find(r=>r.id===g)?.names.push(String(t.n||''))}
 out.links=(out.pair||[]).map(([a,b])=>[G[a],G[b]]).filter(q=>q[0]>0&&q[1]>0);delete out.pair;
 if(close){for(let k=out.length-1;k>=0;k--){const r=out[k],home=kindsIn(r.names).length>0;if(!home&&(r.solid<.42||r.area<1.5)){for(let c=0;c<G.length;c++)if(G[c]===r.id)G[c]=0;out.splice(k,1)}}for(const r of out)delete r.solid}
 let covered=0;for(const c of G)if(c===-1||c===-3)covered++;for(const r of out)covered+=r.n;
 for(const r of out){delete r.n;r.kinds=kindsIn(r.names);r.name=nameOf(r.kinds,r.area,r.ratio);r.evidence=evidenceOf(r.names);delete r.names}
 out.sort((p,q)=>q.y-p.y||p.x-q.x);out.covered=covered*s*s;
 // Lazily partition the actual flood-filled room cells into non-overlapping strips.
 if(finishRects)Object.defineProperty(out,'finishRects',{value:id=>{const rects=[],active=new Map();for(let j=0;j<ny;j++){const next=new Map();for(let i=0;i<nx;){if(G[j*nx+i]!==id){i++;continue}const lo=i;while(i<nx&&G[j*nx+i]===id)i++;const key=lo+':'+i,p=active.get(key)||{x0:x0+lo*s,x1:x0+i*s,y0:y0+j*s,y1:y0+(j+1)*s};p.y1=y0+(j+1)*s;next.set(key,p)}for(const [k,p] of active)if(!next.has(k))rects.push(p);active.clear();for(const [k,p] of next)active.set(k,p)}rects.push(...active.values());return rects}});
 const byId=new Map(out.map(r=>[r.id,r]));out.at=(x,y)=>{const i=Math.floor((x-x0)/s),j=Math.floor((y-y0)/s);return i<0||j<0||i>=nx||j>=ny?null:byId.get(G[j*nx+i])||null};
 // Varios dormitorios o baños: se numeran en el orden en que se leen.
 const many={};for(const r of out)many[r.name.en]=(many[r.name.en]||0)+1;const n={};for(const r of out)if(many[r.name.en]>1){const k=n[r.name.en]=(n[r.name.en]||0)+1;r.name={en:r.name.en+' '+k,es:r.name.es+' '+k}}
 return out}
/* Tipos de puertas y ventanas, para la planilla. */
const TYPE={door:{hinged:['Hinged','De abrir'],double:['Double leaf','Doble hoja'],sliding:['Sliding','Corrediza'],pocket:['Pocket','Embutida'],folding:['Folding','Plegadiza'],pivot:['Pivot','Pivotante'],'double-acting':['Double-acting','Vaivén'],sectional:['Sectional, garage','Seccional, cochera'],fixed:['Fixed panel','Paño fijo']},window:{fixed:['Fixed','Paño fijo'],casement:['Casement','De abrir'],sliding:['Sliding','Corrediza'],awning:['Awning','Proyectante'],hopper:['Hopper','Banderola'],'tilt-turn':['Tilt and turn','Oscilobatiente'],pivot:['Pivot','Pivotante'],'pivot-horizontal':['Horizontal pivot','Pivotante horizontal'],arch:['Arched','De arco'],louvre:['Louvres','Celosía'],shutters:['With shutters','Con postigos'],grid:['Small panes','Vidrio repartido'],transom:['With fanlight','Con banderola'],sash:['Double-hung sash','Guillotina'],'fixed-casement':['Fixed + casement','Fijo + batiente'],'fixed-awning':['Fixed + awning','Fijo + proyectante']}};
/** Agrupa aberturas iguales y les da su código. list: [{kind,w,h,sill,op,leaves}]. Devuelve {rows, of(o)} con rows ordenadas: puertas y después ventanas. */
export function openingTypes(list,es){const m=new Map(),op=o=>o.kind==='door'&&o.op==='hinged'&&o.leaves>1?'double':o.op,key=o=>[o.kind,(+o.w).toFixed(2),(+o.h).toFixed(2),(+o.sill||0).toFixed(2),op(o),o.leaves||1].join('|');for(const o of list){const k=key(o);if(!m.has(k))m.set(k,{kind:o.kind,w:+o.w,h:+o.h,sill:+o.sill||0,leaves:o.leaves||1,op:op(o),n:0});m.get(k).n++}
 const rows=[...m.values()].sort((a,b)=>a.kind.localeCompare(b.kind)||b.w-a.w||b.h-a.h);let d=0,v=0;for(const r of rows){r.id=r.kind==='door'?(es?'P':'D')+ ++d:(es?'V':'W')+ ++v;r.type=(TYPE[r.kind][r.op]||(r.kind==='door'?['Door','Puerta']:['Window','Ventana']))[es?1:0];if(r.leaves>1&&r.op!=='double')r.type+=es?', '+r.leaves+' hojas':', '+r.leaves+' leaves'}
 return {rows,of:o=>m.get(key(o))}}
/** Etiqueta de la planta: «P1 = 90 cm», «V2 = 1,50 m». */
const U=()=>globalThis.BlacklineUnits,US=()=>!!U()?.us;
export const openingTag=(r,num,display)=>r.id+' = '+(display?.imperial?display.len(r.w):display? r.w<.995?Math.round(r.w*100)+' cm':num(r.w)+' m':US()?U().len(r.w):r.w<.995?Math.round(r.w*100)+' cm':num(r.w)+' m');
/** Las tres planillas de la lámina, en celdas de texto: aberturas, ambientes y resumen. levels: [{name,rooms,covered}]. */
export function schedules(types,levels,es,num,extra=[],display=null){const us=display?display.imperial:US(),ar=v=>display?display.areaText(v):us?U().area(v,undefined,es):num(v)+' m²',cell=v=>display?display.area(v):us?U().area(v,undefined,es).replace(/ (sq ft|pie²)$/,''):num(v);const L=(e,s)=>es?s:e,out=[],R=types.rows,sum=l=>l.reduce((a,b)=>a+b,0);
 if(R.length)out.push({title:L('DOOR AND WINDOW SCHEDULE','PLANILLA DE PUERTAS Y VENTANAS'),w:[12,40,11,...(us?[23,23,23]:[16,16,16])],rows:[[L('Mark','Código'),L('Type','Tipo'),L('Qty','Cant.'),L('Width','Ancho'),L('Height','Alto'),L('Sill','Antep.')],...R.map(r=>[r.id,(r.kind==='door'?L('Door, ','Puerta, '):L('Window, ','Ventana, '))+r.type.toLowerCase(),String(r.n),num(r.w),num(r.h),r.kind==='door'?'–':num(r.sill)])]});
 // Cada local lleva un número, el mismo en la planta y en la planilla.
 let no=0;for(const l of levels)for(const r of l.rooms)r.no=++no;
 const all=levels.flatMap(l=>l.rooms.map(r=>({...r,l})));if(all.length){const quantities=all.some(r=>Object.hasOwn(r,'wallGross')),val=(n,f)=>Number.isFinite(n)?f(n):'–',h=v=>display?display.len(v):us?U().len(v,undefined,es):num(v),vol=v=>display?display.volume(v):us?(v*35.3146667).toFixed(2):num(v),sk=v=>display?display.linear(v):h(v),tail=r=>quantities?[val(r.roomHeight,h),val(r.roomVolume,vol),val(r.wallNet,cell),val(r.wallGross,cell),val(r.skirting,sk)]:[],blank=quantities?['','','','','']:[],total=rs=>quantities?['',...['roomVolume','wallNet','wallGross','skirting'].map(k=>rs.every(r=>Number.isFinite(r[k]))?val(sum(rs.map(r=>r[k])),k==='roomVolume'?vol:k==='skirting'?sk:cell):'–')]:[];const rows=[[L('No.','N.º'),L('Room','Local'),us?L('Size','Medidas'):L('Size, m','Medidas, m'),us?L('Area, sq ft','Superficie, pie²'):L('Area, m²','Superficie, m²'),...(quantities?[us?L('Height','Altura'):L('Height m','Altura m'),us?L('Volume ft³','Volumen pie³'):L('Volume m³','Volumen m³'),us?L('Net wall ft²','Muros netos pie²'):L('Net wall m²','Muros netos m²'),us?L('Gross wall ft²','Muros brutos pie²'):L('Gross wall m²','Muros brutos m²'),us?L('Baseboard ft','Zócalo pie'):L('Skirting m','Zócalo ml')]:[])]];for(const l of levels){if(!l.rooms.length)continue;if(levels.length>1)rows.push(['','#'+l.name,'','',...blank]);for(const r of l.rooms){const q=(r.spans||[]).reduce((a,b)=>!a||b.wx*b.wy>a.wx*a.wy?b:a,null);rows.push([String(r.no),es?r.name.es:r.name.en,q?.wx&&q?.wy?num(q.wx)+' × '+num(q.wy):'–',cell(r.area),...tail(r)])}if(levels.length>1)rows.push(['','#'+L('Subtotal','Subtotal'),'',cell(sum(l.rooms.map(r=>r.area))),...total(l.rooms)])}rows.push(['','#Total','',cell(sum(all.map(r=>r.area))),...total(all)]);out.push({title:L('ROOM SCHEDULE','PLANILLA DE LOCALES'),w:[10,50,us?45:28,28,...(quantities?[25,28,32,32,25]:[])],rows})}
 const of=k=>sum(R.filter(r=>r.kind===k).map(r=>r.n)),like=re=>all.filter(r=>re.test(r.name.en)).length,rows=[[L('Data','Dato'),L('Value','Valor')],[L('Doors','Puertas'),String(of('door'))],[L('Windows','Ventanas'),String(of('window'))],[L('Window area','Superficie de ventanas'),ar(sum(R.filter(r=>r.kind==='window').map(r=>r.n*r.w*r.h)))],[L('Rooms','Ambientes'),String(all.length)],[L('Bedrooms','Dormitorios'),String(like(/^Bedroom/))],[L('Bathrooms','Baños'),String(like(/^Bathroom/))],[L('Useful area','Superficie útil'),ar(sum(all.map(r=>r.area)))],[L('Area with walls','Superficie con muros'),ar(sum(levels.map(l=>l.covered||0)))],...extra];out.push({title:L('HOUSE DATA','DATOS DE LA CASA'),w:[46,28],rows});
 for(const t of out){t.W=sum(t.w);t.H=(t.rows.length+1)*5}return out}
/** Los espacios principales: estar, comedor, cocina, dormitorios, estudio, cochera y otros de 6 m² o más. Baños, pasos y escaleras, no. */
export const mainRoom=r=>r.area>=6&&!/^(Bathroom|Hall|Stairs|Storage|Laundry)/.test(r.name.en);
/** Cotas interiores de los espacios principales: [{a,b,p,v}] en metros. off: distancia de la línea de cota al muro. */
/** Locales húmedos y de paso: se acotan siempre, por chicos que sean; ahí importan los pasos libres. */
const tightRoom=r=>r.area>=1&&/bath|toilet|powder|\bwc\b|kitchen|laundry|hall|corridor|passage|entry/i.test(r.name.en);
export function roomDims(rooms,off,boxes=[]){const out=[],hit=(v,at,a,b)=>boxes.reduce((s,q)=>{const c=v?0:1,d=v?1:0,lo=Math.max(a,q[d]),hi=Math.min(b,q[d+2]);return at>q[c]-off*.12&&at<q[c+2]+off*.12&&hi>lo?s+hi-lo:s},0);
 // Cerca del muro, del lado y a la distancia que menos muebles cruza.
 const best=(v,lo,hi,a,b)=>{let o=null,c=1/0;const d=Math.min(off,(hi-lo)*.2);for(const k of [1,1.6,2.4])for(const s of v?[1,0]:[0,1]){const e=Math.min(d*k,(hi-lo)*.4),at=s?hi-e:lo+e,w=hit(v,at,a,b)+k*.05;if(w<c-1e-6){c=w;o=at}}return o};
 for(const r of rooms)if(mainRoom(r)||tightRoom(r))for(const q of mainRoom(r)?r.spans||[]:[...(r.spans||[])].sort((a,b)=>b.wx*b.wy-a.wx*a.wy).slice(0,1)){const least=mainRoom(r)?1:.7;if(q.wx>=least){const y=best(0,q.y0,q.y1,q.x0,q.x1);out.push({a:[q.x0,y],b:[q.x1,y],p:[(q.x0+q.x1)/2,y],v:0,m:q.wx})}if(q.wy>=least){const x=best(1,q.x0,q.x1,q.y0,q.y1);out.push({a:[x,q.y0],b:[x,q.y1],p:[x,(q.y0+q.y1)/2],v:1,m:q.wy})}}return out}
/** Ejes y cotas en cadena: posiciones de los muros paralelos a cada lado, sin repetir. */
export function axesOf(walls){const pick=(v)=>{const L=walls.filter(w=>w.w>=.8&&Math.abs(Math.sin((w.r-(v?90:0))*Math.PI/180))<.02).map(w=>({p:v?w.x:w.y,L:w.w})).sort((a,b)=>a.p-b.p),out=[];for(const q of L){const z=out.at(-1);if(z&&q.p-z.p<.45){if(q.L>z.L)Object.assign(z,q)}else out.push({...q})}return out.map(q=>q.p)};return {x:pick(true),y:pick(false)}}
