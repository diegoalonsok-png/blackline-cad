/* Blackline · ambientes de un nivel a partir de sus muros (24 dic 2026). Lo usan la lámina de corte del CAD 3D y la ficha de Axo.
   Se inunda la planta desde afuera; cada recinto cerrado es un ambiente. El nombre sale de lo que tiene adentro. */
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
 if(has('garage'))list=['garage'];else if(has('bed'))list=['bed'];else if(has('bath')&&!has('living')&&!has('kitchen'))list=['bath'];
 else list=['living','dining','kitchen'].filter(has);
 if(!list.length&&has('study'))list=['study'];if(!list.length&&has('stairs'))list=['stairs'];
 if(!list.length)return area<9&&ratio>2.2?{en:'Hall',es:'Paso'}:{en:'Room',es:'Ambiente'};
 const low=(s,i)=>i?s.toLowerCase():s;return {en:list.map((k,i)=>low(K(k)[1],i)).join(', '),es:list.map((k,i)=>low(K(k)[2],i)).join(', ')};
}
/** walls: {x,y,r° ,w largo,t espesor}. things: {x,y,n nombre}. Devuelve los ambientes con superficie útil, de arriba hacia abajo. */
export function roomsOf(walls,things=[]){
 if(walls.length<3||walls.length>900)return [];
 const ends=walls.flatMap(w=>{const a=w.r*Math.PI/180,c=Math.cos(a)*w.w/2,s=Math.sin(a)*w.w/2;return [[w.x-c,w.y-s],[w.x+c,w.y+s]]});
 const x0=Math.min(...ends.map(q=>q[0]))-1,y0=Math.min(...ends.map(q=>q[1]))-1,W=Math.max(...ends.map(q=>q[0]))+1-x0,H=Math.max(...ends.map(q=>q[1]))+1-y0,s=Math.max(.05,Math.max(W,H)/900),nx=Math.ceil(W/s),ny=Math.ceil(H/s),G=new Int32Array(nx*ny);
 // El muro se alarga medio espesor: cierra las esquinas que no llegan a tocarse.
 for(const w of walls){const a=w.r*Math.PI/180,c=Math.cos(a),q=Math.sin(a),L=w.w/2+Math.min(.14,w.t*.7),T=Math.max(w.t/2,s*.75),bx=Math.abs(c)*L+Math.abs(q)*T,by=Math.abs(q)*L+Math.abs(c)*T;
  for(let j=Math.max(0,Math.floor((w.y-by-y0)/s));j<=Math.min(ny-1,Math.ceil((w.y+by-y0)/s));j++)for(let i=Math.max(0,Math.floor((w.x-bx-x0)/s));i<=Math.min(nx-1,Math.ceil((w.x+bx-x0)/s));i++){const dx=x0+(i+.5)*s-w.x,dy=y0+(j+.5)*s-w.y;if(Math.abs(dx*c+dy*q)<=L&&Math.abs(-dx*q+dy*c)<=T)G[j*nx+i]=-1}}
 const out=[];let id=0;const Q=new Int32Array(nx*ny);
 for(let c0=0;c0<G.length;c0++){if(G[c0])continue;id++;let a=0,b=0;Q[b++]=c0;G[c0]=id;let sx=0,sy=0,edge=false,i0=nx,i1=0,j0=ny,j1=0;
  while(a<b){const c=Q[a++],i=c%nx,j=(c-i)/nx;sx+=i;sy+=j;if(!i||!j||i===nx-1||j===ny-1)edge=true;i0=Math.min(i0,i);i1=Math.max(i1,i);j0=Math.min(j0,j);j1=Math.max(j1,j);if(i&&!G[c-1]){G[c-1]=id;Q[b++]=c-1}if(i<nx-1&&!G[c+1]){G[c+1]=id;Q[b++]=c+1}if(j&&!G[c-nx]){G[c-nx]=id;Q[b++]=c-nx}if(j<ny-1&&!G[c+nx]){G[c+nx]=id;Q[b++]=c+nx}}
  const area=b*s*s;if(edge||area<.9)continue;
  // El rótulo va en la celda del ambiente más cercana a su centro (en una L el centro puede caer afuera).
  const mx=sx/b,my=sy/b;let best=c0,d=1e18;for(let k=0;k<b;k++){const c=Q[k],i=c%nx,j=(c-i)/nx,v=(i-mx)**2+(j-my)**2;if(v<d){d=v;best=c}}const bi=best%nx,bj=(best-bi)/nx,wd=(i1-i0+1)*s,dp=(j1-j0+1)*s;
  out.push({id,x:x0+(bi+.5)*s,y:y0+(bj+.5)*s,area,w:wd,d:dp,ratio:Math.max(wd,dp)/Math.max(.1,Math.min(wd,dp)),names:[]})}
 for(const t of things){const i=Math.floor((t.x-x0)/s),j=Math.floor((t.y-y0)/s);if(i<0||j<0||i>=nx||j>=ny)continue;let g=G[j*nx+i];if(g<=0)for(const [u,v] of [[4,0],[-4,0],[0,4],[0,-4]]){const c=(j+v)*nx+i+u;if(G[c]>0){g=G[c];break}}out.find(r=>r.id===g)?.names.push(String(t.n||''))}
 let covered=0;for(const c of G)if(c===-1)covered++;for(const r of out)covered+=Math.round(r.area/(s*s));
 for(const r of out){r.kinds=kindsIn(r.names);r.name=nameOf(r.kinds,r.area,r.ratio);delete r.names}
 out.sort((p,q)=>q.y-p.y||p.x-q.x);out.covered=covered*s*s;
 const byId=new Map(out.map(r=>[r.id,r]));out.at=(x,y)=>{const i=Math.floor((x-x0)/s),j=Math.floor((y-y0)/s);return i<0||j<0||i>=nx||j>=ny?null:byId.get(G[j*nx+i])||null};
 // Varios dormitorios o baños: se numeran en el orden en que se leen.
 const many={};for(const r of out)many[r.name.en]=(many[r.name.en]||0)+1;const n={};for(const r of out)if(many[r.name.en]>1){const k=n[r.name.en]=(n[r.name.en]||0)+1;r.name={en:r.name.en+' '+k,es:r.name.es+' '+k}}
 return out}
/** Ejes y cotas en cadena: posiciones de los muros paralelos a cada lado, sin repetir. */
export function axesOf(walls){const pick=(v)=>{const L=walls.filter(w=>w.w>=.8&&Math.abs(Math.sin((w.r-(v?90:0))*Math.PI/180))<.02).map(w=>({p:v?w.x:w.y,L:w.w})).sort((a,b)=>a.p-b.p),out=[];for(const q of L){const z=out.at(-1);if(z&&q.p-z.p<.45){if(q.L>z.L)Object.assign(z,q)}else out.push({...q})}return out.map(q=>q.p)};return {x:pick(true),y:pick(false)}}
