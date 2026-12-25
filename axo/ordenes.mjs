/* Blackline · las órdenes al capataz, escritas o dichas (25 dic 2026). Acá sólo se entiende el pedido y se hacen las cuentas; el dibujo lo cambia quien llama.
   Son reglas, no un modelo de lenguaje: funcionan sin conexión y en la misma computadora. */
const R=Math.PI/180;
export const flat=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[“”"'¿?¡!]/g,'').replace(/\s+/g,' ').trim();
const NUM={un:1,uno:1,una:1,one:1,a:1,dos:2,two:2,tres:3,three:3,cuatro:4,cinco:5,five:5,diez:10,ten:10,quince:15,veinte:20,twenty:20,veinticinco:25,treinta:30,thirty:30,cuarenta:40,forty:40,cincuenta:50,fifty:50,sesenta:60,setenta:70,ochenta:80,noventa:90,cien:100};
/** Una medida dicha de cualquier manera, en metros. */
export function metres(s){let m;if(/\b(?:medio|half a) (?:metro|meter|metre)\b/.test(s))return .5;if(m=/\b(?:un|one|a) (?:metro|meter|metre) (?:y medio|and a half)\b/.exec(s))return 1.5;
 m=/(\d+(?:[.,]\d+)?)\s*(centimetros?|cms?|centimet(?:er|re)s?|metros?|mts?|met(?:er|re)s?|m)\b/.exec(s)||new RegExp('\\b('+Object.keys(NUM).join('|')+') (centimetros?|cms?|centimet(?:er|re)s?|metros?|met(?:er|re)s?)\\b').exec(s);if(!m)return null;const v=NUM[m[1]]??Number(m[1].replace(',','.'));return /^c/.test(m[2])?v/100:v}
const way=s=>/\b(?:derecha|este|right|east)\b/.test(s)?[1,0]:/\b(?:izquierda|oeste|left|west)\b/.test(s)?[-1,0]:/\b(?:arriba|norte|fondo|up|north)\b/.test(s)?[0,1]:/\b(?:abajo|sur|frente|down|south)\b/.test(s)?[0,-1]:null;
const PLACES='bano|toilette|dormitorio|habitacion|pieza|cocina|estar|comedor|living|paso|pasillo|hall|lavadero|estudio|escritorio|entrada|principal|cochera|bathroom|bedroom|kitchen|dining|corridor|laundry|study|entrance|front|garage',SAME={habitacion:'dormitorio',pieza:'dormitorio',living:'estar',toilette:'bano',pasillo:'paso',escritorio:'estudio'};
/** Qué ambiente se nombra: [palabra, número]. */
export function place(s){const m=new RegExp('\\b('+PLACES+')(?:s|es)?\\b(?: (?:numero |number )?(\\d|uno|dos|tres|cuatro)(?![\\d.,]| ?(?:cm|m|mts?|metros?|cent\\w*|met\\w*)\\b))?').exec(s);return m?[SAME[m[1]]||m[1],m[2]?NUM[m[2]]||+m[2]:0]:null}
/** Los ambientes de la planta que responden a ese nombre. */
export function roomsNamed(L,w){if(!w)return [];const l=L.rooms.filter(r=>[r.name.es,r.name.en].map(flat).some(n=>new RegExp('\\b'+w[0]).test(n)&&(!w[1]||new RegExp('\\b'+w[1]+'\\b').test(n))));return l.length||!w[1]?l:L.rooms.filter(r=>[r.name.es,r.name.en].map(flat).some(n=>new RegExp('\\b'+w[0]).test(n))).slice(w[1]-1,w[1])}
/* Bloques que se saben pedir: [clave, cómo se dice, cómo se llama el bloque en los planos]. */
export const FURNITURE=[['cama','camas?|beds?|cuchetas?','cama|bed(?!room)|queen|king|cucheta'],['sofa','sofas?|sillon(?:es)? de \\w+ cuerpos?|couch(?:es)?','sofa|couch'],['sillon','sillon(?:es)?|butacas?|armchairs?','sillon|butaca|armchair'],['mesa','mesas?|tables?|comedor','mesa(?!da|s? de luz)|table|dining'],['silla','sillas?|chairs?','silla|chair'],['inodoro','inodoros?|toilets?|wcs?','(?:^|[_ -])wc|inodoro|toilet'],['bidet','bidets?|bides?','bidet'],['lavatorio','lavatorios?|lavamanos|vanitorys?|basins?|sinks?','(?:^|[_ -])lav|vanitory|basin'],['banera','baneras?|banaderas?|tinas?|bathtubs?|tubs?','baner|tub'],['ducha','duchas?|receptaculos?|showers?','ducha|shower'],['heladera','heladeras?|fridges?|refrigerators?','helad|fridge'],['cocina','cocinas?|anafes?|hornos?|stoves?|cookers?','_cocina|anafe|stove|cook'],['placard','placares?|placards?|roperos?|armarios?|wardrobes?|closets?','placard|wardrobe|closet'],['escritorio','escritorios?|desks?','escritorio|desk'],['arbol','arbol(?:es)?|trees?','arbol|tree'],['auto','autos?|coches?|cars?','auto|car']];
/** Qué mueble es un bloque, por su nombre: gana lo que se nombra primero («cama con mesas de luz» es una cama). */
export const kindOf=name=>{const s=flat(name).replace(/cad2d3d|_+/g,' ');let b=null;for(const f of FURNITURE){const m=new RegExp(f[2],'i').exec(s);if(m&&(!b||m.index<b[1]))b=[f[0],m.index]}return b?.[0]||null};
/* Materiales: cómo se dicen y qué sombreado de la biblioteca les toca (la primera que exista). */
export const STUFF=[['espiga|espina(?: de pescado)?|herringbone|parquet|parquetry','Herringbone parquet 600 × 120, square|Herringbone parquet'],['madera|piso flotante|entablonado|tablas?|wood|timber|boards?','Boards 120 × 1200, random|Boards'],['deck','Decking'],['ladrillos?(?: a la)? vistos?|face bricks?','Face brick in section, medium'],['ladrillos?|bricks?','Brick in section, medium|Running bond brick'],['bloques? de hormigon|concrete blocks?','Concrete block 390 × 190, running'],['hormigon armado|reinforced concrete','Reinforced concrete, medium'],['hormigon|concrete','Concrete with rounded aggregate, medium|Concrete, medium'],['porcelanato|porcelain','Square tile 600 × 600$|Square tile 6'],['ceramicos?|ceramica|baldosas?|mosaicos?|azulejos?|tiles?','Square tile 300 × 300$|Square tile'],['hexagon\\w*|panal|honeycomb','Hexagonal tile 200 mm$|Hexagonal'],['granito|granite','Granite, medium'],['marmol|marble','Marble, medium'],['laja|crazy paving|flagstones?','Crazy paving, stones about 300'],['piedras?|stones?','Ledge stone, module 100|Stone in section, medium'],['cesped|pasto|grass|lawn','Grass tufts, medium'],['tierra|earth|soil','Natural ground, medium'],['arena|sand','Sand, medium'],['grava|pedregullo|gravel','Gravel, medium'],['agua|water','Water ripples, medium'],['aislacion|lana|insulation','Batt insulation, medium'],['acero|metal|steel','^Steel, medium'],['ansi ?31','ANSI31'],['ansi ?32','ANSI32'],['ansi ?37','ANSI37'],['lleno|solido|negro|solid|filled|black','solid']];
const V={change:'cambi\\w*|reemplaz\\w*|sustitu\\w*|pone\\w*|pon|ponele|coloc\\w*|usa\\w*|aplic\\w*|change|replace|swap|put|use|apply|set'};
const has=(s,re)=>new RegExp('\\b(?:'+re+')\\b').test(s);
/** Un pedido → la lista de cosas para hacer, en orden. Lo que no se entiende vuelve en `rest`. */
export function parse(q){const all=flat(q).replace(/^(?:che |hola |hey )?(?:capataz|foreman)[,:]? ?/,'').replace(/\b(?:por favor|please)\b/g,''),acts=[],rest=[];
 for(const s of all.split(/(?:[.;]|, | y (?=(?:cambi|reemp|pone|pon |coloc|acot|orden|corre|move|espej|agrand|achic|ampli|imprim|corr[ei]|arregl|revis|gir|inviert|saca|pas))| and (?=(?:change|replace|put|dimension|sort|move|mirror|flip|enlarge|shrink|print|fix|check|make))| (?:despues|luego|then) )/).map(v=>v.trim()).filter(Boolean)){const a=one(s);a?acts.push(a):rest.push(s)}
 return {acts,rest}}
function one(s){const where=place(s),d=metres(s),dir=way(s);
 if(has(s,'deshac\\w*|undo|volve\\w* atras'))return {do:'undo'};
 if(has(s,'imprim\\w*|plote\\w*|impresion|print|plot')||/\b(?:pdf|png|jpg)\b/.test(s)&&has(s,'sac\\w*|export\\w*|guard\\w*|pas\\w*|save|export|make|dame|quiero')){const p=/\ba ?([0-4])\b/.exec(s),k=/\b(?:1 ?[:/a] ?|uno (?:en|a) |one to |escala |scale )(\d{1,4})\b/.exec(s.replace(/\ba ?[0-4]\b/,' '));return {do:'print',paper:p?'A'+p[1]:'',scale:k?+k[1]:0,to:(/\b(png|jpg)\b/.exec(s)||['','pdf'])[1]}}
 // Agrandar o achicar un ambiente.
 const grow=has(s,'agrand\\w*|ampli\\w*|ensanch\\w*|alarg\\w*|estir\\w*|enlarge|widen|extend|bigger|larger|wider'),less=has(s,'achic\\w*|reduc\\w*|angost\\w*|acort\\w*|shrink|smaller|narrow\\w*|shorten');
 if((grow||less)&&where&&!has(s,'puertas?|doors?'))return {do:'room',where,by:(d||.5)*(less?-1:1),dir,axis:has(s,'ancho|ensanch\\w*|widen|wider|angost\\w*|width')&&!dir?'x':has(s,'largo|alarg\\w*|length|fondo')&&!dir?'y':'',told:d!==null};
 if(has(s,'puertas?|doors?')&&!has(s,V.change+'(?: \\w+){0,4} (?:por|for|with) (?:otr\\w+|another|other)')){const move=has(s,'corr[ae]\\w*|corre|move\\w*|mov\\w*|desplaz\\w*|shift|slide')||d!==null&&dir;
  if(move&&(d!==null||dir))return {do:'door',where,by:d??.3,dir};
  const how=has(s,'afuera|fuera|exterior|outwards?|outside')?'out':has(s,'adentro|dentro|interior|inwards?|inside')?'in':has(s,'espej\\w*|bisagras?|otro lado|al reves|invert\\w*|inviert\\w*|mano|mirror\\w*|flip|hinges?|other (?:side|way)')?'hinge':has(s,'convien\\w*|bien|correg\\w*|corrig\\w*|arregl\\w*|best|fix')?'best':has(s,'gir\\w*|turn|swing|abr\\w*')?'turn':null;if(how)return {do:'swing',where,how}}
 if(has(s,'espej\\w*|mirror')&&has(s,'planta|plano|casa|dibujo|todo|plan|house|drawing|everything'))return {do:'mirror',axis:has(s,'vertical(?:mente)?|arriba|vertically')?'y':'x'};
 // Sombreados. «el ladrillo por hormigón», «madera en el piso del estar».
 const stuff=STUFF.filter(m=>has(s,m[0])),hatchy=has(s,'hatch\\w*|sombread\\w*|tramas?|rellenos?|rayados?|texturas?|motivos?|patron(?:es)?|patterns?|fill');
 if(stuff.length&&(hatchy||has(s,V.change)&&has(s,'pisos?|suelos?|solados?|muros?|paredes?|floors?|walls?|terraza|deck|patio')||has(s,V.change)&&!FURNITURE.some(f=>has(s,f[1]))&&where)){const cut=/ (?:por|a|con|for|with|to|into) /,i=s.search(cut),B=i<0?s:s.slice(i),A=i<0?'':s.slice(0,i),to=STUFF.filter(m=>has(B,m[0]))[0]||stuff[0],from=STUFF.filter(m=>has(A,m[0])&&m!==to)[0]||null;return {do:'hatch',to:to[1],said:to[0].split('|')[0],from:from?.[1]||'',where,walls:has(s,'muros?|paredes?|walls?')}}
 if(has(s,'cotas?|acot\\w*|dimensions?|dimensiona\\w*|medidas'))return {do:has(s,'sac\\w*|borr\\w*|quit\\w*|remove|delete')?'undim':'dims'};
 if(has(s,'capas?|layers?'))return {do:'layers'};
 // Cambiar bloques.
 if(has(s,V.change)||has(s,'otr[ao]s?|another|other|different')){const i=s.search(/ (?:por|for|with|a) /),A=i<0?s:s.slice(0,i),B=i<0?'':s.slice(i),k=FURNITURE.find(f=>has(A,f[1]))||FURNITURE.find(f=>has(s,f[1]));const group=has(A,'artefactos?|sanitarios?|fixtures?')?['inodoro','bidet','lavatorio','banera','ducha']:has(A,'muebles?|mobiliario|bloques?|furniture|blocks?')?FURNITURE.map(f=>f[0]):null;
  if(k||group)return {do:'block',kinds:k&&!group?[k[0]]:group,like:B.replace(/ (?:por|for|with|a) /,'').replace(/\b(?:otr[ao]s?|un[ao]s?|el|la|los|las|another|other|different|ones?|a|the|modelos?|model|bloques?|blocks?)\b/g,' ').replace(/\s+/g,' ').trim(),where}}
 if(has(s,'correg\\w*|corrig\\w*|corregi|arregl\\w*|repar\\w*|fix|correct|repair'))return {do:'fix'};
 if(has(s,'revis\\w*|control\\w*|verific\\w*|chequ\\w*|check|review|inspect'))return {do:'review'};
 return null}
/* ---------- Cuentas sobre la planta ---------- */
const box=r=>{const S=r.spans||[];return S.length?[Math.min(...S.map(s=>s.x0)),Math.min(...S.map(s=>s.y0)),Math.max(...S.map(s=>s.x1)),Math.max(...S.map(s=>s.y1))]:[r.x-r.w/2,r.y-r.d/2,r.x+r.w/2,r.y+r.d/2]};
const frame=w=>[[Math.cos(w.r*R),Math.sin(w.r*R)],[-Math.sin(w.r*R),Math.cos(w.r*R)]];
/** Por dónde cortar para agrandar un ambiente: {axis, at, by}. Todo lo que está más allá se corre, así los muros siguen unidos.
    solids: cajas [x0,y0,x1,y1] de lo que no se puede cortar (bloques, puertas, textos). */
export function stretchAt(L,room,{by,dir,axis},solids=[]){if(L.walls.some(w=>Math.abs(Math.sin(2*w.r*R))>.02))return {error:'angle'};
 const b=box(room),W=L.walls.flatMap(w=>{const c=Math.abs(Math.cos(w.r*R)),s=Math.abs(Math.sin(w.r*R));return [[w.x-(w.w*c+w.t*s)/2,w.y-(w.w*s+w.t*c)/2,w.x+(w.w*c+w.t*s)/2,w.y+(w.w*s+w.t*c)/2,c>.5?0:1]]}),ops=L.walls.flatMap(w=>{const [u]=frame(w);return (w.op||[]).map(o=>{const x=w.x+u[0]*o.offset,y=w.y+u[1]*o.offset,a=Math.abs(u[0])>.5;return [x-(a?o.w/2:w.t/2),y-(a?w.t/2:o.w/2),x+(a?o.w/2:w.t/2),y+(a?w.t/2:o.w/2)]})}),all=[Math.min(...W.map(w=>w[0])),Math.min(...W.map(w=>w[1])),Math.max(...W.map(w=>w[2])),Math.max(...W.map(w=>w[3]))];
 const outer=(x,s)=>s>0?all[2+x]-b[2+x]<.6:b[x]-all[x]<.6,ways=dir?[[dir[0]?0:1,dir[0]||dir[1]]]:[[0,1],[0,-1],[1,1],[1,-1]].filter(([x])=>axis?x===(axis==='x'?0:1):true),tries=[];
 for(const [x,s] of ways){const lo=b[x]+.12,hi=b[2+x]-.12,gap=by<0?-by:0;for(let v=lo;v<=hi+1e-9;v+=.05){const a=s>0?v-gap:v,z=s>0?v:v+gap;if(a<lo-1e-9||z>hi+1e-9)continue;let bad=0,near=0;for(const q of [...solids,...ops])if(q[x]<z-.01&&q[2+x]>a+.01){bad++;if(q[1-x]<b[3-x]&&q[3-x]>b[1-x])near++}
   // Un muro paralelo al corte no puede quedar en el medio.
   for(const w of W)if(w[4]!==x&&w[x]<z+.02&&w[2+x]>a-.02)bad+=4;tries.push({x,s,at:v,bad,near,out:outer(x,s)})}}
 if(!tries.length)return {error:'small'};const best=tries.sort((p,q)=>p.bad-q.bad||p.near-q.near||q.out-p.out||q.s-p.s||Math.abs(p.at-(b[p.x]+b[2+p.x])/2)-Math.abs(q.at-(b[q.x]+b[2+q.x])/2))[0];if(by<0&&best.bad)return {error:'full'};
 return {x:best.x,s:best.s,at:best.at,by,cut:best.bad}}
/** Mueve un punto según ese corte. */
export const stretched=(c,p)=>{const v=p.slice();if(c.s>0?p[c.x]>c.at:p[c.x]<c.at)v[c.x]+=c.s*c.by;return v};
/** Hasta dónde puede correrse una puerta: {by} en metros sobre su muro, o {error}. dir en la planta. */
export function slide(L,D,{by,dir}){const w=L.walls[D.wall],o=w.op[D.op],[u]=frame(w);let s=dir?u[0]*dir[0]+u[1]*dir[1]:0;if(dir&&Math.abs(s)<.3)return {error:'way'};s=Math.sign(s)||0;
 const room=k=>{let end=k*w.w/2;for(const q of w.op)if(q!==o&&(q.offset-o.offset)*k>0)end=k*Math.min(k*end,k*(q.offset-k*q.w/2));for(const p of L.walls)if(p!==w&&Math.abs(Math.cos((p.r-w.r)*R))<.3){const dx=p.x-w.x,dy=p.y-w.y,at=dx*u[0]+dy*u[1],off=Math.abs(-dx*u[1]+dy*u[0]);if(off<p.w/2+w.t/2+.05&&(at-o.offset)*k>0)end=k*Math.min(k*end,k*(at-k*p.t/2))}return k*(end-o.offset)-o.w/2-.08};
 if(!s)s=room(1)>=room(-1)?1:-1;const free=room(s);if(free<.05)return {error:'full'};const d=Math.min(by,free);return {by:d*s,u,short:d<by-.005,at:[w.x+u[0]*o.offset,w.y+u[1]*o.offset],half:o.w/2,t:w.t}}
/** ¿Está el punto dentro del vano que se corre? */
export const inGap=(g,p)=>{const dx=p[0]-g.at[0],dy=p[1]-g.at[1];return Math.abs(dx*g.u[0]+dy*g.u[1])<g.half+.06&&Math.abs(-dx*g.u[1]+dy*g.u[0])<g.t/2+.05};
export const boxOf=box;
