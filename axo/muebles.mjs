/* Blackline Axo · muebles de una planta (26 dic 2026). Dos trabajos, los dos con reglas y en esta computadora:
   looseThings reconoce los muebles dibujados con líneas sueltas, sin bloque ni capa que diga qué son, por su medida, lo que tienen adentro y el ambiente en el que están;
   furnish amuebla los ambientes que están vacíos, sin tapar puertas, ventanas ni el paso. */
import {roomsIn} from './rooms.mjs';import {placeThings} from './plan.mjs';
const D=Math.PI/180;
const inWall=(W,x,y,m=.03)=>W.some(w=>{const a=w.r*D,dx=x-w.x,dy=y-w.y;return Math.abs(dx*Math.cos(a)+dy*Math.sin(a))<w.w/2+m&&Math.abs(-dx*Math.sin(a)+dy*Math.cos(a))<w.t/2+m});
const NOT=/muro|wall|pared|puert|door|ventan|window|glaz|vidri|cota|dim|text|eje|axis|roof|techo|alero|hatch|sombre|north|norte|a-anno|contorno|terreno|lote|deck|piso|floor|veget|tree|arbol/i;

/** ¿Esta línea es la hoja o el arco de una puerta que ya se levantó? */
const leafOf=(openings,arcs)=>{const doors=openings.filter(o=>o.o==='door');return s=>{for(const [cx,cy,r] of arcs){if(r<.35||r>1.4||!doors.some(o=>Math.hypot(o.x-cx,o.y-cy)<o.w/2+.35))continue;const e=[[s[0],s[1]],[s[2],s[3]]].map(p=>Math.hypot(p[0]-cx,p[1]-cy));if(e.every(v=>Math.abs(v-r)<.05)||Math.min(...e)<.09&&Math.abs(Math.max(...e)-r)<.09||Math.hypot(s[2]-s[0],s[3]-s[1])<.12&&e.some(v=>v<.1))return true}return false}};
const len=s=>Math.hypot(s[2]-s[0],s[3]-s[1]);
/** Un grupo de líneas medido en su propia dirección. */
const measure=l=>{const A=new Map();for(const s of l){const a=((Math.round(Math.atan2(s[3]-s[1],s[2]-s[0])/D)%90)+90)%90;A.set(a,(A.get(a)||0)+len(s))}const r=[...A].sort((a,b)=>b[1]-a[1])[0][0],u=[Math.cos(r*D),Math.sin(r*D)];let x0=1/0,x1=-1/0,y0=1/0,y1=-1/0;for(const s of l)for(const [x,y] of [[s[0],s[1]],[s[2],s[3]]]){const p=x*u[0]+y*u[1],q=-x*u[1]+y*u[0];x0=Math.min(x0,p);x1=Math.max(x1,p);y0=Math.min(y0,q);y1=Math.max(y1,q)}const w=x1-x0,d=y1-y0,mx=(x0+x1)/2,my=(y0+y1)/2,per=l.reduce((n,s)=>n+len(s),0),short=l.filter(s=>len(s)<Math.max(w,d)*.36).length;
  return {l,r,w,d,L:Math.max(w,d),S:Math.min(w,d),x:mx*u[0]-my*u[1],y:mx*u[1]+my*u[0],n:l.length,round:l.length>=10&&short>=l.length*.85&&Math.min(w,d)>Math.max(w,d)*.72&&per<Math.PI*Math.max(w,d)*2.3,has:[]}};
/* ---------- Muebles dibujados con líneas sueltas ---------- */
/** segs: [x0,y0,x1,y1,capa,bloque]. used: bloques ya reconocidos. rooms.at(x,y) da el ambiente. */
export function looseThings(segs,{walls,openings=[],rooms,used=new Set(),arcs=[]}){
 const mid=s=>[(s[0]+s[2])/2,(s[1]+s[3])/2];
 // Afuera quedan los muros, las hojas y arcos de las puertas, las ventanas y las líneas largas.
 const leaf=leafOf(openings,arcs);
 const S=segs.filter(s=>!used.has(s[5])&&!NOT.test(s[4]||'')&&len(s)<7&&!(inWall(walls,s[0],s[1])&&inWall(walls,s[2],s[3])&&inWall(walls,...mid(s)))&&rooms.at(...mid(s))&&!leaf(s)).slice(0,9000);if(S.length<4)return [];
 const group=S=>{const up=S.map((_,i)=>i),find=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i},c=.5,e=.012,grid=new Map(),near=(x,y,s)=>{const a=s[2]-s[0],b=s[3]-s[1],t=Math.max(0,Math.min(1,((x-s[0])*a+(y-s[1])*b)/(a*a+b*b||1)));return Math.hypot(x-s[0]-a*t,y-s[1]-b*t)<e},hit=(a,b)=>near(a[0],a[1],b)||near(a[2],a[3],b)||near(b[0],b[1],a)||near(b[2],b[3],a);
  S.forEach((s,i)=>{for(let x=Math.floor((Math.min(s[0],s[2])-e)/c);x<=Math.floor((Math.max(s[0],s[2])+e)/c);x++)for(let y=Math.floor((Math.min(s[1],s[3])-e)/c);y<=Math.floor((Math.max(s[1],s[3])+e)/c);y++){const k=x+'/'+y;if(!grid.has(k))grid.set(k,[]);const G=grid.get(k);for(const j of G)if(find(i)!==find(j)&&hit(s,S[j]))up[find(i)]=find(j);G.push(i)}});
  const G=new Map();S.forEach((s,i)=>{const k=find(i);if(!G.has(k))G.set(k,[]);G.get(k).push(s)});return [...G.values()]};
 // Una alfombra une todo lo que pisa: su rectángulo, el más grande del grupo, se aparta y lo demás se agrupa de nuevo.
 const rug=l=>{const E=l.filter(s=>len(s)>1.05),K=(x,y)=>Math.round(x/.03)+'/'+Math.round(y/.03),at=new Map(),nb=(x,y)=>{const o=[],i=Math.round(x/.03),j=Math.round(y/.03);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const s of at.get((i+a)+'/'+(j+b))||[])o.push(s);return o};for(const s of E)for(const k of [K(s[0],s[1]),K(s[2],s[3])]){if(!at.has(k))at.set(k,[]);at.get(k).push(s)}
  let best=null;const sq=(p,q)=>Math.abs((p[2]-p[0])*(q[2]-q[0])+(p[3]-p[1])*(q[3]-q[1]))<.05*len(p)*len(q),far=(s,x,y)=>Math.hypot(s[0]-x,s[1]-y)<.05?[s[2],s[3]]:[s[0],s[1]];for(const s of E){if(best&&len(s)*4<best.v)continue;for(const q of nb(s[2],s[3]))if(q!==s&&sq(s,q)){const p=far(q,s[2],s[3]);for(const r of nb(...p))if(r!==q&&r!==s&&sq(q,r)&&Math.abs(len(r)-len(s))<.06){const o=far(r,...p);for(const z of nb(...o))if(z!==r&&z!==q&&Math.hypot(...(e=>[e[0]-s[0],e[1]-s[1]])(far(z,...o)))<.06){const v=len(s)*len(q);if(v>1.6&&(!best||v>best.v))best={v,l:[s,q,r,z]}}}}}return best};
 const split=(l,n=0)=>{const m=measure(l);if(n>7||!(m.L>2.7&&m.S>1.25||m.S>2.3))return [l];const r=rug(l);if(!r)return [l];const cut=new Set(r.l),rest=l.filter(s=>!cut.has(s));if(rest.length<4)return [l];return group(rest).flatMap(q=>split(q,n+1))};
 const size=measure;
 const box=q=>{const a=q.r*D,x=(Math.abs(Math.cos(a))*q.w+Math.abs(Math.sin(a))*q.d)/2,y=(Math.abs(Math.sin(a))*q.w+Math.abs(Math.cos(a))*q.d)/2;return [q.x-x,q.y-y,q.x+x,q.y+y]};
 const all=group(S).flatMap(l=>split(l)).map(size).filter(q=>q.L>.02).sort((a,b)=>b.L*b.S-a.L*a.S),top=[];
 for(const q of all){const b=box(q),h=top.filter(o=>{const B=box(o);return (o.S<=1.15||o.L<=2.5&&o.S<=2.35)&&b[0]>=B[0]-.03&&b[1]>=B[1]-.03&&b[2]<=B[2]+.03&&b[3]<=B[3]+.03}).at(-1);if(h){h.has.push(q);h.l=[...h.l,...q.l]}else top.push(q)}
 // Piezas chicas que tocan de costado a otra (el depósito del inodoro, el brazo del sillón) son parte de ella.
 for(const q of [...top].reverse()){if(q.L>.8||q.S>.5||q.L>.3&&q.S>.3)continue;const b=box(q),h=top.find(o=>{if(o===q||o.L*o.S<q.L*q.S)return false;const B=box(o),gx=Math.max(b[0]-B[2],B[0]-b[2]),gy=Math.max(b[1]-B[3],B[1]-b[3]);return Math.max(gx,gy)<.03&&Math.min(b[2],B[2])-Math.max(b[0],B[0])>-.03&&Math.min(b[3],B[3])-Math.max(b[1],B[1])>-.03&&o.L<.75&&o.L+q.S<.95});if(h){const m=size([...h.l,...q.l]);m.has=[...h.has,...q.has,q];top.splice(top.indexOf(h),1,m);top.splice(top.indexOf(q),1)}}
 const out=[],gone=new Set(),put=(k,q,x={})=>{gone.add(q);out.push({k,x:q.x,y:q.y,w:q.w,d:q.d,r:q.round?0:q.r,segs:q.l,sure:true,...x})},room=q=>rooms.at(q.x,q.y),gap=q=>{const a=q.r*D;let m=9;for(const [ux,uy,h] of [[Math.cos(a),Math.sin(a),q.w/2],[-Math.sin(a),Math.cos(a),q.d/2]])for(const s of [-1,1])for(let t=0;t<.7;t+=.04)if(inWall(walls,q.x+s*ux*(h+t),q.y+s*uy*(h+t),0)){m=Math.min(m,t);break}return m},rough=q=>q.has.filter(h=>h.L>.12&&h.L<.75);
 // Una mesa con sillas alrededor.
 const seats=q=>top.filter(o=>o!==q&&!gone.has(o)&&o.L>=.28&&o.L<=.68&&o.S>=.14&&!inWall(walls,o.x,o.y)&&(()=>{const a=q.r*D,dx=o.x-q.x,dy=o.y-q.y,u=Math.abs(dx*Math.cos(a)+dy*Math.sin(a))-q.w/2,v=Math.abs(-dx*Math.sin(a)+dy*Math.cos(a))-q.d/2;return Math.max(u,v)<.45&&Math.max(u,v)>-.2})());
 // La cama va primero: sus mesas de luz podrían pasar por sillas. Las almohadas están en una punta del largo.
 const local=(q,h)=>{const a=q.r*D,x=h.x-q.x,y=h.y-q.y;return [Math.abs(x*Math.cos(a)+y*Math.sin(a))/(q.w/2),Math.abs(-x*Math.sin(a)+y*Math.cos(a))/(q.d/2)]},pillows=q=>q.has.filter(h=>h.L>=.3&&h.L<=1.05&&h.S>=.17&&h.S<=.65&&(p=>q.L-q.S<.3?Math.max(...p)>.5:p[q.w>=q.d?0:1]>.5)(local(q,h))).length;
 for(const q of top){if(q.L<1.65||q.L>2.45||q.S<.72||q.S>2.2)continue;const wide=q.S>=1.15,R=room(q),p=pillows(q);if(!p&&!(q.L>=1.8&&q.L<=2.2&&(q.S>=1.3||q.S<=1.05)&&gap(q)<.16&&q.n+q.has.length>=5&&q.n+q.has.length<60)||R&&R.area<8&&!wide&&!p)continue;if(p&&seats(q).length>3)continue;
  const near=top.filter(o=>o!==q&&!gone.has(o)&&o.L<=.72&&o.S>=.22&&(p=>p[0]*q.w/2<q.w/2+.65&&p[1]*q.d/2<q.d/2+.65)(local(q,o))&&gap(o)<.2);for(const o of near.slice(0,2)){gone.add(o);q.side=[...(q.side||[]),...o.l]}put('bed',q);if(q.side)out.at(-1).also=q.side}
 for(const q of top){if(gone.has(q)||q.S<.6||q.L>3.6||q.S>1.6)continue;const c=seats(q);if(c.length>=2&&c.length<=14){for(const s of c){gone.add(s);q.l=[...q.l,...s.l]}put('dining',q,{seats:Math.max(2,c.length),w:Math.max(q.w,.9),d:Math.max(q.d,.8)})}}
 // Un baño se reconoce por su inodoro, no por su tamaño; sin él, sólo un ambiente chico puede serlo.
 const like=q=>q.L>=.42&&q.L<=.85&&q.S>=.26&&q.S<=.5&&q.L/q.S>1.22&&(q.n>=9||q.has.some(h=>h.n>=8)),wcs=top.filter(like),R_=new Map(),wetRoom=R=>{if(!R)return false;if(!R_.has(R))R_.set(R,R.area<30&&wcs.some(q=>room(q)===R)?true:R.area<6.2);return R_.get(R)};
 for(const q of top){if(gone.has(q))continue;const {L,S:s,n}=q,R=room(q),wet=wetRoom(R),g=gap(q),in_=rough(q),m=n+q.has.length,eye=q.has.some(h=>h.round),full=q.has.filter(h=>h.L<L*.95).reduce((m,h)=>m+h.L*h.S,0)/(L*s),deep=q.has.some(h=>h.L>L*.55&&h.S>s*.5);
  if(s>=.42&&s<=.8&&L>=1.5&&L<=6.5&&g<.16&&m>=6&&(eye||in_.length>=2&&s<.72&&full<.6)&&!(wet&&(R.area<12||L<2.2))){put('kitchen',q);continue}
  if(wet&&L>=1.25&&L<=2.05&&s>=.55&&s<=1.05&&(deep||m>=8)){put('tub',q);continue}
  if(wet&&L>=.68&&L<=1.9&&s>=.62&&s<=1.25&&m>=3&&(L>.95||s>.75)&&(m>=4||g<.2)&&!(L<1.15&&s<.7)){put('shower',q);continue}
  if(L>=.4&&L<=.85&&s>=.24&&s<=.5&&(n>=7||q.has.some(h=>h.n>=4))&&wet&&!(eye&&s>.4&&n<9)&&L/s>1.18&&!(q.has.some(h=>h.round&&h.L>.2&&h.S>s*.55)&&L<.62)){put(q.has.some(h=>h.round&&h.L<.09)&&top.some(o=>o!==q&&!gone.has(o)&&o.L>=.4&&o.L<=.85&&o.S>=.24&&o.S<=.5&&o.L/o.S>1.22&&Math.hypot(o.x-q.x,o.y-q.y)<1.1)?'bidet':'wc',q);continue}
  // Lavarropas: caja casi cuadrada con dos círculos grandes concéntricos; una pileta tiene un solo cuenco y el desagüe chico.
  if(L>=.42&&L<=.78&&L-s<.12&&q.has.filter(h=>h.round&&h.L>.14&&h.L<.55&&Math.hypot(h.x-q.x,h.y-q.y)<.09).length>1){put('washer',q);continue}
  if(L>=.5&&L<=.78&&s>=.5&&q.has.some(h=>h.round&&h.L>.25&&h.L<.5&&h.S>.25)&&L-s<.1&&n<9&&!wet&&R?.kitchen){continue}
  if(wet&&L>=.26&&L<=2&&s>=.2&&s<=.66&&g<.35&&(q.has.length||n>=10)){put('basin',q);continue}
  if(L>=1.2&&L<=3.6&&s>=.6&&s<=1.2&&m>=6&&!wet){put('sofa',q);continue}
  if(L>=.52&&L<=1.15&&s>=.52&&L/s<1.32&&m>=5&&!q.round&&!wet){put('armchair',q);continue}
  if(q.round&&L>=.35&&L<=1.8){put(L>1.05?'table':'coffee',q);continue}
  if(s>=.26&&s<=.78&&L>=.8&&L<=6&&g<.18){put(!wet||L>1.2?'wardrobe':'basin',q);continue}
  if(L>=.55&&L<=2.4&&s>=.35&&s<=1.35&&g>=.18&&!wet){put(s>.75&&L>1.5?'table':'coffee',q);continue}
  if(L<=.7&&s>=.28&&m>=4&&!wet){put('chair',q);continue}
 }
 // Lo que se apoya en la pared cambia de nombre según el ambiente: frente a un sillón es el mueble del televisor.
 for(const w of out)if(w.k==='wardrobe'){const R=rooms.at(w.x,w.y),same=out.filter(o=>rooms.at(o.x,o.y)===R);if(same.some(o=>o.k==='sofa')&&!same.some(o=>o.k==='bed')){const so=same.find(o=>o.k==='sofa');w.k=Math.max(w.w,w.d)<=2.6&&!same.some(o=>o.k==='tv')&&Math.hypot(so.x-w.x,so.y-w.y)<5.5?'tv':'shelf'}}
 return out}

const KEY=s=>s.slice(0,4).map(v=>v.toFixed(3)).join();
/** Suma a lo levantado los muebles dibujados con líneas sueltas. Devuelve R con más things y eaten: las líneas que ya son muebles. */
export function complete(p,R){if(!R?.walls?.length||R.levels||R.pieces||!p.segs)return R;const old=R.things||[],W=R.walls.map(w=>({...w,op:[]}));for(const o of R.openings||[]){let b=null;for(const w of W){const a=w.r*D,dx=o.x-w.x,dy=o.y-w.y,u=dx*Math.cos(a)+dy*Math.sin(a),v=Math.abs(-dx*Math.sin(a)+dy*Math.cos(a));if(v<w.t/2+.1&&Math.abs(u)<w.w/2+.1&&(!b||v<b.v))b={w,u,v}}if(b)b.w.op.push({at:b.u,w:o.w,h:2.1,door:o.o==='door',void:o.o==='opening'})}
 /* Un paso entre dos puertas enfrentadas no es otra puerta: los arcos son de ellas. */const openings=(R.openings||[]).map(o=>o.o==='door'&&o.w>1.4&&R.openings.filter(q=>q!==o&&q.o==='door'&&q.w<1.15&&Math.abs(Math.cos((q.r-o.r)*D))<.2&&Math.hypot(q.x-o.x,q.y-o.y)<o.w/2+.75).length>1?{o:'opening',w:o.w,x:o.x,y:o.y,r:o.r}:o);R={...R,openings};
 const rooms=roomsIn(W,old.map(t=>({x:t.x,y:t.y,n:t.o})),R.glass||[],[]);if(!rooms.length)return R;const used=new Set(old.flatMap(t=>t.ids||[]).filter(i=>i>=0)),found=looseThings(p.segs,{walls:R.walls,openings:R.openings||[],rooms,used,arcs:p.arcs||[]}).filter(t=>!old.some(o=>Math.hypot(o.x-t.x,o.y-t.y)<.35)&&t.k!=='washer'),leaf=leafOf(openings,p.arcs||[]),swing=p.segs.filter(leaf).map(KEY);if(!found.length)return swing.length?{...R,eaten:new Set(swing)}:R;
 const placed=placeThings(found.map(({segs,...t},i)=>({...t,ids:[-10-i]})),R.walls,()=>true).map(t=>{const f=found[-10-t.ids[0]];return {...t,ids:[],...(f?{draw:{...measure(f.segs),segs:new Set(f.segs.map(KEY))}}:{})}});
 return {...R,things:[...old,...placed],eaten:new Set([...swing,...found.flatMap(t=>[...t.segs,...(t.also||[])].map(KEY))])}}
export const keyOf=KEY;
export const eatenBy=(R,s)=>!!R.eaten?.has(KEY(s));

/* ---------- Amueblar lo que está vacío ---------- */
const HOME=/^(sofa|armchair|chair|dining|table|coffee|bed|wardrobe|desk|shelf|tv|kitchen|island|fridge|basin|wc|bidet|tub|shower|car)$/;
/** level: {rooms (con spans y at), W muros, ops}. things: [{o,x,y}]. labels: [{x,y,s}] rótulos del plano. Devuelve piezas nuevas {o,x,y,z,r,p}. */
export function furnish(level,things=[],labels=[]){
 const {W,ops=[],z=0}=level,at=(x,y)=>level.plan?.at?.(x,y)||level.rooms.at?.(x,y)||null,out=[],doors=ops.filter(o=>o.door||o.void),wins=ops.filter(o=>!o.door&&!o.void);
 const items=things.filter(t=>HOME.test(t.o)&&Math.abs((t.z||0)-z)<1.3),mine=r=>items.filter(t=>at(t.x,t.y)?.id===r.id).map(t=>t.o),empty=level.rooms.filter(r=>r.spans?.length&&!mine(r).length);if(!empty.length)return out;
 // Qué es cada ambiente vacío: lo que dice su rótulo o, si no hay, su tamaño y lo que le falta a la casa.
 const say=r=>labels.filter(l=>at(l.x,l.y)?.id===r.id).map(l=>l.s).join(' '),K=new Map(),known=level.rooms.flatMap(r=>empty.includes(r)?[]:mine(r)),big=[...empty].sort((a,b)=>b.area-a.area),side=r=>{const s=r.spans[0];return Math.min(s.x1-s.x0,s.y1-s.y0)};
 for(const r of empty){const s=say(r);for(const [k,re] of [['bath',/ba[nñ]o|bath|toilet|w\.?c\b/i],['bed',/dormit|bedroom|habitaci|suite|cuarto/i],['kitchen',/cocina|kitchen/i],['living',/estar|living|comedor|dining|sal[oó]n/i],['study',/estudio|escritorio|office|study/i],['garage',/cochera|garage/i],['skip',/paso|hall|pasillo|lavadero|laundry|dep[oó]sito|closet|vestidor|balc|galer|patio|terra/i]])if(re.test(s)){K.set(r,k);break}}
 const left=()=>big.filter(r=>!K.has(r)),has=k=>[...K.values()].includes(k);
 if(!known.some(o=>o==='sofa'||o==='dining')&&!has('living')){const r=left().find(r=>side(r)>=2.6&&r.area>=11);if(r)K.set(r,'living')}
 if(!known.includes('wc')&&!has('bath')){const r=left().filter(r=>r.area>=2.2&&r.area<=9&&side(r)>=1.1).sort((a,b)=>Math.abs(a.area-4.5)-Math.abs(b.area-4.5))[0];if(r)K.set(r,'bath')}
 for(const r of left()){const s=side(r);if(r.area<1.9||s<1.05||r.ratio>3.2){K.set(r,'skip');continue}if(r.area<=5.6&&s<2.2){K.set(r,r.area>=2.2?'bath':'skip');continue}if(!known.includes('kitchen')&&!has('kitchen')&&r.area<=13&&[...K].some(([q,k])=>k==='living'&&q.area<26)&&left().length>1){K.set(r,'kitchen');continue}K.set(r,s>=2.15?'bed':'skip')}
 const cook=known.includes('kitchen')||has('kitchen');
 for(const [r,k] of K){if(k==='skip')continue;const taken=[],sp=r.spans,inside=(x,y)=>sp.some(s=>x>=s.x0-.015&&x<=s.x1+.015&&y>=s.y0-.015&&y<=s.y1+.015);
  // El giro de cada puerta y su paso quedan libres.
  for(const o of doors){const a=o.r*D,n=[-Math.sin(a),Math.cos(a)];for(const s of [-1,1]){const d=o.t/2+.45,x=o.x+n[0]*s*d,y=o.y+n[1]*s*d,h=o.door?Math.min(.95,o.w)/2+.05:.42,w=o.w/2+.05,c=Math.abs(Math.cos(a)),q=Math.abs(Math.sin(a));if(at(o.x+n[0]*s*(o.t/2+.25),o.y+n[1]*s*(o.t/2+.25))?.id===r.id)taken.push([x-c*w-q*h,y-q*w-c*h,x+c*w+q*h,y+q*w+c*h])}}
  const clash=(b,m=0)=>taken.some(t=>b[0]<t[2]+m-.001&&b[2]>t[0]-m+.001&&b[1]<t[3]+m-.001&&b[3]>t[1]-m+.001),fits=b=>{for(let i=0;i<=6;i++)for(let j=0;j<=6;j++)if(!inside(b[0]+(b[2]-b[0])*i/6,b[1]+(b[3]-b[1])*j/6))return false;return true};
  const glass=(x,y,nx,ny,w)=>wins.some(o=>{const dx=o.x-x,dy=o.y-y;return Math.abs(dx*nx+dy*ny)<.45&&Math.abs(-dx*ny+dy*nx)<(w+o.w)/2-.1});
  /** Lugares contra una pared: ancho w a lo largo, fondo d. */
  const spots=(w,d,front=.5)=>{const L=[];for(const s of sp)for(const [nx,ny] of [[0,1],[0,-1],[1,0],[-1,0]]){const along=ny?[s.x0,s.x1]:[s.y0,s.y1],edge=ny?(ny>0?s.y1:s.y0):nx>0?s.x1:s.x0;if(along[1]-along[0]<w-.01)continue;const m=(along[0]+along[1])/2,room_=along[1]-along[0]-w;for(let t=0;t<=room_+1e-6;t+=Math.max(.05,room_/24)){const c=along[0]+w/2+t,x=ny?c:edge-nx*(d/2+.02),y=ny?edge-ny*(d/2+.02):c,wall=[-.45,0,.45].every(q=>inWall(W,(ny?c+q*w:edge+nx*.09),(ny?edge+ny*.09:c+q*w),.03));if(!wall)continue;const b=ny?[x-w/2,y-d/2,x+w/2,y+d/2]:[x-d/2,y-w/2,x+d/2,y+w/2];if(clash(b)||!fits(b))continue;const f=ny?[b[0],Math.min(b[1],b[1]-ny*front),b[2],Math.max(b[3],b[3]-ny*front)]:[Math.min(b[0],b[0]-nx*front),b[1],Math.max(b[2],b[2]-nx*front),b[3]],free=!taken.some(q=>f[0]<q[2]&&f[2]>q[0]&&f[1]<q[3]&&f[3]>q[1]);
    L.push({x,y,nx,ny,b,w,d,off:Math.abs(c-m),end:Math.min(t,room_-t),free,win:glass(x+nx*d/2,y+ny*d/2,nx,ny,w),door:Math.min(9,...doors.map(o=>Math.hypot(o.x-x,o.y-y))),r:Math.round(Math.atan2(-nx,ny)/D)})}}return L},
   best=(L,f)=>L.map(q=>[q,f(q)]).sort((a,b)=>b[1]-a[1])[0]?.[0],add=(o,q,p={},m=0)=>{if(!q)return null;taken.push([q.b[0]-m,q.b[1]-m,q.b[2]+m,q.b[3]+m]);out.push({o,x:+q.x.toFixed(3),y:+q.y.toFixed(3),z,r:((q.r%360)+360)%360,p});return q},
   first=(sizes,f)=>{for(const [w,d,x,front] of sizes){const q=best(spots(w,d,front),f);if(q)return [q,x]}return []};
  if(k==='bath'){let [q]=first([[.44,.68,0,.5]],q=>(q.free?3:0)+Math.min(q.door,2)-Math.min(q.end,.6)*.8-(q.win?.2:0));add('wc',q,{},.12);const tub=r.area>=4.6&&first([[1.72,.8,0,.45]],q=>(q.free?2:0)+Math.min(q.door,3)-q.end)[0];if(tub)add('tub',tub);else add('shower',first([[.96,.96,0,.4]],q=>(q.free?2:0)+Math.min(q.door,3)-q.end*1.5)[0]);[q]=first([[.9,.52,.9,.55],[.66,.52,.6,.5]],q=>(q.free?3:0)-(q.win?1.5:0)-q.off*.2);if(q)add('basin',q,{w:q.w>.7?.9:.6});continue}
  if(k==='bed'){const main=side(r)>=2.75&&r.area>=9.5,[q,w]=first(main?[[2.66,2.14,1.6,.55],[1.9,2.1,1.4,.5],[1.5,2.1,.9,.5]]:[[1.5,2.1,.9,.45],[1,2.1,.9,.4]],q=>(q.free?2:0)-(q.win?1.2:0)-q.off*.5+Math.min(q.door,3)*.5);add('bed',q,{w},.02);const [c,cw]=first([[2.4,.62,2.4,.6],[1.8,.62,1.8,.6],[1.2,.62,1.2,.55],[.95,.62,.9,.5]],q=>(q.free?3:0)-(q.win?4:0)-q.end*.4);if(c&&!c.win)add('wardrobe',c,{w:cw});if(r.area>=13){const [e]=first([[1.4,.78,1.4,.7]],q=>(q.free?2:0)+(q.win?.8:0)-q.end*.2);add('desk',e,{w:1.4})}continue}
  if(k==='study'){add('desk',first([[1.6,.78,1.6,.8],[1.2,.78,1.2,.7]],q=>(q.free?2:0)+(q.win?1:0)-q.off*.2)[0],{w:1.4});add('shelf',first([[1.8,.36,1.8,.5],[1.2,.36,1.2,.5]],q=>(q.free?2:0)-(q.win?4:0))[0],{w:1.2});continue}
  if(k==='garage'){const s=sp[0],v=s.y1-s.y0>=s.x1-s.x0;out.push({o:'car',x:(s.x0+s.x1)/2,y:(s.y0+s.y1)/2,z,r:v?90:0,p:{}});continue}
  if(k==='kitchen'||k==='living'&&!cook){const wide=k==='kitchen'?[4.2,3.6,3,2.4,1.8]:[3.6,3,2.4,1.8],[q,w]=first(wide.map(w=>[w+.02,.66,w,.9]),q=>(q.free?3:0)-(q.win?4:0)-q.end*1.2+Math.min(q.door,2)*.2);add('kitchen',q,{w},.03);if(q){const f=best(spots(.72,.74,.7),p=>(p.free?2:0)-(p.win?3:0)-Math.hypot(p.x-q.x,p.y-q.y));if(f)add('fridge',f)}}
  if(k==='living'){const wd=r.area>=16?[[2.6,.95,3,1.1],[1.9,.95,2,1]]:[[1.9,.95,2,1]],[q,n]=first(wd,q=>(q.free?2:0)-(q.win?.3:0)-q.off*.35+Math.min(q.door,3)*.4);add('sofa',q,{seats:n},.05);if(q){const hold=[q.x-q.nx*1.15,q.y-q.ny*1.15],b=[hold[0]-.5,hold[1]-.35,hold[0]+.5,hold[1]+.35];
     const tv=best(spots(2,.45,.4).filter(p=>p.nx===-q.nx&&p.ny===-q.ny&&(d=>d>=1.9&&d<=6)(Math.abs((p.x-q.x)*q.nx+(p.y-q.y)*q.ny))),p=>-Math.abs(-(p.x-q.x)*q.ny+(p.y-q.y)*q.nx)*2-(p.win?1.5:0));if(tv&&Math.abs(-(tv.x-q.x)*q.ny+(tv.y-q.y)*q.nx)<1.6)add('tv',tv,{w:1.6});
     if(!clash(b)&&fits(b))add('coffee',{x:hold[0],y:hold[1],r:q.r,b},{w:.9},.1)}}
  if(k==='living'||k==='kitchen'&&r.area>=10&&known.length===0&&!has('living')){let pick=null;for(const [n,l,w] of [[6,2.3,1.9],[4,1.6,1.8]]){for(const s of sp)for(const v of [0,1]){const a=v?w:l,c=v?l:w;for(let x=s.x0+a/2;x<=s.x1-a/2+1e-6;x+=.15)for(let y=s.y0+c/2;y<=s.y1-c/2+1e-6;y+=.15){const b=[x-a/2,y-c/2,x+a/2,y+c/2];if(clash(b,.12)||!fits(b))continue;const kit=out.find(o=>o.o==='kitchen'&&o.z===z),near=kit?Math.hypot(kit.x-x,kit.y-y):0,edge=Math.min(x-a/2-s.x0,s.x1-x-a/2,y-c/2-s.y0,s.y1-y-c/2),f=Math.min(edge,.7)*2-near*.25-Math.abs(x-(s.x0+s.x1)/2)*.05;if(!pick||f>pick.f+1e-6)pick={f,x,y,r:v?90:0,b,n}}}if(pick)break}if(pick)add('dining',pick,{seats:pick.n})}
 }
 return out}
