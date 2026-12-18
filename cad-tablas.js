/* CAD2D3D · Pegar texto y tablas, y planillas de aberturas (Nov 2026). Implementación propia.
 *
 * Ctrl+V con el cursor en el dibujo:
 *   - texto copiado de cualquier programa (bloc de notas, Word, un mail) → texto multilínea en el cursor;
 *   - celdas copiadas de una planilla de cálculo (columnas separadas por tabulaciones, o tabla HTML)
 *     → tabla CAD de líneas y textos editables, con anchos de columna según el contenido;
 *   - objetos copiados con Ctrl+C dentro del programa → se pegan como siempre.
 * PLANILLAABERTURAS / DOORSCHEDULE: cuenta puertas y ventanas de la planta (bloques de aberturas),
 *   las agrupa por tipo y medida, numera P1, P2… V1, V2… y dibuja la planilla; opcionalmente rotula la planta.
 * Desde el 3D, la misma planilla sale con alto y antepecho reales (puente addSchedule).
 */
(function(){
'use strict';
const CORE=window.CAD2D_CORE,EXT=window.CAD2D_EXTENSIONS;if(!CORE||!EXT)return;
const P=(x,y)=>({x,y}),S=()=>CORE.state,$=id=>document.getElementById(id);
const L=(es,en)=>document.documentElement.lang==='es'?es:en;
const MARK='⁣CAD2D3D-OBJETOS⁣';
const textH=()=>{const v=Number(String($('textHeight')?.value||'').replace(',','.'));return v>0&&v<1e6?v:.25*1000/CORE.U[S().unit]};
function layerId(name,color){
 const st=S();let l=st.layers.find(x=>x.name===name);
 if(!l){let id='tb-'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-');while(st.layers.some(x=>x.id===id))id+='-';l={id,name,visible:true,locked:false,color,width:.18,linetype:'CONTINUOUS'};st.layers.push(l)}
 return l.id;
}
// Capas de anotación: se usa la del dibujo si ya existe (con nombres habituales en castellano o inglés), si no se crea.
const TEXT_LAYER=/^(TEXT|TEXTS|TEXTO|TEXTOS|A[-_ ]?TEXT\w*|A[-_ ]?ANNO[-_ ]?TEXT\w*|A[-_ ]?TEXTO\w*|ANNOTATION|ANOTACION(ES)?)$/i;
const TABLE_LAYER=/^(TABLES?|TABLAS?|PLANILLAS?|A[-_ ]?TABL\w*|A[-_ ]?PLANILL\w*|A[-_ ]?ANNO[-_ ]?TABL\w*|SCHEDULES?)$/i;
function annotationLayer(re,name,color){const l=S().layers.find(x=>re.test(String(x.name||'').trim()));if(l){if(l.locked)l.locked=false;if(l.visible===false)l.visible=true;return l.id}return layerId(name,color)}
const textLayer=()=>annotationLayer(TEXT_LAYER,'TEXT','#ffffff'),tableLayer=()=>annotationLayer(TABLE_LAYER,'TABLES','#e6e6e6');
const fmtNum=v=>Number(v).toFixed(2).replace('.',',');

/* TABLESTYLE: configurable session default for new generated tables.
 * Existing tables are not rewritten; native DXF line/text output is retained. */
let tableStyle=null;
function tableStyleCommand(){
 const previous=tableStyle||{height:textH(),rowFactor:2.1,padFactor:.6,header:true};
 const read=(label,value,min,max)=>{
  const raw=window.prompt(label,String(value));if(raw===null)return null;
  const n=Number(raw.trim().replace(',','.'));if(!raw.trim()||!Number.isFinite(n)||n<min||n>max)throw Error(L('Valor fuera de rango','Value out of range'));return n;
 };
 try{
  const height=read(L('Altura de texto (unidades del dibujo)','Text height (drawing units)'),previous.height,1e-8,1e6);if(height===null)return;
  const rowFactor=read(L('Altura de fila / altura de texto','Row height / text height'),previous.rowFactor,1.6,20);if(rowFactor===null)return;
  const padFactor=read(L('Margen horizontal / altura de texto','Horizontal padding / text height'),previous.padFactor,0,10);if(padFactor===null)return;
  const raw=window.prompt(L('Encabezado en negrita [S/N]','Bold header [Y/N]'),previous.header?'Y':'N');if(raw===null)return;
  if(!/^[YSN]$/i.test(raw.trim()))throw Error(L('Elegí S o N','Choose Y or N'));
  tableStyle={height,rowFactor,padFactor,header:/^[YS]$/i.test(raw.trim()),unit:S().unit};
  CORE.toast(L('TABLESTYLE: estilo para nuevas tablas de esta sesión','TABLESTYLE: style for new tables in this session'));
 }catch(e){CORE.toast(e.message)}
}
function currentTableStyle(){return tableStyle?.unit===S().unit?tableStyle:null}

/* ---------- Tabla genérica: filas de texto → líneas y textos ---------- */
function gridTable(origin,data,opt={}){
 const rows=data.map(r=>r.map(c=>String(c??'').replace(/\s+/g,' ').trim().slice(0,200)));
 const nCols=Math.max(...rows.map(r=>r.length));if(!rows.length||!nCols)return [];
 for(const r of rows)while(r.length<nCols)r.push('');
 const style=currentTableStyle();
 const h=opt.h||style?.height||textH(),pad=h*(style?.padFactor??.6),rowH=h*(style?.rowFactor??2.1),cw=h*.62;
 const widths=[...Array(nCols)].map((_,j)=>Math.max(h*3,...rows.map(r=>r[j].length*cw))+pad*2);
 const total=widths.reduce((a,b)=>a+b,0),layer=opt.layer||S().layerId,out=[];
 let y=origin.y;
 if(opt.title){out.push({type:'text',p:P(origin.x,y+h*.8),text:opt.title,h:h*1.25,layer,fontFamily:'Arial'})}
 const nRows=rows.length,bottom=y-nRows*rowH;
 for(let i=0;i<=nRows;i++)out.push({type:'line',a:P(origin.x,y-i*rowH),b:P(origin.x+total,y-i*rowH),layer,...(i===0||i===1||i===nRows?{width:.35}:{})});
 let x=origin.x;
 for(let j=0;j<=nCols;j++){out.push({type:'line',a:P(x,y),b:P(x,bottom),layer,...(j===0||j===nCols?{width:.35}:{})});if(j<nCols)x+=widths[j]}
 rows.forEach((r,i)=>{let cx=origin.x;r.forEach((c,j)=>{
  if(c){const num=/^[-+]?\d+([.,]\d+)?\s*(m|cm|mm|m²|%)?$/.test(c)&&i>0;
   const tx=num?cx+widths[j]-pad-c.length*cw:cx+pad;
   out.push({type:'text',p:P(tx,y-i*rowH-rowH*.68),text:c,h,layer,fontFamily:'Arial',...(i===0&&(opt.header??style?.header??true)?{bold:true}:{})})}
  cx+=widths[j]})});
 return out;
}
function commit(list,label,replaceIds){
 if(!list.length)return [];
 const st=S();CORE.saveHistory();const ids=[];
 // Planilla viva: la versión anterior se quita en el mismo paso de historial (un solo Ctrl+Z vuelve atrás).
 if(replaceIds&&replaceIds.size)st.entities=st.entities.filter(e=>!replaceIds.has(e.id));
 for(const e of list){e.id=CORE.nextId();if(e.width==null)e.width=.18;st.entities.push(e);ids.push(e.id)}
 st.selected=ids;CORE.updateAll();CORE.log?.(label+' · '+list.length+' objetos');
 return ids;
}

/* ---------- Pegado desde el portapapeles ---------- */
function parseHTMLTable(html){
 try{const doc=new DOMParser().parseFromString(html,'text/html'),t=doc.querySelector('table');if(!t)return null;
  const rows=[...t.querySelectorAll('tr')].map(tr=>[...tr.querySelectorAll('th,td')].map(td=>td.textContent.replace(/ /g,' ').trim()));
  return rows.filter(r=>r.some(c=>c)).slice(0,400)}catch(e){return null}
}
function parseTSV(text){
 const lines=text.replace(/\r\n?/g,'\n').replace(/\n+$/,'').split('\n');
 if(lines.length<1||!lines.some(l=>l.includes('\t')))return null;
 return lines.slice(0,400).map(l=>l.split('\t').slice(0,40));
}
function pasteText(text,at){
 const clean=String(text).replace(/\r\n?/g,'\n').replace(/\t/g,'    ').replace(/[\u0000-\u0008\u000b-\u001f]/g,'').slice(0,20000).replace(/\n+$/,'');
 if(!clean.trim())return false;
 const h=textH(),lines=clean.split('\n'),width=Math.min(400,Math.max(...lines.map(l=>l.length)))*h*.62;
 const e={type:'text',p:P(at.x,at.y),text:clean,h,layer:textLayer(),fontFamily:'Arial',...(lines.length>1?{mtextWidth:+width.toFixed(6)}:{})};
 commit([e],'PEGAR TEXTO');CORE.toast(L('Texto pegado en la capa ','Text pasted on layer ')+(S().layers.find(l=>l.id===e.layer)?.name||'')+' · '+lines.length+' '+L('renglón(es)','line(s)'));
 return true;
}
function pasteTable(rows,at){
 const list=gridTable(at,rows,{layer:tableLayer()});const n=commit(list,'PEGAR TABLA');
 CORE.toast(L('Tabla pegada en la capa ','Table pasted on layer ')+(S().layers.find(l=>l.id===list[0]?.layer)?.name||'')+' · '+rows.length+' × '+Math.max(...rows.map(r=>r.length))+' · '+L('seleccionada para moverla','selected to move it'));
 return n.length>0;
}
let pasteHandled=0,lastBlur=0,lastInternalCopy=0;
// Copiar en otro programa obliga a salir de esta ventana: si no se salió desde Ctrl+C, se pegan los objetos internos.
window.addEventListener('blur',()=>{lastBlur=Date.now()});
function noteInternalCopy(){lastInternalCopy=Date.now();try{navigator.clipboard?.writeText?.(MARK).catch(()=>{})}catch(e){}}
function editingTarget(t){return !!t&&(t.closest?.('input,textarea,select,[contenteditable],[contenteditable=""],[contenteditable="true"]'))}
document.addEventListener('paste',ev=>{
 if(editingTarget(ev.target)||editingTarget(document.activeElement))return;
 if(document.querySelector('.modal-backdrop.show,dialog[open]'))return;
 const cd=ev.clipboardData;if(!cd)return;
 const text=cd.getData('text/plain')||'',html=cd.getData('text/html')||'';
 pasteHandled=Date.now();
 const internalNewer=CORE.hasCadClipboard?.()&&lastInternalCopy>lastBlur;
 if(text.includes(MARK)||(!text&&!html)||internalNewer){if(CORE.hasCadClipboard?.()){ev.preventDefault();CORE.pasteCadObjects()}return}
 const at=S().mouse&&Number.isFinite(S().mouse.x)?S().mouse:P(0,0);
 const rows=parseTSV(text)||(html?parseHTMLTable(html):null);
 ev.preventDefault();
 if(rows&&rows.length&&(rows.length>1||rows[0].length>1))pasteTable(rows,at);else pasteText(text,at);
});
/* Ctrl+V sin evento de pegado (portapapeles vacío o sin permiso): se pegan los objetos internos, como antes. */
document.addEventListener('keydown',ev=>{
 if(!(ev.ctrlKey||ev.metaKey)||ev.key.toLowerCase()!=='v'||ev.shiftKey||ev.altKey)return;
 if(editingTarget(ev.target))return;
 const t=Date.now();setTimeout(()=>{if(pasteHandled<t&&CORE.hasCadClipboard?.())CORE.pasteCadObjects()},120);
},true);

/* ---------- Planilla de aberturas desde la planta 2D ---------- */
const DOOR_KINDS=new Set(['swing-door','double-door','sliding-door','pocket-door']),WIN_KINDS=new Set(['framed-window','window']);
function classify(ref){
 const st=S(),def=st.blocks?.[ref.blockName];if(!def)return null;
 const kind=def.parametric?.kind||'',name=String(ref.blockName||'')+' '+(CORE.layerFor(ref)?.name||'');
 if(DOOR_KINDS.has(kind)||/door/.test(kind))return 'P';
 if(WIN_KINDS.has(kind)||/window/.test(kind))return 'V';
 if(/PORT[OÓ]N|GARAGE|GARAJE/i.test(name))return 'P';
 if(/PUERTA|DOOR|PTA\b/i.test(ref.blockName||''))return 'P';
 if(/VENTANA|WINDOW|PA[ÑN]O FIJO|BANDEROLA|VENT\b/i.test(ref.blockName||''))return 'V';
 return null;
}
function openingWidth(ref){
 const def=S().blocks[ref.blockName],k=Math.abs(Number(ref.scale)||1)*Math.abs(Number(ref.scaleX)||1);
 const w=Number(ref.params?.width??def.parametric?.defaults?.width);
 if(Number.isFinite(w)&&w>0)return w*k;
 const dw=Number(ref.dynamic?.width);if(Number.isFinite(dw)&&dw>0)return dw*k;
 try{const ch=CORE.blockChildren({...ref,p:P(0,0),rotation:0,scale:1,scaleX:undefined,scaleY:undefined});const b=CORE.getBounds(ch);return (b.maxX-b.minX)*k}catch(e){return 0}
}
// Planilla de carpinterías completa (desde el modelo 3D/BIM): nivel, apertura, hojas, mano y superficie.
const OPER={hinged:['De abrir','Hinged'],'double-acting':['Vaivén','Double-acting'],sliding:['Corrediza','Sliding'],folding:['Plegadiza','Folding'],pivot:['Pivotante','Pivot'],sectional:['Seccional','Sectional'],fixed:['Paño fijo','Fixed'],casement:['De abrir','Casement'],awning:['Proyectante','Awning'],hopper:['Banderola','Hopper'],'tilt-turn':['Oscilobatiente','Tilt and turn'],'pivot-horizontal':['Pivotante horizontal','Horizontal pivot']};
const operLabel=o=>OPER[o]?L(OPER[o][0],OPER[o][1]):'—';
const handLabel=(it)=>['hinged','casement','double-acting'].includes(it.operation)&&it.hinge?(it.hinge==='right'?L('Der.','Right'):L('Izq.','Left')):'—';
function scheduleRowsFull(items){
 const groups=new Map();
 for(const it of items){const key=[it.t,it.desc,it.w.toFixed(2),(it.h||0).toFixed(2),(it.sill||0).toFixed(2),it.level,it.operation,it.leaves,handLabel(it)].join('|');
  const g=groups.get(key)||{...it,n:0,members:[]};g.n++;g.members.push(it);groups.set(key,g)}
 const list=[...groups.values()].sort((a,b)=>a.t.localeCompare(b.t)||String(a.level).localeCompare(String(b.level))||a.w-b.w||a.desc.localeCompare(b.desc));
 const cnt={P:0,V:0};for(const g of list)g.code=(g.t==='P'?L('P','D'):L('V','W'))+(++cnt[g.t]);
 const head=[L('Código','Code'),L('Tipo','Type'),L('Nivel','Level'),L('Descripción','Description'),L('Apertura','Operation'),L('Hojas','Leaves'),L('Mano','Hand'),L('Ancho (m)','Width (m)'),L('Alto (m)','Height (m)'),L('Antepecho (m)','Sill (m)'),L('Sup. c/u (m²)','Area each (m²)'),L('Cantidad','Qty'),L('Sup. total (m²)','Total area (m²)')];
 const rows=[head,...list.map(g=>{const a=g.w*(g.h||0);return [g.code,g.t==='P'?L('Puerta','Door'):L('Ventana','Window'),g.level||'—',g.desc,operLabel(g.operation),String(g.leaves||1),handLabel(g),fmtNum(g.w),g.h?fmtNum(g.h):'—',g.t==='V'?fmtNum(g.sill||0):'—',g.h?fmtNum(a):'—',String(g.n),g.h?fmtNum(a*g.n):'—']})];
 const tot={P:0,V:0},area={P:0,V:0};for(const g of list){tot[g.t]+=g.n;area[g.t]+=g.w*(g.h||0)*g.n}
 rows.push(['','','','','','','','','','',L('Total','Total'),L('P ','D ')+tot.P+' · '+L('V ','W ')+tot.V,fmtNum(area.P+area.V)]);
 return {rows,groups:list};
}
function scheduleRows(items,withHeights){
 const groups=new Map();
 for(const it of items){const key=it.t+'|'+it.desc+'|'+it.w.toFixed(2)+'|'+(withHeights?(it.h||0).toFixed(2)+'|'+(it.sill||0).toFixed(2):'');
  const g=groups.get(key)||{...it,n:0,members:[]};g.n++;g.members.push(it);groups.set(key,g)}
 const list=[...groups.values()].sort((a,b)=>a.t.localeCompare(b.t)||a.w-b.w||a.desc.localeCompare(b.desc));
 const cnt={P:0,V:0};for(const g of list)g.code=(g.t==='P'?L('P','D'):L('V','W'))+(++cnt[g.t]);
 const head=withHeights?[L('Código','Code'),L('Tipo','Type'),L('Descripción','Description'),L('Ancho (m)','Width (m)'),L('Alto (m)','Height (m)'),L('Antepecho (m)','Sill (m)'),L('Cantidad','Qty')]
  :[L('Código','Code'),L('Tipo','Type'),L('Descripción','Description'),L('Ancho (m)','Width (m)'),L('Cantidad','Qty')];
 const rows=[head,...list.map(g=>withHeights?[g.code,g.t==='P'?L('Puerta','Door'):L('Ventana','Window'),g.desc,fmtNum(g.w),g.h?fmtNum(g.h):'—',g.t==='V'?fmtNum(g.sill||0):'—',String(g.n)]
  :[g.code,g.t==='P'?L('Puerta','Door'):L('Ventana','Window'),g.desc,fmtNum(g.w),String(g.n)])];
 const tot={P:0,V:0};for(const g of list)tot[g.t]+=g.n;
 rows.push(withHeights?['','','',L('Total','Total'),'',L('P ','D ')+tot.P+' · '+L('V ','W ')+tot.V,String(tot.P+tot.V)]:['','',L('Total','Total'),L('P ','D ')+tot.P+' · '+L('V ','W ')+tot.V,String(tot.P+tot.V)]);
 return {rows,groups:list};
}
function placeBeside(){const st=S(),vis=st.entities.filter(e=>!e.cadHidden);if(!vis.length)return P(0,0);const b=CORE.getBounds(vis),k=1000/CORE.U[st.unit];return P(b.maxX+2*k,b.maxY)}
function schedule2D(){
 const st=S(),sel=new Set(st.selected),pool=st.entities.filter(e=>e.type==='blockRef'&&!e.cadHidden&&CORE.layerFor(e).visible&&(!sel.size||sel.has(e.id)));
 const items=[];
 for(const ref of pool){const t=classify(ref);if(!t)continue;const w=openingWidth(ref);if(!(w>0))continue;
  const unit=CORE.U[st.unit]/1000;items.push({t,w:w*unit,desc:String(ref.blockName).replace(/^\*|_\d+$/g,'').slice(0,48),ref})}
 if(!items.length)return CORE.toast(L('PLANILLA DE ABERTURAS: no encontré puertas ni ventanas (bloques de aberturas) en la planta'+(sel.size?' seleccionada':''),'OPENING SCHEDULE: no doors or windows (opening blocks) found'));
 const {rows,groups}=scheduleRows(items,false);
 const tag=window.confirm(L('Planilla de aberturas: '+items.length+' abertura(s) en '+groups.length+' tipo(s).\n\n¿Rotular también cada abertura en la planta (P1, V1…)?','Opening schedule: '+items.length+' opening(s), '+groups.length+' type(s).\n\nAlso tag each opening on the plan (D1, W1…)?'));
 const lay=tableLayer(),out=gridTable(placeBeside(),rows,{title:L('PLANILLA DE ABERTURAS','OPENING SCHEDULE'),layer:lay});
 if(tag){const tl=textLayer(),h=textH()*.8;
  for(const g of groups)for(const m of g.members){let c=m.ref.p;try{const b=CORE.getBounds(CORE.blockChildren(m.ref));c=P((b.minX+b.maxX)/2,(b.minY+b.maxY)/2)}catch(e){}
   const r=h*1.15;out.push({type:'circle',c:P(c.x,c.y),r,layer:tl},{type:'text',p:P(c.x-g.code.length*h*.31,c.y-h*.45),text:g.code,h,layer:tl,fontFamily:'Arial'})}}
 commit(out,'PLANILLA DE ABERTURAS');CORE.zoomExtents?.();
 CORE.toast(L('Planilla de aberturas: ','Opening schedule: ')+items.length+' '+L('abertura(s)','opening(s)')+(tag?L(' · rótulos en la planta',' · plan tags added'):''));
}
/* ---------- Planilla desde el 3D (con alto y antepecho reales) ---------- */
function addSchedule(p){
 const raw=Array.isArray(p?.items)?p.items.slice(0,5000):[];
 const items=raw.filter(i=>i&&(i.t==='P'||i.t==='V')&&Number(i.w)>0).map(i=>({t:i.t,w:Number(i.w),h:Number(i.h)||0,sill:Number(i.sill)||0,desc:String(i.desc||'').slice(0,48),
  level:String(i.level||'').slice(0,40),operation:String(i.operation||'').slice(0,24),leaves:Math.max(1,Math.min(8,Number(i.leaves)||1)),hinge:i.hinge==='right'?'right':i.hinge==='left'?'left':'',full:true}));
 if(!items.length)return {count:0};
 const {rows}=items.every(i=>i.full)?scheduleRowsFull(items):scheduleRows(items,true),k=1000/CORE.U[S().unit],h=.18*k;
 // Planilla viva: si la planilla del modelo ya está en el 2D, se reemplaza en su lugar (siguiendo al título si se movió).
 const KEY='openings3d',prev=S().entities.filter(e=>e.schedule3d?.key===KEY);
 let origin=placeBeside();
 if(prev.length){const t=prev.find(e=>e.schedule3d.title&&e.p),o=prev[0].schedule3d.origin;origin=P(o.x,o.y);
  if(t)origin=P(o.x+t.p.x-(o.x+t.schedule3d.anchor[0]),o.y+t.p.y-(o.y+t.schedule3d.anchor[1]));}
 const lay=tableLayer(),out=gridTable(origin,rows,{title:String(p.title||L('PLANILLA DE CARPINTERÍAS (MODELO BIM)','DOOR AND WINDOW SCHEDULE (BIM MODEL)')).slice(0,80),layer:lay,h});
 for(const e of out)e.schedule3d={key:KEY,origin:{x:origin.x,y:origin.y}};
 if(out[0]?.type==='text'){out[0].schedule3d.title=true;out[0].schedule3d.anchor=[out[0].p.x-origin.x,out[0].p.y-origin.y]}
 commit(out,prev.length?'PLANILLA DE ABERTURAS 3D (actualizada)':'PLANILLA DE ABERTURAS 3D',new Set(prev.map(e=>e.id)));
 if(!prev.length)CORE.zoomExtents?.();
 CORE.toast((prev.length?L('Planilla de aberturas actualizada: ','Opening schedule updated: '):L('Planilla de aberturas del 3D: ','3D opening schedule: '))+items.length+' '+L('abertura(s)','opening(s)'));
 return {count:items.length,replaced:prev.length>0};
}

/* Planilla genérica del modelo 3D (estructura, etc.): filas ya armadas, se reemplaza en su lugar por clave. */
function addGridSchedule(p){
 const key=String(p?.key||'').replace(/[^a-z0-9-]/gi,'').slice(0,30);if(!key)return {count:0};
 const rows=(Array.isArray(p?.rows)?p.rows:[]).slice(0,2000).map(r=>(Array.isArray(r)?r:[]).slice(0,16).map(c=>String(c??'').slice(0,80)));
 if(rows.length<2)return {count:0};
 const k=1000/CORE.U[S().unit],h=.18*k,prev=S().entities.filter(e=>e.schedule3d?.key===key);
 let origin=placeBeside();
 if(prev.length){const t=prev.find(e=>e.schedule3d.title&&e.p),o=prev[0].schedule3d.origin;origin=P(o.x,o.y);
  if(t)origin=P(o.x+t.p.x-(o.x+t.schedule3d.anchor[0]),o.y+t.p.y-(o.y+t.schedule3d.anchor[1]));}
 const out=gridTable(origin,rows,{title:String(p.title||'PLANILLA').slice(0,80),layer:tableLayer(),h});
 for(const e of out)e.schedule3d={key,origin:{x:origin.x,y:origin.y}};
 if(out[0]?.type==='text'){out[0].schedule3d.title=true;out[0].schedule3d.anchor=[out[0].p.x-origin.x,out[0].p.y-origin.y]}
 commit(out,String(p.title||'PLANILLA').slice(0,60)+(prev.length?' (actualizada)':''),new Set(prev.map(e=>e.id)));
 if(!prev.length)CORE.zoomExtents?.();
 return {count:rows.length-1,replaced:prev.length>0};
}
/* ---------- Órdenes ---------- */
const C={};const reg=(n,f)=>{for(const k of n)C[k]=f};
reg(['PLANILLAABERTURAS','TABLAABERTURAS','PLANILLAPUERTAS','DOORSCHEDULE','WINDOWSCHEDULE','OPENINGSCHEDULE','TABLAPUERTAS'],schedule2D);
reg(['PEGARTEXTO','PASTETEXT','PEGARTABLA','PASTETABLE','PEGAREXCEL'],async()=>{
 try{const text=await navigator.clipboard.readText();if(!text)return CORE.toast(L('El portapapeles está vacío','Clipboard is empty'));
  const at=S().mouse||P(0,0),rows=parseTSV(text);if(rows&&(rows.length>1||rows[0].length>1))pasteTable(rows,at);else pasteText(text,at);
 }catch(e){CORE.toast(L('Usá Ctrl+V con el cursor sobre el dibujo (el navegador no dio permiso para leer el portapapeles)','Use Ctrl+V over the drawing (clipboard permission denied)'))}
});
/* File insertion shares table style, history and the native 3D importer. */
function readDelimited(raw,mode){
 const source=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 const head=source.split('\n',1)[0].replace(/"(?:[^"]|"")*"/g,'');
 const sep=mode==='auto'?(head.includes('\t')?'\t':head.includes(';')?';':','):mode==='tab'?'\t':mode;
 if(mode==='lines'){const lines=source.trimEnd().split('\n');if(lines.length>500)throw Error('Max. 500');return lines.map(v=>[v])}
 const rows=[];let row=[],value='',quoted=false;
 for(let i=0;i<source.length;i++){
  const c=source[i];
  if(quoted&&c==='"'&&source[i+1]==='"'){value+='"';i++}
  else if(c==='"'&&(quoted||!value))quoted=!quoted;
  else if(!quoted&&(c===sep||c==='\n')){
   row.push(value);value='';
   if(c==='\n'){rows.push(row);row=[]}
   if(row.length>30||rows.length>500)throw Error('Max. 500 × 30');
  }else value+=c;
 }
 if(quoted)throw Error(L('Faltan comillas de cierre','Missing closing quote'));
 if(value||row.length)rows.push([...row,value]);
 return rows;
}
const modelFile=/\.(ifc|ifczip|step|stp|iges|igs|brep|brp|3ds|obj|stl|off|ply|glb|gltf|dae|fbx)$/i;
const tableFile=/\.(xlsx|csv|tsv|txt)$/i;
let modelQueue=Promise.resolve();
function insertModels(files,category='',direct=false){
 modelQueue=modelQueue.then(async()=>{
  window.BlacklineCAD3DLoad?.();
  for(let i=0;i<200&&!window.BlacklineCAD3D;i++)await new Promise(done=>setTimeout(done,50));
  if(!window.BlacklineCAD3D?.insertModel)throw Error(L('Recargá el editor 3D','Reload the 3D editor'));
  const errors=[];
  for(let f of files){
   try{
    if(/\.ifczip$/i.test(f.name))f=await CORE.unpackIfc(f);
    await window.BlacklineCAD3D.insertModel(f,category,direct);
   }catch(e){errors.push(f.name+' · '+e.message)}
  }
  if(errors.length)throw Error(errors.join('\n'));
 }).catch(e=>window.alert(e.message));
 return modelQueue;
}
function dropFiles(files,point){
 const active=$('cadInsertData');
 if(files.every(f=>modelFile.test(f.name))){
  active?.close();insertModels(files,'',true);return true;
 }
 if(files.some(f=>/\.(rvt|rfa|skp|max)$/i.test(f.name))){
  window.alert(L('Exportá el elemento como IFC o GLB y soltalo aquí.','Export the element as IFC or GLB and drop it here.'));return true;
 }
 if(files.length===1&&tableFile.test(files[0].name)&&(active||point)){
  if(active)active.receive(files[0]);else insertionDialog(files[0],point);
  return true;
 }
 if(active||files.some(f=>modelFile.test(f.name))){
  CORE.toast(L('Soltá una tabla o un grupo de modelos compatibles','Drop one table or a group of supported models'));return true;
 }
 return false;
}
function modelRows(){
 const items=window.BlacklineCAD3D?.inventoryRows?.(true);
 if(!items?.length)throw Error(L('Modelo 3D vacío','Empty 3D model'));
 if(items.length>=500)throw Error(L('Máximo 499 filas de datos. Usá BIMCSV.','Maximum 499 data rows. Use BIMCSV.'));
 const header=L('ID|Nombre|Clase|Nivel|Ancho (m)|Fondo (m)|Alto (m)|Material|Área neta (m²)|Vol. neto (m³)',
                'ID|Name|Class|Level|Width (m)|Depth (m)|Height (m)|Material|Net area (m²)|Net vol. (m³)');
 return [header.split('|'),...items.map(r=>r.map(v=>typeof v==='number'?+v.toFixed(5):String(v??'')))];
}
function stampInventory(list){
 const key='inventory-'+S().nextId+'-'+Date.now();
 const first=list.find(e=>e.type==='text');
 list.forEach((e,i)=>e.bimTable={key,i,total:list.length,h:first?.h});
 return list;
}
function updateInventory(){
 const groups=new Map(),chosen=new Set(S().selected),keys=new Set();
 for(const e of S().entities){
  const k=e.bimTable?.key;if(!k)continue;
  if(!groups.has(k))groups.set(k,[]);
  groups.get(k).push(e);if(chosen.has(e.id))keys.add(k);
 }
 if(!groups.size)return CORE.toast(L('Primero insertá una tabla del modelo 3D con TABLEIN','First insert a 3D model table with TABLEIN'));
 if(keys.size!==1&&groups.size!==1)return CORE.toast(L('Seleccioná una sola tabla BIM','Select just one BIM table'));
 const old=groups.get([...keys][0])||[...groups.values()][0],top=old.find(e=>e.bimTable.i===0);
 if(!top?.a||old.length!==top.bimTable.total||new Set(old.map(e=>e.bimTable.i)).size!==old.length)
  return CORE.toast(L('Tabla incompleta o duplicada. Se conserva el dibujo.','Incomplete or duplicated table. Drawing preserved.'));
 if(old.some(e=>{const layer=CORE.layerFor(e);return layer.locked||layer.frozen||layer.visible===false||e.cadHidden}))
  return CORE.toast(L('La tabla tiene objetos bloqueados u ocultos','Table has locked or hidden objects'));
 try{
  const rows=modelRows();
  if(!window.confirm(L('¿Actualizar esta tabla desde el modelo actual? Se reemplazan las ediciones manuales de la tabla.',
                       'Refresh this table from the current model? Manual table edits will be replaced.')))return;
  const list=gridTable(top.a,rows,{layer:top.layer,h:top.bimTable.h});
  commit(stampInventory(list),'BIMUPDATE',new Set(old.map(e=>e.id)));
  CORE.toast('BIMUPDATE · '+(rows.length-1)+' · Ctrl+Z');
 }catch(e){CORE.toast(e.message)}
}
reg(['BIMUPDATE','ACTUALIZARTABLA'],updateInventory);
function insertionDialog(dropped,point){
 if($('cadInsertData'))return;
 const d=document.createElement('dialog');d.id='cadInsertData';
 d.setAttribute('aria-labelledby','cadInsertTitle');
 d.innerHTML=`<style>
 #cadInsertData{margin:auto;padding:10px;width:min(356px,94vw);max-height:86vh;overflow:auto;color-scheme:dark;color:var(--cad-ui-text);background:var(--cad-ui-toolbar);border:1px solid var(--cad-ui-edge);border-radius:9px;box-shadow:0 12px 40px #0007;font:12px/1.35 system-ui}
 #cadInsertData::backdrop{background:#0004}
 #cadInsertData :is(input,button,select){font:inherit;color:inherit;background:var(--cad-ui-base);border:1px solid var(--cad-ui-edge);border-radius:5px;padding:4px 7px;max-width:100%;margin:0;min-height:0}
 #cadInsertData button{cursor:pointer}
 #cadInsertData button:hover:not(:disabled),#cadInsertData.drag #pick{background:var(--cad-ui-raised);border-color:var(--cad-ui-text)}
 #cadInsertData #dismiss{float:right;border:none;background:transparent;font-size:17px;line-height:18px;padding:0 5px}
 #cadInsertTitle{display:block;font-weight:600;line-height:20px}
 #cadInsertData #pick{width:100%;display:grid;justify-items:center;gap:3px;margin:8px 0;padding:10px 5px;border-style:dashed;background:var(--cad-ui-input)}
 #cadInsertData #pick span{display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:550}
 #cadInsertData small,#cadInsertData p{font-size:11px;color:var(--cad-ui-muted)}
 #cadInsertData p{margin:5px 0}
 #cadInsertData p:empty,#cadInsertData [hidden]{display:none!important}
 #cadInsertData td{border:1px solid var(--cad-ui-edge);padding:2px 5px;white-space:nowrap;font-size:11px}
 #cadInsertData tr:first-child{background:var(--cad-ui-raised);font-weight:600}
 #cadInsertData #anchor{margin-top:6px;display:flex;align-items:center;gap:4px}
 #cadInsertData #anchor input{min-width:0;flex:1}
 #cadInsertData footer{display:flex;align-items:center;justify-content:space-between;gap:4px;margin-top:5px}
 #cadInsertData #apply{background:var(--cad-ui-text);color:var(--cad-ui-input);font-weight:600}
 #cadInsertData #apply:disabled{color:var(--cad-ui-muted);background:transparent;opacity:.6;cursor:default}
 #cadInsertData #apply:hover:enabled{filter:brightness(.88);background:var(--cad-ui-text)}
 </style>`+
 '<button id="dismiss" aria-label="Close">×</button><strong id="cadInsertTitle">'+L('Insertar tabla o BIM','Insert table or BIM')+'</strong>'+
 '<button id="pick"><svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M10 2v11m-4-4 4 4 4-4M3 12v5h14v-5"/></svg><span>'+L('Soltá un archivo o hacé clic para elegir','Drop a file or click to browse')+'</span><small>XLSX · CSV · TSV · TXT · IFC · IFCZIP · STEP · GLB</small></button>'+
 '<input hidden type="file" accept=".xlsx,.csv,.tsv,.txt,.ifc,.ifczip,.step,.stp,.iges,.igs,.brep,.brp,.3ds,.obj,.stl,.off,.ply,.glb,.gltf,.dae,.fbx">'+
 '<select hidden id="sep" aria-label="Separator"><option value="auto">Auto</option><option value="tab">Tab</option><option>;</option><option>,</option><option>|</option><option value="lines">'+L('Una columna','One column')+'</option></select>'+
 '<select hidden id="sheet" aria-label="Sheet"></select><select hidden id="category" aria-label="IFC"></select>'+
 '<p role="status"></p><div style="overflow:auto;max-height:30vh"><table style="border-collapse:collapse;color:inherit"></table></div>'+
 '<div hidden id="anchor">'+L('Esquina superior izquierda','Top left')+' · X <input type="number" step="any" style="width:105px"> Y <input type="number" step="any" style="width:105px"></div>'+
 '<footer><button id="inventory">'+L('Tabla del modelo 3D','Table from 3D model')+'</button><button id="apply" disabled>'+L('Insertar','Insert')+'</button></footer>';
 document.body.append(d);
 const q=s=>d.querySelector(s),file=q('[type=file]'),sep=q('#sep'),sheet=q('#sheet'),category=q('#category'),apply=q('#apply'),status=q('p[role]'),table=q('table'),anchor=q('#anchor');
 const [x,y]=anchor.querySelectorAll('input'),rect=CORE.canvas.getBoundingClientRect(),origin=point||CORE.world(P(rect.width*.2,rect.height*.25));
 x.value=origin.x.toFixed(4);y.value=origin.y.toFixed(4);
 category.add(new Option(L('Todo el IFC','Entire IFC'),''));
 for(const k of 'wall door window slab roof column beam footing stair railing furniture plant'.split(' '))category.add(new Option('IFC · '+k,k));
 let rows,model,current,token=0,inventory=false;
 const label=q('#pick span'),hint=label.textContent;
 q('#pick').onclick=()=>file.click();
 d.ondragover=e=>{e.preventDefault();d.classList.add('drag')};
 d.ondragleave=e=>{if(!d.contains(e.relatedTarget))d.classList.remove('drag')};
 d.receive=f=>{d.classList.remove('drag');load(f,true,true)};
 q('button').onclick=()=>d.close();
 d.onclose=()=>{token++;d.remove()};
 function reset(){
  apply.disabled=true;table.replaceChildren();anchor.hidden=true;status.textContent='…';inventory=false;rows=null;model=null;return ++token;
 }
 function show(data){
  const cols=data.length<=500?Math.max(0,...data.map(r=>r.length)):0;
  if(data.length>500||cols>30)throw Error('Max. 500 × 30');
  if(!cols||!data.some(r=>r.some(v=>String(v??'').trim())))throw Error(L('Sin datos','No data'));
  if(data.some(r=>r.some(v=>String(v??'').length>200)))throw Error(L('Máximo 200 caracteres por celda','Maximum 200 characters per cell'));
  rows=Array.from(data,r=>Array.from(r||[],v=>String(v??'')));
  for(const row of rows.slice(0,10)){
   const tr=table.insertRow();
   for(let i=0;i<cols;i++)tr.insertCell().textContent=row[i]||'';
  }
  status.textContent=rows.length+' × '+cols+' · '+L('Vista previa de las primeras filas · líneas y textos editables','First rows · editable lines and text');
  anchor.hidden=false;apply.disabled=false;
 }
 async function load(f,initial,auto=false){
  const id=reset(),ext=f.name.split('.').pop().toLowerCase();
  try{
   if(initial){
    current=f;label.textContent=f.name;
    sheet.hidden=sep.hidden=category.hidden=true;
    sheet.replaceChildren();
   }
   if(ext==='xlsx'){
    if(f.size>20*1024*1024)throw Error('Max. 20 MB');
    if(initial){
     const names=await CORE.readSheet(f,{list:true});if(id!==token)return;
     if(!names.length)throw Error('XLSX · 0 sheets');
     names.forEach(n=>sheet.add(new Option(n.label,n.path)));sheet.hidden=false;
    }
    for(const option of auto?sheet.options:[sheet.selectedOptions[0]]){
     sheet.value=option.value;
     try{
      const data=await CORE.readSheet(f,{sheet:option.value});
      if(id!==token)return;
      show(data);break;
     }catch(e){if(id!==token)return;if(!auto||!/^No readable cells/.test(e.message)||option.index===sheet.length-1)throw e}
    }
   }else if(['txt','csv','tsv'].includes(ext)){
    if(f.size>2000000)throw Error('Max. 2 MB');
    const raw=await f.text();if(id!==token)return;
    if(initial)sep.value=ext==='tsv'?'tab':ext==='txt'&&!/[;\t|]/.test(raw)?'lines':ext==='txt'&&raw.includes('|')?'|':'auto';
    sep.hidden=false;show(readDelimited(raw,sep.value));
   }else{
    if(!modelFile.test(f.name))throw Error(L('Usá XLSX, CSV, TXT o IFC','Use XLSX, CSV, TXT or IFC'));
    if(f.size>18000000)throw Error('Max. 18 MB');
    category.hidden=!/^ifc(zip)?$/.test(ext);category.value='';model=f;
    status.textContent=L('Agregar al modelo 3D actual · coordenadas de origen','Add to current 3D model · source coordinates');apply.disabled=false;
   }
   if(auto&&id===token&&rows&&d.open)apply.click();
  }catch(e){if(id===token)status.textContent=e.message}
 }
 file.onchange=()=>{if(file.files[0])load(file.files[0],true)};
 sep.onchange=sheet.onchange=()=>load(current,false);
 q('#inventory').onclick=()=>{
  reset();label.textContent=hint;file.value='';sep.hidden=sheet.hidden=category.hidden=true;
  try{
   show(modelRows());inventory=true;
   status.textContent+=L(' · Actualizar con BIMUPDATE',' · Refresh with BIMUPDATE');
  }catch(e){status.textContent=e.message}
 };
 apply.onclick=async()=>{
  try{
   if(model){
    d.close();return insertModels([model],category.value);
   }
   if(!rows||![x.valueAsNumber,y.valueAsNumber].every(Number.isFinite))throw Error('X / Y');
   if(S().layers.find(l=>l.id===S().layerId)?.locked)throw Error(L('Capa bloqueada','Locked layer'));
   const list=gridTable(P(x.valueAsNumber,y.valueAsNumber),rows);
   commit(inventory?stampInventory(list):list,'TABLEIN');d.close();
  }catch(e){if(d.open){status.textContent=e.message;apply.disabled=false}else window.alert(e.message)}
 };
 d.showModal();if(dropped)d.receive(dropped);
}
reg(['TABLEIN','IMPORTARTABLA','INSERTARBIM','BIMIN'],()=>insertionDialog());
Object.assign(EXT.commands,C);
if(!Object.prototype.hasOwnProperty.call(EXT.commands,'TABLESTYLE'))EXT.commands.TABLESTYLE=tableStyleCommand;
if(!Object.prototype.hasOwnProperty.call(EXT.commands,'ESTILOTABLA'))EXT.commands.ESTILOTABLA=tableStyleCommand;
window.CAD2D_TABLES=Object.freeze({dropFiles,noteInternalCopy,gridTable,parseTSV,parseHTMLTable,scheduleRows,addSchedule,addGridSchedule,hasLiveSchedule:()=>S().entities.some(e=>e.schedule3d?.key==='openings3d'),MARK,commands:Object.keys(C)});
})();
