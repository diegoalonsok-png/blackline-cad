/* Ventanas de planta. Medidas en metros. Las líneas del marco y las dos jambas
   identifican el vano aun cuando no quedó un tramo de muro entre dos esquinas. */
const WALL=/muro|wall|pared|mamp|tabique/i;
const WIN=/ventan|window|janela|(?:^|[ _.-])wind(?:$|[ _.-]|\d)/i;
const SKIP=/hatch|sombr|relleno|fill|poche|cota|dimens|text|puert|door|shutter/i;
const D=Math.PI/180;
const len=s=>Math.hypot(s[2]-s[0],s[3]-s[1]);
const parallel=(a,b)=>Math.abs(Math.sin((a.r-b.r)*D))<.025;
function local(w,o){
 const x=o.x-w.x,y=o.y-w.y,c=Math.cos(w.r*D),s=Math.sin(w.r*D);
 return [x*c+y*s,y*c-x*s];
}
export function overlaps(w,o,margin=0){
 if(!parallel(w,o))return false;
 const [u,v]=local(w,o);
 return Math.abs(v)<Math.max(.08,(w.t||o.t||.15)/2+.025)&&Math.abs(u)<(w.w+o.w)/2+margin;
}
export const matches=(w,o)=>parallel(w,o)&&Math.hypot(w.x-o.x,w.y-o.y)<.085&&Math.abs(w.w-o.w)<.085;

// Conservar el tipo de los INSERT sobre capa 0. El eje se mide en las líneas
// ya transformadas por el lector (rotación, espejo, escala y unidades).
export function windowIds(inserts){
 const ids=[];
 inserts?.forEach(({name,layer},i)=>{
  const text=name+' '+layer;
  if(WIN.test(text)&&!SKIP.test(text))ids.push(i);
 });
 return ids;
}

export function framesOf({segs,windowIds=[]}){
 const ids=new Set(windowIds),rails=[],ends=new Map(),blocks=new Map();
 const key=(x,y)=>Math.floor(x/.5)+','+Math.floor(y/.5);
 for(const s of segs){
  if(SKIP.test(s[4]))continue;
  const w=len(s);
  if(WALL.test(s[4])&&w>=.055&&w<=.92){
   const x=(s[0]+s[2])/2,y=(s[1]+s[3])/2,k=key(x,y);
   if(!ends.has(k))ends.set(k,[]);
   ends.get(k).push({x,y,t:w,dx:(s[2]-s[0])/w,dy:(s[3]-s[1])/w});
  }
  if(ids.has(s[5])){
   if(!blocks.has(s[5]))blocks.set(s[5],[]);
   blocks.get(s[5]).push(s);
  }
  if(w>=.2&&w<=12.1&&(ids.has(s[5])||WIN.test(s[4])))rails.push(s);
 }
 const glazed=aluminum(segs);if(!rails.length)return glazed;
 // Indexar por el centro de la jamba, no por el dibujo de la hoja.
 function jamb(x,y,c,s){
  let best=null,cost=Infinity;
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   for(const a of ends.get(key(x+.5*i,y+.5*j))||[]){
    if(Math.abs(a.dx*c+a.dy*s)>.02)continue;
    const u=Math.abs((x-a.x)*c+(y-a.y)*s),v=Math.abs((y-a.y)*c-(x-a.x)*s);
    if(u>.075||v>a.t/2+.012||u+v*.1>=cost)continue;
    best=a;cost=u+v*.1;
   }
  }
  return best;
 }
 const pairs=new Map();
 for(const line of rails){
  const [x,y,X,Y]=line,l=len(line),c=(X-x)/l,s=(Y-y)/l;
  let a=jamb(x,y,c,s),b=jamb(X,Y,c,s);
  if(!a||!b||Math.abs(a.t-b.t)>.065)continue;
  if(a.x>b.x||a.x===b.x&&a.y>b.y)[a,b]=[b,a];
  const u=b.x-a.x,v=b.y-a.y,w=Math.hypot(u,v);
  if(w<.3||w<Math.max(a.t,b.t)*1.3||w>12||Math.abs(u*s-v*c)>.04)continue;
  const k=[a.x,a.y,b.x,b.y].map(n=>n.toFixed(3)).join();
  if(!pairs.has(k))pairs.set(k,{x:(a.x+b.x)/2,y:(a.y+b.y)/2,w,t:(a.t+b.t)/2,r:(Math.atan2(v,u)/D+180)%180,lo:Infinity,hi:-Infinity});
  const p=pairs.get(k),off=((y-a.y)*u-(x-a.x)*v)/w;
  p.lo=Math.min(p.lo,off);p.hi=Math.max(p.hi,off);
 }
 // Ni un trazo suelto ni el sombreado bastan para abrir un muro.
 const frames=[...pairs.values()].filter(q=>q.hi-q.lo>.018).map(({lo,hi,...q})=>q);
 // Si falta una jamba queda la medida del bloque. Se usa sólo para contrastar
 // o abrir sobre un muro existente. Nunca alcanza para crear el muro.
 for(const lines of blocks.values()){
  if(lines.length<2)continue;
  const a=lines.reduce((a,b)=>len(b)>len(a)?b:a),l=len(a);
  if(l<.2)continue;
  const c=(a[2]-a[0])/l,s=(a[3]-a[1])/l;
  let left=Infinity,right=-Infinity,low=Infinity,high=-Infinity;
  for(const q of lines)for(const i of [0,2]){
   const u=q[i]*c+q[i+1]*s,v=q[i+1]*c-q[i]*s;
   left=Math.min(left,u);right=Math.max(right,u);low=Math.min(low,v);high=Math.max(high,v);
  }
  const u=(left+right)/2,v=(low+high)/2,w=right-left,t=high-low;
  if(w<.3||w>12||t<.018||t>.65||w<1.5*t)continue;
  const awning=lines.every(s=>s[4]==='VENTANAS_PROYECTANTES');
  const f={x:c*u-s*v,y:s*u+c*v,r:(Math.atan2(s,c)/D+180)%180,w,t,...(awning?{framed:true,awning:true}:{blockOnly:true})};
  const same=frames.find(q=>matches(q,f));
  if(!same)frames.push(f);else if(awning)same.awning=true;
 }
 for(const f of glazed){
  const same=frames.find(q=>overlaps(q,f,-Math.min(q.w,f.w)*.6));
  if(!same)frames.push(f);
  else if(same.blockOnly){same.framed=true;if(f.leaves)same.leaves=f.leaves;delete same.blockOnly}
 }
 return frames;
}

// El ancho de la abertura lo dan los filos del dibujo, no la distancia hasta
// el siguiente tramo de muro largo. Conservar los dos paños y el machón.
export const frameStyle=f=>f.awning?{st:'bl-carp3-awning-white-plain',sill:1.2,h:1}:f.leaves?{leaves:f.leaves,st:'sliding'}:{};
export function fitFrames(frames,walls,openings){
 for(const f of frames){
  if(openings.some(o=>o.o!=='window'&&overlaps(f,o,-.02)))continue;
  const host=walls.find(w=>overlaps(w,f)&&Math.abs(local(w,f)[0])+f.w/2<=w.w/2+.02);
  if(!host&&f.blockOnly)continue;
  if(!host)walls.push({x:f.x,y:f.y,r:f.r,t:f.t,w:f.w+.08});
  const same=openings.find(o=>o.o==='window'&&matches(f,o)&&Math.abs(f.w-o.w)<.01);
  if(same){if(!f.awning||same.sill==null)Object.assign(same,frameStyle(f));continue}
  for(let i=openings.length-1;i>=0;i--){
   if(openings[i].o==='window'&&overlaps(f,openings[i],-.025))openings.splice(i,1);
  }
  openings.push({o:'window',x:f.x,y:f.y,r:f.r,w:f.w,...frameStyle(f)});
 }
}

// El machón corto puede haberse interpretado como un tabique transversal.
// Ya está contenido en el tramo macizo entre las dos ventanas del nuevo muro.
export function removeDuplicatePiers(walls,frames){
 if(frames.length<2)return walls;
 return walls.filter(p=>{
  if(p.w>.65||p.t>.4)return true;
  return !walls.some(w=>{
   if(w===p||Math.abs(Math.cos((w.r-p.r)*D))>.025||Math.abs(w.t-p.w)>.012)return false;
   const [u,v]=local(w,p);
   if(Math.abs(v)>.012||Math.abs(u)+p.t/2>w.w/2)return false;
   return [-1,1].every(k=>frames.some(f=>parallel(w,f)&&Math.abs(local(w,f)[1])<.02&&
    Math.abs((local(w,f)[0]-u)*k-(p.t+f.w)/2)<.015));
  });
 });
}

// Los centros de los arcos marcan las bisagras, no el ancho del hueco.
// Si ambas hojas se cierran en un mismo punto, medir hasta las jambas.
// Recuperar también la ventana contigua si se leyó como parte de la puerta.
export function doubleLeaves(p,R){
 const arcs=(p.arcs||[]).filter(a=>a[2]>=.45&&a[2]<=1.4&&Number.isFinite(a[3]));
 if(arcs.length<2)return;
 const doors=R.openings.filter(o=>o.o==='door'&&!o.st&&o.w>=.88);
 for(const door of doors){
  const r=door.r,c=Math.cos(r*D),s=Math.sin(r*D);
  const xy=u=>({x:door.x+c*u,y:door.y+s*u,r});
  const hinges=[];
  for(const [x,y,a,t] of arcs){
   const [u,v]=local(door,{x,y}),dx=Math.cos(t-r*D),dy=Math.sin(t-r*D);
   if(Math.abs(v)>.35||Math.abs(u)>door.w/2+.1||Math.abs(Math.abs(dx)-Math.SQRT1_2)>.035)continue;
   hinges.push({u,v,a,end:u+Math.sign(dx)*a,side:Math.sign(dy),dir:Math.sign(dx)});
  }
  const A=hinges.find(a=>a.dir>0),B=hinges.find(a=>a.dir<0);
  if(hinges.length!==2||!A||!B||A.side!==B.side||Math.abs(A.end-B.end)>.02||Math.abs(A.v-B.v)>.02)continue;
  const host=R.walls.find(w=>parallel(w,door)&&Math.abs(Math.abs(A.v)-w.t/2)<.035&&
    [A,B].every(h=>{const [x,y]=local(w,xy(h.u));return Math.abs(y)<.025&&Math.abs(x)<=w.w/2+.01}));
  if(!host)continue;
  const jambs=[],ends=[],rails=[],leaves=new Set();
  for(const [x,y,X,Y,l] of p.segs){
   const [u,v]=local(door,{x,y}),[U,V]=local(door,{x:X,y:Y});
   if(Math.abs(u-U)<.012&&/puert|door/i.test(l)){
    for(const h of [A,B])if(Math.abs(h.u-u)<.02&&Math.abs(Math.abs(v-V)-h.a)<.03&&Math.min(Math.abs(v-h.v),Math.abs(V-h.v))<.02)leaves.add(h);
   }
   if(SKIP.test(l)||Math.max(Math.abs(v),Math.abs(V))>host.t/2+.02)continue;
   if(Math.abs(u-U)<.012&&Math.abs(Math.abs(v-V)-host.t)<.025){
    if(WIN.test(l))ends.push(u);
    else if(WALL.test(l))jambs.push(u);
   }
   if(WIN.test(l)&&Math.abs(v-V)<.01&&Math.abs(u-U)>.3)rails.push([Math.min(u,U),Math.max(u,U),v]);
  }
  if(leaves.size!==2)continue;
  const margins=[...jambs.map(x=>A.u-x),...jambs.map(x=>x-B.u)].filter(n=>n>=-.002&&n<=.075);
  if(!margins.length)continue;
  const gap=Math.max(0,Math.min(...margins)),a=A.u-gap,b=B.u+gap;
  const next={...door,...xy((a+b)/2),w:b-a,double:true,st:'double',swing:A.side>0?'in':'out'};
  const changes=[];
  for(const [lo,hi,v] of rails){
   if(hi<=a+.015||lo>=b-.015||Math.max(a-lo,hi-b)<.34)continue;
   if(![lo,hi].every(u=>ends.some(x=>Math.abs(x-u)<.012))||
    !rails.some(([x,y,V])=>Math.abs(x-lo)<.012&&Math.abs(y-hi)<.012&&Math.abs(V-v)>.025))continue;
   const frame={...xy((lo+hi)/2),w:hi-lo,t:host.t};
   if(changes.some(q=>matches(q.frame,frame)))continue;
   const [l,h]=a-lo>hi-b?[lo,a-.032]:[b+.032,hi];
   const old=R.openings.find(o=>o.o==='window'&&overlaps(frame,o,-.1));
   const win={...old,o:'window',...xy((l+h)/2),w:h-l,fixed:true};
   changes.push({frame,old,win});
  }
  // Nunca partir una abertura grande sin respaldo de la carpintería dibujada.
  if(door.w>next.w+.1&&!changes.length||R.openings.some(o=>o!==door&&!changes.some(q=>q.old===o)&&
   (overlaps(next,o,-.01)||changes.some(q=>overlaps(q.win,o,-.01)))))continue;
  R.openings[R.openings.indexOf(door)]=next;
  for(const {old,win,frame} of changes){
   if(old)R.openings[R.openings.indexOf(old)]=win;
   else R.openings.push(win);
   if(!(R.frames||=[]).some(f=>matches(f,frame)))R.frames.push(frame);
  }
 }
}

// Comprobar vanos reales del modelo, no contar las piezas que se intentó colocar.
export function placedOpenings(model){
 const out=[];
 for(const p of model.parts)if(p.t==='wall'){
  const r=(p.rot||0)+(p.along==='y'?90:0);
  for(const o of p.openings)out.push({
   o:o.void?'opening':o.door?'door':'window',own:o.own,z:p.z,r,w:o.w,
   x:p.x+o.at*Math.cos(r*D),y:p.y+o.at*Math.sin(r*D)
  });
 }
 return out;
}
export function windowIssues(frames,openings){
 const issues=[];
 for(const f of frames){
  const conflict=openings.some(o=>o.o!=='window'&&overlaps(f,o,-.02));
  if(!conflict&&openings.some(o=>o.o==='window'&&matches(f,o)))continue;
  issues.push({k:conflict?'windowConflict':'window',x:f.x,y:f.y,w:f.w,r:f.r});
 }
 return issues;
}
export function auditModel(plan,R,model,first=0){
 const actual=placedOpenings(model).filter(o=>o.own>first);
 const levels=R.levels||[{z:0}];
 const issues=levels.flatMap(({z},i)=>{
  const frames=R.per?.[i]?.frames||R.frames||framesOf(plan);
  return windowIssues(frames,actual.filter(o=>Math.abs(o.z-z)<.05));
 });
 R.review.issues=R.review.issues.filter(i=>!['window','windowConflict'].includes(i.k)).concat(issues);
 return actual;
}

// Carpintería dibujada sin nombre de bloque. Dos rieles de marco con los
// mismos extremos y vidrio entre ellos. Cada módulo conserva sus jambas.
function aluminum(segs){
 const rails=[],glass=[];
 for(const s of segs){
  const l=len(s);
  if(l<.28||l>12||/curtain|muro.cortina|puert|door|hatch/i.test(s[4]))continue;
  const list=/marco.*(?:alumin|carp)|alum.*frame/i.test(s[4])?rails:/vidri|glass|glaz/i.test(s[4])?glass:null;
  if(!list)continue;
  list.push({w:l,x:(s[0]+s[2])/2,y:(s[1]+s[3])/2,r:(Math.atan2(s[3]-s[1],s[2]-s[0])/D+180)%180});
 }
 const frames=[];
 if(!glass.length||rails.length>1800)return frames;
 for(let i=0;i<rails.length;i++){
  const a=rails[i];if(a.w<.62)continue;
  for(let j=i+1;j<rails.length;j++){
   const b=rails[j];if(Math.abs(a.w-b.w)>.09||!parallel(a,b))continue;
   const [u,v]=local(a,b),t=Math.abs(v);
   if(t<.105||t>.23||Math.abs(u)>.055)continue;
   const f={x:(a.x+b.x)/2,y:(a.y+b.y)/2,r:a.r,t,w:(a.w+b.w)/2,framed:true};
   if(frames.some(q=>matches(q,f)))continue;
   const inside=glass.filter(g=>{
    if(!parallel(g,a))return false;
    const [u,v]=local(f,g);return Math.abs(v)<t/2-.003&&Math.abs(u)+g.w/2<=f.w/2+.03;
   });
   if(!inside.length)continue;
   const spans=inside.map(g=>{const [u]=local(f,g);return [u-g.w/2,u+g.w/2]}).sort((a,b)=>a[0]-b[0]);
   let length=0,end=-Infinity;
   for(const [x,y] of spans){length+=Math.max(0,y-Math.max(x,end));end=Math.max(end,y)}
   if(length>.68*f.w){
    const panes=[];
    for(const [x,y] of spans)if(y-x>.25&&!panes.some(q=>Math.abs(q-(x+y)/2)<.055))panes.push((x+y)/2);
    if(panes.length>=2&&panes.length<=12)f.leaves=panes.length;
    frames.push(f);
   }
  }
 }
 return frames;
}
