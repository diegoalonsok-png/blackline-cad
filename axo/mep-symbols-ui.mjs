import {SANITARY_SYSTEMS,SYMBOLS,cleanMepSymbol,mepSymbolGeometry,mepSymbolGroup,mepSymbolDXF,newMepSymbolId} from './mep-symbols.mjs?v=1';
import {SYSTEMS} from './mep-sheet.mjs?v=2';
const E=(name,text)=>{const n=document.createElement(name);if(text!=null)n.textContent=text;return n};
const S=(name,attrs={})=>{const n=document.createElementNS('http://www.w3.org/2000/svg',name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n};
const number=v=>v.trim()===''?null:Number(v.replace(',','.'));
function style(){
 if(document.querySelector('#mep-symbol-editor-css'))return;
 const n=E('style',`
.mep-symbol-dialog{max-width:900px;width:min(94vw,900px);max-height:86vh;overflow:auto;background:#f5f6f7;color:#17242e;border:1px solid #83909a;border-radius:8px;padding:18px;box-sizing:border-box}
.mep-symbol-dialog::backdrop{background:#0009}
.mep-symbol-dialog h2{font-size:19px;margin:0 0 10px;color:#17242e}
.mep-symbol-dialog p{font-size:13px;line-height:1.4}
.mep-symbol-dialog .mep-symbol-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}
.mep-symbol-dialog label{display:grid;gap:5px;color:#17242e;font-size:12px}
.mep-symbol-dialog input,.mep-symbol-dialog select{width:100%;min-width:0;box-sizing:border-box;min-height:34px;padding:6px;border:1px solid #8995a0;border-radius:4px;background:white;color:#17242e;font:inherit}
.mep-symbol-dialog .mep-symbol-drawing{background:white;border:1px solid #b2bcc4;border-radius:5px;height:190px;width:100%;box-sizing:border-box}
.mep-symbol-dialog .mep-symbol-note{padding:8px 10px;background:#fff4da;border-left:4px solid #987300}
.mep-symbol-dialog .mep-symbol-actions{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:12px}
.mep-symbol-dialog button{padding:8px 12px;background:#fff;color:#17242e;border:1px solid #71818d;border-radius:5px;cursor:pointer}
.mep-symbol-dialog button:disabled{opacity:.5;cursor:default}
@media(max-width:560px){.mep-symbol-dialog .mep-symbol-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
 
.mep-symbol-dialog .mep-symbol-list{display:grid;gap:6px;margin:10px 0;max-height:55vh;overflow:auto}.mep-symbol-dialog .mep-symbol-list button{text-align:left} .mep-symbol-dialog .mep-symbol-list p{margin:4px 0}
`);n.id='mep-symbol-editor-css';document.head.append(n);
}
const note=(k,t)=>({
 'diameter-not-specified':t('Missing explicit diameter(s): symbolic only.','Falta Ø explícito: sólo símbolo.'),
 'measured-arm-too-short-for-contour-review':t('Entered arm is too short for the requested outline; review.','Brazo indicado insuficiente para el contorno; revisar.'),
 'fitting-arm-symbolic':t('Entered width shown, fitting arm length is schematic.','Se muestra el ancho indicado; el largo del accesorio es simbólico.'),
 'diameter-label-only':t('Diameter is a label, not the chamber or fixture size.','El Ø es etiqueta, no la medida de la cámara o artefacto.')
})[k]||k;
/** The caller owns the native group insertion/replacement transaction. No route linking or auto-design. */
export function openMEPSymbolEditor({t,save,onCommit,existing=null,placement={},idFactory}={}){
 document.querySelector('#mep-symbol-editor')?.remove();style();
 const g=existing?.mepSymbol?existing:null,d=E('dialog');d.id='mep-symbol-editor';d.className='mep-symbol-dialog';d.setAttribute('aria-label',t('Sanitary graphic symbols','Simbología sanitaria'));
 d.append(E('h2',t(g?'Edit sanitary graphic symbol':'Sanitary graphic symbols',g?'Editar símbolo sanitario':'Simbología sanitaria')));
 const disclaimer=E('p',t('Graphic symbol only, not a physical fitting or network design. At 1:50 the explicitly entered width may be drawn as a contour. No inferred connections, diameters, slope or compliance. Review with a qualified professional; not for construction.','Sólo símbolo gráfico, no accesorio físico ni diseño de red. A 1:50 puede dibujarse el ancho expresamente indicado. No se infieren conexiones, diámetros, pendiente ni cumplimiento. Revisar con profesional habilitado; no apto para obra.'));disclaimer.className='mep-symbol-note';d.append(disclaimer);
 const grid=E('div');grid.className='mep-symbol-grid';const initial=g?.mepSymbol||{};
 const select=(label,opts,value)=>{const n=E('select');n.setAttribute('aria-label',label);for(const [id,title] of opts){const a=E('option',title);a.value=id;n.append(a)}n.value=value??opts[0][0];const l=E('label');l.append(E('span',label),n);grid.append(l);return n};
 const input=(label,value,decimal=false)=>{const n=E('input');n.type='text';n.maxLength=120;if(decimal)n.inputMode='decimal';n.value=value??'';n.setAttribute('aria-label',label);const l=E('label');l.append(E('span',label),n);grid.append(l);return n};
 const kind=select(t('Symbol family','Familia simbólica'),Object.entries(SYMBOLS).map(([k,v])=>[k,t(v.en,v.es)]),initial.kind);
 const system=select(t('System','Sistema'),SANITARY_SYSTEMS.map(k=>[k,t(SYSTEMS[k].en,SYSTEMS[k].es)]),initial.system);
 const role=select(t('Graphic role','Rol gráfico'),[['',t('Unspecified','Sin indicar')],['main',t('Main','Principal')],['branch',t('Branch','Ramal')]],initial.role||'');
 const scale=select(t('Preview / DXF paper scale','Escala gráfica / DXF'),[['100','1:100'],['50','1:50']],'100');
 const diameter=input(t('Entered Ø (mm)','Ø indicado (mm)'),initial.diameterM!=null?String(initial.diameterM*1000):'',true);
 const other=input(t('Second / branch Ø (mm)','Segundo Ø / ramal (mm)'),initial.otherDiameterM!=null?String(initial.otherDiameterM*1000):'',true);
 const arm=input(t('Measured arm (m, optional)','Brazo medido (m, opcional)'),initial.armM,true);
 const length=input(t('Measured straight run (m)','Tramo recto medido (m)'),initial.lengthM,true);
 const tag=input(t('Tag','Etiqueta'),initial.tag),mat=input(t('Material (provided)','Material (indicado)'),initial.material),slope=input(t('Slope i= (provided)','Pendiente i= (indicada)'),initial.slope);
 const origin=select(t('Source of values','Origen de valores'),[['user-entered',t('User-entered','Ingresado por usuario')],['explicit-source',t('Explicit drawing reference','Referencia explícita de plano')]],initial.source);
 const ref=input(t('Source reference','Referencia de origen'),initial.sourceRef);
 const colour=input(t('Colour #RRGGBB (optional)','Color #RRGGBB (opcional)'),initial.rgb);
 const x=input('X (m)',g?.x??placement.x??0,true),y=input('Y (m)',g?.y??placement.y??0,true),z=input(t('Drawing level Z (m)','Nivel de dibujo Z (m)'),g?.z??placement.z??0,true),r=input(t('Rotation (°)','Giro (°)'),g?.r??placement.r??0,true);
 d.append(grid);
 const svg=S('svg',{class:'mep-symbol-drawing',role:'img','aria-label':t('Graphic preview','Vista previa gráfica'),preserveAspectRatio:'xMidYMid meet'}),status=E('p'),tags=E('p');status.setAttribute('aria-live','polite');d.append(svg,status,tags);
 const actions=E('div');actions.className='mep-symbol-actions';const cancel=E('button',t('Close','Cerrar')),export_=E('button',t('Download native block DXF','Descargar bloque DXF nativo')),commit=E('button',t(g?'Update graphic symbol':'Insert graphic symbol',g?'Actualizar símbolo gráfico':'Insertar símbolo gráfico'));[cancel,export_,commit].forEach(b=>b.type='button');cancel.onclick=()=>d.close();actions.append(cancel,export_);if(onCommit)actions.append(commit);d.append(actions);
 const localId=initial.id||idFactory?.()||newMepSymbolId();
 const read=()=>{
  const diameterN=number(diameter.value),otherN=other.disabled?null:number(other.value),armN=arm.disabled?null:number(arm.value),lengthN=length.disabled?null:number(length.value),coords=[x,y,z,r].map(q=>number(q.value));
  if([diameterN,otherN,armN,lengthN].some(n=>n!==null&&(!Number.isFinite(n)||n<=0)))return {err:t('Optional measures must be positive numbers or blank.','Las medidas opcionales deben ser números positivos o quedar en blanco.')};
  if((diameterN||0)>10000||(otherN||0)>10000||(armN||0)>1000||(lengthN||0)>1000)return {err:t('Entered measure exceeds this graphic editor’s supported bounds.','La medida indicada excede los límites de este editor gráfico.')};
  if(coords.some(n=>n===null||!Number.isFinite(n)))return {err:t('Enter finite X, Y, Z datum and rotation.','Ingresá X, Y, cota Z y giro numéricos.')};
  if(colour.value&&!/^#[0-9a-f]{6}$/i.test(colour.value.trim()))return {err:t('Enter a hex colour #RRGGBB or leave blank.','Ingresá un color hexadecimal #RRGGBB o dejalo vacío.')};
  if(origin.value==='explicit-source'&&!ref.value.trim())return {err:t('Enter the actual drawing/source reference.','Ingresá la referencia real del plano/origen.')};
  const v=cleanMepSymbol({kind:kind.value,system:system.value,id:localId,role:role.value,diameterM:diameterN==null?null:diameterN/1000,otherDiameterM:otherN==null?null:otherN/1000,armM:armN,lengthM:lengthN,tag:tag.value,material:mat.value,slope:slope.value,source:origin.value,sourceRef:ref.value,rgb:colour.value.trim()});
  if(!v)return {err:t('Measured graphic run requires a length; verify selected family and system.','El tramo gráfico medido requiere largo; verificá familia y sistema.')};
  return {v,place:{x:coords[0],y:coords[1],z:coords[2],r:coords[3]},G:mepSymbolGeometry(v,+scale.value)};
 };
 const render=()=>{
  const k=kind.value;other.disabled=!['tee','reducer'].includes(k);arm.disabled=!['elbow90','elbow45','tee','reducer','valve'].includes(k);length.disabled=k!=='run';
  svg.replaceChildren();tags.textContent='';const q=read();commit.disabled=export_.disabled=!!q.err;if(q.err){status.textContent=q.err;return}
  const G=q.G,C=q.v.rgb||SYSTEMS[q.v.system].colour,points=G.paths.flatMap(p=>p.pts),xx=points.map(p=>p[0]),yy=points.map(p=>p[1]),lo=[Math.min(...xx),Math.min(...yy)],hi=[Math.max(...xx),Math.max(...yy)],pad=Math.max(.8,Math.max(hi[0]-lo[0],hi[1]-lo[1])*.13);
  svg.setAttribute('viewBox',[lo[0]-pad,-hi[1]-pad,Math.max(1,hi[0]-lo[0]+pad*2),Math.max(1,hi[1]-lo[1]+pad*2)].join(' '));
  for(const p of G.paths){const poly= p.closed?'polygon':'polyline';svg.append(S(poly,{points:p.pts.map(([x,y])=>x+','+(-y)).join(' '),fill:'none',stroke:C,'stroke-width':p.role==='branch'&&G.mode==='symbolic'?Math.min(.32,G.strokeMM):G.strokeMM,'stroke-linejoin':'round','stroke-linecap':'round'}))}
  status.textContent=(G.mode==='explicit-width-outline'?t('Entered graphic width / double contour','Ancho gráfico indicado / doble contorno'):t('Conventional symbolic drawing','Dibujo simbólico convencional'))+(G.notes.length?' · '+G.notes.map(k=>note(k,t)).join(' · '):'');
  tags.textContent=G.label.join(' · ');
 };
 for(const n of grid.querySelectorAll('input,select'))n.addEventListener('input',render);
 commit.onclick=()=>{const q=read();if(q.err)return;const piece=mepSymbolGroup(q.v,q.place);if(piece&&onCommit){onCommit(piece,g);d.close()}};
 export_.onclick=()=>{const q=read();if(q.err)return;const data=mepSymbolDXF(q.v,{...q.place,scale:+scale.value});if(data)save(data,'blackline-mep-'+q.v.kind+'-'+scale.value+'.dxf','application/dxf')};
 d.addEventListener('keydown',e=>e.stopPropagation());d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal();render();return d;
}

/** Model-local list remains accessible when the source graphic layer is hidden in the architectural model. */
export function openMEPSymbolManager({t,items=[],onNew,onEdit,layerVisible,onToggleLayer}){
 document.querySelector('#mep-symbol-manager')?.remove();style();const d=E('dialog');d.id='mep-symbol-manager';d.className='mep-symbol-dialog';d.setAttribute('aria-label',t('Sanitary symbols in this drawing','Símbolos sanitarios en este dibujo'));
 d.append(E('h2',t('Sanitary symbols in this drawing','Símbolos sanitarios en este dibujo')),E('p',t('Graphic layer only; edit each explicitly placed item or add a new symbol. The layer can stay hidden in ordinary architecture views; MEP sheets use its symbols if the system is enabled.','Sólo capa gráfica; editá cada pieza explícita o agregá un símbolo. La capa puede quedar oculta en las vistas arquitectónicas; las láminas MEP muestran sus símbolos si el sistema está activado.')));
 const search=E('input');search.type='search';search.placeholder=t('Find tag, family or source reference','Buscar etiqueta, familia o referencia');search.setAttribute('aria-label',search.placeholder);d.append(search);
 const list=E('div');list.className='mep-symbol-list';d.append(list);
 const close=()=>{d.close();d.remove()},render=()=>{list.replaceChildren();const q=search.value.trim().toLowerCase(),R=items.filter(({piece})=>{const v=piece.mepSymbol;return [SYMBOLS[v.kind]?.en,SYMBOLS[v.kind]?.es,v.tag,v.sourceRef,v.system].join(' ').toLowerCase().includes(q)});for(const {index,piece} of R.slice(0,500)){const v=piece.mepSymbol,b=E('button',[t(SYMBOLS[v.kind].en,SYMBOLS[v.kind].es),v.tag,t(SYSTEMS[v.system].en,SYSTEMS[v.system].es),'('+[piece.x,piece.y,piece.z].map(n=>Number(n||0).toFixed(2)).join(', ')+')'].filter(Boolean).join(' · '));b.type='button';b.dataset.mepSymbolItem=String(index);b.onclick=()=>{close();onEdit(index)};list.append(b)}if(!R.length)list.append(E('p',t('No matching explicit symbols.','No hay símbolos explícitos coincidentes.')));if(R.length>500)list.append(E('p',t('Showing the first 500; use the search filter.','Se muestran los primeros 500; usá la búsqueda.')))};
 search.oninput=render;render();
 const bar=E('div');bar.className='mep-symbol-actions';const x=E('button',t('Close','Cerrar')),add=E('button',t('New graphic symbol','Nuevo símbolo gráfico'));x.type=add.type='button';x.onclick=close;add.onclick=()=>{close();onNew()};bar.append(x);
 if(onToggleLayer){const b=E('button');b.type='button';const set=visible=>b.textContent=visible?t('Hide MEP source in model','Ocultar origen MEP en modelo'):t('Show MEP source in model','Mostrar origen MEP en modelo');set(layerVisible);b.onclick=()=>set(onToggleLayer());bar.append(b)}
 bar.append(add);d.append(bar);d.addEventListener('keydown',e=>e.stopPropagation());d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal();return d;
}
