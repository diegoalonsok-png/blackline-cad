/* Real, selected native opening grips. One transaction on release; no preview
 * changes are written to the model. All coordinates are in the host wall axis. */
import '../cad-plan-view.js';
import {cleanPiece} from './pieces.mjs';
import {build} from './model.mjs';
import {onPlane} from './pick.mjs';
import {openingLayer,layerOf} from './colors.mjs';
import {bimOf,slides,plainStyle,panels} from './carpinteria.mjs';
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
const swingDoor=o=>o.door&&!slides(o)&&plainStyle(o)!=='folding'&&!/pivot|vaiven/.test(bimOf(o)?.op||'');
export function mirroredDoor(H,what='hinge'){
 if(!H||!swingDoor(H.o)||H.e.typeId)return null;
 const {e,w,o}=H,p={...e.p},back=Math.cos(((e.r||0)-angle(w))*rad)<0;
 if(what==='hinge'){let side=o.hinge==='right'?'left':'right';if(back)side=side==='left'?'right':'left';p.hg=side}
 else if(what==='swing'){let side=o.swing==='out'?'in':'out';if(back)side=side==='in'?'out':'in';p.sg=side}else return null;
 return cleanPiece({...e,p});
}
export function resizedWindow(H,edge,u){
 if(!H||H.o.door||H.e.typeId||!['left','right'].includes(edge)||!Number.isFinite(u))return null;
 const {e,w,o}=H,lo=o.at-o.w/2,hi=o.at+o.w/2,min=e.o==='glassdoor'?.8:.3,max=e.o==='glassdoor'?14:12,jamb=Math.min(.03,(w.len-o.w)/2);
 let a=lo,b=hi,limited=false;
 if(edge==='left'){
  const L=Math.max(-w.len/2+Math.max(.015,jamb),hi-max,...w.openings.filter(q=>q!==o&&q.at+q.w/2<=lo+.025).map(q=>q.at+q.w/2+.025)),U=hi-min;if(L>U)return null;a=Math.min(U,Math.max(L,u));limited=!near(a,u);
 }else{
  const L=lo+min,U=Math.min(w.len/2-Math.max(.015,jamb),lo+max,...w.openings.filter(q=>q!==o&&q.at-q.w/2>=hi-.025).map(q=>q.at-q.w/2-.025));if(L>U)return null;b=Math.max(L,Math.min(U,u));limited=!near(b,u);
 }
 const width=round(b-a),at=(a+b)/2,[x,y]=xy(w,at),next=cleanPiece({...e,x:round(x),y:round(y),p:{...e.p,w:width}});
 if(!next||!near(next.p.w,width))return null;return {next,edge:edge==='left'?a:b,width,centre:xy(w,at),limited};
}
export function validatedGripEdit(spec,model,H,next,centre=null){
 if(!next)return null;
 const extra=spec.extra.slice();extra[H.id-1]=next;
 const m=build({...spec,extra}),Q=rows(m,H.id);if(Q.length!==1)return null;
 const {w,o}=Q[0],old=H.o,target=centre||xy(H.w,old.at),actual=xy(w,o.at);
 if((w.own||w.g)!==(H.w.own||H.w.g)||Math.hypot(actual[0]-target[0],actual[1]-target[1])>.025||!near(o.w,next.p.w)||!near(o.h,old.h)||!near(o.sill,old.sill))return null;
 return m.spec;
}
const NS='http://www.w3.org/2000/svg';
export function mountOpeningGrips(A,ed){
 const {stage,t,num,say}=A,host=document.createElement('div'),svg=document.createElementNS(NS,'svg');host.id='opening-grips';host.hidden=true;svg.setAttribute('aria-hidden','true');host.append(svg);document.body.append(host);let key='',H=null,drag=null,buttons=[];
 const allowed=q=>{const S=A.spec,l=[layerOf(q.w),'openings',openingLayer(q.o),q.e.l];return !l.some(k=>k&&(S.lock?.includes(k)||S.hide?.includes(k)))};
 const refuse=()=>say(t('This change cannot retain the opening in the same wall.','El cambio no puede conservar el vano en el mismo muro.'));
 const linked=()=>say(t('This opening is linked to a type. Unlink the instance before a local grip change.','Este vano está vinculado a un tipo. Desvinculá la instancia antes de modificar un grip local.'));
 function commit(next,centre,limited=false){const q=H;if(!q||!next)return;if(q.e.typeId)return linked();const s=validatedGripEdit(A.spec,A.model,q,next,centre);if(!s)return refuse();A.show(s,{view:false});ed.choose([q.id]);say(limited?t('Opening resized to the wall/adjacent-opening limit.','Vano estirado hasta el límite del muro o la abertura vecina.'):t('Opening updated.','Vano actualizado.'),{undo:true})}
 const point=u=>{const [x,y]=xy(H.w,u);return stage.screen(x,y,H.z)};
 const place=(b,p,dx=0,dy=0)=>{const x=p[0]+dx,y=p[1]+dy,covered=[...document.querySelectorAll('header,#panel,#bar,#views,#talk,#fly,.bim-palette:not([hidden])')].some(e=>{if(e.hidden||!e.getClientRects().length)return false;const r=e.getBoundingClientRect();return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom});b.hidden=!drag&&(covered||x<8||y<8||x>innerWidth-8||y>innerHeight-8);b.style.left=x+'px';b.style.top=y+'px'};
 function preview(){if(!H)return;const {o,w}=H;
  svg.replaceChildren();if(stage.pad)svg.style.clipPath='inset('+stage.pad.map(v=>Math.max(0,v)+'px').join(' ')+')';
  if(o.door&&swingDoor(o)&&globalThis.BlacklinePlanView){
   for(const q of globalThis.BlacklinePlanView.opening({x:w.x,y:w.y,r:angle(w),t:w.th},{kind:'door',offset:o.at,w:o.w,leaves:panels(o)||(o.st==='double'||o.w>1.35?2:1),operation:'hinged',hinge:o.hinge,swing:o.swing})){
    const p=document.createElementNS(NS,'polyline');p.setAttribute('points',q.pts.concat(q.closed?[q.pts[0]]:[]).map(v=>stage.screen(v[0],v[1],H.z).join(',')).join(' '));p.setAttribute('fill','none');p.setAttribute('stroke', '#1689d5');p.setAttribute('stroke-width','1.7');svg.append(p)
   }
   const lo=o.at-o.w/2,hi=o.at+o.w/2;place(buttons[0],point(o.hinge==='right'?hi:lo),0,-12);place(buttons[1],point(o.at),0,22);
  }else if(!o.door){const a=drag?.edge==='left'&&drag.result?drag.result.edge:o.at-o.w/2,b=drag?.edge==='right'&&drag.result?drag.result.edge:o.at+o.w/2;place(buttons[0],point(a));place(buttons[1],point(b));for(let i=0;i<2;i++)buttons[i].title=(i?t('Stretch right jamb','Estirar jamba derecha'):t('Stretch left jamb','Estirar jamba izquierda'))+' · '+num(drag?.result?.width||o.w,2)+' m'}
 }
 function button(label,text){const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',label);b.title=label;b.textContent=text;host.append(b);return b}
 function resizeButtons(){for(const [i,edge] of ['left','right'].entries()){
  const b=button(i?t('Stretch right window jamb','Estirar jamba derecha de ventana'):t('Stretch left window jamb','Estirar jamba izquierda de ventana'),'□');
  b.dataset.grip=edge;
  b.addEventListener('pointerdown',ev=>{if(ev.button!==0||!H)return;ev.stopPropagation();ev.preventDefault();if(H.e.typeId){linked();return}drag={edge,id:H.id,result:null};b.setPointerCapture(ev.pointerId)});
  b.addEventListener('pointermove',ev=>{if(!drag||drag.edge!==edge||!H)return;const p=onPlane(stage,ev.clientX,ev.clientY,H.z);if(!p)return;drag.result=resizedWindow(H,edge,local(H.w,p[0],p[1]));preview()});
  b.addEventListener('pointerup',ev=>{if(!drag||drag.edge!==edge)return;ev.stopPropagation();const q=drag.result;drag=null;if(q&&(!near(q.width,H.o.w)||Math.hypot(q.centre[0]-xy(H.w,H.o.at)[0],q.centre[1]-xy(H.w,H.o.at)[1])>.002))commit(q.next,q.centre,q.limited);else preview()});
  b.addEventListener('pointercancel',()=>{drag=null;preview()});
  b.addEventListener('keydown',ev=>{if(!['ArrowLeft','ArrowRight'].includes(ev.key)||!H)return;ev.preventDefault();ev.stopImmediatePropagation();if(H.e.typeId)return linked();const u=H.o.at+(edge==='left'?-1:1)*H.o.w/2+(ev.key==='ArrowRight'?.05:-.05),q=resizedWindow(H,edge,u);if(q)commit(q.next,q.centre,q.limited)});
  buttons.push(b)
 }}
 function doorButtons(){for(const [what,txt,label] of [['hinge','↔',t('Mirror door hinge','Espejar bisagra de puerta')],['swing','↕',t('Reverse door swing','Invertir apertura de puerta')]]){const b=button(label,txt);b.dataset.grip=what;b.onclick=()=>{if(H?.e.typeId)return linked();commit(mirroredDoor(H,what))};buttons.push(b)}}
 function clear(){for(const b of buttons)b.remove();buttons=[];svg.replaceChildren();host.hidden=true;H=null;drag=null;key=''}
 return {draw(){if(document.querySelector('#gallery:not([hidden]),dialog[open]')||stage.el<88.5||stage.eye||stage.persp||ed.tool||ed.sel.length!==1||stage.u.lift.value>.01){if(key)clear();return}
  const q=selectedHostedOpening(A.model,ed.sel[0]);if(!q||!allowed(q)||q.o.door&&!swingDoor(q.o)||stage.u.cut.value+0.03<q.z){if(key)clear();return}
  H=q;const k=q.id+':'+q.e.o;if(k!==key){for(const b of buttons)b.remove();buttons=[];drag=null;key=k;if(q.o.door)doorButtons();else resizeButtons()}
  host.hidden=false;preview();
 }}
}
