/* One floor-plan page at a time, explicit scale; no remote processing. */
(()=>{
'use strict';
const $=id=>document.getElementById(id),T=globalThis.BlacklinePlanTrace,A=globalThis.BlacklinePlanArchitecture,C=globalThis.BlacklinePlanCalibration,F=globalThis.BlacklinePlanLoop;
let lang=new URLSearchParams(location.search).get('lang')==='es'?'es':'en';
const L=(a,b)=>lang==='es'?a:b,source=document.createElement('canvas'),preview=$('preview');
let file=null,pdf=null,pdfPage=1,renderScale=1,method='raster',points=[],points2=[],marking=false,markTarget=1,drawing=null,busy=false;
let statusPair=null,statusError=false,loopState=null,loopRunning=false,loopCancel=false,loopRevision=0,transfer=null,vectorAPI=null;
const parseCAD=text=>CAD2DDxfParser.parse(text,{explodeInserts:true,tagBlocks:true});
function status(es,en,error=false){statusPair=[es,en];statusError=error;$('status').textContent=L(es,en);$('status').classList.toggle('error',error)}
function translate(){
 document.documentElement.lang=lang;for(const n of document.querySelectorAll('[data-es]')){n.dataset.en??=n.textContent;n.textContent=L(n.dataset.es,n.dataset.en)}
 $('language').textContent=L('English','Español');$('back').href='/convert/?lang='+lang;$('mind').href='/mind/?lang='+lang;if(!$('mind-result').hidden&&$('mind-result').dataset.token)$('mind-result').href='/mind/?lang='+lang+'#mind-result='+$('mind-result').dataset.token;
 deskLabels();
 if(statusPair)status(...statusPair,statusError);renderLoop();update();
}
function refValue(n){const key=n===1?'':'2';return {kind:$('referenceType'+key).value,points:n===1?points:points2,metres:Number($('metres'+key).value)*($('units'+key).value==='cm'?.01:1)}}
function calibrationNow(){return C.resolve(refValue(1),$('secondaryEnabled').checked?refValue(2):null,$('confirmEstimated').checked)}
function referenceHint(n){
 const key=n===1?'':'2',kind=$('referenceType'+key).value,h=$('referenceHint'+key);
 h.hidden=C.measured(kind);
 h.textContent=kind==='door-estimate'?L('Marcá el ancho libre de la puerta, no el arco. 75 cm es un ejemplo editable, no una medida universal: verificá la abertura.','Mark the clear doorway width, not its swing arc. 75 cm is an editable example, not a universal measurement: verify the opening.'):L('Marcá el ancho o largo exacto del inodoro que corresponde al valor ingresado. Consultá la medida del modelo: no hay una medida universal.','Mark the actual width or length of the toilet matching the entered value. Check the specific model dimension: there is no universal size.');
}
function updateCalibration(){
 const c=calibrationNow(),secondary=$('secondaryEnabled').checked,possibleEstimate=c.estimated??(!C.measured($('referenceType').value)&&(!secondary||!C.measured($('referenceType2').value)));
 $('referenceTwo').hidden=!secondary;$('estimateConfirmation').hidden=!possibleEstimate;
 $('referenceType').disabled=$('units').disabled=$('secondaryEnabled').disabled=busy;
 $('referenceType2').disabled=$('units2').disabled=$('metres2').disabled=busy||!secondary;
 $('mark2').disabled=busy||!file||!secondary;$('confirmEstimated').disabled=busy||!possibleEstimate;
 referenceHint(1);referenceHint(2);
 const el=$('calibration'),percent=c.discrepancy===null||c.discrepancy===undefined?'':(c.discrepancy*100).toFixed(1)+'%';
 el.classList.toggle('error',c.error==='mismatch');el.classList.toggle('estimate-text',!!c.estimated&&c.error!=='mismatch');
 if(c.error==='mismatch')el.textContent=L('Las referencias discrepan '+percent+' (máximo 5%). Revisá las cotas, los extremos o desactivá la comparación. No se deformará el plano.','References differ by '+percent+' (maximum 5%). Check dimensions and endpoints or turn off the cross-check. The plan will not be distorted.');
 else if(c.error==='primary')el.textContent=points.length===1?L('Marcá el segundo punto de la referencia 1.','Mark the second point of reference 1.'):L('Se requiere una referencia métrica válida.','A valid metric reference is required.');
 else if(c.error==='secondary')el.textContent=L('Completá los dos puntos y distancia de la referencia 2, o desactivala.','Complete the two endpoints and distance of reference 2, or turn it off.');
 else if(c.error==='confirm')el.textContent=L('Escala estimada: '+c.k.toPrecision(5)+' m/px. Confirmá la estimación para continuar.','Estimated scale: '+c.k.toPrecision(5)+' m/px. Confirm the estimate to continue.');
 else if(c.ok){const q=c.reference==='secondary'?2:1;el.textContent=L((c.estimated?'Escala ESTIMADA: ':'Escala por referencia confirmada: ')+c.k.toPrecision(5)+' m/px · referencia '+q+(percent?' · diferencia '+percent:'')+'. Verificá el dibujo antes de construir.',(c.estimated?'ESTIMATED scale: ':'Confirmed-reference scale: ')+c.k.toPrecision(5)+' m/px · reference '+q+(percent?' · difference '+percent:'')+'. Verify before construction.')}
 return c;
}
function update(){
 const cal=updateCalibration(),ok=cal.ok,live=!!transfer&&Date.now()<transfer.expiresAt;
 $('mind-transfer').hidden=!transfer;$('send-mind').disabled=busy||!drawing||!ok||!drawing.calibration||!live;$('mind-context').textContent=transfer?live?L('Archivo original de Mind conservado localmente. El DXF volverá sólo a su conversación de origen.','Original file from Mind retained locally. The DXF returns only to its originating chat.'):L('Venció el enlace de Mind. Descargá el DXF y adjuntalo manualmente.','Mind link expired. Download the DXF and attach it manually.'):'';
 $('mark').disabled=busy||!file;$('review').disabled=busy||!file||!ok;$('dxf').disabled=$('dwg').disabled=$('calibration-report').disabled=busy||!drawing||!ok;
 $('file').disabled=$('page').disabled=$('mode').disabled=$('metres').disabled=$('threshold').disabled=$('invert').disabled=$('minArea').disabled=$('imageMethod').disabled=$('normalizeLight').disabled=$('exportBlocks').disabled=$('recognizeDoors').disabled=$('recognizeWindows').disabled=busy;
 $('architectSettings').hidden=$('imageMethod').value!=='architectural';$('layerLegend').hidden=!drawing?.layers;$('audit').hidden=!drawing?.audit;if(drawing?.audit){const a=drawing.audit,t=a.thickness?a.thickness.map(v=>(v*100).toFixed(1)).join('–')+' cm':'–';$('audit').textContent=L('Capataz · espesores de franjas: '+t+'; '+a.contacts+' encuentros de rectángulos; '+a.unsupportedPixels+' píxeles de muro sin soporte. '+a.outlineBands+' franjas delineadas ('+a.outlinedArea.toFixed(2)+' m² de interior reconstruido). Puertas candidatas: '+a.doorCandidates+'; posibles ventanas: '+(a.windowCandidates||0)+'; tinta de ventanas con soporte: '+(a.windowInkPixels||0)+' px; tinta residual: '+(a.residualInkPixels??'–')+' px. Sin certificación semántica.','Foreman · strip thickness: '+t+'; '+a.contacts+' rectangle contacts; '+a.unsupportedPixels+' unsupported wall pixels. '+a.outlineBands+' outlined bands ('+a.outlinedArea.toFixed(2)+' m² reconstructed interior). Door candidates: '+a.doorCandidates+'; possible windows: '+(a.windowCandidates||0)+'; supported window ink: '+(a.windowInkPixels||0)+' px; residual ink: '+(a.residualInkPixels??'–')+' px. No semantic certification.')}
 $('cancelLoop').hidden=!loopRunning;$('loopChoice').disabled=busy||!loopState?.choices?.length;$('diffOption').hidden=!drawing?.diff;$('diffLegend').hidden=!drawing?.diff||!$('showDiff').checked;
 $('rasterSettings').hidden=!!pdf&&method==='vector'&&$('mode').value==='auto';
 $('instructions').textContent=file?(marking?L('Marcá dos extremos de la referencia '+markTarget+'.','Mark both ends of reference '+markTarget+'.'):L('Comprobá que la referencia coincide con la cota.','Check that the reference matches the dimension.')):L('Cargá una planta para empezar.','Load a floor plan to begin.');
 updateDesk();
}
function invalidate(){$('mind-result').hidden=true;loopRevision++;loopCancel=true;loopState=null;drawing=null;renderLoop();draw();update()}
function resetLoop(){$('mind-result').hidden=true;loopState=null;renderLoop();$('showDiff').checked=false}
function draw(){
 if(!file||source.width<2)return;
 preview.width=source.width;preview.height=source.height;const g=preview.getContext('2d');g.fillStyle='white';g.fillRect(0,0,preview.width,preview.height);if($('showSource').checked)g.drawImage(source,0,0);
 if(drawing?.diff&&$('showDiff').checked){
  const {difference,W,H}=drawing.diff,overlay=document.createElement('canvas');overlay.width=W;overlay.height=H;
  const q=overlay.getContext('2d'),pixels=q.createImageData(W,H);
  for(let i=0,j=0;i<difference.length;i++,j+=4){
   const kind=difference[i];if(!kind)continue;
   pixels.data[j]=kind===1?230:0;pixels.data[j+1]=kind===1?0:120;pixels.data[j+2]=kind===1?130:255;pixels.data[j+3]=200;
  }
  q.putImageData(pixels,0,0);g.imageSmoothingEnabled=false;g.drawImage(overlay,0,0,preview.width,preview.height);g.imageSmoothingEnabled=true;
 }
 const ui=Math.max(1,preview.width/750);g.lineWidth=ui*1.25;g.strokeStyle='#00a980';
 if(drawing?.paths&&$('showGeometry').checked){
  const colors=drawing.layers?{[A.WALL]:'#007fa9',[A.REVIEW]:'#c57903',[A.TRACE]:'#00a980'}:{all:'#00a980'};
  for(const [layer,color] of Object.entries(colors)){
   g.strokeStyle=color;g.beginPath();
   for(const [i,p] of drawing.paths.entries()){if(p.length<2||(drawing.layers&&drawing.layers[i]!==layer))continue;g.moveTo(...p[0]);for(let n=1;n<p.length;n++)g.lineTo(...p[n]);if(drawing.raster||p.closed)g.closePath()}
   g.stroke();
  }
  g.strokeStyle='#159244';
  for(const d of drawing.doors||[]){const dx=d.closed[0]-d.center[0],dy=d.closed[1]-d.center[1],ox=d.open[0]-d.center[0],oy=d.open[1]-d.center[1];
   g.beginPath();g.moveTo(...d.center);g.lineTo(...d.open);g.moveTo(...d.closed);g.arc(...d.center,d.radius,Math.atan2(dy,dx),Math.atan2(oy,ox),dx*oy-dy*ox<0);g.stroke()}
  g.strokeStyle='#8652c0';for(const q of drawing.windows||[]){g.beginPath();for(const p of q.rails){g.moveTo(...p.a);g.lineTo(...p.b)}g.stroke()}
 }
 g.lineWidth=ui*2;
 for(const [ps,color] of [[points,'#fa5b2d'],...($('secondaryEnabled').checked?[[points2,'#377dab']]:[])]){
  g.fillStyle=g.strokeStyle=color;for(const p of ps){g.beginPath();g.arc(p[0],p[1],ui*5,0,Math.PI*2);g.fill()}
  if(ps.length===2){g.beginPath();g.moveTo(...ps[0]);g.lineTo(...ps[1]);g.stroke()}
 }
}
function resetCalibration(){
 resetLoop();points=[];points2=[];drawing=null;marking=true;markTarget=1;
 for(const key of ['','2']){$('metres'+key).value='';$('referenceType'+key).value='dimension';$('units'+key).value='m'}
 $('secondaryEnabled').checked=$('confirmEstimated').checked=false;
}
function sized(w,h,up=1){if(!(w>0&&h>0))throw Error('size');const k=Math.min(up,3000/Math.max(w,h),Math.sqrt(9000000/(w*h)));source.width=Math.max(2,Math.floor(w*k));source.height=Math.max(2,Math.floor(h*k));return k}
async function loadPage(){
 if(!pdf)return;
 const n=Number($('page').value);if(!Number.isInteger(n)||n<1||n>pdf.numPages)throw Error('page');
 const page=await pdf.getPage(n),v=page.getViewport({scale:1});renderScale=sized(v.width,v.height,4);const viewport=page.getViewport({scale:renderScale});
 // Keep the actual viewport factor; only the canvas bounds are rounded.
 const g=source.getContext('2d',{willReadFrequently:true});g.fillStyle='white';g.fillRect(0,0,source.width,source.height);
 await page.render({canvasContext:g,viewport,background:'rgb(255,255,255)'}).promise;
 const ops=await page.getOperatorList(),O=BC.pdfjs.OPS,images=new Set(Object.keys(O).filter(k=>/^paint.*(?:Image|Jpeg)/i.test(k)).map(k=>O[k]));
 const vector=new Set([O.stroke,O.closeStroke,O.fill,O.eoFill,O.fillStroke,O.eoFillStroke,O.closeFillStroke,O.closeEOFillStroke]);
 method=ops.fnArray.some(n=>images.has(n))||!ops.fnArray.some(n=>vector.has(n))?'raster':'vector';
 pdfPage=n;resetCalibration();
 status(method==='vector'?'PDF vectorial detectado; se extraerán líneas y textos.':'PDF escaneado o mixto; se trazará la página completa.',method==='vector'?'Vector PDF detected; lines and text will be extracted.':'Scanned or mixed PDF; the full page will be traced.');
}
async function load(f,from=null){
 if(busy)return;transfer=null;$('mind-result').hidden=true;$('mind-transfer-status').textContent='';if(!from&&location.hash.startsWith('#mind-source='))history.replaceState(null,'',location.pathname+location.search);busy=true;update();status('Leyendo archivo…','Reading file…');
 try{
  if(!f||!f.size||f.size>50*1048576||! /\.(jpe?g|png|pdf)$/i.test(f.name))throw Error('format');
  if(pdf)await pdf.destroy();pdf=null;file=null;drawing=null;resetLoop();points=[];preview.width=preview.height=1;$('filename').textContent='';
  $('pageLabel').hidden=$('modeLabel').hidden=true;
  if(/\.pdf$/i.test(f.name)){
   pdf=await BC.openPdf(f);$('page').max=pdf.numPages;$('page').value=1;$('pageLabel').hidden=$('modeLabel').hidden=false;$('mode').value='auto';await loadPage();
  }else{
   const img=await createImageBitmap(f);try{sized(img.width,img.height);const g=source.getContext('2d',{willReadFrequently:true});g.fillStyle='white';g.fillRect(0,0,source.width,source.height);g.drawImage(img,0,0,source.width,source.height)}finally{img.close()}
   method='raster';resetCalibration();status('Imagen cargada. Marcá la referencia.','Image loaded. Mark the reference.');
  }
  file=f;transfer=from;$('filename').textContent=f.name+(pdf?' · '+pdf.numPages+' PDF':' · '+source.width+' × '+source.height+' px');draw();
 }catch(e){file=null;preview.width=preview.height=1;$('pageLabel').hidden=$('modeLabel').hidden=true;report(e)}
 finally{busy=false;$('file').value='';update()}return !!file;
}
const errors={
 format:['Elegí JPG, PNG o PDF válido de hasta 50 MB.','Choose a valid JPG, PNG or PDF up to 50 MB.'],
 page:['Página PDF inválida.','Invalid PDF page.'],
 scale:['Marcá dos puntos distintos e ingresá una distancia real válida.','Mark two distinct points and enter a valid real distance.'],
 size:['Tamaño de imagen no compatible.','Unsupported image dimensions.'],
 ink:['No se detectó tinta útil. Ajustá el umbral y el fondo.','No usable ink detected. Adjust threshold and background.'],
 complex:['Geometría demasiado compleja. Recortá el plano o ajustá el umbral.','Geometry is too complex. Crop the drawing or adjust the threshold.'],
 settings:['Ajustes de vectorización inválidos.','Invalid tracing settings.'],
 empty:['No se detectaron entidades vectoriales; elegí trazar la imagen renderizada.','No vector entities detected; choose trace rendered image.'],
 dwg:['No se pudo crear un DWG válido. El DXF sigue disponible.','Could not create a valid DWG. The DXF is still available.']
};
function report(e){console.warn('Plan vectorizer:',e);status(...(e?.user||errors[e?.message]||['No se pudo procesar el archivo. Revisá el formato o probá otro método.','Could not process the file. Check the format or try another method.']),true)}
$('file').onchange=()=>load($('file').files[0]);
$('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('drag')};$('drop').ondragleave=()=>$('drop').classList.remove('drag');$('drop').ondrop=e=>{e.preventDefault();$('drop').classList.remove('drag');if(e.dataTransfer.files.length!==1){status('Elegí una planta por vez.','Choose one floor plan at a time.',true);return}load(e.dataTransfer.files[0])};
$('page').onchange=async()=>{if(busy||!pdf)return;busy=true;update();try{await loadPage();draw()}catch(e){resetCalibration();preview.width=preview.height=1;file=null;report(e)}finally{busy=false;update()}};
function calibrationChanged(){$('confirmEstimated').checked=false;invalidate()}
function beginMark(n){if(n===1)points=[];else points2=[];markTarget=n;marking=true;calibrationChanged();preview.scrollIntoView({block:'nearest',behavior:'smooth'})}
$('mark').onclick=()=>beginMark(1);$('mark2').onclick=()=>beginMark(2);
preview.onclick=e=>{if(busy||!file||!marking)return;const r=preview.getBoundingClientRect(),ps=markTarget===2?points2:points;ps.push([(e.clientX-r.left)*preview.width/r.width,(e.clientY-r.top)*preview.height/r.height]);if(ps.length>=2)marking=false;calibrationChanged()};
for(const key of ['','2']){
 $('referenceType'+key).onchange=()=>{const kind=$('referenceType'+key).value;$('units'+key).value='m';$('metres'+key).value=kind==='door-estimate'?'0.75':'';calibrationChanged()};
 $('metres'+key).oninput=$('units'+key).onchange=calibrationChanged;
}
$('secondaryEnabled').onchange=()=>{if(!$('secondaryEnabled').checked){points2=[];$('metres2').value='';$('referenceType2').value='dimension';$('units2').value='m';if(markTarget===2){marking=false;markTarget=1}}calibrationChanged()};
$('confirmEstimated').oninput=invalidate;
for(const id of ['threshold','minArea','invert','mode','imageMethod','normalizeLight','exportBlocks','recognizeDoors','recognizeWindows'])$(id).oninput=invalidate;
$('imageMethod').onchange=()=>{$('minArea').value=$('imageMethod').value==='architectural'?'4':'1';invalidate()};
$('showSource').oninput=$('showGeometry').oninput=draw;
$('showDiff').oninput=()=>{draw();update()};$('cancelLoop').onclick=()=>{loopCancel=true;$('cancelLoop').disabled=true};
$('loopChoice').onchange=()=>{if(!busy&&loopState){selectCandidate(+$('loopChoice').value);renderLoop();draw();update()}};
$('language').onclick=()=>{lang=lang==='es'?'en':'es';const u=new URL(location.href);u.searchParams.set('lang',lang);history.replaceState(null,'',u);translate()};
const pct=v=>(100*v).toFixed(1)+'%';
function renderLoop(){
 const panel=$('loopPanel');panel.hidden=!loopState;if(!loopState)return;
 const {passes,choices,best,reason}=loopState,selected=choices.find(c=>c.index===loopState.selected)||best;
 const reasonText={gate:L('criterio geométrico alcanzado','geometric gate reached'),stable:L('resultado estable','stable result'),time:L('límite de tiempo','time limit'),memory:L('límite de memoria','memory limit'),cancelled:L('detenido por el usuario','stopped by user'),limit:L('límite de pasadas','pass limit')};
 $('loopSummary').textContent=L('Pasadas: ','Passes: ')+passes.length+' / '+F.MAX_PASSES+' · '+reasonText[reason]+'. '+L('Mejor propuesta: ','Best proposal: ')+(best?.index||'–')+'.';
 const choice=$('loopChoice');choice.replaceChildren();
 for(const c of choices){const opt=document.createElement('option');opt.value=c.index;opt.textContent=L('Pasada ','Pass ')+c.index+(c.index===best?.index?L(' · recomendada',' · recommended'):'')+' · '+pct(c.metrics.score);choice.append(opt)}
 if(selected)choice.value=selected.index;choice.disabled=busy||!selected;
 $('loopLog').replaceChildren();
 for(const p of passes){const li=document.createElement('li'),m=p.metrics;li.textContent=L('Pasada ','Pass ')+p.index+' · '+p.config.threshold+' · '+(p.config.normalizeLight?L('luz compensada','light compensated'):L('luz original','original light'))+' · '+(m?L('puntaje ','score ')+pct(m.score)+' · '+L('muros ','walls ')+m.wallCount+' · '+L('puertas ','doors ')+m.doorCount+' · '+L('líneas de ventana ','window lines ')+(m.windowLines||0)+' · '+L('bloques ','blocks ')+(m.blocks??'–')+' · '+L('por revisar ','review ')+m.reviewEntities+' · '+L('faltantes/sobrantes (px) ','missing/extra (px) ')+m.missing+'/'+m.extra+' · '+L('tinta recuperada ','ink recalled ')+pct(m.recall):L('sin candidato','no candidate'));$('loopLog').append(li)}
 if(selected){
  const m=selected.metrics,gate=m.gate&&passes.length>=3&&reason!=='cancelled';
  $('loopMetrics').textContent=(gate?L('Contraste geométrico supera el umbral; revisión semántica pendiente.','Geometry passes comparison gate; semantic review pending.'):L('No aprobado: revisar geometría y residuales.','Not approved: review geometry and residuals.'))+' '+L('Precisión de tinta ','Ink precision ')+pct(m.precision)+'; '+L('recuperación ','recall ')+pct(m.recall)+'; '+L('cobertura estructural (estimada) ','structural ink coverage (estimate) ')+pct(m.structuralRecall)+'; '+L('soporte de muros ','wall ink support ')+pct(m.wallPrecision)+'; '+L('residuales ','residual ink ')+pct(m.reviewFraction)+'; '+L('posibles vanos tapados ','possible blocked openings ')+m.bridged+'; '+L('solapes (px) ','overlap pixels ')+m.overlaps+'; '+L('muros sin soporte ','unsupported walls ')+m.unsupportedWalls+'; '+L('líneas de ventana sin soporte ','unsupported window lines ')+(m.unsupportedWindows||0)+'; '+L('encuentros ','contacts ')+m.contacts+'.';
 }else $('loopMetrics').textContent=L('Sin candidato para revisar.','No candidate to review.');
}
function selectCandidate(index){
 const selected=loopState?.choices.find(c=>c.index===index);if(!selected)return;
 const r=selected.candidate;loopState.selected=index;$('mind-result').hidden=true;
 drawing={calibration:drawing?.calibration||loopState.calibration,text:r.text,paths:r.paths,layers:r.layers,doors:r.doors,windows:r.windows||[],raster:true,audit:r.audit,diff:F.auditDXF(parseCAD(r.text),loopState.ref,r.audit,true)};
 const w=r.counts[A.WALL],n=r.counts[A.REVIEW]+r.counts[A.TRACE];
 status(w+' rectángulos de muro candidatos · '+r.doors.length+' puertas candidatas · '+(r.windows?.length||0)+' ventanas candidatas · '+n+' contornos por revisar. No son muros certificados.',w+' candidate wall rectangles · '+r.doors.length+' door candidates · '+(r.windows?.length||0)+' window candidates · '+n+' outlines for review. Not certified walls.');
}
$('review').onclick=async()=>{
 const cal=calibrationNow();if(busy||!file||!cal.ok)return;busy=true;drawing=null;resetLoop();loopCancel=false;update();status('Generando geometría…','Generating geometry…');await new Promise(r=>setTimeout(r,20));
 try{
  const k=cal.k;
  if(pdf&&method==='vector'&&$('mode').value==='auto'){
   const text=await BC.pdfToDXF(pdf,pdfPage,k*renderScale*72/25.4,6),model=CAD2DDxfParser.parse(text,{explodeInserts:true}),paths=[];
   for(const e of model.entities){const p=e.type==='line'?[e.a,e.b]:e.type==='polyline'?e.pts:null;if(p?.length>1){const q=p.map(({x,y})=>[x/k,source.height-y/k]);q.closed=e.closed;paths.push(q)}}
   if(!paths.length)throw Error('empty');drawing={text,paths,raster:false};
   status(paths.length+' trayectorias vectoriales (más textos PDF); comprobá cotas y recortes.',paths.length+' vector paths (plus PDF text); check dimensions and clipping.');
  }else{
   const rgba=source.getContext('2d').getImageData(0,0,source.width,source.height).data;
   if($('imageMethod').value==='architectural'){
    loopRunning=true;$('cancelLoop').disabled=false;update();
    const base={threshold:+$('threshold').value,normalizeLight:$('normalizeLight').checked},invert=$('invert').checked,minArea=+$('minArea').value,blocks=$('exportBlocks').checked,recognizeDoors=$('recognizeDoors').checked,recognizeWindows=$('recognizeWindows').checked;
    const revision=loopRevision,result=await F.run({rgba,w:source.width,h:source.height,k,invert,base,parse:parseCAD,cancelled:()=>loopCancel||revision!==loopRevision,yieldPass:()=>new Promise(r=>setTimeout(r,20)),
     makeCandidate:config=>{const r=A.rebuild(rgba,source.width,source.height,{k,threshold:config.threshold,invert,minArea,normalizeLight:config.normalizeLight,trace:T.trace,recognizeDoors,recognizeWindows});const text=T.dxf(r.paths,k,source.height,r.layers,{blocks,doors:r.doors,windows:r.windows}),blockCount=CAD2DDxfParser.parse(text).entities.filter(e=>e.type==='blockRef').length;return {...r,text,blockCount}},
     onPass:({passes,bestIndex})=>status('Capataz: '+passes.length+' pasadas · mejor '+(bestIndex||'–')+' · contrastando…','Foreman: '+passes.length+' passes · best '+(bestIndex||'–')+' · comparing…')
    });
    if(revision!==loopRevision){resetLoop();drawing=null;status('Cambió la entrada; generá otra revisión.','Input changed; generate another review.');return}
    loopState=result;loopState.calibration={...cal,rasterWidth:source.width,rasterHeight:source.height,pdfPage:pdf?pdfPage:null};
    if(loopState.best)selectCandidate(loopState.best.index);
    else status('Revisión detenida sin candidato.','Review stopped without a candidate.');
   }else{
   const r=T.trace(rgba,source.width,source.height,{threshold:+$('threshold').value,invert:$('invert').checked,minArea:+$('minArea').value});
   drawing={text:T.dxf(r.paths,k,source.height),paths:r.paths,raster:true};status(r.paths.length+' contornos / '+r.vertices+' vértices · '+r.discarded+' motas omitidas. Revisá el trazado.',r.paths.length+' outlines / '+r.vertices+' vertices · '+r.discarded+' specks omitted. Review trace.');
   }
  }
  if(drawing)drawing.calibration={...cal,rasterWidth:source.width,rasterHeight:source.height,pdfPage:pdf?pdfPage:null};draw();
 }catch(e){drawing=null;report(e);draw()}finally{busy=false;loopRunning=false;renderLoop();update()}
};
function download(bytes,ext){const url=URL.createObjectURL(new Blob([bytes],{type:ext==='dxf'?'application/dxf':ext==='json'?'application/json':'application/octet-stream'})),a=document.createElement('a');a.href=url;a.download=file.name.replace(/\.[^.]+$/,'')+(pdf?'-p'+pdfPage:'')+(drawing.calibration?.estimated?'-estimated':'-calibrated')+(ext==='json'?'-scale-report':'')+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)}
$('dxf').onclick=()=>{if(drawing&&!busy&&calibrationNow().ok)download(drawing.text,'dxf')};
$('calibration-report').onclick=()=>{if(drawing&&!busy&&calibrationNow().ok&&drawing.calibration)download(JSON.stringify({...drawing.calibration,unit:'metres',qualification:'Calibration by declared reference; estimated values are not verified dimensions. Uniform scale only.'},null,2),'json')};
$('dwg').onclick=async()=>{
 if(!drawing||busy||!calibrationNow().ok)return;busy=true;update();status('Convirtiendo DXF a DWG localmente…','Converting DXF to DWG locally…');
 try{
  const bytes=new TextEncoder().encode(drawing.text).buffer;
  const out=await new Promise((resolve,reject)=>{
   const w=new Worker('/cad-dwg-local-worker.js',{type:'module'}),done=(e,x)=>{clearTimeout(timer);w.terminate();e?reject(Error('dwg')):resolve(x)},timer=setTimeout(()=>done(true),180000);
   w.onmessage=e=>{const d=e.data;if(d.error||!(d.output instanceof ArrayBuffer)||!/^AC10\d{2}/.test(new TextDecoder().decode(d.output.slice(0,6))))done(true);else done(false,d.output)};
   w.onerror=()=>done(true);w.postMessage({bytes,direction:'dxf-dwg',allowPartial:false},[bytes]);
  });
  download(out,'dwg');status(drawing.calibration?.estimated?'DWG generado con ESCALA ESTIMADA; comprobá medidas antes de usar.':'DWG generado; verificá geometría y unidades en CAD.',drawing.calibration?.estimated?'DWG generated with ESTIMATED SCALE; verify dimensions before use.':'DWG generated; verify geometry and units in CAD.');
 }catch(e){report(e)}finally{busy=false;update()}
};
$('send-mind').onclick=async()=>{
 if(busy||!transfer||!drawing?.calibration||!calibrationNow().ok||!vectorAPI)return;if(Date.now()>=transfer.expiresAt){update();return}
 const token=vectorAPI.vectorToken(),url='/mind/?lang='+lang+'#mind-result='+token,source=transfer,art=drawing,loop=loopState;
 let w=null;try{w=window.open('about:blank','_blank');if(w)w.opener=null}catch{}
 busy=true;$('mind-result').hidden=true;update();const note=$('mind-transfer-status');note.textContent=L('Preparando el DXF local y su informe…','Preparing local DXF and report…');
 try{const review=vectorAPI.reviewRecord(loop,art.raster);await vectorAPI.putVectorResult(window.caches,source.token,art.text,art.calibration,review,{token});const a=$('mind-result');a.dataset.token=token;a.href=url;a.hidden=false;note.textContent=L('DXF y procedencia preparados. Si no se abrió Mind, usá el enlace. La revisión semántica sigue pendiente.','DXF and provenance prepared. If Mind did not open, use the link. Semantic review remains pending.');try{if(w&&!w.closed)w.location.href=url}catch{}}
 catch(e){console.warn('Vector handoff',e);try{w?.close()}catch{}note.textContent=L('No se completó el envío local. Descargá el DXF y el informe de escala y adjuntalos en Mind.','Local return did not finish. Download the DXF and scale report and attach them in Mind.')}
 finally{busy=false;update()}
};
// The sheet uses its original pixel grid. Zoom changes CSS size only, so
// reference points and exported measurements are always in source coordinates.
const paper=$('sample-sheet'),holder=$('canvasWrap'),header=document.querySelector('header');
let example=null,zoom=1,previousSheet=null,previousPage=null,samplePending=false;
function resizeSheet(reset=false){
 const sheet=file?preview:paper;
 const ratio=sheet.width/(sheet.height||1);
 if(!(ratio>0)||!holder.clientWidth||!holder.clientHeight)return;
 const width=Math.min(holder.clientWidth-24,(holder.clientHeight-12)*ratio);
 const previous=sheet.getBoundingClientRect();
 const cx=(holder.scrollLeft+holder.clientWidth/2)/Math.max(previous.width,holder.clientWidth);
 const cy=(holder.scrollTop+holder.clientHeight/2)/Math.max(previous.height,holder.clientHeight);
 if(reset)zoom=1;
 sheet.style.width=Math.max(1,width*zoom)+'px';
 holder.scrollLeft=reset?0:cx*holder.scrollWidth-holder.clientWidth/2;
 holder.scrollTop=reset?0:cy*holder.scrollHeight-holder.clientHeight/2;
 $('percent').textContent=Math.round(zoom*100)+' %';
 $('less').disabled=zoom<=.5;
 $('more').disabled=zoom>=6;
}
function zoomBy(next){
 zoom=Math.min(6,Math.max(.5,Math.round(next*100)/100));
 resizeSheet();
}
function deskLabels(){
 const dark=document.documentElement.hasAttribute('data-dark');
 $('dark').lastElementChild.textContent=dark?L('Fondo blanco','White background'):L('Fondo negro','Black background');
 $('dark').setAttribute('aria-pressed',String(dark));
 $('more').setAttribute('aria-label',L('Acercar','Zoom in'));
 $('less').setAttribute('aria-label',L('Alejar','Zoom out'));
 paper.alt=L('Planta de ejemplo de dos dormitorios, con cotas generales','Two-bedroom sample plan with overall dimensions');
 preview.setAttribute('aria-label',L('Vista previa del plano','Floor plan preview'));
 holder.setAttribute('aria-label',L('Área del dibujo','Drawing area'));
 for(const a of document.querySelectorAll('[data-desk-link]'))a.href=a.dataset.deskLink+'?lang='+lang;
}
function updateDesk(){
 const loaded=!!file;
 paper.hidden=$('example-bar').hidden=loaded;
 $('instructions').hidden=$('view-tools').hidden=preview.hidden=!loaded;
 $('example-help').hidden=!loaded||file!==example;
 $('sample').disabled=busy||samplePending||location.hash.startsWith('#mind-source=');
 $('open-plan').disabled=busy||samplePending;
 $('instructions').classList.toggle('active',marking&&loaded);
 preview.classList.toggle('marking',marking&&loaded);
 $('calibration').hidden=!loaded;
 if(previousSheet!==file||previousPage!==pdfPage){
  previousSheet=file;previousPage=pdfPage;
  resizeSheet(true);
 }
}
$('dark').onclick=()=>{
 const on=document.documentElement.toggleAttribute('data-dark');
 try{localStorage.setItem('blackline-styles-dark',on?'1':'0')}catch{}
 deskLabels();
};
$('open-plan').onclick=()=>$('file').click();
$('more').onclick=()=>zoomBy(zoom+.25);
$('less').onclick=()=>zoomBy(zoom-.25);
$('fit').onclick=()=>resizeSheet(true);
$('sample').onclick=async()=>{
 if(file||busy||samplePending)return;
 samplePending=true;updateDesk();
 try{
  const r=await fetch(paper.src);
  if(!r.ok)throw Error('Sample unavailable');
  const blob=await r.blob();
  if(file||busy)return;
  example=new File([blob],'Blackline-075.png',{type:'image/png'});
  await load(example);
 }catch{status('No se pudo abrir el ejemplo. Elegí tu propio plano.','The sample could not be opened. Choose a file instead.',true)}
 finally{samplePending=false;updateDesk()}
};
function layoutDesk(){
 document.documentElement.style.setProperty('--head',header.offsetHeight+'px');
 resizeSheet();
}
if('ResizeObserver' in window){
 const observer=new ResizeObserver(layoutDesk);observer.observe(header);observer.observe(holder);
}else window.addEventListener('resize',layoutDesk);
layoutDesk();

translate();
(async()=>{if(!location.hash.startsWith('#mind-source='))return;try{vectorAPI=await import('../mind/plan-vector-handoff.mjs?v=1');const token=vectorAPI.parseVectorHash(location.hash,'mind-source'),r=token?await vectorAPI.readVectorSource(window.caches,token):null;if(r&&await load(r.file,r.meta))return;status('No se encontró el original de Mind o venció el enlace. Elegí el archivo manualmente.','Mind source not found or link expired. Select the file manually.',true)}catch(e){console.warn('Vector handoff',e);status('No se pudo abrir el original local. Elegí el archivo manualmente.','Could not open the local original. Select the file manually.',true)}})();
})();
