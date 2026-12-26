/* Axo · escalera en corte. Las coordenadas de dibujo están en mm de papel.
 * Pluma CAD 0,00: SVG oculta un trazo de ancho cero. Usar hairline donde
 * se admite y, como respaldo, un punto de impresora a 600 ppp. */
import '../cad-overhead.js';
import {faces} from './model.mjs';
const pen='data-lineweight-mm="0.00" stroke-width="0.042" style="-inkscape-stroke:hairline"';
const n=v=>+v.toFixed(3),pt=q=>n(q[0])+' '+n(q[1]);
const path=(role,d,color)=>d?'<path data-stair="'+role+'" '+pen+' stroke="'+color+'" fill="none" d="'+d+'"/>':'';
// Bajar la intensidad de la arista que ya está en la imagen 3D bajo la línea vectorial.
const fade=d=>d?'<path d="'+d+'" stroke="#fff" stroke-opacity=".82" fill="none" stroke-width=".18"/>':'';
const segment=([a,b])=>'M'+pt(a)+'L'+pt(b);

// Recortar las diagonales x+y=c a la unión de las huellas, sin juntas interiores.
export function stairInk(polys,projected=false){
 if(!polys.length)return '';
 const edges=globalThis.BlacklineOverhead.outline(polys);
 const lines=new Map(),step=projected?1.6:1.1;
 for(let [a,b] of edges){
  if(a[0]+a[1]>b[0]+b[1])[a,b]=[b,a];
  const lo=a[0]+a[1],hi=b[0]+b[1];
  for(let j=Math.ceil(lo/step);j*step<hi;j++){
   const t=(j*step-lo)/(hi-lo);
   if(!lines.has(j))lines.set(j,[]);
   lines.get(j).push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
  }
 }
 let hatch='';
 for(const I of lines.values()){
  I.sort((a,b)=>a[0]-b[0]);
  for(let j=1;j<I.length;j+=2)hatch+=segment([I[j-1],I[j]]);
 }
 const outline=edges.map(segment).join('');
 const mask=projected?'':'<path data-stair="cut" fill="#fff" fill-rule="nonzero" d="'+polys.map(P=>'M'+P.map(pt).join('L')+'Z').join('')+'"/>';
 return mask+fade(outline)+path('hatch',hatch,projected?'#b6b6b6':'#969696')+path('profile',outline,projected?'#999999':'#777777');
}

/** Agrupar por escalera y repetición. El corte puede pasar por el ojo entre
 * tramos en U, sin atravesar ninguna de las huellas a esa altura. */
export function stairWells(parts,px,pz,far,cutAt,u){
 if(cutAt==null)return [];
 const groups=[];
 for(const p of parts){
  if(p.k!=='stair'||!['box','mesh'].includes(p.t))continue;
  const q={a:Infinity,b:-Infinity,near:Infinity,far:-Infinity,z0:Infinity,z1:-Infinity};
  faces(p,V=>{for(const v of V){
   const x=px(v),y=far(v);
   q.a=Math.min(q.a,x);q.b=Math.max(q.b,x);
   q.near=Math.min(q.near,y);q.far=Math.max(q.far,y);
   q.z0=Math.min(q.z0,v[2]);q.z1=Math.max(q.z1,v[2]);
  }});
  const k=p.own||0;
  let g=groups.find(t=>t.k===k&&t.far>=q.near-.15&&t.near<=q.far+.15&&t.b>=q.a-.015*u&&t.a<=q.b+.015*u&&t.z1>=q.z0-.25&&t.z0<=q.z1+.25);
  if(!g){g={...q,k,steps:[]};groups.push(g)}
  for(const key of ['a','near','z0'])g[key]=Math.min(g[key],q[key]);
  for(const key of ['b','far','z1'])g[key]=Math.max(g[key],q[key]);
  g.steps.push({...q,box:p.t==='box'&&Math.abs(Math.sin((p.rot||0)*Math.PI/90))<.001});
 }
 const active=groups.filter(q=>q.near<=cutAt+.001&&q.far>=cutAt-.001&&q.steps.length>1);
 for(const g of active){
  // Tramo de retorno visto de costado detrás del ojo. No redibujar lo que
  // queda tapado por el tramo delantero ni proyectar peldaños de otro piso.
  const inCut=g.steps.filter(s=>s.near<=cutAt&&s.far>=cutAt);
  const behind=g.steps.filter(s=>s.box&&s.near>cutAt&&
   !inCut.some(c=>Math.min(c.b,s.b)-Math.max(c.a,s.a)>.015*u));
  const lateral=behind.filter(s=>behind.some(t=>t!==s&&Math.abs(t.z1-s.z1)>.01&&
   Math.min(Math.abs(t.a-s.b),Math.abs(s.a-t.b))<.025*u));
  g.projection=lateral
   .map(s=>[[s.a,pz(s.z1)],[s.b,pz(s.z1)],[s.b,pz(s.z0)],[s.a,pz(s.z0)]]);
 }
 return active;
}
const except=(I,a,b)=>I.flatMap(([x,y])=>[[x,Math.min(a,y)],[Math.max(x,b),y]].filter(([x,y])=>y-x>.001));
/** Separar sólo el borde en vista sobre el hueco. Los extremos de losa
 * realmente seccionados y los aleros de otros niveles conservan su pluma. */
export function slabEdge(q,visible,wells,cutSlabs,pz){
 let normal=visible,d='';
 for(const w of wells){
  if(q.z1<w.z1-.06||q.z1>w.z1+.3)continue;
  let gaps=normal.map(([a,b])=>[Math.max(a,w.a),Math.min(b,w.b)]).filter(([a,b])=>b-a>.01);
  for(const c of cutSlabs)if(Math.abs(c.top-pz(q.z1))<.02&&Math.abs(c.bottom-pz(q.z0))<.02)gaps=except(gaps,c.a,c.b);
  for(const [a,b] of gaps){
   for(const z of [q.z0,q.z1])d+='M'+n(a)+' '+n(pz(z))+'H'+n(b);
   normal=except(normal,a,b);
  }
 }
 return {normal,svg:fade(d)+path('slab',d,'#999999')};
}
