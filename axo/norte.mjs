/* Blackline · norte y entrada (26 dic 2026). La misma marca para Axo, las láminas, Styles y el CAD: un norte que se gira y se apaga, y un triángulo chico en la puerta por la que se entra a la casa.
   Se guardan en esta computadora: prendidos por defecto; el giro del norte, por casa. */
const D=Math.PI/180,KEY='blackline-north',F=v=>+v.toFixed(2);
const get=(k,d)=>{try{return localStorage.getItem(k)??d}catch{return d}},put=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
export const isOn=()=>get(KEY,'on')!=='off',setOn=v=>put(KEY,v?'on':'off');
const all=()=>{try{return JSON.parse(get(KEY+'-turn','{}'))||{}}catch{return {}}};
/** Grados que el norte está girado en sentido horario respecto de «arriba» del plano. */
export const turnOf=house=>+all()[house]||0;
export function setTurn(house,deg){const m=all();delete m[house];const v=((Math.round(deg)%360)+360)%360;if(v)m[house]=v;const n=Object.keys(m);for(const k of n.slice(0,Math.max(0,n.length-40)))delete m[k];put(KEY+'-turn',JSON.stringify(m));/* Avisa del giro: el sol y las sombras lo siguen. */try{globalThis.document?.dispatchEvent(new CustomEvent('blackline-north',{detail:{house,deg:v}}))}catch{}}
/** Nombre de una casa por su tamaño: sirve para guardar su norte. */
export const houseKey=b=>b?[...b.min,...b.max].map(v=>(+v).toFixed(1)).join(','):'';

/** La puerta por la que se entra: da afuera, es de una hoja y llega al hall, al estar o a la cocina antes que a un dormitorio. ops: [{door,x,y,r,t,w}]. at(x,y): ambiente o null. */
export function entryOf(ops,at){let best=null;for(const o of ops||[]){if(!o.door||o.void)continue;const a=(o.r||0)*D,n=[-Math.sin(a),Math.cos(a)],side=g=>{for(const k of [.12,.25,.4,.6]){const q=at(o.x+n[0]*g*((o.t||.15)/2+k),o.y+n[1]*g*((o.t||.15)/2+k));if(q)return q}return null},p=side(1),q=side(-1);if(!!p===!!q)continue;
  const r=p||q,s=String(r.name?.en||''),g=p?-1:1,rank=/^(Hall|Entrance|Stairs)/i.test(s)?0:/^(Living|Dining)/i.test(s)?.6:/^Kitchen/i.test(s)?1.2:/^(Bedroom|Study)/i.test(s)?4:/^(Bathroom|Garage|Laundry)/i.test(s)?5:2,
   cost=rank+(o.w>1.25?2.2:o.w<.75?1:0)+(/^(sliding|pocket|folding)/.test(o.st)?1.5:0)-Math.min(.5,(r.area||0)/80);
  if(!best||cost<best.cost)best={cost,x:o.x+n[0]*g*(o.t||.15)/2,y:o.y+n[1]*g*(o.t||.15)/2,n:[n[0]*g,n[1]*g],w:o.w}}return best}

/** El norte en SVG: aguja mitad llena, mitad vacía, en su círculo. La letra queda siempre derecha y va en trazos: sale igual en cualquier hoja. */
export function northSVG(x,y,R,turn=0,{ink='#111',paper='#fff',pen=.2}={}){const a=turn*D,P=(u,v)=>F(x+u*Math.cos(a)-v*Math.sin(a))+' '+F(y+u*Math.sin(a)+v*Math.cos(a)),h=R*.6,e=h*.36,N=[x+Math.sin(a)*R*1.85,y-Math.cos(a)*R*1.85];
 return `<g data-north=""><circle cx="${F(x)}" cy="${F(y)}" r="${F(R)}" fill="${paper}" fill-opacity=".85" stroke="${ink}" stroke-width="${pen}"/><path d="M${P(0,-R*1.32)}L${P(R*.46,R*.78)}L${P(0,R*.4)}Z" fill="${paper}" stroke="${ink}" stroke-width="${pen}" stroke-linejoin="round"/><path d="M${P(0,-R*1.32)}L${P(-R*.46,R*.78)}L${P(0,R*.4)}Z" fill="${ink}" stroke="${ink}" stroke-width="${pen}" stroke-linejoin="round"/><path data-n="" d="M${F(N[0]-e)} ${F(N[1]+h/2)}V${F(N[1]-h/2)}L${F(N[0]+e)} ${F(N[1]+h/2)}V${F(N[1]-h/2)}" fill="none" stroke="${ink}" stroke-width="${F(h*.17)}" stroke-linecap="round" stroke-linejoin="round"/></g>`}
/** El triángulo de la entrada: chico, lleno, apuntando hacia adentro. n: hacia afuera, en coordenadas del dibujo (y hacia abajo). */
export function entrySVG(x,y,n,s,{ink='#111',gap=.35}={}){const c=[x+n[0]*s*gap,y+n[1]*s*gap],t=[-n[1],n[0]],b=[c[0]+n[0]*s,c[1]+n[1]*s];return `<path data-entry="" d="M${F(c[0])} ${F(c[1])}L${F(b[0]+t[0]*s*.62)} ${F(b[1]+t[1]*s*.62)}L${F(b[0]-t[0]*s*.62)} ${F(b[1]-t[1]*s*.62)}Z" fill="${ink}"/>`}

/** La marca sobre la vista de Axo: el norte queda en una esquina y gira con la casa; el triángulo se apoya en la puerta. */
export function overlay({stage,t,ask}){let entry=null,house='',seen='model',bar=null;const box=document.createElement('div');box.id='norte';box.innerHTML='<button type="button" hidden></button><svg hidden aria-hidden="true"><path fill="#111" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg>';document.body.append(box);const [b,s]=box.children,p=s.firstChild;
 const FLAT={plan:1,depth:1,open:1,top:1};
 b.onclick=()=>{if(bar){bar.remove();bar=null;return}bar=document.createElement('form');const i=document.createElement('input'),l=document.createElement('label'),o=document.createElement('span'),x=document.createElement('button');i.type='range';i.min=0;i.max=355;i.step=5;i.value=turnOf(house);o.textContent=t('North ','Norte ')+i.value+'°';i.oninput=()=>{setTurn(house,+i.value);o.textContent=t('North ','Norte ')+i.value+'°';ask()};x.type='button';x.textContent=t('Hide','Apagar');x.onclick=()=>{setOn(false);bar.remove();bar=null;ask();document.dispatchEvent(new Event('axo-north'))};l.append(o,i);bar.append(l,x);bar.onsubmit=e=>e.preventDefault();box.append(bar)};
 document.addEventListener('axo-view',e=>{seen=e.detail;ask()});
 return {get on(){return isOn()},toggle(v=!isOn()){setOn(v);ask();document.dispatchEvent(new Event('axo-north'));return v},
  get key(){return house},house(key,e){house=key;entry=e;ask()},
  draw(){const on=isOn()&&!!house&&!!FLAT[seen];b.hidden=!on;if(!on&&bar){bar.remove();bar=null}b.setAttribute('aria-label',t('North: turn it or hide it','Norte: girarlo o apagarlo'));b.title=b.getAttribute('aria-label');
   if(on){/* Hacia dónde apunta el norte en la pantalla. */const a=turnOf(house)*D,A=stage.screen(0,0,0),B=stage.screen(Math.sin(a),Math.cos(a),0),d=Math.atan2(B[0]-A[0],A[1]-B[1])/D;b.innerHTML='<svg viewBox="-34 -34 68 68" width="68" height="68" aria-hidden="true">'+northSVG(0,0,15,d,{pen:1.2})+'</svg>'}
   /* En la casa abierta, la puerta del fondo queda del otro lado del muro: su marca no se ve. */const back=on&&entry&&seen==='open'&&stage.screen(entry.x+entry.n[0],entry.y+entry.n[1],0)[1]<stage.screen(entry.x,entry.y,0)[1]-1,w=on&&entry&&!back;s.toggleAttribute('hidden',!w);if(w){const z=entry.z||0,A=stage.screen(entry.x+entry.n[0]*.12,entry.y+entry.n[1]*.12,z),t_=[-entry.n[1],entry.n[0]],q=(u,v)=>{const S=stage.screen(entry.x+entry.n[0]*(.12+u)+t_[0]*v,entry.y+entry.n[1]*(.12+u)+t_[1]*v,z);return (S[0]-A[0]).toFixed(1)+' '+(S[1]-A[1]).toFixed(1)};s.style.transform=`translate(${A[0].toFixed(1)}px,${A[1].toFixed(1)}px)`;p.setAttribute('d',`M${q(0,0)}L${q(.55,.34)}L${q(.55,-.34)}Z`)}}}}
