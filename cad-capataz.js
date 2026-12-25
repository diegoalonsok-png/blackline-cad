/* CAD2D3D · el capataz en el dibujo 2D (25 dic 2026). Revisa la planta abierta, la que se insertó de la biblioteca o la que está seleccionada:
   puertas, pasos, baños, muebles, capas y cotas. Trabaja sobre los objetos del dibujo, que siguen siendo editables, y Ctrl+Z lo deshace todo junto.
   Comandos: CAPATAZ, REVISOR, REVISARPLANTA, FOREMAN, CHECKPLAN. */
(function(global){
'use strict';
const es=()=>{try{return global.BlacklineUILanguage?.getLanguage?.()==='es'}catch(e){return false}},t=(a,b)=>es()?b:a,TAU=Math.PI*2;
const HAT='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.500 18.500h19M4.500 18.500v-2.700a7.500 7.500 0 0 1 15 0v2.700M10 12V6.200c0-.7.500-1.200 1.200-1.200h1.600c.7 0 1.200.500 1.200 1.200V12"/></svg>';
const KIND={blockRef:'insert',text:'text',mtext:'text',hatch:'hatch',dimension:'dimension',leader:'text'};
/** Puntos que ocupa un objeto del dibujo. */
function reach(C,e){if(e.type==='line')return [e.a,e.b];if((e.type==='polyline'||e.type==='hatch')&&Array.isArray(e.pts))return e.pts;if(e.type==='arc'){const s=((e.a1-e.a0)%TAU+TAU)%TAU||TAU,n=Math.max(4,Math.ceil(s/.26));return Array.from({length:n+1},(_,i)=>{const a=e.a0+s*i/n;return {x:e.c.x+e.r*Math.cos(a),y:e.c.y+e.r*Math.sin(a)}})}
 const b=C.boundsEntity(e);return b&&[b.minX,b.minY,b.maxX,b.maxY].every(Number.isFinite)?[{x:b.minX,y:b.minY},{x:b.maxX,y:b.minY},{x:b.maxX,y:b.maxY},{x:b.minX,y:b.maxY}]:[]}
/* Giro y traslado de un objeto sin cambiar lo que es. */
function turned(C,e,map,a){const c=C.transformEntity(e,map),g=a*180/Math.PI;if(e.type==='arc'){c.a0=e.a0+a;c.a1=e.a1+a}if(e.type==='ellipse')c.rotation=(e.rotation||0)+a;if(e.type==='blockRef'||e.type==='text'||e.type==='mtext')c.rotation=(((+e.rotation||0)+g)%360+360)%360;
 if(e.type==='rect'&&Math.abs(Math.sin(2*a))>1e-9){const p=[[e.a.x,e.a.y],[e.b.x,e.a.y],[e.b.x,e.b.y],[e.a.x,e.b.y]].map(([x,y])=>map({x,y}));c.type='polyline';c.closed=true;c.pts=p;delete c.a;delete c.b}return c}
let busy=false;
/** Lee la planta del dibujo: muros, ambientes, puertas y muebles, con el pase de ida y vuelta a las coordenadas del plano. */
async function read(C,quiet){const S=C.state,seen=S.entities.filter(e=>{const l=C.layerFor(e);return l?.visible!==false&&!l?.frozen&&!e.cadUserHidden&&!e.cadHidden}),pick=seen.filter(e=>S.selected.includes(e.id)),list=pick.length>5?pick:seen;if(!list.length)return {why:t('Draw or insert a plan first','Dibujá o insertá una planta primero')};
 const O=await import('/axo/obra.mjs?v=1'),L=O.level2D(global.CAD2DDxfParser.parse(C.dxf.build(list,'plano',S.layers),{explodeInserts:true,tagBlocks:true}));if(!L)return {why:t('I do not see the walls of a house here. Select the plan, or put its walls on their own layer.','No veo los muros de una casa acá. Seleccioná la planta, o poné sus muros en una capa propia.')};
 const {k,c}=L.at,P=q=>[(q.x-c[0])*k,(q.y-c[1])*k],B=q=>({x:q[0]/k+c[0],y:q[1]/k+c[1]}),open=e=>{const l=C.layerFor(e);return !l?.locked&&!e.xref};
 const view=list.filter(open).map(e=>({id:e.id,type:KIND[e.type]||e.type,layer:C.layerFor(e)?.name||'0',name:e.type==='blockRef'?String(e.blockName||''):'',pts:reach(C,e).map(P)}));
 return {O,L,k,P,B,list,view,open}}
const lacking=G=>{const {O,L,P,list,view}=G,have=list.filter(e=>e.type==='dimension'&&e.a&&e.b).map(e=>[P(e.a),P(e.b),e.mode==='vertical'?1:e.mode==='horizontal'?0:undefined]);return O.missing(L,have,view.filter(e=>e.type==='text'&&e.pts.length>1).map(e=>[Math.min(...e.pts.map(p=>p[0])),Math.min(...e.pts.map(p=>p[1])),Math.max(...e.pts.map(p=>p[0])),Math.max(...e.pts.map(p=>p[1]))]))};
/** Lleva al dibujo lo que se decidió: r = {level:{moves,doors}, layers, dims}. Devuelve qué hizo, en palabras. */
function commit(C,G,r){const S=C.state,{O,L,P,B,view}=G,order=O.tidy(L,view),lack=r.dims?lacking(G):[],now=new Map(S.entities.map(e=>[e.id,e])),next=new Map(),lost=[],all=r.level?O.steps(L,r.level):[];
 for(const s of all){const hit=s.pick(view).filter(v=>now.has(v.id));if(!hit.length){lost.push(s.what);continue}
  const map=q=>{const p=O.by(s.M,P(q)),z=B(p);return C.P(z.x,z.y)},mirror=s.line&&C.reflection(B(s.line[0]),B(s.line[1]));for(const v of hit){const e=next.get(v.id)||now.get(v.id);next.set(v.id,mirror?mirror(e):turned(C,e,map,s.turn));v.pts=v.pts.map(p=>O.by(s.M,p))}}
 if(!next.size&&!(r.layers&&order.length)&&!lack.length)return {done:'',lost:lost.length};
 C.saveHistory();const layer=role=>{const [name,color,width]=O.LAYERS[role],n=O.layerFor(S.layers.map(l=>l.name),role);let l=S.layers.find(l=>l.name===n);if(!l){l={id:'capataz-'+role+'-'+S.nextId++,name,color,visible:true,locked:false,width,linetype:'CONTINUOUS'};S.layers.push(l)}return l.id};
 if(r.layers)for(const q of order){const e=next.get(q.id)||C.clone(now.get(q.id));e.layer=layer(q.role);next.set(q.id,e)}
 S.entities=S.entities.map(e=>next.get(e.id)||e);let made=0;
 if(lack.length){const st=S.dimStyles?.[S.activeDimStyle]||{},id=layer('dim');for(const d of lack){const a=B(d.a),b=B(d.b),p=B(d.p);S.entities.push({id:S.nextId++,type:'dimension',a:C.P(a.x,a.y),b:C.P(b.x,b.y),p:C.P(p.x,p.y),mode:d.v?'vertical':'horizontal',layer:id,style:C.clone(st),dimStyleName:S.activeDimStyle||'',width:0});made++}}
 C.updateAll();const n=all.length-lost.length;return {lost:lost.length,done:[n?n+t(n===1?' correction':' corrections',n===1?' corrección':' correcciones'):'',r.layers&&order.length?order.length+t(' objects in their layer',' objetos en su capa'):'',made?made+t(' dimensions',' cotas'):''].filter(Boolean).join(' · ')}}
async function run(){const C=global.CAD2D_CORE,S=C?.state;if(!S||busy)return false;if(S.tool!=='select'||S.stage?.length){C.toast(t('Finish the current command first','Terminá el comando actual primero'));return false}
 if(!S.entities.length){C.toast(t('Draw or insert a plan first','Dibujá o insertá una planta primero'));return false}
 busy=true;C.toast(t('The foreman is reading the plan…','El capataz está leyendo la planta…'));await new Promise(r=>setTimeout(r,30));
 try{const [G,U]=await Promise.all([read(C),import('/axo/obra-ui.mjs?v=2')]);if(G.why){C.toast(G.why);return false}
  const r=await U.open({levels:[{L:G.L}],es:es(),layers:G.O.tidy(G.L,G.view).length,dims:lacking(G).length,order:global.BlacklineOrders?()=>global.BlacklineOrders.open():null});if(!r)return false;
  const d=commit(C,G,{level:r.levels[0],layers:r.layers,dims:r.dims});if(!d.done){C.toast(t('That could not be changed in the drawing: check that its layer is not locked.','No se pudo cambiar en el dibujo: revisá que su capa no esté bloqueada.'));return false}
  C.toast(t('Foreman: ','Capataz: ')+d.done+(d.lost?t('. '+d.lost+' could not be changed: the drawing has no separate object for it','. '+d.lost+' no se pudo cambiar: el dibujo no lo tiene como objeto aparte'):'')+' · Ctrl+Z');C.log?.('CAPATAZ · '+d.done);return true
 }catch(e){console.warn('CAPATAZ',e);C.toast(t('The foreman could not read this drawing','El capataz no pudo leer este dibujo'));return false}finally{busy=false}}
const X=global.CAD2D_EXTENSIONS=global.CAD2D_EXTENSIONS||{commands:{},context:[],overlays:[],ribbon:{}};X.commands=X.commands||{};for(const k of ['CAPATAZ','REVISOR','REVISARPLANTA','FOREMAN','CHECKPLAN'])X.commands[k]=()=>{run()};
/** El botón con el casco, para la barra de ArqAssist. */
function button(){const b=document.createElement('button');b.type='button';b.dataset.arqForeman='';b.title='Capataz: revisar y corregir la planta / Foreman: check and correct the plan';b.setAttribute('aria-label',b.title);b.innerHTML=HAT;b.onclick=()=>{run()};return b}
global.BlacklineForeman=Object.freeze({run,button,HAT,read,commit,turned,reach});
})(window);
