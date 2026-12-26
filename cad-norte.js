/* CAD2D3D · norte y entrada en la planta (26 dic 2026). Un botón que pone o saca la marca de norte y el triángulo de la puerta de entrada.
   Son bloques comunes: se mueven, se giran y salen en el DXF, el DWG y el PDF. Viene prendido: el capataz los pone al ordenar una planta. Comandos: NORTE, NORTH, ENTRADA. */
(function(global){
'use strict';
const es=()=>{try{return global.BlacklineUILanguage?.getLanguage?.()==='es'}catch(e){return false}},t=(a,b)=>es()?b:a,KEY='blackline-north';
const NORTH='Norte',ENTRY='Entrada',ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="14.500" r="7"/><path d="M12 3l3.200 13.500L12 14.600l-3.200 1.900zM12 3v11.600"/></svg>';
const isOn=()=>{try{return localStorage.getItem(KEY)!=='off'}catch(e){return true}},set=v=>{try{localStorage.setItem(KEY,v?'on':'off')}catch(e){}};
const mine=e=>e.type==='blockRef'&&(e.blockName===NORTH||e.blockName===ENTRY);
/** Los dos bloques, de un metro de alto: se insertan a la escala que pide la planta. */
function define(C){const S=C.state,zero=(S.layers.find(l=>l.name==='0')||S.layers[0]).id,L=(a,b)=>({type:'line',a:C.P(...a),b:C.P(...b),layer:zero,width:0}),F=l=>({type:'hatch',pts:l.map(p=>C.P(...p)),layer:zero,width:0,hatchStyle:'solid'});
 if(!Object.hasOwn(S.blocks,NORTH))S.blocks[NORTH]={name:NORTH,entities:[{type:'circle',c:C.P(0,0),r:.36,layer:zero,width:0},F([[0,.48],[-.165,-.28],[0,-.145]]),L([0,.48],[.165,-.28]),L([.165,-.28],[0,-.145]),L([0,-.145],[0,.48]),L([-.075,.56],[-.075,.76]),L([-.075,.76],[.075,.56]),L([.075,.56],[.075,.76])]};
 if(!Object.hasOwn(S.blocks,ENTRY))S.blocks[ENTRY]={name:ENTRY,entities:[F([[0,0],[-.62,-1],[.62,-1]]),L([0,0],[-.62,-1]),L([-.62,-1],[.62,-1]),L([.62,-1],[0,0])]}}
function layer(C){const S=C.state,i=S.layers.find(l=>/s[ií]mbolo|symbol|a-anno/i.test(l.name));if(i)return i.id;const l={id:'norte-'+S.nextId++,name:'SIMBOLOS',color:'#ffffff',visible:true,locked:false,width:.18,linetype:'CONTINUOUS'};S.layers.push(l);return l.id}
/** Pone lo que falte. G: la planta ya leída por el capataz. Devuelve cuántas marcas agregó. */
async function add(C,G){const S=C.state,have=n=>S.entities.some(e=>e.type==='blockRef'&&e.blockName===n);if(have(NORTH)&&have(ENTRY))return 0;const {entryOf}=await import('/axo/norte.mjs'),{L,B,k}=G,W=L.walls.filter(w=>!w.glass);if(!W.length)return 0;
 const X=[],Y=[];for(const w of W){const a=w.r*Math.PI/180;for(const s of [-1,1]){X.push(w.x+Math.cos(a)*w.w/2*s);Y.push(w.y+Math.sin(a)*w.w/2*s)}}const x0=Math.min(...X),x1=Math.max(...X),y1=Math.max(...Y),y0=Math.min(...Y),big=Math.max(.7,Math.min(1.8,Math.max(x1-x0,y1-y0)*.1)),id=layer(C);define(C);let n=0;const put=(name,q,s,r)=>{const p=B(q);S.entities.push({id:S.nextId++,type:'blockRef',blockName:name,p:C.P(p.x,p.y),scale:s/k,rotation:r,layer:id});n++};
 // El norte va arriba a la izquierda, afuera de las cotas que ya tenga el dibujo.
 if(!have(NORTH)){let left=x0,top=y1;for(const v of G.view)if(v.type==='dimension')for(const p of v.pts){if(p[0]>x0-4&&p[1]>y0-1&&p[1]<y1+1)left=Math.min(left,p[0]);if(p[1]<y1+4&&p[0]>x0-1&&p[0]<x1+1)top=Math.max(top,p[1])}put(NORTH,[left-big*.9,top+big*.3],big,0)}
 if(!have(ENTRY)){const ops=W.flatMap(w=>{const a=w.r*Math.PI/180;return (w.op||[]).filter(o=>o.kind==='door').map(o=>({door:1,x:w.x+Math.cos(a)*o.offset,y:w.y+Math.sin(a)*o.offset,r:w.r,t:w.t,w:o.w}))}),e=entryOf(ops,(x,y)=>L.rooms.at?.(x,y)||null);if(e)put(ENTRY,[e.x+e.n[0]*.18,e.y+e.n[1]*.18],Math.max(.32,big*.36),Math.atan2(-e.n[1],-e.n[0])*180/Math.PI-90)}
 return n}
async function toggle(){const C=global.CAD2D_CORE,S=C?.state;if(!S)return false;const old=S.entities.filter(mine);if(old.length){C.saveHistory();S.entities=S.entities.filter(e=>!mine(e));set(false);C.updateAll();C.toast(t('North and entrance off · Ctrl+Z','Norte y entrada apagados · Ctrl+Z'));return true}
 set(true);if(!S.entities.length){C.toast(t('Draw or insert a plan first','Dibujá o insertá una planta primero'));return false}const G=await global.BlacklineForeman.read(C);if(G.why){C.toast(G.why);return false}C.saveHistory();const n=await add(C,G);C.updateAll();C.toast(n>1?t('North and entrance on the plan. Turn the north like any block.','Norte y entrada en la planta. El norte se gira como cualquier bloque.'):t('North on the plan. I did not find an outside door for the entrance mark.','Norte en la planta. No encontré una puerta al exterior para la marca de entrada.'));return true}
const run=()=>{toggle().catch(e=>{console.warn('NORTE',e);global.CAD2D_CORE?.toast?.(t('I could not read this plan','No pude leer esta planta'))})};
const X=global.CAD2D_EXTENSIONS=global.CAD2D_EXTENSIONS||{commands:{},context:[],overlays:[],ribbon:{}};X.commands=X.commands||{};for(const k of ['NORTE','NORTH','ENTRADA','ENTRANCE'])X.commands[k]=run;
function button(){const b=document.createElement('button');b.type='button';b.dataset.arqNorth='';b.title='Norte y entrada: poner o sacar / North and entrance: on or off';b.setAttribute('aria-label',b.title);b.innerHTML=ICON;b.onclick=run;return b}
global.BlacklineNorth=Object.freeze({run,toggle,add,button,get on(){return isOn()}});
})(window);
