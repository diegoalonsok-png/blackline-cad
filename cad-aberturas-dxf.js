/* CAD2D3D · Las puertas y ventanas que llegan en un DXF o DWG de la suite vuelven a ser paramétricas (31 dic 2026).
   El nombre del bloque dice qué es; las medidas salen siempre de su geometría, nunca del nombre: un bloque estirado y vuelto a guardar conserva el nombre viejo.
   Si la geometría no es la de una abertura nuestra, el bloque queda como vino. */
(function(root){
'use strict';
const NAME=/^(PUERTA_BATIENTE|PUERTA_DOBLE|PUERTA_BALCON|VENTANA_CORREDIZA|VENTANA_FIJA)_\d+X\d+/i;
const box=q=>{const P=q.type==='rect'?[q.a,q.b]:q.type==='polyline'&&q.closed&&q.pts?.length===4?q.pts:null;if(!P||!P.every(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)))return null;const x=P.map(p=>p.x),y=P.map(p=>p.y);return {x0:Math.min(...x),x1:Math.max(...x),y0:Math.min(...y),y1:Math.max(...y)}};
/** Lee el tipo y las medidas de la definición, en unidades del dibujo; null si no es una abertura de la suite. */
function read(def){const m=NAME.exec(String(def?.name||''));if(!m||!Array.isArray(def.entities))return null;const E=def.entities,R=E.map(box).filter(Boolean);if(R.length<2)return null;const w=Math.max(...R.map(r=>r.x1)),eps=1e-4*Math.max(w,1e-9),left=R.filter(r=>Math.abs(r.x0)<eps).sort((a,b)=>a.x1-b.x1)[0],right=R.filter(r=>Math.abs(r.x1-w)<eps).sort((a,b)=>b.x0-a.x0)[0];
 if(!left||!right||!(left.x1>0)||Math.abs(left.y0+left.y1)>eps||Math.abs((right.x1-right.x0)-left.x1)>eps||Math.abs(right.y0-left.y0)>eps)return null;const t=left.x1,d=left.y1-left.y0;if(!(t<w*.2&&d>0&&d<w*.6))return null;const arcs=E.filter(q=>q.type==='arc'),type=m[1].toUpperCase();
 if(/^PUERTA_(BATIENTE|DOBLE)$/.test(type)){const two=type==='PUERTA_DOBLE';if(arcs.length!==(two?2:1))return null;const y=arcs[0].c.y;return {kind:two?'double-door':'swing-door',params:{width:w,frameWidth:t,frameDepth:d,...(two?{}:{mirror:arcs[0].c.x>w/2}),...(Math.abs(y-d/2)<eps?{leafAtFace:true}:{})}}}
 if(arcs.length)return null;const face=Math.max(0,...E.filter(q=>q.type==='line'&&q.a&&q.b&&Math.abs(q.a.y-q.b.y)<eps&&Math.abs(Math.abs(q.a.x-q.b.x)-w)<eps).map(q=>Math.abs(q.a.y)*2));return {kind:'framed-window',params:{width:w,frameWidth:t,frameDepth:d,mullion:false,vano:false,sliding:R.length>=5,...(face>d+eps?{wallDepth:face}:{})}}}
/** Pone los parámetros en las definiciones y en cada inserción. Devuelve cuántas aberturas quedaron paramétricas. */
function adopt(blocks,entities){const K=new Map();for(const n of Object.keys(blocks||{})){const def=blocks[n];if(def.parametric||def.dyn)continue;const r=read(def)||root.CAD2D_APERTURES?.read(def);if(!r)continue;def.parametric={kind:r.kind,defaults:{...r.params}};delete def.preserveLayers;K.set(n,r)}let c=0;for(const e of entities||[]){if(e.type!=='blockRef')continue;const r=K.get(e.blockName);if(!r)continue;const sx=Number(e.scaleX),sy=Number(e.scaleY);if(Number.isFinite(sx)&&Number.isFinite(sy)&&(sx<=0||sy<=0||Math.abs(sx-sy)>1e-6*Math.abs(sx)))continue;e.params={...r.params,...e.params};c++}return c}
root.CAD2D_ABERTURAS_DXF=Object.freeze({read,adopt});
})(typeof window!=='undefined'?window:globalThis);
