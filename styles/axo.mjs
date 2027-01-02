/* Blackline Styles · vistas 3D de la planta con el motor de Axo (26 dic 2026): casa abierta en axonometría, planta en perspectiva
   desde arriba y cámara. Axo trabaja escondido en un marco de la misma página: levanta la planta que se subió a Styles y devuelve
   cada vista ya dibujada con el estilo elegido. Nada sale del navegador. Sin placa gráfica, Axo dibuja en el lienzo 2D. */
import {LOOKS,LOOK_NAMES} from '../axo/looks.js?v=9';
import {northSVG} from './north-export.mjs?v=1';import {projectedNorthAngle} from './solar-orientation.mjs?v=1';
export {LOOKS,LOOK_NAMES};
export const VIEWS=[['plan','Colour plan','Planta en color'],['open','Open house, axonometric','Casa abierta en axonometría'],['top','Plan in perspective, from above','Planta en perspectiva desde arriba'],['cam','Camera view','Vista de cámara'],['section','Plan + perspective section','Planta + corte perspectivado'],['perspective-section','Perspective plan + perspective section','Planta en perspectiva + corte perspectivado']];
/* El orden de las muestras: primero los de interiores, que son los que más se usan con la casa abierta. */
export const ORDER=['pen-sketch','blue-biro','blue-engraving','full-hatch','pen-ink','grey-section','ink-wash','ink-pastel','nordico','atelier','teatral','teatral-verde','bruma','pizarra','blanco','grises','linea','warmstudy','intense-sun','stone','oak','grain','blueline','pastel','whitecut','sketch','techgrey','bluepeach','oldpaper','kraft','concrete','maquette','amber','terracotta','sage','nordic-teal','teal','plum','oldrose','graphite','plugin','cobalt','signal','leaf','ink'].filter(k=>LOOKS[k]);
for(const k of Object.keys(LOOKS))if(!ORDER.includes(k))ORDER.push(k);
let frame=null,ready=null,src=null,seq=0,epoch=0;const waits=new Map();
globalThis.addEventListener?.('message',e=>{if(e.origin!==location.origin||!frame||e.source!==frame.contentWindow)return;const q=e.data,key=q?.type==='styles-axo-ready'?'ready':q?.type==='styles-axo'?q.id:null;if(key===null)return;const w=waits.get(key);if(!w)return;waits.delete(key);clearTimeout(w.timer);q.error?w.no(Error(q.error)):w.ok(q)});
/** Invalidate the previous frame and every pending callback together. A late
 * cache write or a rejected old promise must never replace/reset the new one. */
function invalidate(){epoch++;frame?.remove();frame=null;ready=null;src=null;for(const w of waits.values()){clearTimeout(w.timer);w.no(Error('superseded'))}waits.clear()}
function waiter(key,ms){return new Promise((ok,no)=>{const timer=setTimeout(()=>{if(waits.delete(key))no(Error('time'))},ms);waits.set(key,{ok,no,timer})})}
export function raise(text,es){if(text===src&&ready)return ready;invalidate();src=text;const request=epoch;
 const promise=(async()=>{const id=Math.random().toString(36).slice(2,12),c=await caches.open('blackline-paso');await c.put('/axo/paso/'+id,new Response(text));
  if(request!==epoch){await c.delete('/axo/paso/'+id);throw Error('superseded')}
  const f=document.createElement('iframe');f.title='Axo';f.tabIndex=-1;f.setAttribute('aria-hidden','true');Object.assign(f.style,{position:'fixed',left:'-12000px',top:'0',width:'1400px',height:'1000px',border:'0',pointerEvents:'none'});
  f.src='/axo/?embed=styles&presentation=3&lang='+(es?'es':'en')+'#plan='+id;frame=f;
  const got=waiter('ready',120000);document.body.append(f);return got})();
 ready=promise;promise.catch(()=>{if(request===epoch&&ready===promise)invalidate()});return promise}
/** Una vista: {kind:'open'|'top'|'cam', look, az, el, lamps, eye}. Devuelve {url, w, h, flat}. */
export async function shot(o){if(!frame)throw Error('raise first');const id=++seq,result=waiter(id,90000);frame.contentWindow.postMessage({type:'styles-axo',id,...o},location.origin);return result}
/** Reuse the actual Axo sheet editor without copying its viewport/layout engine. */
export async function openMultiSheet(text,es,look,dimensions,shadows,withData=false,handoffPreset=true){
 const result=await raise(text,es);if(!result.walls&&!result.sourceLoaded)throw Error('walls');
 if(!frame)throw Error('frame');if(document.getElementById('styles-sheet-dialog'))return;
 const session='sheet-'+Math.random().toString(36).slice(2,12),f=frame,previous=f.getAttribute('style'),overlay=document.createElement('div'),header=document.createElement('div'),label=document.createElement('strong'),close=document.createElement('button');
 overlay.id='styles-sheet-dialog';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label',es?'Láminas con varios viewports':'Multiple viewport sheets');
 Object.assign(overlay.style,{position:'fixed',inset:'0',zIndex:'2147483645',background:'#303236'});
 Object.assign(header.style,{height:'44px',display:'flex',alignItems:'center',justifyContent:'space-between',padding:'0 14px',borderBottom:'1px solid #aaa',boxSizing:'border-box',background:'#fff',color:'#25272b'});
 label.textContent=withData?(es?'Styles · Ficha de datos de la casa':'Styles · House Data Sheet'):(es?'Styles · Láminas de AXO':'Styles · AXO sheets');close.type='button';close.textContent=es?'Volver a Styles':'Back to Styles';header.append(label,close);overlay.append(header);document.body.append(overlay);
 // Do not move the iframe: reparenting it would reload the already-raised model.
 const oldOverflow=document.body.style.overflow,background=[...document.body.children].filter(n=>n!==overlay&&n!==f&&!n.inert);for(const n of background)n.inert=true;document.body.style.overflow='hidden';f.id='styles-sheet-frame';overlay.setAttribute('aria-owns',f.id);
 Object.assign(f.style,{position:'fixed',left:'1vw',top:'48px',width:'98vw',height:'calc(100dvh - 54px)',border:'0',pointerEvents:'auto',zIndex:'2147483646',background:'#fff'});f.removeAttribute('aria-hidden');f.tabIndex=0;
 const end=()=>{if(!overlay.isConnected)return;overlay.remove();if(previous===null)f.removeAttribute('style');else f.setAttribute('style',previous);f.tabIndex=-1;f.setAttribute('aria-hidden','true');document.body.style.overflow=oldOverflow;for(const n of background)n.inert=false;globalThis.removeEventListener('message',closed);document.getElementById(withData?'house-data-sheet':'multi-sheet')?.focus()};
 const closed=e=>{if(e.origin===location.origin&&e.source===f.contentWindow&&e.data?.type==='styles-axo-sheet-closed'&&e.data.session===session)end()};
 globalThis.addEventListener('message',closed);close.onclick=()=>{f.contentWindow.postMessage({type:'styles-axo',op:'close-sheets',session},location.origin);end()};close.focus();
 try{const q=await shot({op:'sheets',look,dimensions,shadows,withData,session,handoffPreset});if(!q.opened)throw Error('sheet');f.focus();return q}catch(e){end();throw e}
}
export const forget=()=>invalidate();
/* ---------- Cámara ---------- */
const KIND={bed:['Bedroom','Dormitorio'],bath:['Bathroom','Baño'],living:['Living and dining','Living comedor'],kitchen:['Kitchen','Cocina'],study:['Study','Estudio'],garage:['Garage','Cochera'],hall:['Hall','Paso'],'':['Room','Ambiente']};
const bigOf=r=>r.spans.reduce((a,s)=>(s.x1-s.x0)*(s.y1-s.y0)>(a.x1-a.x0)*(a.y1-a.y0)?s:a);
/** Lugares donde poner la cámara: cada ambiente con nombre y, al final, afuera frente a la casa. */
export function spots(info,es){const list=(info?.rooms||[]).filter(r=>r.area>2.5&&r.spans?.length).sort((a,b)=>b.area-a.area).map(r=>{const k=KIND[r.k]?r.k:'';return {r,name:es?KIND[k][1]:KIND[k][0]}}),same={};for(const q of list)same[q.name]=(same[q.name]||0)+1;const seen={};for(const q of list)if(same[q.name]>1)q.name+=' '+(seen[q.name]=(seen[q.name]||0)+1);
 return [...list,{out:true,name:es?'Afuera, frente a la casa':'Outside, facing the house'}]}
/** La cámara de Axo: x, y, altura, hacia dónde mira (yaw), inclinación y ángulo de lente. corner 0–3 elige el rincón del ambiente. */
export function eyeOf(spot,info,{corner=0,turn=0,lens=30,az=200}={}){const fov=2*Math.atan(12/lens)*180/Math.PI,R=Math.PI/180;
 if(spot.out){const S=(info.rooms||[]).flatMap(r=>r.spans),b=S.length?[Math.min(...S.map(s=>s.x0)),Math.min(...S.map(s=>s.y0)),Math.max(...S.map(s=>s.x1)),Math.max(...S.map(s=>s.y1))]:info.box,cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2,d=Math.max(b[2]-b[0],b[3]-b[1])*.55+Math.max(4,lens/6),a=az*R,x=cx+Math.sin(a)*d,y=cy-Math.cos(a)*d,z0=Math.min(...(info.rooms||[]).map(r=>r.z),info.box?.[4]??0);
  return {x,y,z:Math.max(0,z0)+1.6,yaw:Math.atan2(cx-x,cy-y)+turn*R,pitch:-.05,fov}}
 const s=bigOf(spot.r),i=.38,P=[[s.x0+i,s.y0+i],[s.x1-i,s.y0+i],[s.x1-i,s.y1-i],[s.x0+i,s.y1-i]][corner%4],cx=(s.x0+s.x1)/2,cy=(s.y0+s.y1)/2;
 return {x:P[0],y:P[1],z:spot.r.z+1.6,yaw:Math.atan2(cx-P[0],cy-P[1])+turn*R,pitch:-.06,fov}}
/* ---------- Cotas de los ambientes ---------- */
/** Cotas interiores de cada ambiente, ancho y largo de su tramo mayor, a ras del piso y del lado que se ve. En la cámara, sólo las del ambiente donde está, contra las paredes de enfrente. Devuelve [{a, b, v}] en metros. */
export function dimsOf(info,{view,az=0,eye=null,spot=null}={}){const R=Math.PI/180,e=.32,out=[];let list=(info?.rooms||[]).filter(r=>r.area>2.5&&r.spans?.length);if(view==='cam'){if(!spot?.r)return [];list=[spot.r]}
 for(const r of list){const s=bigOf(r),w=s.x1-s.x0,d=s.y1-s.y0,z=r.z+.03;if(w<1.2||d<1.2)continue;let xs,ys;
  if(view==='cam'&&eye){ys=Math.abs(eye.y-s.y0)>Math.abs(eye.y-s.y1)?s.y0+e:s.y1-e;xs=Math.abs(eye.x-s.x0)>Math.abs(eye.x-s.x1)?s.x0+e:s.x1-e}
  else{ys=-Math.cos(az*R)<0?s.y0+e:s.y1-e;xs=Math.sin(az*R)>0?s.x1-e:s.x0+e}
  out.push({a:[s.x0,ys,z],b:[s.x1,ys,z],v:w},{a:[xs,s.y0,z],b:[xs,s.y1,z],v:d})}
 return out}
/** Room areas are measurements from the recognized plan, not estimates from the rendered image. */
// Match original plan and raised room by geometric overlap. Preserve the plan
// value (not the slightly shifted 3D inference) when the match is unambiguous.
export function measuredArea(r,sourceRooms,es=false){
 if(!r?.spans?.length)return null;
 const a=r.spans.reduce((n,s)=>n+(s.x1-s.x0)*(s.y1-s.y0),0);
 const matches=(sourceRooms||[]).filter(s=>s.spans?.length&&s.area>0).map(s=>{
  const b=s.spans.reduce((n,t)=>n+(t.x1-t.x0)*(t.y1-t.y0),0),over=r.spans.reduce((n,u)=>n+s.spans.reduce((m,v)=>m+Math.max(0,Math.min(u.x1,v.x1)-Math.max(u.x0,v.x0))*Math.max(0,Math.min(u.y1,v.y1)-Math.max(u.y0,v.y0)),0),0),q=over/Math.max(a,b,1e-9);
  return {s,q}
 }).sort((a,b)=>b.q-a.q);
 if(matches[0]?.q>=.7&&(!matches[1]||matches[0].q-matches[1].q>.15))return {area:matches[0].s.area,name:matches[0].s.name?.[es?'es':'en'],fromPlan:true};
 return {area:r.area,fromPlan:false};
}
export function areasOf(info,{view,spot,es=false,sourceRooms=null}={}){
 const get=(r,name)=>{const m=measuredArea(r,sourceRooms,es);return {name:m?.name||name,area:m?.area??r.area,fromPlan:m?.fromPlan??false}};
 if(view==='cam')return spot?.r&&spot.r.area>0?[get(spot.r,spot.name)]:[];
 const list=(info?.rooms||[]).filter(r=>Number.isFinite(r.area)&&r.area>0&&r.spans?.length),seen={};
 return list.map(r=>{const s=bigOf(r),names=KIND[r.k]||KIND[''],name=names[es?1:0],i=seen[name]=(seen[name]||0)+1;return {...get(r,name+(i>1?' '+i:'')),point:[(s.x0+s.x1)/2,(s.y0+s.y1)/2,(r.z||0)+.04]}});
}
/* ---------- Lámina ---------- */
const F=v=>+v.toFixed(2),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
/** La lámina con la vista: imagen, título, bajada, estudio, vista y estilo. W, H en milímetros. */
export function sheetOf(img,{W,H,look,title,subtitle,studio,es,view,cam,dims=null,areas=null,mark=null,north=null,northBasis='plan-reference',sunAzimuth=null,viewport=false}){const L=LOOKS[look]||LOOKS.plugin,ink=L.line,paper=L.paper,u0=viewport?Math.max(.60,Math.min(W,H)/297):Math.min(W,H)/297,T=v=>v*u0,M=T(viewport?6:14),top=M,bot=T(viewport?12:50),aw=W-2*M,ah=H-top-bot,r=img.w/img.h,w=Math.min(aw,ah*r),h=w/r,x=M+(aw-w)/2,y=top+(ah-h)/2,lw=v=>F(v*Math.max(.75,u0)),
 vn=VIEWS.find(v=>v[0]===view),ln=LOOK_NAMES[look]||[look,look],t=title||(es?vn[2]:vn[1]),tx=(x,y,s,h,m={})=>`<text x="${F(x)}" y="${F(y)}" font-size="${F(h)}"${m.b?` font-weight="${m.b}"`:''}${m.a?` text-anchor="${m.a}"`:''}>${esc(s)}</text>`;
 const out=[`<rect width="${F(W)}" height="${F(H)}" fill="${paper}"/>`,`<image x="${F(x)}" y="${F(y)}" width="${F(w)}" height="${F(h)}" href="${img.url}" preserveAspectRatio="xMidYMid meet"/>`];
 if(dims?.length&&img.pts)out.push(dimSVG(dims,img.pts,{x,y,w,h,ink,paper,T,lw,es}));
 if(areas?.length){
  const format=a=>a.name+' · '+a.area.toFixed(2).replace('.',es?',':'.')+' m²'+(a.fromPlan?'':(es?' (3D)':' (3D)'));
  if(cam)out.push('<g data-room-areas="">'+tx(W-M,H-T(23),format(areas[0]),T(3.6),{a:'end',b:600})+'</g>');
  else{const labels=[],used=[];for(const a of areas){const p=a.pt;if(!p||p.some(v=>!Number.isFinite(v)||v<.04||v>.96))continue;const u=x+p[0]*w,v=y+p[1]*h;if(used.some(q=>Math.hypot(q[0]-u,q[1]-v)<T(16)))continue;used.push([u,v]);labels.push(`<text x="${F(u)}" y="${F(v)}" text-anchor="middle" font-size="${F(T(3.6))}" fill="${ink}" stroke="${paper}" stroke-width="${F(T(.85))}" paint-order="stroke" stroke-linejoin="round">${esc(format(a))}</text>`)}out.push('<g data-room-areas="">'+labels.join('')+'</g>')}
 }
 /* El mueble elegido en la paleta: un aro sobre la vista, sólo en pantalla. */if(mark&&mark.every(v=>v>-.1&&v<1.1)){const c=[x+mark[0]*w,y+mark[1]*h],R=T(7);out.push(`<g data-mark="" fill="none"><circle cx="${F(c[0])}" cy="${F(c[1])}" r="${F(R)}" stroke="${paper}" stroke-width="${lw(2.2)}"/><circle cx="${F(c[0])}" cy="${F(c[1])}" r="${F(R)}" stroke="#e8590c" stroke-width="${lw(1)}" stroke-dasharray="${F(T(2.2))} ${F(T(1.2))}"/></g>`)}
 if(cam)out.push(`<rect x="${F(x)}" y="${F(y)}" width="${F(w)}" height="${F(h)}" fill="none" stroke="${ink}" stroke-width="${lw(.35)}"/>`);
 if(Number.isFinite(north)){
  const at=p=>Array.isArray(p)&&p.length>=2&&p.slice(0,2).every(v=>Number.isFinite(v)&&v>-.5&&v<1.5)?[x+p[0]*w,y+p[1]*h]:null,N=projectedNorthAngle(at(img.northPts?.[0]),at(img.northPts?.[1]),north),mx=W-M-T(8),my=viewport?M+T(7):H-T(35);
  out.push('<g data-styles-north="true" data-north-turn="'+F(north)+'" data-north-basis="'+esc(northBasis)+'" data-north-screen="'+F(N.angle)+'" data-north-angle-basis="'+N.basis+'">'+northSVG(mx,my,T(4.5),N.angle,{ink,paper,pen:lw(.25)})+tx(mx,my+T(10),N.basis==='projected'?(es?'Norte proyectado':'Projected north'):(es?'Norte de planta':'Plan north'),T(2.6),{a:'middle'})+'</g>');
 }

 if(!viewport)out.push(`<path d="M${F(M)} ${F(H-T(48))}H${F(W-M)}" stroke="${ink}" stroke-width="${lw(.5)}"/>`,tx(M,H-T(37),t,T(8),{b:700}),subtitle?tx(M,H-T(29.5),subtitle,T(4.4)):'',
  tx(M,H-T(15),(es?vn[2]:vn[1])+' · '+(es?'Estilo ':'Style ')+(es?ln[1]:ln[0]).toLowerCase()+(Number.isFinite(sunAzimuth)?' · '+(es?'Azimut ':'Azimuth ')+F(sunAzimuth)+'° '+(es?'desde N':'from N'):''),T(3.6),{b:600}),tx(M,H-T(9.5),es?'Sin escala':'Not to scale',T(3)),studio?tx(W-M,H-T(14),studio,T(5),{a:'end',b:700}):'');else out.push(tx(M,H-T(3),(es?'Sin escala':'Not to scale')+(Number.isFinite(sunAzimuth)?' · '+F(sunAzimuth)+'° AZ':''),T(3)));
 return {W,H,fits:true,svg:`<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${F(W)} ${F(H)}" font-family="Helvetica Neue,Helvetica,Arial,sans-serif" fill="${ink}">${out.join('')}</svg>`}}
/** Las cotas encima de la vista: línea, trazo oblicuo en cada punta y la medida a lo largo, con un halo del color del papel. */
function dimSVG(D,P,{x,y,w,h,ink,paper,T,lw,es}){const at=q=>[x+q[0]*w,y+q[1]*h],o=[],valid=p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&v>=0&&v<=1);
 D.forEach((q,i)=>{const A=P[2*i],B=P[2*i+1];if(!valid(A)||!valid(B)||!Number.isFinite(q.v)||q.v<=0)return;const a=at(A),b=at(B),L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<T(9))return;const ux=(b[0]-a[0])/L,uy=(b[1]-a[1])/L,t=T(1.45),k=(p,s)=>`M${F(p[0]-(ux+uy*s)*t)} ${F(p[1]-(uy-ux*s)*t)}L${F(p[0]+(ux+uy*s)*t)} ${F(p[1]+(uy-ux*s)*t)}`;let ang=Math.atan2(uy,ux)*180/Math.PI;if(ang>90)ang-=180;if(ang<-90)ang+=180;const m=[(a[0]+b[0])/2,(a[1]+b[1])/2],n=q.v.toFixed(2),txt=(es?n.replace('.',','):n)+' m',hh=Math.min(T(3.8),L/(txt.length*.65));if(hh<T(2.5))return;
  const d=`M${F(a[0])} ${F(a[1])}L${F(b[0])} ${F(b[1])}${k(a,1)}${k(b,1)}`;
  // Two strokes keep measured endpoints visible against dark cabinetry,
  // pale floors and furniture; the paper halo does not change model geometry.
  o.push(`<path d="${d}" fill="none" stroke="${paper}" stroke-width="${lw(1.1)}" stroke-linecap="round"/>`,`<path d="${d}" fill="none" stroke="${ink}" stroke-width="${lw(.42)}" stroke-linecap="round"/>`,`<text data-dim-metres="${n}" x="${F(m[0])}" y="${F(m[1]-hh*.42)}" font-size="${F(hh)}" font-weight="700" text-anchor="middle" transform="rotate(${F(ang)} ${F(m[0])} ${F(m[1])})" stroke="${paper}" stroke-width="${F(hh*.34)}" stroke-linejoin="round" paint-order="stroke" fill="${ink}">${txt}</text>`)});
 return o.length?`<g data-dims="" data-dimension-unit="m" aria-label="${es?'Cotas en metros':'Dimensions in metres'}">${o.join('')}</g>`:''}


/* ---------- Cambiar muebles ---------- */
/* Para cada mueble de Axo, los modelos de la biblioteca que lo pueden reemplazar (todos de la casa, hechos a la misma orientación). */
export const SWAP={bed:['cama-simple','cama-doble','cama-king','cama-respaldo-tapizado','cama-marinera','cama-cucheta','cuna'],sofa:['sofa-dos','sofa-tres','sofa-chaise','sofa-esquinero'],armchair:['sillon-madera','sillon-orejero','sillon-club','puf'],chair:['silla','silla-tapizada','banqueta-alta','silla-oficina'],
 dining:['mesa-puesta','mesa-seis','mesa-ocho','mesa-redonda','mesa-cuadrada','mesa'],table:['mesa','mesa-redonda','mesa-cuadrada','mesa-puesta','mesa-reunion'],coffee:['mesa-ratona','mesa-ratona-vidrio','mesa-auxiliar','puf'],desk:['escritorio','escritorio-l','tocador'],
 wardrobe:['placard','vestidor','comoda','sinfonier','cristalero','aparador'],shelf:['biblioteca','biblioteca-baja','estanteria-metal','cava-madera','aparador','cristalero'],tv:['mueble-tv','aparador','biblioteca-baja','hogar-lena'],
 kitchen:['cocina-lineal','cocina-compacta','cocina-l','cocina-modulo'],island:['isla-cocina','carro-cocina','mesa'],fridge:['heladera','cava-refrigerada'],washer:['lavarropas','secarropas','pileta-lavadero'],
 basin:['vanitory','vanitory-doble','lavatorio-pie'],wc:['inodoro','inodoro-suspendido','inodoro-accesible'],bidet:['bide'],tub:['banera','banera-empotrada','hidromasaje'],shower:['ducha','ducha-abierta'],
 plant:['planta-interior','ficus','kentia','macetero-grande'],lamp:['lampara-arco','lampara-tripode']};
for(const k in SWAP)SWAP[k]=SWAP[k].map(i=>'casa-'+i);
const THING={bed:['Bed','Cama'],sofa:['Sofa','Sofá'],armchair:['Armchair','Sillón'],chair:['Chair','Silla'],dining:['Dining table','Mesa de comedor'],table:['Table','Mesa'],coffee:['Coffee table','Mesa baja'],desk:['Desk','Escritorio'],wardrobe:['Wardrobe','Placard'],shelf:['Bookcase','Biblioteca'],tv:['TV unit','Mueble de TV'],kitchen:['Kitchen','Cocina'],island:['Kitchen island','Isla'],fridge:['Fridge','Heladera'],washer:['Washing machine','Lavarropas'],basin:['Basin','Lavatorio'],wc:['Toilet','Inodoro'],bidet:['Bidet','Bidé'],tub:['Bathtub','Bañera'],shower:['Shower','Ducha'],plant:['Plant','Planta'],lamp:['Lamp','Lámpara']};
/** Los muebles con un nombre que se entiende: qué es y en qué ambiente está, numerados si se repiten. */
export function thingsNamed(things,info,es){const S=spots(info,es).filter(q=>!q.out),room=t=>S.find(q=>Math.abs((q.r.z||0)-(t.z||0))<1.3&&q.r.spans.some(s=>t.x>=s.x0-.05&&t.x<=s.x1+.05&&t.y>=s.y0-.05&&t.y<=s.y1+.05))?.name||'';
 const L=(things||[]).filter(t=>SWAP[t.o]).map(t=>({...t,name:(THING[t.o]||['',''])[es?1:0],room:room(t)})),n={},seen={};for(const t of L){const k=t.name+'|'+t.room;n[k]=(n[k]||0)+1}for(const t of L){const k=t.name+'|'+t.room;if(n[k]>1)t.name+=' '+(seen[k]=(seen[k]||0)+1)}
 return L.sort((a,b)=>a.room.localeCompare(b.room)||a.name.localeCompare(b.name,undefined,{numeric:true}))}
/** Todo el surtido de bloques 3D de la biblioteca (el mismo de Blocks y de Axo), con sus miniaturas por categoría.
    Los muebles de la casa van primero; después, el resto de las categorías. */
const FIRST=['home','seat','table','bed','kitchen','bath','light','decor','office'];
let cat=null;export const library=()=>cat||=fetch('/axo/blocks3d/index.json?v=7').then(r=>{if(!r.ok)throw Error('net');return r.json()}).then(j=>{const cats=[...j.cats].sort((a,b)=>(FIRST.indexOf(a[0])+1||99)-(FIRST.indexOf(b[0])+1||99));
 return {cats,rows:j.rows,by:new Map(j.items.map(i=>[i.id,i])),sprite:c=>'/axo/blocks3d/'+c+'.webp?v=7'}}).catch(e=>{cat=null;throw e});
/** Los modelos detallados libres (CC0) que también ofrece Blocks: se bajan de a uno al elegirlos. */
export const detailed=()=>import('../axo/fine.mjs').then(F=>F.fine().then(L=>({...L,thumb:F.thumb})));
/** Pedidos a Axo: la lista de muebles, amueblar o cambiar uno. Devuelve {things}. */
export const ask=o=>shot(o);
