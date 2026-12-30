/* Real, selected native opening grips. One transaction on release; no preview
 * changes are written to the model. All coordinates are in the host wall axis. */
import '../cad-plan-view.js';
import {cleanPiece,PIECES} from './pieces.mjs';
import {build} from './model.mjs';
import {onPlane,pick} from './pick.mjs';
import {openingLayer,layerOf} from './colors.mjs';
import {panels,operationOf} from './carpinteria.mjs';
const round=v=>+v.toFixed(4),rad=Math.PI/180,near=(a,b,t=.002)=>Math.abs(a-b)<=t;
const angle=w=>(w.rot||0)+(w.along==='y'?90:0);
const axis=w=>{const a=angle(w)*rad;return [Math.cos(a),Math.sin(a)]};
const xy=(w,u,v=0)=>{const [c,s]=axis(w);return [w.x+c*u-s*v,w.y+s*u+c*v]};
const local=(w,x,y)=>{const [c,s]=axis(w);return (x-w.x)*c+(y-w.y)*s};
const rows=(model,id)=>model.parts.flatMap(w=>w.t==='wall'?(w.openings||[]).filter(o=>o.own===id&&!o.void).map(o=>({w,o})):[]);
export function selectedHostedOpening(model,id){
 const e=model.spec.extra?.[id-1],H=rows(model,id);if(!e||H.length!==1||e.rep||!['door','window','glassdoor'].includes(e.o))return null;
 const {w,o}=H[0];return {e,w,o,id,z:w.z+o.sill+Math.min(.02,o.h*.2)};
}
export const openingInteractive=(spec,H)=>{if(!H)return false;const l=[layerOf(H.w),'openings',openingLayer(H.o),H.e.l];return !l.some(k=>k&&(spec.lock?.includes(k)||spec.hide?.includes(k)))};
export const isTopOpeningView=stage=>stage.el>=88.5&&!stage.eye&&!stage.persp&&stage.u.lift.value<=.01;
/* The true top ray often strikes material above the opening. The host must
   itself be the visible hit; never pick an opening through a roof, slab,
   furniture, another wall, or an ambiguous/repeated native instance. */
export function topHostedHit(model,stage,hit){
 if(!hit||!isTopOpeningView(stage)||selectedHostedOpening(model,hit.own))return hit;
 const candidates=[];
 for(const w of model.parts){if(w.t!=='wall'||(hit.own?hit.own!==w.own:!w.g||hit.g!==w.g))continue;
  const [x,y,z]=hit.p,[c,q]=axis(w),u=local(w,x,y),v=-(x-w.x)*q+(y-w.y)*c;
  if(Math.abs(v)>w.th/2+.025||z<w.z-.025||z>w.z+w.h+.025)continue;
  for(const o of w.openings||[]){if(!o.own||o.void||Math.abs(u-o.at)>o.w/2+.015)continue;const H=selectedHostedOpening(model,o.own);
   if(!H||H.w!==w||stage.u.cut.value+.03<H.z||!openingInteractive(model.spec,H))continue;
   candidates.push(H);}
 }
 return candidates.length===1?{...hit,own:candidates[0].id,hostCap:true}:hit;
}
const swingDoor=o=>o.door&&['hinged','double'].includes(operationOf(o));
export function mirroredDoor(H,what='hinge'){
 if(!H||!swingDoor(H.o)||H.e.typeId)return null;
 const {e,w,o}=H,p={...e.p},back=Math.cos(((e.r||0)-angle(w))*rad)<0;
 if(what==='hinge'){let side=o.hinge==='right'?'left':'right';if(back)side=side==='left'?'right':'left';p.hg=side}
 else if(what==='swing'){let side=o.swing==='out'?'in':'out';if(back)side=side==='in'?'out':'in';p.sg=side}else return null;
 return cleanPiece({...e,p});
}
export function resizedOpening(H,edge,u){
 if(!H||H.e.typeId||!['left','right'].includes(edge)||!Number.isFinite(u))return null;
 const {e,w,o}=H,lo=o.at-o.w/2,hi=o.at+o.w/2,range=PIECES[e.o]?.params.find(q=>q.key==='w');if(!range)return null;const min=range.min,max=range.max,jamb=Math.min(.03,(w.len-o.w)/2);
 let a=lo,b=hi,limited=false;
 if(edge==='left'){
  const L=Math.max(-w.len/2+Math.max(.015,jamb),hi-max,...w.openings.filter(q=>q!==o&&q.at+q.w/2<=lo+.025).map(q=>q.at+q.w/2+.025)),U=hi-min;if(L>U)return null;a=Math.min(U,Math.max(L,u));limited=!near(a,u);
 }else{
  const L=lo+min,U=Math.min(w.len/2-Math.max(.015,jamb),lo+max,...w.openings.filter(q=>q!==o&&q.at-q.w/2>=hi-.025).map(q=>q.at-q.w/2-.025));if(L>U)return null;b=Math.max(L,Math.min(U,u));limited=!near(b,u);
 }
 const width=round(b-a),at=(a+b)/2,[x,y]=xy(w,at),next=cleanPiece({...e,x:round(x),y:round(y),p:{...e.p,w:width}});
 if(!next||!near(next.p.w,width))return null;return {next,edge:edge==='left'?a:b,width,centre:xy(w,at),limited};
}
// Kept for existing callers/tests; the native general grip also resizes doors.
export function resizedWindow(H,edge,u){return H&&!H.o.door?resizedOpening(H,edge,u):null}
export function movedOpening(H,u){
 if(!H||!Number.isFinite(u))return null;
 const {w,o,e}=H,half=o.w/2,lo=o.at-half,hi=o.at+half,jamb=Math.max(.015,Math.min(.03,(w.len-o.w)/2));
 const L=Math.max(-w.len/2+half+jamb,...w.openings.filter(q=>q!==o&&q.at+q.w/2<=lo+.025).map(q=>q.at+q.w/2+half+.025));
 const U=Math.min(w.len/2-half-jamb,...w.openings.filter(q=>q!==o&&q.at-q.w/2>=hi-.025).map(q=>q.at-q.w/2-half-.025));
 if(L>U)return null;const at=Math.min(U,Math.max(L,u)),[x,y]=xy(w,at),next=cleanPiece({...e,x:round(x),y:round(y)});
 return next?{next,centre:xy(w,at),at,width:o.w,limited:!near(at,u)}:null;
}
export function openingLocal(H,x,y){return local(H.w,x,y)}
export function validatedGripEdit(spec,model,H,next,centre=null){
 if(!next||!H||!openingInteractive(spec,H))return null;
 const extra=spec.extra.slice();extra[H.id-1]=next;
 const m=build({...spec,extra}),Q=rows(m,H.id);if(Q.length!==1)return null;
 const {w,o}=Q[0],old=H.o,target=centre||xy(H.w,old.at),actual=xy(w,o.at);
 if((w.own||w.g)!==(H.w.own||H.w.g)||!near(w.x,H.w.x)||!near(w.y,H.w.y)||!near(w.len,H.w.len)||Math.abs(Math.sin((angle(w)-angle(H.w))*rad))>.001||Math.hypot(actual[0]-target[0],actual[1]-target[1])>.025||!near(o.w,next.p.w)||!near(o.h,old.h)||!near(o.sill,old.sill))return null;
 const same=(a,b)=>a.own===b.own&&!!a.void===!!b.void&&near(a.at,b.at)&&near(a.w,b.w)&&near(a.h,b.h)&&near(a.sill,b.sill);
 const neighbors=H.w.openings.filter(v=>v!==H.o),after=w.openings.filter(v=>v!==o);if(neighbors.length!==after.length||neighbors.some(v=>!after.some(q=>same(v,q))))return null;
 return m.spec;
}
const NS='http://www.w3.org/2000/svg';
export function mountOpeningGrips(A,ed){
 const {stage,t,num,say}=A,host=document.createElement('div'),svg=document.createElementNS(NS,'svg');host.id='opening-grips';host.hidden=true;svg.setAttribute('aria-hidden','true');host.append(svg);document.body.append(host);let key='',H=null,drag=null,buttons={};
 const refuse=()=>say(t('This change cannot retain the opening in the same wall.','El cambio no puede conservar el vano en el mismo muro.'));
 const linked=()=>say(t('This opening is linked to a type. Unlink the instance before a local dimension or swing grip change.','Este vano está vinculado a un tipo. Desvinculá la instancia antes de modificar un grip local de medida o apertura.'));
 // Invalidate detached controls before RAF; retained pointer/keyboard events must match the live native owner.
 const current=()=>{if(document.querySelector('#gallery:not([hidden]),dialog[open]')||!isTopOpeningView(stage)||ed.tool||ed.sel.length!==1)return null;const q=selectedHostedOpening(A.model,ed.sel[0]);return q&&openingInteractive(A.spec,q)&&stage.u.cut.value+.03>=q.z?q:null};
 const sameOwner=q=>!!(H&&q&&H.id===q.id&&H.e===q.e&&H.w===q.w&&H.o===q.o);
 function syncSelection(){if(H&&!sameOwner(current()))clear()}
 const active=(k,b)=>buttons[k]===b&&!host.hidden&&!b.hidden&&sameOwner(current());
 function commit(next,centre,limited=false,kind='resize'){const q=H;if(!q||!next||!sameOwner(current()))return;if(q.e.typeId&&kind!=='move')return linked();const s=validatedGripEdit(A.spec,A.model,q,next,centre);if(!s)return refuse();A.show(s,{view:false});ed.choose([q.id]);say(limited?t('Opening limited by its wall or adjacent opening.','Vano limitado por el muro o la abertura vecina.'):t('Opening updated.','Vano actualizado.'),{undo:true})}
 const point=u=>{const [x,y]=xy(H.w,u);return stage.screen(x,y,H.z)};
 const place=(b,p,dx=0,dy=0)=>{if(!b)return;const x=p[0]+dx,y=p[1]+dy,covered=[...document.querySelectorAll('header,#panel,#bar,#views,#talk,#fly,.bim-palette:not([hidden])')].some(e=>{if(e.hidden||!e.getClientRects().length)return false;const r=e.getBoundingClientRect();return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom});b.hidden=!drag&&(covered||x<8||y<8||x>innerWidth-8||y>innerHeight-8);b.style.left=x+'px';b.style.top=y+'px'};
 function line(a,b,cls=''){const p=document.createElementNS(NS,'line');p.setAttribute('x1',a[0]);p.setAttribute('y1',a[1]);p.setAttribute('x2',b[0]);p.setAttribute('y2',b[1]);p.setAttribute('stroke','#1689d5');p.setAttribute('stroke-width','1.7');if(cls)p.dataset.gripTrace=cls;svg.append(p);}
 function preview(){if(!H)return;const {o,w}=H,dr=drag?.result,at=drag?.kind==='move'&&dr?dr.at:o.at;
  svg.replaceChildren();if(stage.pad)svg.style.clipPath='inset('+stage.pad.map(v=>Math.max(0,v)+'px').join(' ')+')';
  const lo=drag?.edge==='left'&&dr?dr.edge:at-o.w/2,hi=drag?.edge==='right'&&dr?dr.edge:at+o.w/2,pa=point(lo),pb=point(hi),pc=point((lo+hi)/2),span=Math.hypot(pb[0]-pa[0],pb[1]-pa[1])||1,along=[(pb[0]-pa[0])/span,(pb[1]-pa[1])/span],normal=[-along[1],along[0]],spread=Math.max(0,(25-span)/2);
  const off=(n,a=0)=>[normal[0]*n+along[0]*a,normal[1]*n+along[1]*a],set=(k,p,n=0,a=0)=>place(buttons[k],p,...off(n,a));
  line(pa,pb,'span');line(pc,[pc[0]+normal[0]*24,pc[1]+normal[1]*24],'move-guide');
  if(globalThis.BlacklinePlanView&&!drag){
   const operation=operationOf(o);
   for(const q of globalThis.BlacklinePlanView.opening({x:w.x,y:w.y,r:angle(w),t:w.th},{kind:o.door?'door':'window',offset:o.at,w:o.w,leaves:panels(o)||(o.st==='double'||o.door&&o.w>1.35?2:1),operation,hinge:o.hinge,swing:o.swing})){
    const p=document.createElementNS(NS,'polyline');p.setAttribute('points',q.pts.concat(q.closed?[q.pts[0]]:[]).map(v=>stage.screen(v[0],v[1],H.z).join(',')).join(' '));p.setAttribute('fill','none');p.setAttribute('stroke','#1689d5');p.setAttribute('stroke-width','1.3');if(q.dash)p.setAttribute('stroke-dasharray','4 3');svg.append(p);
   }
  }
  set('left',pa,0,-spread);set('right',pb,0,spread);set('move',pc,24);
  if(swingDoor(o)){const right=o.hinge==='right';set('hinge',right?pb:pa,-25,right?spread:-spread);set('swing',right?pa:pb,-25,right?-spread:spread)}
  for(const k of ['left','right'])if(buttons[k])buttons[k].title=(k==='left'?t('Stretch left jamb','Estirar jamba izquierda'):t('Stretch right jamb','Estirar jamba derecha'))+' · '+num(dr?.width||o.w,2)+' m';
  if(drag&&dr){const p=document.createElementNS(NS,'text');p.setAttribute('x',pc[0]+normal[0]*40);p.setAttribute('y',pc[1]+normal[1]*40);p.setAttribute('font-size','13');p.setAttribute('text-anchor','middle');p.setAttribute('fill','#075d98');p.setAttribute('stroke','#fff');p.setAttribute('stroke-width','3');p.setAttribute('paint-order','stroke');p.textContent=drag.kind==='move'?num(dr.at,2)+' m':num(dr.width,2)+' m';svg.append(p);}
 }
 function button(key,label,text){const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',label);b.title=label;b.textContent=text;b.dataset.grip=key;host.append(b);buttons[key]=b;return b}
 function dragButton(key){const move=key==='move',label=move?t('Drag to move opening along its wall','Arrastrá para mover abertura por su muro'):key==='left'?t('Stretch left opening jamb','Estirar jamba izquierda de abertura'):t('Stretch right opening jamb','Estirar jamba derecha de abertura'),b=button(key,label,move?'✥':'□');
  b.addEventListener('pointerdown',ev=>{if(ev.button!==0||!active(key,b))return;ev.stopPropagation();ev.preventDefault();if(H.e.typeId&&!move){linked();return}const p=onPlane(stage,ev.clientX,ev.clientY,H.z);if(!p)return;drag={kind:move?'move':'resize',edge:key,id:H.id,result:null,start:local(H.w,p[0],p[1]),anchor:move?H.o.at:H.o.at+(key==='left'?-1:1)*H.o.w/2};b.setPointerCapture(ev.pointerId)});
  b.addEventListener('pointermove',ev=>{if(!drag||drag.edge!==key||!active(key,b))return;const p=onPlane(stage,ev.clientX,ev.clientY,H.z);if(!p)return;const u=drag.anchor+local(H.w,p[0],p[1])-drag.start;drag.result=move?movedOpening(H,u):resizedOpening(H,key,u);preview()});
  b.addEventListener('pointerup',ev=>{if(!drag||drag.edge!==key||!active(key,b))return;ev.stopPropagation();const q=drag.result;drag=null;if(q&&(!near(q.width,H.o.w)||Math.hypot(q.centre[0]-xy(H.w,H.o.at)[0],q.centre[1]-xy(H.w,H.o.at)[1])>.002))commit(q.next,q.centre,q.limited,move?'move':'resize');else preview()});
  b.addEventListener('pointercancel',()=>{if(buttons[key]!==b)return;drag=null;preview()});
  b.addEventListener('keydown',ev=>{if(!['ArrowLeft','ArrowRight'].includes(ev.key)||!active(key,b))return;ev.preventDefault();ev.stopImmediatePropagation();if(H.e.typeId&&!move)return linked();const u=H.o.at+(move?0:(key==='left'?-1:1)*H.o.w/2)+(ev.key==='ArrowRight'?.05:-.05),q=move?movedOpening(H,u):resizedOpening(H,key,u);if(q)commit(q.next,q.centre,q.limited,move?'move':'resize')});
 }
 function doorButtons(){for(const [what,txt,label] of [['hinge','↔',t('Mirror door hinge','Espejar bisagra de puerta')],['swing','↕',t('Reverse door swing','Invertir apertura de puerta')]]){const b=button(what,label,txt);b.onclick=()=>{if(!active(what,b)||!swingDoor(H.o))return;if(H?.e.typeId)return linked();commit(mirroredDoor(H,what),null,false,what)}}}
 function clear(){for(const b of Object.values(buttons))b.remove();buttons={};svg.replaceChildren();host.hidden=true;delete host.dataset.openingOwner;H=null;drag=null;key=''}
 return {syncSelection,draw(){const q=current();if(!q){if(key)clear();return}
  if(H&&!sameOwner(q))clear();
  if(!drag){const [x,y]=xy(q.w,q.o.at),p=stage.screen(x,y,q.z),h=topHostedHit(A.model,stage,pick(stage,p[0],p[1]));if(h?.own!==q.id&&h&&(h.p?.[2]??Infinity)>=q.z-.03){if(key)clear();return}}
  H=q;const k=q.id+':'+q.e.o+':'+swingDoor(q.o);if(k!==key){for(const b of Object.values(buttons))b.remove();buttons={};drag=null;key=k;for(const grip of ['left','right','move'])dragButton(grip);if(swingDoor(q.o))doorButtons()}
  host.dataset.openingOwner=String(q.id);host.hidden=false;preview();
 }}
}
