/* One floor-plan page at a time, explicit scale; no remote processing. */
(()=>{
'use strict';
const $=id=>document.getElementById(id),T=globalThis.BlacklinePlanTrace,A=globalThis.BlacklinePlanArchitecture;
let lang=new URLSearchParams(location.search).get('lang')==='es'?'es':'en';
const L=(a,b)=>lang==='es'?a:b,source=document.createElement('canvas'),preview=$('preview');
let file=null,pdf=null,pdfPage=1,renderScale=1,method='raster',points=[],marking=false,drawing=null,busy=false;
let statusPair=null,statusError=false;
function status(es,en,error=false){statusPair=[es,en];statusError=error;$('status').textContent=L(es,en);$('status').classList.toggle('error',error)}
function translate(){
 document.documentElement.lang=lang;for(const n of document.querySelectorAll('[data-es]')){n.dataset.en??=n.textContent;n.textContent=L(n.dataset.es,n.dataset.en)}
 $('language').textContent=L('English','Español');$('back').href='/convert/?lang='+lang;$('mind').href='/mind/?lang='+lang;
 if(statusPair)status(...statusPair,statusError);update();
}
function update(){
 const m=Number($('metres').value),ok=points.length===2&&Math.hypot(points[0][0]-points[1][0],points[0][1]-points[1][1])>=2&&m>0&&m<=100000&&Number.isFinite(m);
 $('mark').disabled=busy||!file;$('review').disabled=busy||!file||!ok;$('dxf').disabled=$('dwg').disabled=busy||!drawing;
 $('file').disabled=$('page').disabled=$('mode').disabled=$('metres').disabled=$('threshold').disabled=$('invert').disabled=$('minArea').disabled=$('imageMethod').disabled=$('normalizeLight').disabled=$('exportBlocks').disabled=$('recognizeDoors').disabled=busy;
 $('architectSettings').hidden=$('imageMethod').value!=='architectural';$('layerLegend').hidden=!drawing?.layers;$('audit').hidden=!drawing?.audit;if(drawing?.audit){const a=drawing.audit,t=a.thickness?a.thickness.map(v=>(v*100).toFixed(1)).join('–')+' cm':'–';$('audit').textContent=L('Capataz · espesores de franjas: '+t+'; '+a.contacts+' encuentros de rectángulos; '+a.unsupportedPixels+' píxeles de muro sin soporte. '+a.outlineBands+' franjas delineadas ('+a.outlinedArea.toFixed(2)+' m² de interior reconstruido). Puertas candidatas: '+a.doorCandidates+'. Sin certificación semántica.','Foreman · strip thickness: '+t+'; '+a.contacts+' rectangle contacts; '+a.unsupportedPixels+' unsupported wall pixels. '+a.outlineBands+' outlined bands ('+a.outlinedArea.toFixed(2)+' m² reconstructed interior). Door candidates: '+a.doorCandidates+'. No semantic certification.')}
 $('rasterSettings').hidden=!!pdf&&method==='vector'&&$('mode').value==='auto';
 $('calibration').textContent=ok?L('Escala: ','Scale: ')+(T.scale(points[0],points[1],m)).toPrecision(5)+' m/px':points.length===1?L('Marcá el segundo punto.','Mark the second point.'):L('Se requiere una referencia métrica.','A metric reference is required.');
 $('instructions').textContent=file?(marking?L('Marcá dos extremos de una distancia conocida.','Mark the two ends of a known distance.'):L('Comprobá que la referencia coincide con la cota.','Check that the reference matches the dimension.')):L('Cargá una planta para empezar.','Load a floor plan to begin.');
}
function invalidate(){drawing=null;draw();update()}
function draw(){
 if(!file||source.width<2)return;
 preview.width=source.width;preview.height=source.height;const g=preview.getContext('2d');g.fillStyle='white';g.fillRect(0,0,preview.width,preview.height);if($('showSource').checked)g.drawImage(source,0,0);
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
 }
 g.lineWidth=ui*2;g.fillStyle=g.strokeStyle='#fa5b2d';
 for(const p of points){g.beginPath();g.arc(p[0],p[1],ui*5,0,Math.PI*2);g.fill()}
 if(points.length===2){g.beginPath();g.moveTo(...points[0]);g.lineTo(...points[1]);g.stroke()}
}
function resetCalibration(){points=[];drawing=null;marking=true;$('metres').value='';}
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
async function load(f){
 if(busy)return;busy=true;update();status('Leyendo archivo…','Reading file…');
 try{
  if(!f||!f.size||f.size>50*1048576||! /\.(jpe?g|png|pdf)$/i.test(f.name))throw Error('format');
  if(pdf)await pdf.destroy();pdf=null;file=null;drawing=null;points=[];preview.width=preview.height=1;$('filename').textContent='';
  $('pageLabel').hidden=$('modeLabel').hidden=true;
  if(/\.pdf$/i.test(f.name)){
   pdf=await BC.openPdf(f);$('page').max=pdf.numPages;$('page').value=1;$('pageLabel').hidden=$('modeLabel').hidden=false;$('mode').value='auto';await loadPage();
  }else{
   const img=await createImageBitmap(f);try{sized(img.width,img.height);const g=source.getContext('2d',{willReadFrequently:true});g.fillStyle='white';g.fillRect(0,0,source.width,source.height);g.drawImage(img,0,0,source.width,source.height)}finally{img.close()}
   method='raster';resetCalibration();status('Imagen cargada. Marcá la referencia.','Image loaded. Mark the reference.');
  }
  file=f;$('filename').textContent=f.name+(pdf?' · '+pdf.numPages+' PDF':' · '+source.width+' × '+source.height+' px');draw();
 }catch(e){file=null;preview.width=preview.height=1;$('pageLabel').hidden=$('modeLabel').hidden=true;report(e)}
 finally{busy=false;$('file').value='';update()}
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
$('mark').onclick=()=>{points=[];marking=true;invalidate();preview.scrollIntoView({block:'nearest',behavior:'smooth'})};preview.onclick=e=>{if(busy||!file||!marking)return;const r=preview.getBoundingClientRect();points.push([(e.clientX-r.left)*preview.width/r.width,(e.clientY-r.top)*preview.height/r.height]);if(points.length>=2)marking=false;invalidate()};
for(const id of ['metres','threshold','minArea','invert','mode','imageMethod','normalizeLight','exportBlocks','recognizeDoors'])$(id).oninput=invalidate;
$('imageMethod').onchange=()=>{$('minArea').value=$('imageMethod').value==='architectural'?'4':'1';invalidate()};
$('showSource').oninput=$('showGeometry').oninput=draw;
$('language').onclick=()=>{lang=lang==='es'?'en':'es';const u=new URL(location.href);u.searchParams.set('lang',lang);history.replaceState(null,'',u);translate()};
$('review').onclick=async()=>{
 if(busy||!file)return;busy=true;drawing=null;update();status('Generando geometría…','Generating geometry…');await new Promise(r=>setTimeout(r,20));
 try{
  const k=T.scale(points[0],points[1],Number($('metres').value));
  if(pdf&&method==='vector'&&$('mode').value==='auto'){
   const text=await BC.pdfToDXF(pdf,pdfPage,k*renderScale*72/25.4,6),model=CAD2DDxfParser.parse(text,{explodeInserts:true}),paths=[];
   for(const e of model.entities){const p=e.type==='line'?[e.a,e.b]:e.type==='polyline'?e.pts:null;if(p?.length>1){const q=p.map(({x,y})=>[x/k,source.height-y/k]);q.closed=e.closed;paths.push(q)}}
   if(!paths.length)throw Error('empty');drawing={text,paths,raster:false};
   status(paths.length+' trayectorias vectoriales (más textos PDF); comprobá cotas y recortes.',paths.length+' vector paths (plus PDF text); check dimensions and clipping.');
  }else{
   const rgba=source.getContext('2d').getImageData(0,0,source.width,source.height).data;
   if($('imageMethod').value==='architectural'){
    const r=A.rebuild(rgba,source.width,source.height,{k,threshold:+$('threshold').value,invert:$('invert').checked,minArea:+$('minArea').value,normalizeLight:$('normalizeLight').checked,trace:T.trace,recognizeDoors:$('recognizeDoors').checked});
    drawing={text:T.dxf(r.paths,k,source.height,r.layers,{blocks:$('exportBlocks').checked,doors:r.doors}),paths:r.paths,layers:r.layers,doors:r.doors,raster:true,audit:r.audit};
    const w=r.counts[A.WALL],n=r.counts[A.REVIEW]+r.counts[A.TRACE];
    status(w+' rectángulos de muro candidatos · '+r.doors.length+' puertas candidatas · '+n+' contornos por revisar.'+(w===0?' Sin muros verificables a esta resolución; revisá el original.':' No son muros certificados.'),w+' candidate wall rectangles · '+r.doors.length+' door candidates · '+n+' outlines for review.'+(w===0?' No verifiable wall candidates at this resolution; review the source.':' Not certified walls.'));
   }else{
   const r=T.trace(rgba,source.width,source.height,{threshold:+$('threshold').value,invert:$('invert').checked,minArea:+$('minArea').value});
   drawing={text:T.dxf(r.paths,k,source.height),paths:r.paths,raster:true};status(r.paths.length+' contornos / '+r.vertices+' vértices · '+r.discarded+' motas omitidas. Revisá el trazado.',r.paths.length+' outlines / '+r.vertices+' vertices · '+r.discarded+' specks omitted. Review trace.');
   }
  }
  draw();
 }catch(e){report(e);draw()}finally{busy=false;update()}
};
function download(bytes,ext){const url=URL.createObjectURL(new Blob([bytes],{type:ext==='dxf'?'application/dxf':'application/octet-stream'})),a=document.createElement('a');a.href=url;a.download=file.name.replace(/\.[^.]+$/,'')+(pdf?'-p'+pdfPage:'')+'-calibrated.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)}
$('dxf').onclick=()=>{if(drawing&&!busy)download(drawing.text,'dxf')};
$('dwg').onclick=async()=>{
 if(!drawing||busy)return;busy=true;update();status('Convirtiendo DXF a DWG localmente…','Converting DXF to DWG locally…');
 try{
  const bytes=new TextEncoder().encode(drawing.text).buffer;
  const out=await new Promise((resolve,reject)=>{
   const w=new Worker('/cad-dwg-local-worker.js',{type:'module'}),done=(e,x)=>{clearTimeout(timer);w.terminate();e?reject(Error('dwg')):resolve(x)},timer=setTimeout(()=>done(true),180000);
   w.onmessage=e=>{const d=e.data;if(d.error||!(d.output instanceof ArrayBuffer)||!/^AC10\d{2}/.test(new TextDecoder().decode(d.output.slice(0,6))))done(true);else done(false,d.output)};
   w.onerror=()=>done(true);w.postMessage({bytes,direction:'dxf-dwg',allowPartial:false},[bytes]);
  });
  download(out,'dwg');status('DWG generado; verificá geometría y unidades en CAD.','DWG generated; verify geometry and units in CAD.');
 }catch(e){report(e)}finally{busy=false;update()}
};
translate();
})();
