/* CAD2D · Órdenes de productividad para documentación arquitectónica (Dic 2026).
 * Implementación propia; nombres de comandos genéricos de dibujo, en castellano e inglés.
 * Bloques: CONTARBLOQUES / BCOUNT / COUNT, BLOCKREPLACE (alias de CAMBIARBLOQUE), BURST (descompone conservando atributos como texto)
 * Texto:   MAYUSMINUS / TCASE, NUMERAR / TCOUNT, ORIENTARTEXTO / TORIENT, TEXTOAMTEXTO / TXT2MTXT, ALINEARTEXTO / TEXTALIGN
 * Consulta: PROPMASA / MASSPROP (área, perímetro, centroide y límites de contornos cerrados 2D)
 * Alias:   DIMCENTER → marca de centro.
 * Cada orden guarda historial (Ctrl+Z) antes de modificar y nunca toca capas bloqueadas.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.CAD2D_EXTRA_MATH=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
/* ---------- Geometría pura (probada en Node) ---------- */
const TAU=Math.PI*2;
function finitePt(p){return !!p&&Number.isFinite(p.x)&&Number.isFinite(p.y)}
// Contorno cerrado → lista de vértices + bulges por tramo (formato de polilínea).
function closedOutline(e){
 if(!e)return null;
 if(e.type==='rect'&&finitePt(e.a)&&finitePt(e.b))return {pts:[e.a,{x:e.b.x,y:e.a.y},e.b,{x:e.a.x,y:e.b.y}],bulges:[]};
 if(e.type==='polyline'&&Array.isArray(e.pts)&&e.pts.length>=3&&e.pts.every(finitePt)){
  const first=e.pts[0],last=e.pts.at(-1),touching=Math.hypot(first.x-last.x,first.y-last.y)<1e-9;
  if(!e.closed&&!touching)return null;
  const pts=touching?e.pts.slice(0,-1):e.pts.slice();
  const raw=Array.isArray(e.bulges)?e.bulges:[];
  return {pts,bulges:pts.map((_,i)=>Number(raw[i])||0)};
 }
 return null;
}
// Área (con signo), perímetro y centroide exactos, incluidos tramos de arco (bulge).
function outlineProps(o){
 const n=o.pts.length;let A2=0,cx=0,cy=0,per=0;
 for(let i=0;i<n;i++){
  const p=o.pts[i],q=o.pts[(i+1)%n],b=o.bulges[i]||0,cross=p.x*q.y-q.x*p.y;
  A2+=cross;cx+=(p.x+q.x)*cross;cy+=(p.y+q.y)*cross;
  const c=Math.hypot(q.x-p.x,q.y-p.y);
  if(!b||c<1e-12){per+=c;continue}
  // Segmento circular entre la cuerda y el arco.
  const th=4*Math.atan(b),r=c/(2*Math.sin(Math.abs(th)/2)),segA=r*r/2*(Math.abs(th)-Math.sin(Math.abs(th)));
  per+=r*Math.abs(th);
  const mx=(p.x+q.x)/2,my=(p.y+q.y)/2,ux=(q.x-p.x)/c,uy=(q.y-p.y)/c;
  // Normal hacia el lado del arco: bulge positivo = arco a la derecha del avance p→q.
  const nx=uy*Math.sign(b),ny=-ux*Math.sign(b);
  const sagDist=r*Math.cos(Math.abs(th)/2);// del centro a la cuerda
  const centerSide=Math.abs(th)>Math.PI?1:-1;// el centro cae del lado del arco si el arco supera 180°
  const ccx=mx+nx*sagDist*centerSide,ccy=my+ny*sagDist*centerSide;
  // Centroide del segmento circular: a 4r·sin³(α)/(3(2α−sin2α)) del centro, α = medio ángulo.
  const al=Math.abs(th)/2,dc=4*r*Math.pow(Math.sin(al),3)/(3*(2*al-Math.sin(2*al)));
  const gx=ccx+nx*dc,gy=ccy+ny*dc;
  const signed=segA*Math.sign(b);// bulge positivo = arco a la derecha: suma en recorrido antihorario, resta en horario
  A2+=2*signed;cx+=6*signed*gx;cy+=6*signed*gy;
 }
 const A=A2/2;
 if(Math.abs(A)<1e-15)return {area:0,perimeter:per,centroid:null};
 return {area:Math.abs(A),perimeter:per,centroid:{x:cx/(6*A),y:cy/(6*A)},clockwise:A<0};
}
function entityProps(e){
 if(e?.type==='circle'&&finitePt(e.c)&&e.r>0)return {area:Math.PI*e.r*e.r,perimeter:TAU*e.r,centroid:{x:e.c.x,y:e.c.y}};
 if(e?.type==='ellipse'&&finitePt(e.c)&&e.rx>0&&e.ry>0){
  const a=Math.max(e.rx,e.ry),b=Math.min(e.rx,e.ry),h=((a-b)/(a+b))**2;// Ramanujan II
  return {area:Math.PI*e.rx*e.ry,perimeter:Math.PI*(a+b)*(1+3*h/(10+Math.sqrt(4-3*h))),centroid:{x:e.c.x,y:e.c.y}};
 }
 const o=closedOutline(e);return o?outlineProps(o):null;
}
/* ---------- Texto ---------- */
function changeCase(text,mode){
 const s=String(text??'');
 if(mode==='upper')return s.toLocaleUpperCase('es');
 if(mode==='lower')return s.toLocaleLowerCase('es');
 if(mode==='title')return s.toLocaleLowerCase('es').replace(/(^|[\s\-_/(])(\p{L})/gu,(m,a,c)=>a+c.toLocaleUpperCase('es'));
 if(mode==='sentence')return s.toLocaleLowerCase('es').replace(/(^\s*|[.!?¿¡]\s+|\n\s*)(\p{L})/gu,(m,a,c)=>a+c.toLocaleUpperCase('es'));
 if(mode==='toggle')return [...s].map(c=>c===c.toLocaleUpperCase('es')?c.toLocaleLowerCase('es'):c.toLocaleUpperCase('es')).join('');
 return s;
}
function caseMode(answer){
 const a=String(answer||'').trim().toUpperCase();
 return ({M:'upper',MAY:'upper',MAYUSCULAS:'upper',U:'upper',UPPER:'upper',
  MIN:'lower',MINUSCULAS:'lower',L:'lower',LOWER:'lower',
  T:'title',TITULO:'title',TITLE:'title',O:'sentence',ORACION:'sentence',S:'sentence',SENTENCE:'sentence',
  I:'toggle',INVERTIR:'toggle',TOGGLE:'toggle'})[a]||null;
}
// Ángulo legible: lo deja en (−90°, 90°], como se lee un plano desde abajo o desde la derecha.
function readableRotation(deg){
 let r=((Number(deg)||0)%360+360)%360;
 if(r>90&&r<=270)r-=180;
 if(r>180)r-=360;
 return Math.abs(r)<1e-9?0:Number(r.toFixed(9));
}
// Orden de lectura de un plano: filas de arriba hacia abajo, luego izquierda a derecha (o por X/Y).
function readingOrder(items,how='rows',tol){
 const list=items.filter(e=>finitePt(e.p));
 if(how==='x')return list.sort((a,b)=>a.p.x-b.p.x||b.p.y-a.p.y);
 if(how==='y')return list.sort((a,b)=>b.p.y-a.p.y||a.p.x-b.p.x);
 const t=Number.isFinite(tol)&&tol>0?tol:Math.max(1e-9,...list.map(e=>(Number(e.h)||0)*.6));
 return list.sort((a,b)=>Math.abs(a.p.y-b.p.y)>t?b.p.y-a.p.y:a.p.x-b.p.x);
}
function numberTexts(items,{start=1,step=1,mode='replace',prefix='',suffix='',how='rows',pad=0}={}){
 const out=[];let n=Number(start);
 for(const e of readingOrder(items,how)){
  const v=prefix+(pad>0?String(n).padStart(pad,'0'):String(Number(n.toFixed(6))))+suffix;
  const old=String(e.text??'');
  out.push({id:e.id,text:mode==='prefix'?v+' '+old:mode==='suffix'?old+' '+v:v});
  n+=Number(step);
 }
 return out;
}
function countBlocks(entities){
 const m=new Map();
 for(const e of entities)if(e?.type==='blockRef'&&e.blockName)m.set(e.blockName,(m.get(e.blockName)||0)+1);
 return [...m.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'es'));
}
function mergeTexts(items){
 const list=readingOrder(items.filter(e=>e?.type==='text'&&!e.attdef),'rows');
 if(list.length<2)return null;
 const first=list[0];
 const left=Math.min(...list.map(e=>e.p.x));
 return {...first,p:{x:left,y:first.p.y},text:list.map(e=>String(e.text??'')).join('\n'),rotation:0};
}
return {closedOutline,outlineProps,entityProps,changeCase,caseMode,readableRotation,readingOrder,numberTexts,countBlocks,mergeTexts};
});

/* ---------- Órdenes del editor (solo en el navegador) ---------- */
(function(){
'use strict';
if(typeof window==='undefined')return;
const M=window.CAD2D_EXTRA_MATH,CORE=window.CAD2D_CORE,EXT=window.CAD2D_EXTENSIONS;
if(!M||!CORE||!EXT||!EXT.commands)return;
const S=()=>CORE.state;
const ask=(label,def='')=>{const r=window.prompt(label,def);return r===null?null:r.trim()};
const num=r=>Number(String(r).replace(',','.'));
const fmt=v=>Number.isFinite(v)?(Math.abs(v)>=1e5||Math.abs(v)<1e-3&&v!==0?v.toExponential(4):Number(v.toFixed(4)).toLocaleString('es-AR',{maximumFractionDigits:4})):'—';
const editable=e=>!CORE.layerFor(e)?.locked;
const selected=()=>{const st=S(),ids=new Set(st.selected);return st.entities.filter(e=>ids.has(e.id)&&!e.cadHidden)};
const texts=()=>selected().filter(e=>e.type==='text'&&!e.attdef&&editable(e));
function need(list,msg){if(list.length)return true;CORE.toast(msg);CORE.log(msg);return false}
function done(msg){CORE.updateAll();CORE.log(msg);CORE.toast(msg)}
// Nunca reemplaza una orden que el editor ya tenga: solo agrega nombres libres.
function reg(names,fn){for(const n of names)if(!Object.prototype.hasOwnProperty.call(EXT.commands,n))EXT.commands[n]=fn}

/* CONTARBLOQUES: cuenta referencias por nombre (selección o todo el dibujo) y copia la lista. */
reg(['CONTARBLOQUES','CONTAR','BCOUNT','COUNT'],()=>{
 const sel=selected(),pool=sel.some(e=>e.type==='blockRef')?sel:S().entities.filter(e=>!e.cadHidden);
 const rows=M.countBlocks(pool);
 if(!rows.length)return CORE.toast('No hay bloques '+(pool===sel?'en la selección':'en el dibujo'));
 const total=rows.reduce((s,r)=>s+r[1],0);
 const lines=rows.map(([n,c])=>`${c}\t${n}`);
 CORE.log(`CONTARBLOQUES · ${total} referencias de ${rows.length} bloques ${pool===sel?'(selección)':'(todo el dibujo)'}`);
 for(const l of lines.slice(0,60))CORE.log('  '+l.replace('\t',' × '));
 try{navigator.clipboard?.writeText('Cantidad\tBloque\n'+lines.join('\n'))}catch(_e){}
 CORE.toast(`${total} bloques · ${rows.length} tipos · lista copiada para pegar en una planilla`);
});

/* BLOCKREPLACE: alias de la orden existente CAMBIARBLOQUE (sustitución con vista previa). */
reg(['BLOCKREPLACE'],()=>CORE.command('CAMBIARBLOQUE'));

/* BURST: descompone bloques y deja los atributos visibles como texto. */
reg(['BURST','DESCOMPONERATRIB'],()=>{
 const refs=selected().filter(e=>e.type==='blockRef'&&editable(e));
 if(!need(refs,'Seleccioná uno o más bloques para BURST'))return;
 CORE.saveHistory();
 const st=S(),ids=new Set(refs.map(e=>e.id)),add=[];
 for(const r of refs){const keep=st.blocks?.[r.blockName]?.preserveLayers;for(const part of CORE.blockChildren(r))add.push({...part,layer:keep?part.layer:r.layer})}
 st.entities=st.entities.filter(e=>!ids.has(e.id));
 st.selected=[];
 for(const e of add){e.id=CORE.nextId();st.entities.push(e);st.selected.push(e.id)}
 done(`BURST · ${refs.length} bloques → ${add.length} objetos (atributos como texto)`);
});

/* MAYUSMINUS: mayúsculas, minúsculas, tipo título, oración o invertir. */
reg(['MAYUSMINUS','MAYUSCULAS','TCASE','CAMBIARMAYUS'],()=>{
 const list=texts();if(!need(list,'Seleccioná textos para cambiar mayúsculas/minúsculas'))return;
 const mode=M.caseMode(ask('Mayúsculas [M] · minúsculas [MIN] · Título [T] · Oración [O] · Invertir [I]','M'));
 if(!mode)return CORE.toast('Opción no válida');
 CORE.saveHistory();for(const e of list)e.text=M.changeCase(e.text,mode);
 done(`MAYUSMINUS · ${list.length} textos`);
});

/* NUMERAR: numera textos en orden de lectura (locales, carpinterías, láminas). */
reg(['NUMERAR','TCOUNT','NUMERARTEXTOS'],()=>{
 const list=texts();if(!need(list,'Seleccioná los textos a numerar'))return;
 const a=ask('Inicio,incremento (por ejemplo 1,1 o 101,1):','1,1');if(a===null)return;
 const [start,step]=a.split(/[;,\s]+/).map(num);
 if(!Number.isFinite(start)||!Number.isFinite(step))return CORE.toast('Inicio o incremento inválido');
 const m=(ask('Reemplazar [R] · agregar como prefijo [P] · como sufijo [S]','R')||'R').toUpperCase();
 const mode=m.startsWith('P')?'prefix':m.startsWith('S')?'suffix':'replace';
 const how=((ask('Orden: filas [F] · por X [X] · por Y [Y]','F')||'F').toUpperCase());
 const pre=mode==='replace'?(ask('Prefijo fijo opcional (por ejemplo P- o L):','')||''):'';
 const out=M.numberTexts(list,{start,step,mode,prefix:pre,how:how==='X'?'x':how==='Y'?'y':'rows'});
 CORE.saveHistory();const byId=new Map(list.map(e=>[e.id,e]));
 for(const r of out)byId.get(r.id).text=r.text;
 done(`NUMERAR · ${out.length} textos desde ${pre}${start}`);
});

/* ORIENTARTEXTO: gira 180° los textos que quedaron cabeza abajo. */
reg(['ORIENTARTEXTO','TORIENT','TEXTOLEGIBLE'],()=>{
 const list=texts();if(!need(list,'Seleccioná textos para orientar'))return;
 const change=list.filter(e=>M.readableRotation(e.rotation)!==(Number(e.rotation)||0));
 if(!change.length)return CORE.toast('Todos los textos ya se leen correctamente');
 CORE.saveHistory();
 for(const e of change){
  const old=Number(e.rotation)||0,r=M.readableRotation(old),flip=Math.abs(((old-r)%360+360)%360-180)<1e-6;
  // Al girar 180° alrededor del centro aproximado del texto, el texto no salta de lugar.
  if(flip&&e.p){const w=String(e.text||'').length*(Number(e.h)||.25)*.6,h=Number(e.h)||.25,t=old*Math.PI/180;
   const cx=e.p.x+Math.cos(t)*w/2-Math.sin(t)*h/2,cy=e.p.y+Math.sin(t)*w/2+Math.cos(t)*h/2;e.p={x:2*cx-e.p.x,y:2*cy-e.p.y}}
  e.rotation=r;
 }
 done(`ORIENTARTEXTO · ${change.length} textos corregidos`);
});

/* TEXTOAMTEXTO: une textos de una línea en un texto de párrafo, en orden de lectura. */
reg(['TEXTOAMTEXTO','TXT2MTXT','UNIRTEXTOS'],()=>{
 const list=texts().filter(e=>!String(e.text||'').includes('\n'));
 if(list.length<2)return CORE.toast('Seleccioná dos o más textos de una línea');
 const merged=M.mergeTexts(list);if(!merged)return;
 CORE.saveHistory();const st=S(),ids=new Set(list.map(e=>e.id));
 st.entities=st.entities.filter(e=>!ids.has(e.id));
 merged.id=CORE.nextId();st.entities.push(merged);st.selected=[merged.id];
 done(`TEXTOAMTEXTO · ${list.length} textos → 1 párrafo`);
});

/* ALINEARTEXTO: alinea a la izquierda / derecha / centro respecto del primero y opcionalmente iguala el interlineado. */
reg(['ALINEARTEXTO','TEXTALIGN','ALINEARTEXTOS'],()=>{
 const list=M.readingOrder(texts(),'y');if(list.length<2)return CORE.toast('Seleccioná dos o más textos');
 const o=(ask('Alinear: izquierda [I] · centro [C] · derecha [D]','I')||'I').toUpperCase();
 const sp=ask('Interlineado igual (en unidades del dibujo, vacío = conservar):','');
 const width=e=>String(e.text||'').length*(Number(e.h)||.25)*.6;
 const ref=list[0],rx=o.startsWith('C')?ref.p.x+width(ref)/2:o.startsWith('D')?ref.p.x+width(ref):ref.p.x;
 CORE.saveHistory();
 list.forEach((e,i)=>{
  const x=o.startsWith('C')?rx-width(e)/2:o.startsWith('D')?rx-width(e):rx;
  const step=num(sp);
  e.p={x,y:sp&&Number.isFinite(step)&&step>0?ref.p.y-i*step:e.p.y};e.rotation=0;
 });
 done(`ALINEARTEXTO · ${list.length} textos`);
});

/* PROPMASA: área, perímetro, centroide y límites de contornos cerrados; marca el centroide con un punto. */
reg(['PROPMASA','MASSPROP','PROPIEDADESAREA'],()=>{
 const sel=selected(),u=S().unit;
 const rows=sel.map(e=>({e,p:M.entityProps(e)})).filter(r=>r.p);
 if(!need(rows,'Seleccioná contornos cerrados (polilínea cerrada, rectángulo, círculo o elipse)'))return;
 let A=0,P=0,gx=0,gy=0;
 for(const r of rows){A+=r.p.area;P+=r.p.perimeter;if(r.p.centroid){gx+=r.p.centroid.x*r.p.area;gy+=r.p.centroid.y*r.p.area}}
 const c=A>0?{x:gx/A,y:gy/A}:null;
 const b=CORE.getBounds(rows.map(r=>r.e));
 CORE.log(`PROPMASA · ${rows.length} contornos`);
 CORE.log(`  Área: ${fmt(A)} ${u}²   Perímetro: ${fmt(P)} ${u}`);
 if(c)CORE.log(`  Centroide: X ${fmt(c.x)}  Y ${fmt(c.y)}`);
 if(b)CORE.log(`  Límites: (${fmt(b.minX)}, ${fmt(b.minY)}) – (${fmt(b.maxX)}, ${fmt(b.maxY)})`);
 CORE.toast(`Área ${fmt(A)} ${u}² · perímetro ${fmt(P)} ${u}`);
 if(c&&ask('¿Marcar el centroide con un punto? [S/N]','N')?.toUpperCase().startsWith('S')){
  CORE.saveHistory();const st=S();st.entities.push({id:CORE.nextId(),type:'point',p:c,layer:st.layerId});CORE.updateAll();
 }
});

/* Alias de marca de centro. */
reg(['DIMCENTER','MARCACENTROCOTA'],()=>CORE.command('CENTERMARK'));


/* SPELL: native browser spelling assistance, explicitly reviewed before commit. */
reg(['SPELL','ORTOGRAFIA'],()=>{
 const st=S(),list=(st.selected.length?selected():st.entities).filter(e=>e.type==='text'&&!e.attdef&&!e.cadHidden&&editable(e)&&CORE.layerFor(e)?.visible!==false);
 const es=document.documentElement.lang==='es',t=(a,b)=>es?a:b;
 if(!list.length)return CORE.toast(t('No hay textos editables','No editable text'));
 if(document.getElementById('cadSpellReview'))return;
 const dlg=document.createElement('dialog');dlg.id='cadSpellReview';dlg.style.cssText='background:#28313b;color:#e7edf2;border:1px solid #667585;border-radius:8px;padding:16px;width:min(560px,90vw);max-height:80vh;overflow:auto';
 const heading=document.createElement('h3');heading.textContent=t('Revisar ortografía','Review spelling');dlg.append(heading);
 const note=document.createElement('p');note.textContent=t('Usá las sugerencias del navegador. No se corrige nada automáticamente.','Use browser spelling suggestions. Nothing is corrected automatically.');dlg.append(note);
 const lang=document.createElement('select');for(const [v,label] of [['en','English'],['es','Español'],['fr','Français'],['it','Italiano'],['de','Deutsch']]){const o=document.createElement('option');o.value=v;o.textContent=label;lang.append(o)}lang.value=es?'es':'en';lang.setAttribute('aria-label',t('Idioma','Language'));dlg.append(lang);
 const entries=list.map(e=>{const input=document.createElement('textarea');input.value=String(e.text??'');input.spellcheck=true;input.lang=lang.value;input.setAttribute('aria-label','Text '+e.id);input.style.cssText='display:block;width:100%;box-sizing:border-box;min-height:52px;margin:8px 0';dlg.append(input);return {e,original:input.value,input}});
 lang.onchange=()=>entries.forEach(x=>x.input.lang=lang.value);
 const apply=document.createElement('button'),cancel=document.createElement('button');apply.textContent=t('Aplicar','Apply');cancel.textContent=t('Cancelar','Cancel');dlg.append(apply,cancel);
 dlg.addEventListener('close',()=>dlg.remove());cancel.onclick=()=>dlg.close();
 apply.onclick=()=>{
  const changed=entries.filter(x=>x.input.value!==x.original);
  if(S()!==st||changed.some(x=>!S().entities.includes(x.e)||String(x.e.text??'')!==x.original||!editable(x.e)||x.e.cadHidden||CORE.layerFor(x.e)?.visible===false)){CORE.toast(t('El dibujo cambió; repetir SPELL','Drawing changed; repeat SPELL'));dlg.close();return}
  if(changed.length){CORE.saveHistory();for(const x of changed)x.e.text=x.input.value;done('SPELL · '+changed.length)}
  dlg.close();
 };
 document.body.append(dlg);dlg.showModal();
});

window.CAD2D_EXTRA=Object.freeze({commands:['CONTARBLOQUES','BLOCKREPLACE','BURST','MAYUSMINUS','NUMERAR','ORIENTARTEXTO','TEXTOAMTEXTO','ALINEARTEXTO','PROPMASA','DIMCENTER','SPELL']});
})();
