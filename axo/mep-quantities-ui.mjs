import {SYMBOLS} from './mep-symbols.mjs?v=1';
import {SYSTEMS,REGION_REFERENCES,mepProfile} from './mep-sheet.mjs?v=2';
import {mepQuantities,CIRCUIT_FIELDS,cleanCircuitRows} from './mep-quantities.mjs?v=2';

const fmt=(x,num)=>x==null?'—':num(x,3);
const title=t=>t('Installations · geometric takeoff and circuit register','Instalaciones · cómputo geométrico y registro de circuitos');
const source=(x,t)=>x==='graphic-2d'?t('Graphic source trace (2D)','Trazado gráfico de origen (2D)'):x==='explicit-graphic-run'?t('Explicit graphic run (2D)','Tramo gráfico indicado (2D)'):t('Modeled centerline','Eje modelado');
const name=(x,t)=>SYSTEMS[x]?t(SYSTEMS[x].en,SYSTEMS[x].es):t('Unassigned','Sin sistema asignado');
const floor=(x,t,num)=>x==null?t('Unassigned','Sin nivel asignado'):num(x,2)+' m';
const kind=(x,t)=>({water:t('Water-pipe family','Familia cañería de agua'),downpipe:t('Vertical pipe family','Familia bajada'),duct:t('Duct family','Familia conducto'),graphic:t('Graphic trace','Trazo gráfico'),'graphic-run':t('Explicit graphic run','Tramo gráfico indicado'),'review-overlap':t('Conflicting overlap · review','Solape con conflicto · revisar'),light:t('Light fixture','Luminaria'),socket:t('Socket','Tomacorriente'),board:t('Board','Tablero'),wc:t('Toilet','Inodoro'),bidet:t('Bidet','Bidé'),basin:t('Washbasin','Lavatorio'),tub:t('Bathtub','Bañadera'),shower:t('Shower','Ducha'),heater:t('Water heater','Termotanque'),radiator:t('Radiator','Radiador'),aircon:t('AC unit','Aire acondicionado'),sprinkler:t('Sprinkler','Rociador'),waterHeater:t('Water heater','Termotanque'),laundrySink:t('Laundry sink','Pileta lavadero'),vanitoryDoble:t('Double vanity assembly','Conjunto vanitory doble'),tocador:t('Vessel basin assembly','Conjunto tocador'),duchaFija:t('Walk-in shower assembly','Conjunto ducha fija')})[x]||x;
const symbolName=(x,t)=>SYMBOLS[x]?t(SYMBOLS[x].en,SYMBOLS[x].es):x;
const issue=(q,t)=>({'coincident-symbol':t('Coincident same-type graphic symbol omitted; review intent/size.','Símbolo gráfico idéntico coincidente omitido; revisar intención/medida.'),'symbol-display-transform':t('Graphic scaling/tilt does not change explicitly entered dimensions.','Escala/inclinación gráfica no cambia las medidas indicadas.'),'symbol-metadata-missing':t('Graphic symbol without valid type; strokes are not route length.','Símbolo gráfico sin tipo válido; sus líneas no se computan como recorrido.'), 'unclassified-route':t('Route has no explicit system layer.','Recorrido sin capa de sistema explícita.'),'route-geometry-required':t('No explicit centerline/height/section; default display not measured.','Falta eje/altura/sección explícitos; no se mide la geometría de ejemplo.'),'route-size-unknown':t('Diameter/section unspecified.','Diámetro/sección no indicado.'),'coincident-fixture':t('Identical coincident fixture omitted; check intent.','Se omitió un artefacto idéntico coincidente; revisar.'),'source-tags-not-circuit-assignment':t('Source text labels are not circuit assignments.','Los textos de origen no asignan circuitos.'),'conflicting-overlap':t('Coincident routes have incompatible type/size; unique length retained as REVIEW.','Recorridos coincidentes con tipo/medida incompatibles; longitud única en REVISAR.'),'floor-unassigned':t('Below the first declared floor; unassigned.','Por debajo del primer nivel declarado; sin nivel.') })[q.code]||q.detail;
const note=t=>t('2D source geometry can include symbols or annotation. It is not confirmed pipe, duct or conductor length; its 3D value is intentionally blank. Modeled centerlines are geometric length, not material quantities. Coincident collinear intervals are counted once per system/floor/source. Separate source traces and modeled routes may represent the same installation; do not add them. Explicit graphic fitting symbols are counted as objects, not line lengths; a manually measured graphic run is a separate 2D category, never verified installed material. Circuit fields are supplied by the user; no automatic sizing, connectivity, load, protection, compliance or safety certification. Not for construction execution. Review with a qualified professional.','La geometría 2D de origen puede incluir símbolos o anotaciones. No es longitud confirmada de tubería, conducto o conductor; el valor 3D queda en blanco. Los ejes modelados son longitud geométrica, no cantidades de materiales. Los intervalos colineales coincidentes se cuentan una vez por sistema/nivel/origen. Trazados de origen y recorridos modelados pueden representar la misma instalación; no sumarlos. Los símbolos gráficos de accesorios se cuentan como objetos, no por sus líneas; los tramos gráficos medidos ingresados son una categoría 2D separada, no material instalado verificado. Los datos de circuitos los ingresa el usuario. No se calcula dimensionamiento, conectividad, carga, protecciones, cumplimiento ni certificación de seguridad. No apto para ejecución de obra. Revisar con un profesional habilitado.');
const labels=t=>[t('Circuit ID','Circuito ID'),t('Floor / level','Nivel / planta'),t('Description','Descripción'),t('Cable type','Tipo de cable'),t('Section mm²','Sección mm²'),t('Voltage V','Tensión V'),t('Current A','Corriente A'),t('Protection','Protección'),t('Source reference / note','Referencia de origen / nota')];
const quote=v=>{let s=v==null?'':String(v);if(typeof v==='string'&&/^\s*[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
const csvRow=r=>r.map(quote).join(';');
export function mepCSV(D,circuits,t,profile={}){
 const H=[t('Section','Sección'),t('Level m','Nivel m'),t('System','Sistema'),t('Source / type','Origen / tipo'),t('2D m','2D m'),t('3D m','3D m'),t('Unique detail m','Detalle único m'),t('Diameter m','Diámetro m'),t('Section m','Sección m'),t('Count','Cantidad'),t('Original layers / source refs','Capas / referencias de origen'),t('Notes','Notas')],rows=[H];
 for(const q of D.rows){
  rows.push([t('Summary','Resumen'),q.floor,name(q.system,t),source(q.source,t),q.projectedM,q.true3DM,null,null,null,null,q.layers.join(' | '),t('Graphic/source colours: ','Colores de origen: ')+(q.colours.join(' | ')||q.legend)+' · '+t('Overlap removed m: ','Solape descontado m: ')+q.overlapRemovedM]);
  for(const r of q.details)rows.push([t('Detail','Detalle'),q.floor,name(q.system,t),kind(r.meta.kind,t),null,null,r.length,r.meta.diameter,r.meta.section,null,compactRefs(r.refs),q.source]);
  for(const r of q.details)for(const ref of new Set(r.refs))rows.push([t('Source reference','Referencia de origen'),q.floor,name(q.system,t),kind(r.meta.kind,t),null,null,null,r.meta.diameter,r.meta.section,null,ref,source(q.source,t)+' · '+(D.refs[ref]||'')]);
 }
 for(const r of D.fixtures)rows.push([t('Fixture','Artefacto'),r.floor,name(r.system,t),kind(r.kind,t),null,null,null,null,null,r.count,compactRefs(r.refs),t('Explicit native item','Pieza nativa explícita')]);
 for(const q of D.symbols||[]){const n=t('Graphic symbol; not physical fitting','Símbolo gráfico; no accesorio físico')+' · '+t('Second Ø m: ','Segundo Ø m: ')+(q.otherDiameter??'—')+' · '+q.source;rows.push([t('Graphic symbol','Símbolo gráfico'),q.floor,name(q.system,t),symbolName(q.kind,t),null,null,null,q.diameter,null,q.count,compactRefs(q.refs),n]);for(const ref of new Set(q.refs))rows.push([t('Source reference','Referencia de origen'),q.floor,name(q.system,t),symbolName(q.kind,t),null,null,null,q.diameter,null,null,ref,D.refs[ref]||''])}
 for(const q of D.fixtures)for(const ref of new Set(q.refs))rows.push([t('Source reference','Referencia de origen'),q.floor,name(q.system,t),kind(q.kind,t),null,null,null,null,null,null,ref,D.refs[ref]||'']);
 for(const q of D.issues)rows.push([t('Review','Revisar'),null,null,q.code,null,null,null,null,null,null,q.ref,issue(q,t)]);
 rows.push([t('Note','Nota'),null,null,null,null,null,null,null,null,null,null,note(t)]);
 const P=mepProfile(profile);rows.push([t('User-selected region/profile (reference only)','Región/perfil elegido (sólo referencia)'),null,null,REGION_REFERENCES[P.region]?.name||'',null,null,null,null,null,null,P.jurisdiction,P.edition]);
 rows.push([],labels(t).concat(t('Provenance','Procedencia')));
 for(const r of cleanCircuitRows(circuits))rows.push([...CIRCUIT_FIELDS.map(k=>r[k]),t('User-entered · review','Ingresado por usuario · revisar')]);
 return '\ufeff'+rows.map(csvRow).join('\r\n');
}
const E=(tag,txt)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=String(txt);return n};
function table(headers,rows){
 const wrap=E('div'),tb=E('table'),head=E('thead'),h=E('tr');wrap.className='mep-q-scroll';
 for(const s of headers){const q=E('th',s);q.scope='col';h.append(q)}head.append(h);tb.append(head);
 const body=E('tbody');for(const row of rows){const tr=E('tr');for(const v of row)tr.append(E('td',v));body.append(tr)}tb.append(body);wrap.append(tb);return wrap;
}
const compactRefs=a=>a.length>8?a.slice(0,8).join(' · ')+' … ('+a.length+')':a.join(' · ');
function style(){
 if(document.querySelector('#mep-quantities-css'))return;
 const css=E('style',`
#mep-quantities-report{width:min(96vw,1200px);max-height:87vh;padding:20px;box-sizing:border-box;border:1px solid #646c72;background:#f5f6f7;color:#14232d;border-radius:8px;overflow:auto}
#mep-quantities-report::backdrop{background:#0009}
#mep-quantities-report p{font-size:13px;line-height:1.45}
#mep-quantities-report h2{margin:0;font-size:20px;flex:1;color:#17242e}
#mep-quantities-report h3{margin:20px 0 8px;color:#17242e;font-size:16px}
#mep-quantities-report .mep-q-header,#mep-quantities-report .mep-q-footer{position:static;display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 12px;padding:0;min-height:0;height:auto;width:auto;background:transparent}
#mep-quantities-report .mep-q-scroll{overflow-x:auto}
#mep-quantities-report table{width:100%;border-collapse:collapse;font-size:12px;color:#17242e}
#mep-quantities-report td,#mep-quantities-report th{padding:7px;border:1px solid #b9c0c6;text-align:left;vertical-align:top;overflow-wrap:anywhere}
#mep-quantities-report th{background:#e7ebee}
#mep-quantities-report button{padding:8px 12px;border:1px solid #80919d;border-radius:5px;background:#fff;color:#152936;cursor:pointer}
#mep-quantities-report input{width:100%;min-width:90px;font:inherit;padding:6px;border:1px solid #8395a2;border-radius:3px;background:white;color:#17242e;box-sizing:border-box}
#mep-quantities-report .mep-q-profile{display:flex;align-items:center;gap:7px;flex-wrap:wrap;font-size:13px} #mep-quantities-report .mep-q-profile input{width:auto;max-width:180px} #mep-quantities-report .mep-q-profile select{background:white;color:#14232d;padding:6px;border:1px solid #80919d;border-radius:3px} #mep-quantities-report .mep-print-cell{display:none}
#mep-quantities-report .mep-warning{padding:10px;background:#fff4da;border-left:4px solid #987300}
@media print{.printing-mepq body>:not(#mep-quantities-report){display:none!important}.printing-mepq,.printing-mepq body{background:white!important;height:auto!important;overflow:visible!important}.printing-mepq #mep-quantities-report{display:block!important;position:static!important;width:100%!important;max-width:none!important;max-height:none!important;margin:0!important;padding:0!important;overflow:visible!important;border:0!important;background:#fff!important}.printing-mepq #mep-quantities-report .mep-q-scroll{overflow:visible!important}.printing-mepq #mep-quantities-report input,.printing-mepq #mep-quantities-report select,.printing-mepq #mep-quantities-report button,.printing-mepq #mep-quantities-report .mep-noprint{display:none!important}.printing-mepq #mep-quantities-report .mep-print-cell{display:inline}.printing-mepq #mep-quantities-report td,.printing-mepq #mep-quantities-report th{padding:3px;font-size:9px}.printing-mepq #mep-quantities-report tr{break-inside:avoid}.printing-mepq #mep-quantities-report::backdrop{display:none!important}}
 `);css.id='mep-quantities-css';document.head.append(css);
}
export function openMEPQuantityReport({model,spec,levels,circuits,profile,t,num,save,onSaveCircuits}){
 document.querySelector('#mep-quantities-report')?.remove();style();
 const D=mepQuantities(model,{spec,levels,circuits}),dlg=E('dialog');dlg.id='mep-quantities-report';dlg.setAttribute('aria-label',title(t));
 const header=E('div'),close=E('button',t('Close','Cerrar'));header.className='mep-q-header';close.type='button';close.onclick=()=>dlg.close();header.append(E('h2',title(t)),close);dlg.append(header);
 const warning=E('p',note(t));warning.className='mep-warning';dlg.append(warning);
 const P=mepProfile(profile),profileRow=E('div'),region=E('select'),jur=E('input'),edition=E('input'),profilePrint=E('span');profileRow.className='mep-q-profile';profilePrint.className='mep-print-cell';
 const blank=E('option',t('Unspecified','Sin indicar'));blank.value='';region.append(blank);for(const [id,r] of Object.entries(REGION_REFERENCES)){const q=E('option',r.name);q.value=id;region.append(q)}region.value=P.region;region.setAttribute('aria-label',t('Region','Región'));
 jur.value=P.jurisdiction;edition.value=P.edition;jur.maxLength=36;edition.maxLength=20;jur.placeholder=t('Jurisdiction','Jurisdicción');edition.placeholder=t('Edition / reference','Edición / referencia');jur.setAttribute('aria-label',jur.placeholder);edition.setAttribute('aria-label',edition.placeholder);
 const readProfile=()=>mepProfile({region:region.value,jurisdiction:jur.value,edition:edition.value}),label=E('span',t('Region/profile (reference only): ','Región/perfil (sólo referencia): '));
 const showProfile=()=>{const q=readProfile();profilePrint.textContent=[REGION_REFERENCES[q.region]?.name,q.jurisdiction,q.edition].filter(Boolean).join(' · ')||t('Unspecified','Sin indicar')};showProfile();for(const q of [region,jur,edition])q.addEventListener('input',showProfile);profileRow.append(label,region,jur,edition,profilePrint);dlg.append(profileRow);
 if(D.levelsEstimated)dlg.append(E('p',t('No declared plan levels supplied; reference datum 0 m used for the inventory.','No se indicaron niveles de planta; se usó la referencia 0 m para el inventario.')));
 dlg.append(E('h3',t('Lengths by system and level','Longitudes por sistema y nivel')));
 const summary=D.rows.map(q=>[floor(q.floor,t,num),name(q.system,t),source(q.source,t),fmt(q.projectedM,num),fmt(q.true3DM,num),fmt(q.overlapRemovedM,num),q.layers.join(' · '),q.colours.join(' · ')||q.legend]);
 dlg.append(table([t('Level','Nivel'),t('System','Sistema'),t('Source','Origen'),t('2D m','2D m'),t('3D m','3D m'),t('Overlap removed m','Solape descontado m'),t('Original layers','Capas originales'),t('Colour / legend','Color / leyenda')],summary));
 if(!summary.length)dlg.append(E('p',t('No explicitly classified installation geometry to measure.','No hay geometría de instalaciones con clasificación explícita para medir.')));
 dlg.append(E('h3',t('Unique segments by known type / size','Tramos únicos por tipo / medida conocidos')));
 dlg.append(table([t('Level','Nivel'),t('System','Sistema'),t('Source','Origen'),t('Kind','Tipo'),t('Unique length m','Longitud única m'),t('Diameter m','Diámetro m'),t('Section m','Sección m'),t('Source references','Referencias de origen')],D.rows.flatMap(q=>q.details.map(r=>[floor(q.floor,t,num),name(q.system,t),source(q.source,t),kind(r.meta.kind,t),fmt(r.length,num),fmt(r.meta.diameter,num),fmt(r.meta.section,num),compactRefs(r.refs)]))));
 dlg.append(E('h3',t('Explicit native fixtures / assemblies','Artefactos / conjuntos nativos explícitos')));
 dlg.append(table([t('Level','Nivel'),t('System','Sistema'),t('Native item','Pieza nativa'),t('Count','Cantidad'),t('Source references','Referencias de origen')],D.fixtures.map(r=>[floor(r.floor,t,num),name(r.system,t),kind(r.kind,t),r.count,compactRefs(r.refs)])));
 if(!D.fixtures.length)dlg.append(E('p',t('No native fixture identities confirmed. Imported graphic symbols are not counted.','No se confirmaron identidades nativas de artefactos. Los símbolos gráficos importados no se cuentan.')));
 if(D.symbols?.length){dlg.append(E('h3',t('Explicit typed graphic symbols (not physical fittings)','Símbolos gráficos tipados explícitos (no accesorios físicos)')));dlg.append(table([t('Level','Nivel'),t('System','Sistema'),t('Graphic symbol','Símbolo gráfico'),t('Diameter m','Diámetro m'),t('Second Ø m','Segundo Ø m'),t('Count','Cantidad'),t('Origin','Origen'),t('Source references','Referencias de origen')],D.symbols.map(q=>[floor(q.floor,t,num),name(q.system,t),symbolName(q.kind,t),fmt(q.diameter,num),fmt(q.otherDiameter,num),q.count,q.source==='explicit-source'?t('Drawing reference','Referencia de plano'):t('User-entered','Ingresado por usuario'),compactRefs(q.refs)])))}

 dlg.append(E('h3',t('Review / uncertainties','Revisión / incertidumbres')));
 dlg.append(table([t('Reference','Referencia'),t('Observation','Observación')],D.issues.map(q=>[q.ref,issue(q,t)])));
 if(!D.issues.length)dlg.append(E('p',t('No recorded data issues; this is not technical approval.','No se registraron incidencias de datos; esto no implica aprobación técnica.')));
 dlg.append(E('h3',t('Circuit register · user-entered, not calculated','Registro de circuitos · ingresado por usuario, no calculado')));
 dlg.append(E('p',t('Add only known circuits. Leave unspecified values blank; no association with nearby drawing geometry is inferred.','Agregá sólo los circuitos conocidos. Dejá en blanco los datos no especificados; no se infiere asociación con geometría cercana.')));
 const card=table(labels(t).concat(t('Remove','Quitar')),[]),body=card.querySelector('tbody');card.querySelector('th:last-child').className='mep-noprint';
 const read=()=>cleanCircuitRows([...body.rows].map(tr=>Object.fromEntries(CIRCUIT_FIELDS.map((k,i)=>[k,tr.cells[i].querySelector('input').value]))));
 const addRow=(r={})=>{
  if(body.rows.length>=500)return;
  const tr=E('tr');CIRCUIT_FIELDS.forEach((k,i)=>{const cell=E('td'),input=E('input'),out=E('span');input.type='text';input.maxLength=100;input.value=r[k]||'';input.setAttribute('aria-label',labels(t)[i]);if(['sectionMm2','voltageV','currentA'].includes(k))input.inputMode='decimal';out.className='mep-print-cell';out.textContent=input.value;input.addEventListener('input',()=>{out.textContent=input.value});cell.append(input,out);tr.append(cell)});
  const cell=E('td'),remove=E('button',t('Remove','Quitar'));cell.className='mep-noprint';remove.type='button';remove.onclick=()=>tr.remove();cell.append(remove);tr.append(cell);body.append(tr);
 };
 D.circuits.forEach(addRow);dlg.append(card);
 const footer=E('div'),add=E('button',t('Add circuit','Agregar circuito')),csv=E('button',t('Download editable CSV','Descargar CSV editable')),pdf=E('button',t('Print or save PDF','Imprimir o guardar PDF'));footer.className='mep-q-footer';add.type=csv.type=pdf.type='button';add.onclick=()=>addRow();csv.onclick=()=>save(mepCSV(D,read(),t,readProfile()),'blackline-axo-mep-quantities.csv','text/csv;charset=utf-8');
 pdf.onclick=()=>{showProfile();for(let i=0;i<body.rows.length;i++){const tr=body.rows[i],raw=Object.fromEntries(CIRCUIT_FIELDS.map((k,j)=>[k,tr.cells[j].querySelector('input').value])),clean=cleanCircuitRows([raw])[0]||{};for(let j=0;j<CIRCUIT_FIELDS.length;j++){const cell=tr.cells[j];cell.querySelector('.mep-print-cell').textContent=clean[CIRCUIT_FIELDS[j]]||''}}document.documentElement.classList.add('printing-mepq');try{window.print()}finally{document.documentElement.classList.remove('printing-mepq')}};
 footer.append(add,csv,pdf);
 if(onSaveCircuits){const keep=E('button',t('Save circuit register','Guardar registro de circuitos'));keep.type='button';keep.onclick=()=>{onSaveCircuits(read());keep.textContent=t('Saved','Guardado')};footer.append(keep)}
 else dlg.append(E('p',t('Circuit edits are stored in this report only until exported.','Las ediciones de circuitos se conservan en esta planilla hasta exportarla.')));
 dlg.append(footer);dlg.addEventListener('keydown',e=>e.stopPropagation());dlg.addEventListener('close',()=>dlg.remove());document.body.append(dlg);dlg.showModal();return dlg;
}
