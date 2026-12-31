/* Blackline Axo · personas, autos y árboles en las vistas de la lámina (31 dic 2026).
   Dibujos vectoriales de la biblioteca Blocks, a tamaño real y en gris. La pluma baja con la escala, cada grupo lleva su capa
   y el color RGB elegido es el que se imprime. Se suman al dibujo de la lámina: nunca al modelo. */
let ALL=null,job=null;
export const loadEntourage=()=>ALL?Promise.resolve(ALL):job||=import('./entourage-data.mjs?v=1').then(m=>ALL=new Map(m.default.map(q=>[q.id,q]))).catch(e=>{job=null;throw e});
export const entourageReady=()=>!!ALL;
export const entourageList=(cat,view)=>ALL?[...ALL.values()].filter(q=>q.cat===cat&&q.view===view):[];
export const ENT_CATS={person:['People','Personas'],car:['Cars','Autos'],tree:['Trees','Árboles']};
/* Capas: nomenclatura de EE. UU. (disciplina-grupo) o la métrica. */
export const entLayer=(cat,us)=>us?{person:'A-ANNO-PEOP',car:'A-ANNO-VEHC',tree:'L-PLNT-TREE'}[cat]:{person:'AMB-PERSONAS',car:'AMB-AUTOS',tree:'AMB-ARBOLES'}[cat];
/** Pluma en mm según la escala del dibujo: fina para que acompañe sin tapar la arquitectura. */
export const entPen=(k,cat)=>(k<=25?.18:k<=60?.13:k<=110?.09:.06)*(cat==='tree'?.85:1);
export const DEFAULT_INK='#7b8187';
const hex=c=>/^#[0-9a-f]{6}$/i.test(c||'')?c.toLowerCase():DEFAULT_INK,F=v=>+v.toFixed(2);
export const tone=(c,f)=>'#'+[1,3,5].map(i=>Math.round(255-(255-parseInt(hex(c).slice(i,i+2),16))*f).toString(16).padStart(2,'0')).join('');
/** Un dibujo. x,y: papel en mm (el pie, o el centro en planta); u: mm de papel por metro. */
export function entourageSVG(id,{x,y,u,k=50,mirror=false,size=1,rot=0,ink=DEFAULT_INK,mode='grey',us=false,wash=.2}={}){
 const q=ALL?.get(id);if(!q)return '';const z=u/100*size,m=mirror?-1:1,w=entPen(k,q.cat),c=hex(ink),a=rot*Math.PI/180,co=Math.cos(a),si=Math.sin(a),pt=(X,Y)=>{X*=z*m;Y*=z;return F(x+X*co-Y*si)+' '+F(y-(X*si+Y*co))},path=(l,z_)=>{let d='';for(let i=0;i<l.length;i+=2)d+=(i?'L':'M')+pt(l[i],l[i+1]);return d+(z_?'Z':'')};
 /* A escalas chicas los trazos de menos de 0,35 mm sólo ensucian. */
 const long=l=>{if(k<90)return true;let s=0;for(let i=2;i<l.length;i+=2)s+=Math.hypot(l[i]-l[i-2],l[i+1]-l[i-1]);return s*z>=(k<150?.35:.7)};
 const fill=q.F.length&&mode!=='line'?`<path d="${q.F.map(g=>g.map(r=>path(r,true)).join('')).join('')}" fill="${mode==='solid'?c:tone(c,wash)}" fill-rule="evenodd" stroke="none"/>`:'',lines=mode==='solid'&&q.F.length?'':`<path d="${q.L.filter(long).map(l=>path(l)).join('')}" fill="none" stroke="${c}" stroke-width="${F(w)}" stroke-linejoin="round" stroke-linecap="round"/>`;
 return `<g data-entourage="${id}" data-layer="${entLayer(q.cat,us)}" style="print-color-adjust:exact;-webkit-print-color-adjust:exact">${fill}${lines}</g>`;
}
/* Cada vista de la casa usa figuras propias: ni un árbol, auto ni persona se repite entre vistas mientras haya otros. */
const ORDER=['front','back','right','left','long','cross','cross2','long2'];
/** Distribución inicial. Posiciones en metros desde el borde izquierdo de la vista; z: nivel donde apoya. */
export function autoEntourage({kind,w,x0,x1,d=0,y0=0,y1=0,levels=[0],walls=[],blocked=null,tread=null,id=''}){
 const out=[],view=kind==='plan'?'pl':'el',turn=Math.max(0,ORDER.indexOf(id)),per=kind==='plan'?{person:0,car:1,tree:4}:{person:4,car:1,tree:2},used={},n=c=>{/* Sólo figuras sueltas; la sentada necesita un asiento y no se coloca sola. */const L=entourageList(c,view).filter(q=>c!=='person'||view==='pl'||q.id!=='pers073'&&q.w<=85);if(!L.length)return '';const i=(turn*per[c]+(used[c]=(used[c]??-1)+1))%L.length;/* Paso fijo que recorre toda la lista sin volver. */let g=Math.max(1,Math.round(L.length*.382));while(gcd(g,L.length)>1)g++;return L[i*g%L.length].id};
 if(kind==='plan'){const side=w-x1>=2.4?x1+(w-x1)/2:x0>=2.4?x0/2:null;if(side!==null)out.push({c:'car',id:n('car'),x:side,y:Math.min(d-2.6,y0+3),r:90});for(const x of [x0-1.6,x1+1.6])if(x>.8&&x<w-.8)out.push({c:'tree',id:n('tree'),x,y:y1-1.8});return out}
 const B=x1-x0;
 if(kind==='section'){levels.forEach(z=>{/* En los ambientes más anchos de cada piso, lejos de los muros cortados. */const W=walls.filter(q=>q.z0<z+1&&q.z1>z+1).sort((a,b)=>a.a-b.a),R=[];let a=x0+.2;for(const q of [...W,{a:x1-.2,b:x1}]){if(q.a-a>1.5)R.push([a,q.a]);a=Math.max(a,q.b)}/* Nadie sobre un vacío: se descuentan la escalera y su hueco, y todo lo que no tiene losa debajo. */if(blocked)for(const [p,q] of blocked(z))for(let i=R.length-1;i>=0;i--){const [m,n]=R[i];if(q<=m||p>=n)continue;R.splice(i,1,...[[m,p],[q,n]].filter(([x,y])=>y-x>1.2))}R.sort((p,q)=>q[1]-q[0]-p[1]+p[0]);/* Una casa, no un club: a lo sumo dos figuras sueltas por corte. */const r=R[0];if(r&&out.length<(tread?1:2))out.push({c:'person',id:n('person'),x:r[0]+(r[1]-r[0])*.62,z})});/* Una sola persona en la escalera, con los pies en un escalón y mirando hacia abajo. */if(tread&&ALL?.has('pers017'))out.push({c:'person',id:'pers017',x:tread.x,z:tread.z,m:tread.down>0?0:1});out.push({c:'tree',id:n('tree'),x:Math.max(.2,x0-1.7),z:null},{c:'tree',id:n('tree'),x:Math.min(w-.2,x1+1.7),z:null},/* Los niveles van a la derecha: el auto busca primero la izquierda. */{c:'car',id:n('car'),x:x0>=5.2?x0-2.9:Math.max(x1+2.8,w-2.4),z:null});return out}
 out.push({c:'person',id:n('person'),x:x0+B*.2,z:null},{c:'person',id:n('person'),x:x0+B*.58,z:null});if(id!=='back')out.push({c:'car',id:n('car'),x:x0+B*.84,z:null});out.push({c:'tree',id:n('tree'),x:Math.max(.3,x0-1.2),z:null},{c:'tree',id:n('tree'),x:Math.min(w-.3,x1+1.2),z:null});return out;
}
const gcd=(a,b)=>b?gcd(b,a%b):a;
