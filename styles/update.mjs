/* Blackline Styles · poner al día un plano: cotas medidas otra vez sobre los muros y bloques reemplazados por los de la biblioteca. Trabaja sobre lo que devuelve read(). */
const R=Math.PI/180;
/** Cotas nuevas: por cada lado de la planta, las luces entre muros y el total. Devuelve {scene, made, before, wrong}: wrong son las cotas viejas cuyo número escrito no coincide con lo medido. */
export function redim(S){const all=S.cast?.length?S.cast:S.pieces,G=S.groups?.length>1?S.groups:[null],old=S.notes.filter(n=>n.v),read=S.texts.filter(t=>t.dim),before=old.length+read.length,mid=q=>[(q[0][0]+q[2][0])/2,(q[0][1]+q[2][1])/2],notes=[],done=[];
 for(const g of G){const P=g?all.filter(q=>{const [x,y]=mid(q);return x>g[0]-.3&&x<g[2]+.3&&y>g[1]-.3&&y<g[3]+.3}):all;if(P.length<3)continue;const N=chain(P);if(N.length){notes.push(...N);const x=P.flatMap(q=>q.map(v=>v[0])),y=P.flatMap(q=>q.map(v=>v[1]));done.push([Math.min(...x)-3,Math.min(...y)-3,Math.max(...x)+3,Math.max(...y)+3])}}
 const wrong=old.filter(n=>n.label&&/^\s*\d+(?:[.,]\d+)?\s*(?:m|cm)?\s*$/.test(n.label)).map(n=>({n,said:parseFloat(n.label.replace(',','.'))*(/cm/.test(n.label)||parseFloat(n.label)>n.v*20?.01:1)})).filter(q=>Math.abs(q.said-q.n.v)>.03).map(q=>({said:+q.said.toFixed(2),is:+q.n.v.toFixed(2)}));
 if(!notes.length)return {scene:S,made:0,before,wrong:[]};
 // Las cotas de vistas y cortes no se tocan: sólo se renuevan las que rodean a una planta medida.
 const in_=p=>G[0]===null||done.some(b=>p[0]>b[0]&&p[0]<b[2]&&p[1]>b[1]&&p[1]<b[3]),keep=S.notes.filter(n=>!(in_(n.a)&&in_(n.b))),box=[...S.box];for(const n of notes)for(const v of [n.a,n.b]){box[0]=Math.min(box[0],v[0]);box[1]=Math.min(box[1],v[1]);box[2]=Math.max(box[2],v[0]);box[3]=Math.max(box[3],v[1])}
 return {scene:{...S,box:G[0]?box:S.box,notes:[...keep,...notes],texts:S.texts.filter(t=>!t.dim||!in_(t.p))},made:notes.filter(n=>n.v).length,before,wrong}}
/* Cadenas de cotas de una planta: luces entre muros y total en cada lado. */
function chain(P){const B=[1/0,1/0,-1/0,-1/0];for(const q of P)for(const v of q){B[0]=Math.min(B[0],v[0]);B[1]=Math.min(B[1],v[1]);B[2]=Math.max(B[2],v[0]);B[3]=Math.max(B[3],v[1])}
 const box=q=>[Math.min(...q.map(v=>v[0])),Math.min(...q.map(v=>v[1])),Math.max(...q.map(v=>v[0])),Math.max(...q.map(v=>v[1]))],W=P.map(box),notes=[],near=1.6;
 const side=(h,hi)=>{const lo=h?1:0,a=h?0:1,edge=hi?B[lo+2]:B[lo],out=hi?1:-1,cut=[[B[a],B[a]],[B[a+2],B[a+2]]];
  for(const w of W){const t=w[a+2]-w[a],l=w[lo+2]-w[lo];if(t>.5||l<.5||l<t)continue;const gap=hi?edge-w[lo+2]:w[lo]-edge;if(gap<near)cut.push([w[a],w[a+2]])}
  cut.sort((p,q)=>p[0]-q[0]);const M=[];for(const c of cut){const z=M.at(-1);if(z&&c[0]-z[1]<.04)z[1]=Math.max(z[1],c[1]);else M.push([...c])}
  const at=(k,off)=>h?[k,edge+out*off]:[edge+out*off,k],put=(x,y,off,min)=>{if(y-x>min)notes.push({a:at(x,off),b:at(y,off),v:y-x})};
  if(M.length>2)for(let i=1;i<M.length;i++)put(M[i-1][1],M[i][0],.7,.35);put(B[a],B[a+2],M.length>2?1.35:.7,.35);
  for(const k of [B[a],B[a+2]])notes.push({a:at(k,.15),b:at(k,(M.length>2?1.35:.7)+.15)})};
 side(true,true);side(true,false);side(false,false);side(false,true);
 return notes}
const FIXED=new Set(['wc','bidet','basin','armchair']),pickOf=(i,w,d)=>i.o==='basin'&&i.kitchen?'sink':i.o==='bed'?(w<1.55?'single':'bed'):i.o==='dining'?(Math.max(w,d)>2.45||Math.max(w,d)/Math.min(w,d)>1.6?'dining6':'dining'):i.o;
/** Reemplaza cada mueble reconocido por el símbolo de la biblioteca, en su lugar, con su giro y el respaldo donde estaba. */
const SURE={wc:/inodor|(?:^|[^a-z])wc(?:[^a-z]|$)|toilet|sanitar/i,bidet:/bid[eé]/i,basin:/lava|bacha|basin|sink|pileta|vanit/i,shower:/duch|shower/i,tub:/ba[ñn]er|tub/i,bed:/cama|(?:^|[^a-z])bed|queen|king|sommier/i,sofa:/sof[aá]|couch/i,armchair:/sill[oó]n|armchair|butaca/i,dining:/mesa|dining|comedor/i,desk:/escritorio|desk/i,wardrobe:/placard|ropero|wardrobe|closet|armario/i,fridge:/helader|refri|fridge/i,tv:/(?:^|[^a-z])tv|telev/i};
/* Se reemplaza lo que dice su nombre; sin nombre claro, sólo un inodoro o un bidé con sus medidas de siempre. */
const sure=(i,w,d)=>SURE[i.o]?.test(i.from||'')||(i.o==='wc'||i.o==='bidet')&&!/puert|door|vent|window/i.test(i.from||'')&&w>.3&&w<.52&&d>.48&&d<.85;
export function reblock(S,K){const G=S.groups||[],inside=i=>{if(G.length<2)return true;const x=i.loops[0].map(v=>v[0]),y=i.loops[0].map(v=>v[1]),cx=(Math.min(...x)+Math.max(...x))/2,cy=(Math.min(...y)+Math.max(...y))/2;return G.some(g=>cx>g[0]-4&&cx<g[2]+4&&cy>g[1]-1&&cy<g[3]+1)};let left=0;const swapped=new Map(),items=S.items.map(i=>{if(i.tree||!inside(i))return i;if(!i.o){left++;return i}const c=Math.cos(i.r*R),s=Math.sin(i.r*R),V=i.lines.flatMap(l=>[[l[0],l[1]],[l[2],l[3]]]).map(([x,y])=>[x*c+y*s,-x*s+y*c]),x0=Math.min(...V.map(v=>v[0])),x1=Math.max(...V.map(v=>v[0])),y0=Math.min(...V.map(v=>v[1])),y1=Math.max(...V.map(v=>v[1])),w=x1-x0,d=y1-y0,k=pickOf(i,w,d),q=K[k];if(!q||w<.1||d<.1||!sure(i,w,d)){left++;return i}
  const fit=FIXED.has(i.o),kx=fit?1:w/q.w,ky=fit?1:d/q.d;if(kx<.6||kx>1.7||ky<.6||ky>1.7||fit&&(w/q.w>1.8||w/q.w<.55||d/q.d>1.8||d/q.d<.55)){left++;return i}
  const mx=(x0+x1)/2,my=fit?y1-q.d/2:(y0+y1)/2,T=(x,y)=>{const u=mx+x*kx,v=my+y*ky;return [u*c-v*s,u*s+v*c]},lines=q.l.map(l=>[...T(l[0],l[1]),...T(l[2],l[3])]);swapped.set(i.o,(swapped.get(i.o)||0)+1);const a=q.w/2,b=q.d/2;return {...i,lines,loops:k==='wc'||k==='bidet'?hull(lines):[[T(-a,-b),T(a,-b),T(a,b),T(-a,b)]]}});return {scene:{...S,items},swapped,left}}
/* Envolvente de las líneas, para el relleno. */
function hull(L){const P=L.flatMap(l=>[[l[0],l[1]],[l[2],l[3]]]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]),x=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),half=A=>{const h=[];for(const p of A){while(h.length>1&&x(h.at(-2),h.at(-1),p)<=0)h.pop();h.push(p)}h.pop();return h};return [[...half(P),...half([...P].reverse())]]}
export const NAMES={wc:['toilet','inodoro'],bidet:['bidet','bidé'],basin:['basin','lavabo o bacha'],shower:['shower','ducha'],tub:['bathtub','bañera'],bed:['bed','cama'],sofa:['sofa','sofá'],armchair:['armchair','sillón'],dining:['dining table','mesa con sillas'],desk:['desk','escritorio'],wardrobe:['wardrobe','placard'],fridge:['fridge','heladera'],tv:['TV unit','mueble de TV']};
