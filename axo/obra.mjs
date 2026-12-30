/* Blackline · el capataz trabaja sobre el plano (25 dic 2026). Las reglas están en foreman.mjs; acá se lee una planta 2D como la mira él,
   se corrige hasta que no queda nada por arreglar y cada cambio se lleva al dibujo original, sin rehacerlo. Lo usan el CAD, Axo, Styles y Mind. */
import {planOf} from './plan.mjs';import {keyOf} from './muebles.mjs?v=fit-wall-20261230';import {roomsIn,barsOf,roomDims} from './rooms.mjs';import {review,ways} from './foreman.mjs?v=fit-wall-20261230';import {revised} from './revision.mjs';
const R=Math.PI/180,norm=r=>((r%360)+360)%360;
const THING={dresser:['Chest of drawers','La cómoda'],waterHeater:['Water heater','El termotanque'],laundrySink:['Laundry sink','La pileta del lavadero'],wc:['Toilet','El inodoro'],bidet:['Bidet','El bidé'],basin:['Washbasin','El lavamanos'],shower:['Shower','La ducha'],tub:['Bathtub','La bañera'],bed:['Bed','La cama'],sofa:['Sofa','El sofá'],armchair:['Armchair','El sillón'],dining:['Dining table','La mesa de comedor'],coffee:['Coffee table','La mesa baja'],table:['Table','La mesa'],desk:['Desk','El escritorio'],chair:['Chair','La silla'],wardrobe:['Wardrobe','El placard'],shelf:['Bookcase','La biblioteca'],tv:['TV','El televisor'],kitchen:['Kitchen counter','La mesada'],fridge:['Fridge','La heladera'],washer:['Washing machine','El lavarropas'],car:['Car','El auto'],tree:['Tree plant','El árbol'],plant:['Plant','La planta'],person:['Person','La persona']};
const face=w=>[[Math.cos(w.r*R),Math.sin(w.r*R)],[-Math.sin(w.r*R),Math.cos(w.r*R)]];
/** La planta 2D ya leída por el parser → un nivel para el capataz, con los muebles en su medida dibujada. null si no hay muros que cierren una casa. */
export function level2D(d){const p=planOf(d),Q=revised(p,{levels:false});if(Q.walls.length<3)return null;
 const walls=Q.walls.map(w=>({...w,op:[]}));for(const o of Q.openings){let b=null;for(const w of walls){const [u,n]=face(w);if(Math.abs(Math.sin((w.r-o.r)*R))>.06)continue;const dx=o.x-w.x,dy=o.y-w.y,s=dx*u[0]+dy*u[1],v=Math.abs(dx*n[0]+dy*n[1]);if(v<w.t/2+.12&&Math.abs(s)<w.w/2+.05&&(!b||v<b.v))b={w,s,v,back:Math.cos((w.r-o.r)*R)<0}}if(!b)continue;const f=(v,a,c)=>v&&b.back?v===a?c:a:v;
  b.w.op.push({kind:o.o,offset:b.s,w:o.w,h:o.h??(o.o==='door'?2.1:1.2),sill:o.sill??(o.o==='door'?0:.9),op:o.o==='door'?/^pocket/.test(o.st)?'sliding':['sliding','folding'].includes(o.st)?o.st:o.double||o.st==='double'||o.w>1.35?'double':'hinged':'fixed',hinge:f(o.hinge,'left','right'),swing:f(o.swing,'in','out'),auto:!o.hinge})}
 for(const g of Q.glass||[])walls.push({...g,t:Math.max(.08,g.t||0),glass:1,op:[{kind:'opening',offset:0,w:Math.max(.7,g.w-.1),h:2.7,sill:0}]});
 const real=(d.inserts||[]).length,by=new Map((p.things||[]).map(t=>[t.ids.join(),t])),items=(Q.things||[]).map((q,i)=>{const t=q.draw||by.get((q.ids||[]).join())||q,turn=Math.abs(Math.sin((q.r-(t.r||0))*R))>.7,N=THING[q.o]||[q.o,q.o];return {id:'t'+i,k:q.o,name:N[0],es:N[1],x:t.x??q.x,y:t.y??q.y,r:q.r,w:(turn?t.d:t.w)||.6,d:(turn?t.w:t.d)||.6,drawn:!!q.draw||!!t.ids?.length,fixtureReview:!!q.fixtureReview,ids:t.ids||[],...(q.draw?{loose:q.draw.segs}:q.ids?.length&&q.ids.every(i=>i>=real)?{loose:new Set()}:{})}}).filter(q=>q.k!=='tree');
 const rooms=roomsIn(walls.filter(w=>!w.glass),items.map(q=>({x:q.x,y:q.y,n:q.k+' '+q.name})),walls.filter(w=>w.glass),barsOf(p.segs));
 // El dibujo de cada mueble, para mostrarlo donde quede; lo demás es el fondo.
 const own=new Map();for(const q of items){q.segs=[];for(const i of q.ids)own.set(i,q)}const back=[];const free=items.filter(q=>q.loose);for(const v of p.segs){const q=own.get(v[5])||free.length&&free.find(q=>q.loose.has(keyOf(v)));q?q.segs.push(v):!WALL.test(v[4])&&!DOOR.test(v[4])&&back.push(v)}
 return {walls,rooms,items,steps:p.steps,flights:p.flights,pending:Q.pending,entries:[],at:p.at,flat:1,back,windowIssues:(Q.review?.issues||[]).filter(i=>i.k==='window'||i.k==='windowConflict')}}
export const copy=L=>({...L,walls:L.walls.map(w=>({...w,op:(w.op||[]).map(o=>({...o}))})),items:L.items.map(q=>({...q}))});
/** Lo que ve el capataz. Un aviso sólo se puede corregir si todo lo que mueve es parte editable del dibujo. */
export function look(L){let l=[...review(L),...(L.drainageIssues||[])];
 for(const q of L.pending||[]){
  const [en,es,tool]=({
   stair:['The stair is missing from the 3D model.','Falta la escalera en el modelo 3D.','ustair'],
   wall:['Possible missing wall. Check the 2D trace.','Posible muro faltante. Revisá el trazo en 2D.','wall'],
   extra:['Check this wall against the drawing.','Comprobá este muro con el dibujo.'],
   piece:['Check the furniture symbol.','Revisá el símbolo del mueble.','sofa'],
   kind:['Check the fixture type.','Revisá el tipo de artefacto.','basin'],
   bidetWithoutWc:['Bidet without a detected toilet in this bathroom. Check the original plan or an adjoining WC compartment; no fixture has been added.','Bidé sin inodoro detectado en este baño. Revisá la planta original o el compartimento contiguo del WC; no se agregó ningún artefacto.'],
   kitchenFixture:['Unconfirmed fixture in a kitchen. Check the original symbol and replace it from Styles if necessary.','Artefacto de cocina no confirmado. Revisá el símbolo original y reemplazalo desde Styles si es necesario.','kitchen'],
   bathFixture:['Unconfirmed bathroom fixture. Check the original symbol and replace it from Styles if necessary.','Artefacto de baño no confirmado. Revisá el símbolo original y reemplazalo desde Styles si es necesario.','basin'],
   loose:['Opening outside a wall. Check the plan.','Vano fuera de un muro. Revisá la planta.'],
   door:['Check the door against the drawing.','Revisá la puerta con el dibujo.','door']
  })[q.k]||[];
  if(en&&[q.x,q.y].every(Number.isFinite))l.push({level:'warn',spot:[q.x,q.y],tool,en,es,check:q});
 }
 for(const q of L.windowIssues||[]){
  const conflict=q.k==='windowConflict',w=q.w.toFixed(2);
  l.push({level:'warn',spot:[q.x,q.y],missingWindow:q,tool:'window',en:conflict?`A ${w} m window overlaps another opening. Check the plan.`:`Check the ${w} m window against the 2D plan.`,
   es:conflict?`La ventana de ${w} m se superpone con otra abertura. Revisá la planta.`:`Revisá la ventana de ${w} m con la planta 2D.`});
 }
 const shut=l.filter(e=>/has no door or passage$/.test(e.en));
 // Si no se llega a ningún ambiente, lo que falta reconocer es la entrada: un aviso, no uno por ambiente.
 if(L.flat&&shut.length>1&&shut.length>=L.rooms.filter(r=>r.area>1.2).length)l=[{level:'warn',en:'I do not see the entrance door; check that it is drawn with its swing',es:'No veo la puerta de entrada; revisá que esté dibujada con su giro'},...l.filter(e=>!shut.includes(e))];
 return l.map(e=>{if(e.moves?.some(m=>L.items.find(q=>q.id===m.id)?.locked))delete e.moves;if(e.doors){e.doors=e.doors.filter(d=>!L.walls[d.wall].op[d.op].locked);if(!e.doors.length)delete e.doors}return e})}
export const weight=l=>l.reduce((s,e)=>s+(e.level==='error'?3:1),0);
export function apply(L,e){for(const m of e.moves||[]){const q=L.items.find(q=>q.id===m.id);if(q){q.x=m.to[0];q.y=m.to[1];q.r=norm(m.to[2])}}for(const d of e.doors||[]){const o=L.walls[d.wall].op[d.op];o.hinge=d.hinge;o.swing=d.swing;o.auto=false}return L}
const key=e=>(e.moves||[]).map(m=>m.id+':'+m.to.map(v=>v.toFixed(2))).join()+(e.doors||[]).map(d=>[d.wall,d.op,d.hinge,d.swing]).join();
/** Corrige, vuelve a mirar y sigue. Lo que no mejora la casa se vuelve atrás: nunca queda peor que antes. */
export function correct(L0,rounds=24){let L=copy(L0),list=look(L),n=0;const skip=new Set();for(let i=0;i<rounds;i++){const e=list.find(e=>(e.moves||e.doors)&&!skip.has(key(e)));if(!e)break;const N=apply(copy(L),e),next=look(N);if(weight(next)<weight(list)){L=N;list=next;n++}else skip.add(key(e))}return {L,left:list,n}}
/** Otra manera de abrir para una puerta: 'turn' va pasando por las cuatro; o hacia adentro o afuera del ambiente, o la bisagra del otro lado. */
export function swing(L,w,i,how){const o=L.walls[w].op[i],h=o.hinge==='right',s=o.swing==='out';if(o.locked)return false;if(how==='turn'){const k=(['00','10','11','01'].indexOf(+h+''+ +s)+1)%4;o.hinge=k===1||k===2?'right':'left';o.swing=k>1?'out':'in'}else if(how==='hinge')o.hinge=h?'left':'right';else if(how==='swing')o.swing=s?'in':'out';else{const q=ways(L).find(([d])=>d.o===o)?.[1];if(!q)return false;o.swing=how==='out'?(q.swing==='in'?'out':'in'):q.swing;if(how==='best')o.hinge=q.hinge}o.auto=false;return true}
/** Las puertas de abrir de un nivel con el ambiente al que sirven. */
export const doorsIn=L=>ways(L).map(([d,q])=>({wall:L.walls.indexOf(d.w),op:d.w.op.indexOf(d.o),x:d.x,y:d.y,o:d.o,room:q?.room||d.a||d.b,way:q}));
/** Qué cambió entre la planta como vino y como quedó. */
export function changes(A,B){const moves=[],doors=[];for(const q of B.items){const p=A.items.find(p=>p.id===q.id);if(p&&(Math.hypot(p.x-q.x,p.y-q.y)>.004||Math.abs(Math.sin((p.r-q.r)*R/2))>.004))moves.push({id:q.id,from:[p.x,p.y,p.r],to:[q.x,q.y,q.r],w:p.w,d:p.d,k:p.k})}
 B.walls.forEach((w,i)=>w.op.forEach((o,j)=>{const a=A.walls[i].op[j],h=v=>v==='right'?'right':'left',s=v=>v==='out'?'out':'in';if(o.kind==='door'&&(h(a.hinge)!==h(o.hinge)||s(a.swing)!==s(o.swing)))doors.push({wall:i,op:j,hinge:h(o.hinge),swing:s(o.swing),was:{hinge:h(a.hinge),swing:s(a.swing)}})}));return {moves,doors}}

/* ---------- Del nivel al dibujo ---------- */
const WALL=/muro|wall|pared|mamp|tabique/i,NOTE=/cota|dim|text|rotul|title|local|eje|axis|hatch|sombr/i,DOOR=/puert|door|port[oó]n|abert|opening|carpint/i,WIN=/ventan|window|vidri|glass|janela/i,ITEM=/mueb|mobil|furn|equip|sanit|fixt|artef|cocin|kitchen|ba[ñn]o|bath|placar|vehic|auto|car\b|veget|grifer|faucet|canill|\btaps?\b/i;
const inside=(q,v,g=.05)=>{const c=Math.cos(q.r*R),s=Math.sin(q.r*R),x=v[0]-q.x,y=v[1]-q.y;return Math.abs(x*c+y*s)<=q.w/2+g&&Math.abs(-x*s+y*c)<=q.d/2+g};
/** Los cambios como movimientos del dibujo: {pick(entidades)→entidades, move:{a,b,c,d,e,f}, mirror}. Entidad: {id,type,layer,name,pts} en metros del nivel. */
export function steps(L,C){const out=[];
 for(const m of C.moves){const q={x:m.from[0],y:m.from[1],r:m.from[2],w:m.w,d:m.d},a=(m.to[2]-m.from[2])*R,c=Math.cos(a),s=Math.sin(a);out.push({what:m,pick:E=>E.filter(e=>e.pts.length&&!['dimension','text'].includes(e.type)&&!WALL.test(e.layer)&&!DOOR.test(e.layer+' '+(e.name||''))&&!WIN.test(e.layer)&&(e.type==='insert'||ITEM.test(e.layer))&&e.pts.every(v=>inside(q,v))),turn:a,M:[c,s,-s,c,m.to[0]-m.from[0]*c+m.from[1]*s,m.to[1]-m.from[0]*s-m.from[1]*c]})}
 for(const k of C.doors){const w=L.walls[k.wall],o=w.op[k.op],[u,n]=face(w),x=w.x+u[0]*o.offset,y=w.y+u[1]*o.offset,g=k.was.swing==='in'?1:-1,uv=v=>[(v[0]-x)*u[0]+(v[1]-y)*u[1],((v[0]-x)*n[0]+(v[1]-y)*n[1])*g];
  const pick=E=>{const near=E.filter(e=>{if(!e.pts.length||['dimension','text','hatch'].includes(e.type)||WALL.test(e.layer)&&e.type!=='insert'||NOTE.test(e.layer))return false;const P=e.pts.map(uv);return P.every(([a,b])=>Math.abs(a)<=o.w/2+.14&&b>=-w.t/2-.1&&b<=w.t/2+o.w+.14)&&P.some(([,b])=>b>w.t/2+.2)}),named=near.filter(e=>DOOR.test(e.layer+' '+(e.name||'')));return named.length?named:near.filter(e=>!ITEM.test(e.layer)&&!WIN.test(e.layer)&&(e.type!=='insert'||!/cama|bed|mesa|silla|sofa|sillon|table|chair/i.test(e.name||'')))};
  // Bisagra del otro lado: espejo por el eje de la puerta. Hacia el otro lado: espejo por el eje del muro. Las dos cosas: media vuelta.
  const H=k.hinge!==k.was.hinge,S=k.swing!==k.was.swing;if(H&&S)out.push({what:k,pick,turn:Math.PI,M:[-1,0,0,-1,2*x,2*y]});else{const v=H?n:u,a=2*Math.atan2(v[1],v[0]),c=Math.cos(a),s=Math.sin(a);out.push({what:k,pick,mirror:Math.atan2(v[1],v[0]),line:[[x,y],[x+v[0],y+v[1]]],M:[c,s,s,-c,x-c*x-s*y,y-s*x+c*y]})}}
 return out}
/** Punto por la matriz: x' = a·x + c·y + e, y' = b·x + d·y + f. */
export const by=(M,v)=>[M[0]*v[0]+M[2]*v[1]+M[4],M[1]*v[0]+M[3]*v[1]+M[5]];

/* ---------- Capas ---------- */
/** Capas de la norma de dibujo: nombre, color, espesor en mm y otros nombres que ya valen. */
export const LAYERS={wall:['MUROS','#ffffff',.4,/muro|wall|pared|mamp|tabique/i],fill:['HATCH_MUROS','#000000',0,/hatch|sombr|poche|relleno|fill|muro|wall/i],paving:['SOLADOS','#c7a478',.05,/solado|piso|deck|paving/i],stairs:['ESCALERAS','#bbbbbb',.13,/escaler|stair|pelda/i],laundry:['LAVADERO','#9ad9d7',.09,/lavadero|lavarrop|laundry/i],sliding:['PUERTAS_CORREDIZAS','#f2bc79',.09,/puert.*corred|slid.*door/i],door:['PUERTAS','#f2bc79',.09,/^(?!.*(?:corred|slid)).*(?:puert|door)/i],window:['VENTANAS','#82d5ff',.09,/ventan|window/i],bath:['SANITARIOS','#8ae3df',.15,/sanit|ba[ñn]o|bath|fixt|plumb|artef/i],kitchen:['COCINA','#ffd17d',.13,/cocin|kitchen/i],wardrobe:['MUEBLES','#e1b5ff',.13,/placar|ward|closet|mueb|mobil|furn|equip/i],furniture:['MUEBLES','#e1b5ff',.13,/mueb|mobil|furn|equip/i],car:['VEHICULOS','#b8cee8',.13,/vehic|auto|car|coch/i],plant:['VEGETACION','#7fbf7f',.09,/veget|plant|arbol|tree|jard/i],dim:['COTAS','#ffffff',0,/cota|dim/i],text:['TEXTOS','#ffffff',.09,/text|rotul|local|titul|title|nota|note|anno|nombre/i]};
const OF={waterHeater:'laundry',laundrySink:'laundry',dresser:'furniture',wc:'bath',bidet:'bath',basin:'bath',shower:'bath',tub:'bath',kitchen:'kitchen',island:'kitchen',fridge:'kitchen',washer:'laundry',wardrobe:'wardrobe',car:'car',plant:'plant',tree:'plant'};
const PLAIN=/^(?:0|capa ?\d*|layer ?\d*|nueva ?capa ?\d*|defpoints|default|dibujo|drawing|varios|general|plano)$/i;
/** Nombre para el bloque de un mueble suelto: qué es y cuánto mide, en centímetros. */
export const blockName=(q,es)=>(es?q.es.replace(/^(?:El|La) /,''):q.name).replace(/^./,c=>c.toUpperCase())+' '+Math.round(q.w*100)+' x '+Math.round(q.d*100);
export const roleOfItem=q=>OF[q.k]||'furniture';
/** Los muebles que están dibujados con líneas sueltas y las entidades que forman cada uno: [{q, ids}]. */
export function loosePieces(L,E){const taken=new Set(),out=[];for(const q of [...L.items].filter(q=>q.loose).sort((a,b)=>a.w*a.d-b.w*b.d)){const ids=E.filter(e=>!taken.has(e.id)&&e.pts.length&&!['insert','text','dimension'].includes(e.type)&&!WALL.test(e.layer)&&e.pts.every(v=>inside(q,v,.04))).map(e=>e.id);if(!ids.length)continue;for(const i of ids)taken.add(i);out.push({q,ids})}return out}
/** Qué es cada entidad del dibujo; null si no se sabe y se deja donde está. */
export function roleOf(L,doors=null){const D=doors||doorsIn(L),slab=L.walls.filter(w=>!w.glass).map(w=>({x:w.x,y:w.y,r:w.r,w:w.w,d:w.t})),wins=L.walls.flatMap(w=>{const [u]=face(w);return w.op.filter(o=>o.kind==='window').map(o=>({x:w.x+u[0]*o.offset,y:w.y+u[1]*o.offset,r:w.r,w:o.w,d:w.t+.12}))}),leaf=D.map(d=>{const w=L.walls[d.wall],[u,n]=face(w);return v=>{const a=(v[0]-d.x)*u[0]+(v[1]-d.y)*u[1],b=(v[0]-d.x)*n[0]+(v[1]-d.y)*n[1];return Math.abs(a)<=d.o.w/2+.14&&Math.abs(b)<=w.t/2+d.o.w+.14}});
 return e=>{if(e.type==='dimension')return 'dim';if(e.type==='text')return 'text';if(!e.pts.length)return null;if(/grifer|faucet|\btaps?\b|valv|canill/i.test(e.layer||''))return null;const all=(q,g)=>e.pts.every(v=>inside(q,v,g));
  if(L.flights?.some(q=>all({...q,w:q.p.w,d:q.p.d*(Math.ceil(q.p.h/q.p.r)-1)},.03)))return 'stairs';
  if(e.type==='hatch')return slab.some(q=>all(q,.03))?'fill':null;if(L.steps?.some(q=>all({...q,d:q.t},.02)))return 'paving';
  if(e.type==='insert'&&/puert.*corred|slid.*door/i.test(e.name||''))return 'sliding';
  if(L.walls.some(w=>w.op.some(o=>o.kind==='door'&&o.op==='sliding'&&all({x:w.x+Math.cos(w.r*R)*o.offset,y:w.y+Math.sin(w.r*R)*o.offset,r:w.r,w:o.w+.12,d:1.25},.03)))&&!WALL.test(e.layer)&&!ITEM.test(e.layer))return 'sliding';
  if(e.type==='insert'&&/puert|door|port[oó]n/i.test(e.name||''))return 'door';
  if(e.type==='insert'&&/inodor|bid[eé]|lavab|lavator|ducha|toilet|\bwc\b/i.test(e.name||''))return 'bath';
  if(e.type==='insert'&&/lavarrop|washer|lavadora|termotanque|kq[_ -](?:termo|pileta)|water.?heater|laundry.?sink/i.test(e.name||''))return 'laundry';
  if(e.type==='insert'&&/kitchen|anafe|bacha.*cocin|pileta.*cocin|fregadero|helader|fridge|refrig/i.test(e.name||''))return 'kitchen';if(e.type==='insert'&&WIN.test(e.name||''))return 'window';
  const t=L.items.find(q=>q.drawn&&all(q,.05));if(t?.fixtureReview)return null;if(t&&(e.type==='insert'||!WALL.test(e.layer)))return OF[t.k]||'furniture';const w=wins.find(q=>all(q,.03));if(w){/* Lo que ya está en la capa de muros sólo pasa a ventanas si es una hoja o un vidrio de lado a lado: las jambas y los extremos de muro son muro. */const [u]=face(w),t=e.pts.map(v=>v[0]*u[0]+v[1]*u[1]);if(e.type==='insert'||!WALL.test(e.layer)||Math.max(...t)-Math.min(...t)>w.w*.8)return 'window';return 'wall'}
  const own=slab.find(q=>all(q,.02));if(own)return 'wall';if(e.type!=='insert'&&e.pts.length>1&&leaf.some(f=>e.pts.every(f)))return 'door';return null}}
/** Qué entidades cambian de capa: [{id, role}]. Una capa que ya dice bien lo que es, en castellano o en inglés, no se toca. */
export function tidy(L,E){const role=roleOf(L),out=[];for(const e of E){const r=role(e);if(!r)continue;const now=String(e.layer||'0');if(LAYERS[r][3].test(now)||r==='bath'&&/mesad|counter|encimer|worktop/i.test(now))continue;if(!PLAIN.test(now)&&r==='text'&&!WALL.test(now)&&!DOOR.test(now)&&!ITEM.test(now))continue;out.push({id:e.id,role:r,from:now})}return out}
/** Espesores de línea: cada objeto reconocido con el espesor de su capa, y cada capa de la norma con el suyo. Devuelve {layers:[{name,role,from,to}], objects:[{id,role,from}]}: las capas cuyo espesor no es el de la norma y los objetos con un espesor propio distinto del de su capa. */
export function weights(L,E,layers=[]){const role=roleOf(L),out={layers:[],objects:[]},seen=new Set();for(const e of E){const r=role(e);if(!r)continue;const want=LAYERS[r][2],own=Number(e.width??e.lineweight);if(Number.isFinite(own)&&own>=0&&Math.abs(own-want)>.005)out.objects.push({id:e.id,role:r,from:own});const n=layerFor(layers.map(l=>l.name),r);if(seen.has(n))continue;seen.add(n);const l=layers.find(l=>l.name===n);if(l&&Math.abs((Number(l.width)||0)-want)>.005)out.layers.push({name:n,role:r,from:Number(l.width)||0,to:want})}return out}
/** La capa que ya usa el dibujo para eso, o la de la norma. */
export const layerFor=(names,role)=>names.find(n=>n.toUpperCase()===LAYERS[role][0])||names.find(n=>!PLAIN.test(n)&&LAYERS[role][3].test(n)&&!(role==='wall'&&/hatch|poche|sombr/i.test(n)))||LAYERS[role][0];

/* ---------- Cotas ---------- */
/** Cotas que faltan: luces entre muros y total de cada lado, y las interiores de los ambientes principales de filo a filo. have: [[a,b,vertical]] ya dibujadas, en metros; busy: cajas de textos que no hay que tapar. */
export function missing(L,have=[],busy=[]){const W=L.walls.filter(w=>!w.glass),B=W.map(w=>{const c=Math.abs(Math.cos(w.r*R)),s=Math.abs(Math.sin(w.r*R)),x=(w.w*c+w.t*s)/2,y=(w.w*s+w.t*c)/2;return [w.x-x,w.y-y,w.x+x,w.y+y,Math.min(c,s)<.02]}).filter(b=>b[4]);if(B.length<3)return [];
 const X=[Math.min(...B.map(b=>b[0])),Math.min(...B.map(b=>b[1])),Math.max(...B.map(b=>b[2])),Math.max(...B.map(b=>b[3]))],out=[],same=(p,q)=>Math.abs(p-q)<.06;
 // La línea auxiliar nace en el muro que está ahí, no en una esquina que no existe.
 const rim=(v,hi,p)=>{const a=v?1:0,l=1-a,q=B.filter(b=>p>b[a]-.03&&p<b[a+2]+.03).map(b=>b[l+(hi?2:0)]);return q.length?(hi?Math.max(...q):Math.min(...q)):X[l+(hi?2:0)]},chains=[];
 const side=(v,hi)=>{const a=v?1:0,l=1-a,edge=X[l+(hi?2:0)],dir=hi?1:-1,cut=[[X[a],X[a]],[X[a+2],X[a+2]]];for(const b of B){const t=b[a+2]-b[a],g=b[l+2]-b[l];if(t>.5||g<.5||g<t)continue;if((hi?edge-b[l+2]:b[l]-edge)<1.6)cut.push([b[a],b[a+2]])}cut.sort((p,q)=>p[0]-q[0]);const M=[];for(const c of cut){const z=M.at(-1);if(z&&c[0]-z[1]<.04)z[1]=Math.max(z[1],c[1]);else M.push([...c])}
  const put=(p,q,off,k)=>{if(q-p>.35){const e=rim(v,hi,p),f=rim(v,hi,q);out.push({a:v?[e,p]:[p,e],b:v?[f,q]:[q,f],p:v?[edge+dir*off,(p+q)/2]:[(p+q)/2,edge+dir*off],v,k})}};const chain=M.length>2,id=v+':'+M.map(c=>c.map(q=>q.toFixed(1)).join()).join('|'),again=chains.includes(id);chains.push(id);if(chain&&!again)for(let i=1;i<M.length;i++)put(M[i-1][1],M[i][0],.7,'span');if(!hi)put(X[a],X[a+2],chain?1.3:.7,'total')};
 side(0,false);side(0,true);side(1,false);side(1,true);
 const boxes=L.items.map(q=>{const c=Math.abs(Math.cos(q.r*R)),s=Math.abs(Math.sin(q.r*R)),x=(q.w*c+q.d*s)/2,y=(q.w*s+q.d*c)/2;return [q.x-x,q.y-y,q.x+x,q.y+y]}).concat(busy);for(const d of roomDims(L.rooms,.35,boxes))out.push({a:d.a,b:d.b,p:d.p,v:d.v,k:'room'});
 // Una medida que ya está escrita en ese lado, o en ese ambiente, no se repite.
 const H=have.map(([a,b,m])=>{const v=m??(Math.abs(a[1]-b[1])>Math.abs(a[0]-b[0])?1:0);return {v,lo:Math.min(a[v],b[v]),hi:Math.max(a[v],b[v]),at:[a[1-v],b[1-v]]}});
 const half=v=>(X[v]+X[v+2])/2;return out.filter(d=>!H.some(h=>h.v===d.v&&same(h.lo,Math.min(d.a[d.v],d.b[d.v]))&&same(h.hi,Math.max(d.a[d.v],d.b[d.v]))&&(d.k==='room'?h.at.some(q=>{const p=d.v?[q,d.p[1]]:[d.p[0],q];return L.rooms.at?.(p[0],p[1])===L.rooms.at?.(d.p[0],d.p[1])}):h.at.some(q=>Math.abs(q-d.a[1-d.v])<.1||(q>half(1-d.v))===(d.p[1-d.v]>half(1-d.v))))))}
