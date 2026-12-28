/* Blackline Axo · lo que un plano dice sin escribirlo (25 dic 2026). Reglas para cualquier planta, sin ayuda de nadie:
   hojas apiladas junto a un vano = puerta plegable; arco entre dos paños = puerta vidriada; mesada contra el vidrio = antepecho; línea de proyección = alero. */
import {cover} from './cubierta.mjs';
const rad=r=>r*Math.PI/180,axis=r=>[Math.cos(rad(r)),Math.sin(rad(r))],par=(a,b)=>Math.abs(Math.sin(rad(a-b)))<.05,loc=(w,x,y)=>{const u=axis(w.r),dx=x-w.x,dy=y-w.y;return [dx*u[0]+dy*u[1],-dx*u[1]+dy*u[0]]};
const LEAF=/carp|vidri|glas|puert|door|ventan|wind|marco|hoja|abert|plega|fold|frame/i,WALL=/muro|wall|pared|mamp|tabique/i,ROOF=/proyec|alero|eave|overh|voladi|techo|cubierta|roof/i,FIX=/mesad|counter|cocin|kitchen|mueb|mobil|furn|equip|artef|sanit|fixt/i;
/** Tramo que ocupa un muro sobre la recta P+u·t, o null. */
function hits(w,P,u){const v=axis(w.r),n=[-v[1],v[0]],d=[P[0]-w.x,P[1]-w.y];let a=-1e9,b=1e9;for(const [e,h] of [[v,w.w/2],[n,w.t/2]]){const o=d[0]*e[0]+d[1]*e[1],k=u[0]*e[0]+u[1]*e[1];if(Math.abs(k)<1e-6){if(Math.abs(o)>h+.02)return null;continue}const p=(-h-o)/k,q=(h-o)/k;a=Math.max(a,Math.min(p,q));b=Math.min(b,Math.max(p,q))}return b-a>.02?[a,b,w]:null}
/** Hueco libre entre dos muros o paños, alrededor del tramo [s,e] de la recta P+u·t. */
function gap(all,P,u,s,e){let lo=null,hi=null;const m=(s+e)/2;for(const w of all){const q=hits(w,P,u);if(!q)continue;if(q[0]<m&&q[1]>m)return null;if(q[1]<=m){if(!lo||q[1]>lo[1])lo=q}else if(!hi||q[0]<hi[0])hi=q}return lo&&hi?{a:lo[1],b:hi[0],lo:lo[2],hi:hi[2]}:null}
/** Pilas de hojas: seis o más líneas cortas, paralelas, parejas y apretadas. [{u: eje del vano, c: centro, half: medio largo de hoja, depth}] */
export function stacks(segs){const G=new Map(),out=[];for(const s of segs){if(!LEAF.test(s[4]||''))continue;const L=Math.hypot(s[2]-s[0],s[3]-s[1]);if(L<.22||L>1.15)continue;let r=Math.round(Math.atan2(s[3]-s[1],s[2]-s[0])*180/Math.PI);r=(r%180+180)%180;const u=axis(r),mx=(s[0]+s[2])/2,my=(s[1]+s[3])/2,k=r+'|'+Math.round(L/.06);for(const q of [k,r+'|'+(Math.round(L/.06)+1)])(G.get(q)||G.set(q,[]).get(q)).push({src:s[5],layer:s[4],L,r,m:mx*u[0]+my*u[1],c:-mx*u[1]+my*u[0]})}
 for(const l of G.values()){l.sort((a,b)=>a.c-b.c);const used=new Set();for(let i=0;i<l.length;i++){if(used.has(i))continue;const run=[l[i]];let last=l[i];for(let j=i+1;j<l.length&&l[j].c-last.c<.14;j++)if(Math.abs(l[j].m-l[i].m)<.1){run.push(l[j]);used.add(j);last=l[j]}const cs=[...new Set(run.map(q=>q.c.toFixed(2)))],depth=last.c-l[i].c;if(cs.length<6||depth<.14||depth>1.5)continue;const u=axis(l[i].r),m=l[i].m,c=(last.c+l[i].c)/2,x=m*u[0]-c*u[1],y=m*u[1]+c*u[0];if(!out.some(q=>Math.hypot(q.x-x,q.y-y)<.4))out.push({x,y,r:(l[i].r+90)%180,half:l[i].L/2,depth,n:cs.length,sliding:run.some(q=>/corred|slid/i.test(q.layer))||new Set(run.filter(q=>q.src>=0&&/marco.*(?:alumin|carp)|alum.*frame/i.test(q.layer)).map(q=>q.src)).size>=4})}}return out}
export function read(p,R){const all=[...R.walls,...R.glass],told={slide:0,fold:0,glazed:0,sill:0};
 const between=(P,u,r,g,o)=>{/* El muro del vano sigue el eje del que está alineado con él. */const s=[g.lo,g.hi].find(w=>par(w.r,r)&&w.t<.5)||g.lo,t=Math.max(.08,Math.min(.4,s.t||.15)),n=[-u[1],u[0]],k=par(s.r,r)?(s.x-P[0])*n[0]+(s.y-P[1])*n[1]:0,off=Math.abs(k)<.3?k:0,m=(g.a+g.b)/2,x=P[0]+u[0]*m+n[0]*off,y=P[1]+u[1]*m+n[1]*off,W=g.b-g.a;R.walls.push({x,y,r,w:W+.04,t});all.push(R.walls.at(-1));R.openings.push({o:'door',x,y,r,w:W-.02,...o})};
 for(const s of stacks(p.segs)){const st=s.sliding?'pocketGlass':'folding',u=axis(s.r),n=[-u[1],u[0]],on=R.openings.find(o=>{if(!par(o.r,s.r))return false;const [a,b]=loc(o,s.x,s.y);return Math.abs(b)<s.half+.35&&Math.abs(a)<o.w/2+s.depth/2+.15});
  if(on){if(on.w<1.1)continue;Object.assign(on,{o:'door',st,h:2.4});delete on.hinge;told[s.sliding?'slide':'fold']++;continue}
  let best=null;for(const side of [-1,1])for(const d of [0,-.06,.06,-.12,.12]){const k=side*(s.half+d),P=[s.x+n[0]*k,s.y+n[1]*k],g=gap(all,P,u,-s.depth/2,s.depth/2);if(!g||g.b-g.a<1.2||g.b-g.a>14||Math.min(-s.depth/2-g.a,g.b-s.depth/2)>.6)continue;const c=(par(g.lo.r,s.r)?0:1)+(par(g.hi.r,s.r)?0:1)+(g.b-g.a)*.1+Math.abs(d);if(!best||c<best.c)best={c,g,P}}
  if(best){between(best.P,u,s.r,best.g,{st,h:2.4});told[s.sliding?'slide':'fold']++}}
 // Dos arcos vidriados que cierran uno hacia otro y terminan en jambas.
 const hinges=(p.arcs||[]).filter(([x,y,r])=>r>=.55&&r<1.6&&p.segs.some(s=>s[4]==='PUERTAS_VIDRIADAS'&&Math.hypot(x-s[0],y-s[1])<.16));
 for(const [x,y,r,a] of hinges)for(const [X,Y,r2,b] of hinges){
  const l=Math.hypot(X-x,Y-y);
  if(Math.abs(l-r-r2)>.08||R.openings.some(o=>Math.hypot(o.x-(x+X)/2,o.y-(y+Y)/2)<l/2))continue;
  const u=[(X-x)/l,(Y-y)/l];
  if(Math.abs(Math.cos(a)*u[0]+Math.sin(a)*u[1]-.707)>.1||Math.abs(Math.cos(b)*u[0]+Math.sin(b)*u[1]+.707)>.1)continue;
  const g=gap(all,[x,y],u,0,l);
  if(!g||Math.abs(g.a)>.4||Math.abs(g.b-l)>.4)continue;
  between([x,y],u,Math.atan2(u[1],u[0])/Math.PI*180,g,{st:'double',h:2.4});
 }
 /* Hojas que giran entre paños de vidrio, sin muro que las sostenga: el arco dice el ancho y la bisagra. */
 for(const [x,y,r,mid] of p.arcs||[]){if(r<.6||r>1.7||R.openings.some(o=>Math.hypot(o.x-x,o.y-y)<o.w/2+.35))continue;let best=null;for(const w of all){for(const a of [w.r,w.r+90]){const u=axis(a),P=[x,y];for(const f of [1,-1]){const v=[u[0]*f,u[1]*f],g=gap(all,P,v,.05,r-.1);if(!g||g.b-g.a<r*.85||g.b-g.a>r*2.6||g.a<-.35||Number.isFinite(mid)&&Math.cos(mid)*v[0]+Math.sin(mid)*v[1]<.3)continue;const c=Math.min(Math.abs(g.b-g.a-r),Math.abs(g.b-g.a-r*2))+Math.abs(g.a);if(!best||c<best.c)best={c,g,P,u:v,a:f>0?a:a+180}}}if(all.length>260)break}
  if(best&&best.c<.45){const a=((best.a%180)+180)%180;const flip=Math.abs(a-best.a%360)>90,u=axis(a),g=flip?{a:-best.g.b,b:-best.g.a,lo:best.g.hi,hi:best.g.lo}:best.g;between(best.P,u,a,g,{st:g.b-g.a>r*1.5?'double':'glazed',h:2.4,...(Number.isFinite(mid)?{hinge:flip?'right':'left',swing:-Math.cos(mid)*u[1]+Math.sin(mid)*u[0]>0?'in':'out'}:{})});told.glazed++}}
 /* Antepecho: una mesada o la cara interior del muro bajo corren pegadas al vidrio. */
 const kit=(R.things||[]).filter(t=>t.o==='kitchen'),runs=(g,re,lo,hi)=>{const I=[];for(const s of p.segs){if(!re.test(s[4]||'')||re===FIX&&WALL.test(s[4]))continue;const a=loc(g,s[0],s[1]),b=loc(g,s[2],s[3]);if(Math.abs(a[1]-b[1])>.03||Math.abs(a[0]-b[0])<.4||Math.sign(a[1])!==Math.sign(b[1])&&Math.abs(a[1])>.02)continue;const v=Math.abs(a[1]);if(v<lo||v>hi)continue;I.push([Math.max(-g.w/2,Math.min(a[0],b[0])),Math.min(g.w/2,Math.max(a[0],b[0])),Math.sign(a[1])])}let best=0;for(const k of [-1,1]){let end=-g.w/2,sum=0;for(const q of I.filter(q=>q[2]===k).sort((a,b)=>a[0]-b[0])){if(q[1]<=end)continue;sum+=q[1]-Math.max(end,q[0]);end=q[1]}best=Math.max(best,sum/g.w)}return best},close=(g,t,m)=>{const [a,b]=loc(g,t.x,t.y);return Math.abs(a)<g.w/2+.6&&Math.abs(b)<m};
 const cooks=g=>kit.some(t=>close(g,t,1.4))&&runs(g,FIX,.35,1.15)>.4,low=g=>runs(g,WALL,.13,.62)>.6||runs(g,FIX,.35,.9)>.75||cooks(g),L=R.glass.filter(low),tip=g=>[-1,1].map(s=>[g.x+axis(g.r)[0]*g.w/2*s,g.y+axis(g.r)[1]*g.w/2*s]);
 for(const g of R.glass)if(!L.includes(g)&&g.w<3.2&&L.some(q=>!par(q.r,g.r)&&tip(q).some(a=>tip(g).some(b=>Math.hypot(a[0]-b[0],a[1]-b[1])<.5))))L.push(g);
 for(const g of L){const t=Math.max(.12,Math.min(.2,g.t||.15));R.walls.push({x:g.x,y:g.y,r:g.r,w:g.w,t});R.openings.push({o:'window',x:g.x,y:g.y,r:g.r,w:Math.max(.4,g.w-.08),sill:1,h:1.6,st:'panes'});told.sill++}
 R.glass=R.glass.filter(g=>!L.includes(g));for(const o of R.openings)if(o.o==='window'&&!o.st&&(cooks(o)||kit.some(t=>close(o,t,.8)))){o.sill=1;o.h=1.1;o.st=o.w>=1.15?'sliding':'casement';told.sill++}
 // La capa explícita del vano prevalece sobre el ancho y la falta de arco.
 for(const o of R.openings){const slide=p.segs.find(s=>{
  if(!/(?:puert|door).*?(?:corred|slid|embuti|pocket)|(?:corred|slid|pocket).*?(?:puert|door)/i.test(s[4]))return false;
  const [x,y]=loc(o,s[0],s[1]),[X,Y]=loc(o,s[2],s[3]);
  return Math.max(Math.abs(y),Math.abs(Y))<.2&&Math.abs(x+X)<o.w&&Math.abs(x-X)>.25;
 });if(slide){o.o='door';o.st=/embuti|pocket/i.test(slide[4])?(/vidri|glas/i.test(slide[4])?'pocketGlass':'pocket'):'sliding';o.h=o.h||2.4;delete o.sill;delete o.hinge;delete o.swing}}
 // Dos hojas que se solapan en guías paralelas junto a una terraza rotulada.
 // No inferir una salida sólo por el largo, ni modificar el antepecho explícito.
 for(const o of R.openings){
  if(o.o!=='window'||o.st||o.sill!==undefined||o.w<1.5)continue;
  if(!p.labels?.some(t=>{const [a,b]=loc(o,t.x,t.y);return /^(deck|galer[ií]a|balc[oó]n|terraza|terrace|balcony)$/i.test(t.s.trim())&&Math.abs(a)<=o.w/2+.1&&Math.abs(b)<1.8}))continue;
  const rails=[];
  for(const s of p.segs){
   if(!/^(vidrio|glass|glazing)$/i.test(s[4]))continue;
   const [a,b]=loc(o,s[0],s[1]),[c,d]=loc(o,s[2],s[3]);
   if(Math.abs(b-d)<.015&&Math.abs(b)<.09&&Math.abs(a-c)>o.w*.35)rails.push([Math.min(a,c),Math.max(a,c),b]);
  }
  if(rails.some(([a,b,y])=>Math.abs(a+o.w/2)<.06&&rails.some(([c,d,z])=>Math.abs(d-o.w/2)<.06&&b-c>.025&&b-c<.2&&Math.abs(z-y)>.025&&Math.abs(z-y)<.12))){
   Object.assign(o,{o:'door',st:'sliding',h:2.25});told.slide++;
  }
 }
 R.roofs=eaves(p,R);R.told=told;return R}
/** Alero dibujado en la planta (línea de proyección): paños que cubren lo que encierra, apoyado también en los muros. */
export function eaves(p,R){const S=p.segs.filter(s=>ROOF.test(s[4]||'')&&Math.hypot(s[2]-s[0],s[3]-s[1])>.9);if(S.reduce((n,s)=>n+Math.hypot(s[2]-s[0],s[3]-s[1]),0)<10||!R.walls.length)return [];
 const X=S.flatMap(s=>[s[0],s[2]]),Y=S.flatMap(s=>[s[1],s[3]]),B=[Math.min(...X),Math.min(...Y),Math.max(...X),Math.max(...Y)],mk=(x,y,len,th,rot)=>({x,y,len,th,rot,along:'x'}),W=[...R.walls,...R.glass].map(w=>mk(w.x,w.y,w.w,w.t||.1,w.r)),E=S.map(s=>mk((s[0]+s[2])/2,(s[1]+s[3])/2,Math.hypot(s[2]-s[0],s[3]-s[1]),.04,Math.atan2(s[3]-s[1],s[2]-s[0])*180/Math.PI));
 const area=l=>l.reduce((n,r)=>n+(r[2]-r[0])*(r[3]-r[1]),0),house=area(cover(W)),L=cover([...W,...E]).map(r=>[Math.max(r[0],B[0]),Math.max(r[1],B[1]),Math.min(r[2],B[2]),Math.min(r[3],B[3])]).filter(r=>r[2]-r[0]>.25&&r[3]-r[1]>.25);
 /* Tiene que cubrir la casa: una marquesina suelta no es el techo. */return area(L)>Math.max(12,house*.8)&&L.length<=40?L:[]}
