/* Lectura no destructiva. Una fachada o una trama dibujada con líneas puede
   compartir la capa de los muros. Sólo se aísla si está separada de la planta. */
const walls=/muro|wall|pared|mamp|tabique/i;
const metal=/marco.*(?:alumin|carp)|alum.*frame/i;
const pane=/vidri|glass|glaz/i;
const projection=/proyec|projec|apertura|swing|overhead/i;
// Las diagonales indican el giro de la hoja, no el fondo del marco. Exigir
// jambas opuestas, un perfil transversal y un paño dentro del espesor.
const awningLayer='VENTANAS_PROYECTANTES';
function compactFrame(list,k){
 if(!list.some(e=>projection.test(e.layer))||!list.some(e=>walls.test(e.layer)))return false;
 const lines=list.filter(e=>e.type==='line'&&!projection.test(e.layer));
 for(const a of lines){
  if(!walls.test(a.layer))continue;
  const dx=a.b.x-a.a.x,dy=a.b.y-a.a.y,l=Math.hypot(dx,dy),t=l*k;
  if(t<.075||t>.25)continue;
  const local=p=>{const x=(p.x-a.a.x)*k,y=(p.y-a.a.y)*k;return [(x*dy-y*dx)/l,(x*dx+y*dy)/l]};
  for(const b of lines){
   if(!metal.test(b.layer))continue;
   const [u,v]=local(b.a),[x,y]=local(b.b),w=Math.abs(u);
   if(w<Math.max(.3,2*t)||w>1.2||Math.abs(u-x)>.01||Math.abs(Math.min(v,y))>.02||Math.abs(Math.max(v,y)-t)>.02)continue;
   const edges=list.filter(e=>!projection.test(e.layer)).flatMap(coords).map(local);
   if(!edges.every(([s,z])=>s/u>=-.03&&s/u<=1.03&&z>=-.02&&z<=t+.02))continue;
   const glass=list.filter(e=>pane.test(e.layer)).flatMap(coords).map(local);
   if(glass.length&&glass.every(([,z])=>z>.001&&z<t-.001)&&Math.max(...glass.map(p=>p[0]))-Math.min(...glass.map(p=>p[0]))>w*.5)return true;
  }
 }
 return false;
}
const toilet=/sanit|baño|bano|bath|plumb/i;
const coords=e=>e.pts||(e.a&&e.b?[e.a,e.b]:e.c?[e.c]:e.p?[e.p]:[]);
function bounds(list){
 let x=Infinity,y=Infinity,X=-Infinity,Y=-Infinity;
 for(const e of list)for(const p of coords(e)){
  const r=e.type==='circle'?e.r:0;
  x=Math.min(x,p.x-r);y=Math.min(y,p.y-r);X=Math.max(X,p.x+r);Y=Math.max(Y,p.y+r);
 }
 return [x,y,X,Y];
}
function elevation(d,k){
 const runs=new Map(),spans=[];
 for(const e of d.entities)if(walls.test(e.layer)&&!(e.src>=0)){
  const [x,y,X,Y]=bounds([e]);if(!Number.isFinite(x+X+y+Y))continue;
  spans.push([y,Y]);
  if(e.type!=='line'||(Y-y)*k>.005||(X-x)*k<.9)continue;
  const key=Math.round(x*k*10)+','+Math.round(X*k*10);
  if(!runs.has(key))runs.set(key,[]);
  runs.get(key).push(y);
 }
 if(spans.length<30)return;
 const bands=[];
 for(const [a,b] of spans.sort((a,b)=>a[0]-b[0])){
  const f=bands.at(-1);
  if(!f||(a-f.b)*k>2.8)bands.push({a,b,n:1});
  else{f.b=Math.max(f.b,b);f.n++}
 }
 if(bands.length<2)return;
 for(const band of bands){
  const {a,b}=band;
  if((b-a)*k>5.5||!bands.some(q=>q!==band&&(q.b-q.a)*k>5&&q.n>14))continue;
  const lined=[...runs.values()].some(v=>{
   const r=v.filter(y=>y>=a&&y<=b).sort((u,v)=>u-v);
   return r.length>=16&&r.filter((y,i)=>i&&(y-r[i-1])*k<.11).length>=r.length*.8;
  });
  if(!lined)continue;
  // No desechar otra planta que tenga puertas de giro o artefactos de baño.
  const low=a-.6/k,high=b+.6/k,inBand=p=>p.y>=low&&p.y<=high;
  if(d.entities.some(e=>e.c&&inBand(e.c)&&(toilet.test(e.layer)||e.type==='arc'&&e.r*k>.48&&e.r*k<1.4&&/door|puerta/i.test(e.layer))))continue;
  return e=>coords(e).some(inBand)&&coords(e).every(inBand);
 }
}
export function interpret(d,k){
 const grouped=new Map(),roles=new Map(),skip=k>0?elevation(d,k):null;
 for(const e of d.entities)if(e.src>=0){
  if(!grouped.has(e.src))grouped.set(e.src,[]);
  grouped.get(e.src).push(e);
 }
 const steps=boards(d,k),floor=new Set(steps.map(p=>p.e));
 const inserts=(d.inserts||[]).map((q,i)=>{
  const list=grouped.get(i);if(!list)return q;
  const n=q.name||'',wet=toilet.test(q.layer),al=list.some(e=>metal.test(e.layer)),glass=list.some(e=>pane.test(e.layer));
  let name=n,layer=q.layer;
  if(/(?:puert|door).*?(?:corred|slid)|slid.*door/i.test(n+' '+layer))layer=/embuti|pocket/i.test(n+' '+layer)?'PUERTAS_CORREDIZAS_EMBUTIDAS'+(/vidri|glas/i.test(n+' '+layer)?'_VIDRIADAS':''):'PUERTAS_CORREDIZAS';
  else if(/bacha.*cocin|pileta.*cocin|kitchen.?sink|fregadero/i.test(n))layer='COCINA';
  else if(/\b(?:cama|bed)\b/i.test(n)&&list.some(e=>toilet.test(e.layer)))layer='MOBILIARIO';
  else if(wet&&k>0&&!/inodor|bid[eé]|lavab|lavator|ducha|tub|bañera|basin|toilet|\bwc\b/i.test(n)){
   const [x,y,X,Y]=bounds(list.filter(e=>e.type!=='arc')),L=Math.max(X-x,Y-y)*k,S=Math.min(X-x,Y-y)*k;
   // Loza oval y depósito, o grifería sobre la taza. La capa de inserción
   // prevalece sobre el nombre de capa de las curvas de la definición.
   if(L>=.46&&L<=.8&&S>=.29&&S<=.44&&L/S>=1.24&&list.filter(e=>e.pts?.length>24).length>=2){
    name=list.filter(e=>e.type==='circle'&&e.r*k<.04).length>=3?'bidet':'wc';
    layer='SANITARIOS';
   }
  }else if(list.some(e=>/mueb|mobil|furn/i.test(e.layer))&&new Set(list.filter(e=>e.type==='circle'&&e.r*k>=.06&&e.r*k<=.11).map(e=>[e.c.x,e.c.y].map(v=>(v*k).toFixed(2)).join())).size===4&&list.filter(e=>e.type==='circle').length>=8){
   const [x,y,X,Y]=bounds(list);
   if(Math.abs((X-x)*k-.6)<.13&&Math.abs((Y-y)*k-.6)<.13){name='anafe';layer='COCINA'}
  }else if(al&&glass&&k>0){
   const [x,y,X,Y]=bounds(list),L=Math.max(X-x,Y-y)*k,S=Math.min(X-x,Y-y)*k;
   if(list.some(e=>e.type==='arc'&&e.r*k>.48&&e.r*k<1.65))name='door';
   else if(L<1.5&&list.length<150&&!/puert|door/i.test(n+' '+layer)&&compactFrame(list,k)){name='window';layer=awningLayer}
   else if(S<=.24&&S>=.065&&L>=.6&&L>3*S)name='window';
   else if(L<.8){name='carpinteria';if(list.some(e=>walls.test(e.layer)))roles.set(i,'CARPINTERIA')}
  }
  if(layer!==q.layer)roles.set(i,layer);
  if(name==='door'&&al&&glass)roles.set(i,'PUERTAS_VIDRIADAS');
  return layer!==q.layer||name!==n?{...q,name,layer}:q;
 });
 if(!skip&&!roles.size&&!steps.length)return {...d,inserts};
 const entities=[];
 for(const e of d.entities){
  if(floor.has(e)||skip?.(e)||roles.get(e.src)===awningLayer&&projection.test(e.layer))continue;
  entities.push(roles.has(e.src)?{...e,layer:roles.get(e.src)}:e);
 }
 return {...d,entities,inserts,steps,elevation:!!skip};
}

// Las tablas de un sendero suelen estar en la capa de carpintería o incluso
// de muros. Exigir una serie de rectángulos iguales separados transversalmente.
export function boards(d,k){
 if(!k)return [];
 const rows=[];
 for(const e of d.entities){
  if(!e.closed||e.src>=0||e.pts?.length!==4||!/deck|escal[oó]n|pelda|step|wood|madera|tabl[oó]n|marco.*puert|carpint|muro|wall/i.test(e.layer))continue;
  const P=e.pts,a=P.map((p,i)=>[p.x-P[(i+1)%4].x,p.y-P[(i+1)%4].y]),l=a.map(v=>Math.hypot(...v)*k);
  if(Math.abs(l[0]-l[2])+Math.abs(l[1]-l[3])>.015)continue;
  const w=Math.max(l[0],l[1]),t=Math.min(l[0],l[1]),[x,y]=a[l[0]>=l[1]?0:1];
  if(t<.16||t>.45||w<.65||w>2.5||w<3*t||Math.abs(a[0][0]*a[1][0]+a[0][1]*a[1][1])*k*k>.01)continue;
  rows.push({e,w,t,x:(P[0].x+P[2].x)/2,y:(P[0].y+P[2].y)/2,r:Math.atan2(y,x)});
 }
 if(rows.length>2000)return [];
 const near=p=>rows.filter(q=>{
  const x=(q.x-p.x)*k,y=(q.y-p.y)*k,c=Math.cos(p.r),s=Math.sin(p.r);
  return p!==q&&p.e.layer===q.e.layer&&Math.abs(p.w-q.w)+Math.abs(p.t-q.t)<.025&&Math.abs(Math.sin(p.r-q.r))<.26&&Math.abs(x*c+y*s)<p.w*.42&&Math.abs(y*c-x*s)>p.t+.08&&Math.hypot(x,y)<1.35;
 });
 const path=new Set();
 for(const p of rows){const n=near(p);if(n.length>=2){path.add(p);for(const q of n)path.add(q)}}
 return path.size>=4?[...path]:[];
}

/** Ventana de baño. Un antepecho indicado (incluso cero) se respeta. Sólo
 * para una abertura de altura desconocida, evitar el vidrio hasta el piso. */
export function bathSills(openings,rooms,items,labels=[]){
 const wet=new Set();
 for(const t of items)if(/^(?:wc|bidet|shower|tub)$/.test(t.o)){
  const r=rooms.at?.(t.x,t.y);if(r)wet.add(r);
 }
 for(const q of labels)if(/\b(?:ba[ñn]o|toilette|bathroom|wc)\b/i.test(q.s)){
  const r=rooms.at?.(q.x,q.y);if(r)wet.add(r);
 }
 for(const o of openings){
  if(o.o!=='window'||o.sill!=null)continue;
  const a=o.r*Math.PI/180;
  if([-1,1].some(v=>wet.has(rooms.at?.(o.x-v*.3*Math.sin(a),o.y+v*.3*Math.cos(a))))){
   o.sill=1.2;o.h=1;o.st||=o.w>1.15?'sliding':'casement';
  }
 }
}
