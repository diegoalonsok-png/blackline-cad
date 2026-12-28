/* Blackline · lleva lo que corrigió el capataz al archivo DXF original (25 dic 2026). Sólo cambia las entidades que hay que cambiar: el resto del archivo queda igual, línea por línea. */
import {steps,by,tidy,layerFor,LAYERS,level2D} from './obra.mjs?v=5';
const R=Math.PI/180,D=180/Math.PI,num=v=>String(Math.round(v*1e8)/1e8);
/* Pares código/valor en registros: cada registro empieza con un 0. */
function records(text){const l=text.split(/\r\n|\r|\n/),out=[];let r=null;for(let i=0;i+1<l.length;i+=2){const c=+l[i],v=l[i+1];if(c===0){r={t:v.trim(),g:[]};out.push(r)}r?r.g.push([c,v]):out.push(r={t:'',g:[[c,v]]})}return out}
const one=(r,c,d)=>{for(const q of r.g)if(q[0]===c)return +q[1];return d},str=(r,c)=>{for(const q of r.g)if(q[0]===c)return q[1].trim();return ''},pts=(r,x)=>{const o=[];for(let i=0;i<r.g.length;i++)if(r.g[i][0]===x){const y=r.g.slice(i+1,i+4).find(q=>q[0]===x+10);if(y)o.push([+r.g[i][1],+y[1]])}return o};
const arcPts=(c,q,a0,a1)=>{const s=((a1-a0)%360+360)%360||360,n=Math.max(4,Math.ceil(s/15));return Array.from({length:n+1},(_,i)=>{const a=(a0+s*i/n)*R;return [c[0]+q*Math.cos(a),c[1]+q*Math.sin(a)]})};
/* Las entidades de una sección; una polilínea vieja lleva sus vértices y un INSERT sus atributos. */
function group(l){const out=[];for(let i=0;i<l.length;i++){const r=l[i],k=[];if(r.t==='POLYLINE'||r.t==='INSERT'&&one(r,66,0)===1){while(i+1<l.length&&['VERTEX','ATTRIB'].includes(l[i+1].t))k.push(l[++i]);if(l[i+1]?.t==='SEQEND')k.push(l[++i])}out.push({r,k})}return out}
/** Puntos que ocupa una entidad, en las unidades del archivo. */
function reach({r,k},B,deep=0){const t=r.t;if(t==='LINE')return [...pts(r,10),...pts(r,11)];if(t==='ARC'||t==='CIRCLE'){const c=pts(r,10)[0],q=one(r,40,0);return c?arcPts(c,q,t==='ARC'?one(r,50,0):0,t==='ARC'?one(r,51,360):360):[]}
 if(t==='LWPOLYLINE'||t==='SPLINE')return pts(r,10);if(t==='POLYLINE')return k.filter(q=>q.t==='VERTEX').flatMap(q=>pts(q,10));if(t==='ELLIPSE'){const c=pts(r,10)[0],m=pts(r,11)[0],q=one(r,40,1),a=one(r,41,0),b=one(r,42,2*Math.PI);return Array.from({length:17},(_,i)=>{const w=a+(b-a)*i/16,x=Math.cos(w),y=Math.sin(w)*q;return [c[0]+m[0]*x-m[1]*y,c[1]+m[1]*x+m[0]*y]})}
 if(t==='SOLID'||t==='3DFACE')return [10,11,12,13].flatMap(c=>pts(r,c));if(t==='HATCH'){const at=r.g.findIndex(q=>q[0]===91),h={g:r.g.slice(at<0?0:at,r.g.findIndex(q=>q[0]===98)<0?undefined:r.g.findIndex(q=>q[0]===98))};return [...pts(h,10),...pts(h,11)]}
 if(t==='TEXT'||t==='MTEXT'||t==='POINT'||t==='DIMENSION')return pts(r,10).slice(0,1);
 if(t==='INSERT'){const b=B.get(str(r,2).toUpperCase()),p=pts(r,10)[0];if(!b||!p||deep>6)return [];const x=one(r,41,1),y=one(r,42,1),a=one(r,50,0)*R,c=Math.cos(a),s=Math.sin(a);b.pts||=corner(b.list.flatMap(e=>reach(e,B,deep+1)));return b.pts.map(([u,v])=>{u=(u-b.o[0])*x;v=(v-b.o[1])*y;return [p[0]+u*c-v*s,p[1]+u*s+v*c]})}return []}
const corner=P=>{if(!P.length)return [];const X=P.map(v=>v[0]),Y=P.map(v=>v[1]),a=P.reduce((m,v)=>Math.min(m,v[0]),1/0),b=P.reduce((m,v)=>Math.min(m,v[1]),1/0),c=P.reduce((m,v)=>Math.max(m,v[0]),-1/0),d=P.reduce((m,v)=>Math.max(m,v[1]),-1/0);return [[a,b],[c,b],[c,d],[a,d]]};
const KIND={INSERT:'insert',TEXT:'text',MTEXT:'text',ATTDEF:'text',HATCH:'hatch',DIMENSION:'dimension'};
const flat=r=>Math.abs(one(r,230,1)-1)<1e-6;
/* Aplica la matriz M (ya en unidades del archivo) a un registro. mirror: ángulo del eje de espejo; turn: giro. */
function bend(e,S,M){const {r}=e,go=(q,c)=>{for(let i=0;i<q.g.length;i++)if(q.g[i][0]===c){const j=q.g.findIndex((z,n)=>n>i&&n<i+4&&z[0]===c+10);if(j<0)continue;const p=by(M,[+q.g[i][1],+q.g[j][1]]);q.g[i]=[c,num(p[0])];q.g[j]=[c+10,num(p[1])]}},set=(q,c,v)=>{const i=q.g.findIndex(z=>z[0]===c);if(i<0)q.g.push([c,num(v)]);else q.g[i]=[c,num(v)]},ang=a=>S.mirror!==undefined?2*S.mirror*D-a:a+S.turn*D,pos=a=>((a%360)+360)%360,neg=q=>{if(S.mirror!==undefined)for(const z of q.g)if(z[0]===42)z[1]=num(-z[1])};
 if(['LINE','SOLID','3DFACE'].includes(r.t))for(const c of [10,11,12,13])go(r,c);
 else if(r.t==='CIRCLE'||r.t==='SPLINE'||r.t==='POINT')go(r,10);
 else if(r.t==='ARC'){const a=one(r,50,0),b=one(r,51,360);go(r,10);set(r,50,pos(S.mirror!==undefined?ang(b):ang(a)));set(r,51,pos(S.mirror!==undefined?ang(a):ang(b)))}
 else if(r.t==='LWPOLYLINE'){go(r,10);neg(r)}else if(r.t==='POLYLINE')for(const q of e.k){if(q.t!=='VERTEX')continue;go(q,10);neg(q)}
 else if(r.t==='ELLIPSE'){const m=pts(r,11)[0],a=one(r,41,0),b=one(r,42,2*Math.PI);go(r,10);const o=[M[0]*m[0]+M[2]*m[1],M[1]*m[0]+M[3]*m[1]];set(r,11,o[0]);set(r,21,o[1]);if(S.mirror!==undefined){set(r,41,2*Math.PI-b);set(r,42,2*Math.PI-a)}}
 else if(r.t==='INSERT'){const p=by(M,pts(r,10)[0]);go(r,10);const add=(c,v)=>{const i=r.g.findIndex(z=>z[0]===c);if(i>=0)r.g[i]=[c,num(v)];else{const j=r.g.findIndex(z=>z[0]===30);const k=j<0?r.g.findIndex(z=>z[0]===20):j;r.g.splice(k+1,0,[c,num(v)])}};
  if(S.mirror!==undefined){const y=one(r,42,1);if(!r.g.some(z=>z[0]===43))add(43,one(r,43,1));add(42,-y);if(!r.g.some(z=>z[0]===41))add(41,1);}add(50,pos(ang(one(r,50,0))));void p}
 else return false;return true}
/** Entidades del plano tal como las mira el capataz, en metros del nivel. */
export function open(text,at){const all=records(text),B=new Map(),lines={k:at.k,c:at.c};let sec='',tab='',blk=null,ents=[],layers=[],start=-1;
 for(let i=0;i<all.length;i++){const r=all[i];if(r.t==='SECTION'){sec=str(r,2);continue}if(r.t==='ENDSEC'){sec='';continue}
  if(sec==='BLOCKS'){if(r.t==='BLOCK')blk={o:pts(r,10)[0]||[0,0],raw:[],name:str(r,2).toUpperCase()};else if(r.t==='ENDBLK'){if(blk){blk.list=group(blk.raw);B.set(blk.name,blk)}blk=null}else blk?.raw.push(r)}
  else if(sec==='TABLES'){if(r.t==='TABLE')tab=str(r,2);else if(r.t==='LAYER'&&tab==='LAYER')layers.push(r)}
  else if(sec==='ENTITIES')ents.push(r)}
 const E=group(ents),view=E.map((e,i)=>({id:i,type:KIND[e.r.t]||e.r.t.toLowerCase(),layer:str(e.r,8)||'0',name:e.r.t==='INSERT'?str(e.r,2):'',pts:flat(e.r)?corner0(e,reach(e,B)).map(([x,y])=>[(x-lines.c[0])*lines.k,(y-lines.c[1])*lines.k]):[]}));
 return {all,E,B,view,layers}}
const corner0=(e,P)=>e.r.t==='INSERT'?corner(P):P;
/** Cotas que ya tiene el plano: los dos puntos medidos, en metros. */
export const dims=(X,at)=>X.E.filter(e=>e.r.t==='DIMENSION').map(e=>{const a=pts(e.r,13)[0],b=pts(e.r,14)[0],T=([x,y])=>[(x-at.c[0])*at.k,(y-at.c[1])*at.k];return a&&b?[T(a),T(b),(one(e.r,70,0)&7)===0?Math.abs(Math.sin(one(e.r,50,0)*R))>.7?1:0:undefined]:null}).filter(Boolean);
const write=(all,eol)=>all.flatMap(r=>r.g.flatMap(([c,v])=>[String(c).padStart(3),v])).join(eol)+eol;
/** El archivo corregido. L: el nivel como vino; C: changes(). Devuelve {dxf, done, failed, layers}: failed son los cambios que el dibujo no deja hacer. */
export function edit(text,L,C,{layers=false,preserveBath=true}={}){const X=open(text,L.at),{k,c}=L.at,done=[],failed=[];
 for(const S of steps(L,C)){const hit=S.pick(X.view);if(!hit.length){failed.push(S.what);continue}
  // La matriz está en metros del nivel; en el archivo cambia sólo el desplazamiento.
  const [a,b,d,e,x,y]=S.M,M=[a,b,d,e,x/k+c[0]-a*c[0]-d*c[1],y/k+c[1]-b*c[0]-e*c[1]];let n=0;for(const v of hit)if(bend(X.E[v.id],S,M)){n++;v.pts=v.pts.map(p=>by(S.M,p))}(n?done:failed).push(S.what)}
 let moved=0;const made=[];if(layers&&X.layers.length){const names=X.layers.map(r=>str(r,2)),plan=tidy(C.L||L,X.view);let h=0;for(const r of X.all)for(const q of r.g)if(q[0]===5||q[0]===105){const v=parseInt(q[1],16);if(v>h)h=v}
  const lw=r=>r.g.some(q=>q[0]===370),modern=X.layers.some(lw),use=new Map();
  for(const {id,role} of plan){let n=use.get(role);if(!n){n=layerFor(names,role);if(!names.includes(n)){const src=X.layers.find(r=>str(r,2)==='0')||X.layers[0],[,color,mm]=LAYERS[role],copy={t:'LAYER',g:src.g.map(q=>[...q])},put=(c,v)=>{const q=copy.g.find(q=>q[0]===c);if(q)q[1]=v};put(2,n);put(70,'0');put(62,'7');put(5,(++h).toString(16).toUpperCase());if(modern){copy.g=copy.g.filter(q=>q[0]!==370&&q[0]!==420);const i=copy.g.findIndex(q=>q[0]===62);copy.g.splice(i+1,0,[420,String(parseInt(color.slice(1),16))]);const j=copy.g.findIndex(q=>q[0]===6);copy.g.splice((j<0?i+1:j)+1,0,[370,String(Math.round(mm*100))])}X.all.splice(X.all.indexOf(X.layers.at(-1))+1,0,copy);X.layers.push(copy);names.push(n);made.push(n)}use.set(role,n)}
   const e=X.E[id];for(const r of [e.r,...e.k]){const q=r.g.find(q=>q[0]===8);if(q)q[1]=n}moved++}
  if(made.length)for(const r of X.all){if(r.t==='TABLE'&&str(r,2)==='LAYER'){const q=r.g.find(q=>q[0]===70);if(q)q[1]=String(X.layers.length)}if(r.t==='SECTION'||r.t==='')for(let i=0;i<r.g.length;i++)if(r.g[i][0]===9&&r.g[i][1].trim()==='$HANDSEED'&&r.g[i+1])r.g[i+1][1]=(h+1).toString(16).toUpperCase()}}
 const result={dxf:write(X.all,/\r\n/.test(text)?'\r\n':'\n'),done,failed,layers:{moved,made}};
 // In a real DXF, a moved bowl may merge with other linework when reread.
 // Retest the resulting DXF, not just the proposal: never publish a layout
 // that loses a toilet, bidet, bathtub, basin or shower. If there is no
 // safe geometric edit, leave those source pieces intact and report it.
 const wet=/^(?:wc|bidet|basin|tub|shower)$/;
 if(preserveBath&&L.flat&&globalThis.CAD2DDxfParser&&L.items.some(q=>wet.test(q.k))&&(layers||C.moves.some(q=>wet.test(q.k)))){
  const types=['wc','bidet','basin','tub','shower'],counts=q=>types.map(k=>q?.items?.filter(x=>x.k===k).length||0),before=counts(L);
  const valid=r=>{try{const n=counts(level2D(globalThis.CAD2DDxfParser.parse(r.dxf,{explodeInserts:true,tagBlocks:true})));return before.every((v,i)=>n[i]>=v)}catch{return false}};
  if(!valid(result)){
   const blocked=C.moves.filter(q=>wet.test(q.k)),ids=new Set(blocked.map(q=>q.id)),fallback={...C,moves:C.moves.filter(q=>!ids.has(q.id)),...(C.L?{L:{...C.L,items:C.L.items.map(q=>ids.has(q.id)?L.items.find(t=>t.id===q.id)||q:q)}}:{})};
   const safe=edit(text,L,fallback,{layers,preserveBath:false});
   if(valid(safe)){safe.failed.push(...blocked);return safe}
   const unchangedLayers=edit(text,L,fallback,{layers:false,preserveBath:false});
   if(valid(unchangedLayers)){unchangedLayers.failed.push(...blocked);return unchangedLayers}
   return {dxf:text,done:[],failed:[...C.moves,...C.doors],layers:{moved:0,made:[]}};
  }
 }
 return result}
