/* Blackline Convert · registro de herramientas, opciones e iconos; enlaza los motores con la interfaz (app.js). */
(function(root){'use strict';
const BC=root.BC;
BC.IMG='.png,.jpg,.jpeg,.jfif,.webp,.avif,.gif,.bmp,.ico,.svg,.heic,.heif,.tif,.tiff';
const PDFT=[
 ['merge-pdf','Unir PDF','Merge PDF','Juntá varios PDF en uno, en el orden que elijas.','Join several PDFs into one, in the order you choose.','pdf','.pdf'],
 ['split-pdf','Dividir PDF','Split PDF','Separá todas las páginas o por rangos.','Split every page or by ranges.','pdf','.pdf'],
 ['pdf-compress','Comprimir PDF','Compress PDF','Reduce el peso de las imágenes; textos y planos quedan intactos.','Shrinks images; text and drawings stay intact.','pdf','.pdf'],
 ['pdf-docx','PDF a Word','PDF to Word','Documento editable con textos, tablas e imágenes.','Editable document with text, tables and images.','docx','.pdf'],
 ['docx-pdf','Word a PDF','Word to PDF','Conserva estilos, tablas, listas, imágenes y notas.','Keeps styles, tables, lists, images and notes.','pdf','.docx'],
 ['pdf-jpg','PDF a JPG','PDF to JPG','Cada página como imagen, hasta 300 ppp.','Each page as an image, up to 300 dpi.','jpg','.pdf'],
 ['pdf-png','PDF a PNG','PDF to PNG','Cada página como imagen sin pérdida.','Each page as a lossless image.','png','.pdf'],
 ['img-pdf','Imagen a PDF','Image to PDF','Una o varias imágenes en un solo PDF.','One or several images in a single PDF.','pdf',BC.IMG],
 ['pdf-xlsx','PDF a Excel','PDF to Excel','Pasa las tablas del PDF a una planilla.','Turns PDF tables into a spreadsheet.','xlsx','.pdf'],
 ['xlsx-pdf','Excel a PDF','Excel to PDF','Cada hoja como tabla, ajustada al ancho.','Each sheet as a table, fitted to width.','pdf','.xlsx'],
 ['pdf-txt','PDF a TXT','PDF to TXT','Extrae el texto en orden de lectura.','Extracts text in reading order.','txt','.pdf'],
 ['txt-pdf','TXT a PDF','TXT to PDF','Texto simple a PDF A4.','Plain text to A4 PDF.','pdf','.txt,.md'],
 ['pdf-dxf','PDF a DXF','PDF to DXF','Planos vectoriales: líneas y textos editables en CAD.','Vector drawings: lines and text editable in CAD.','dxf','.pdf'],
 ['pdf-rotate','Girar PDF','Rotate PDF','Gira todas las páginas.','Rotates every page.','pdf','.pdf'],
 ['pdf-pages','Organizar páginas','Organize pages','Extraé o reordená páginas.','Extract or reorder pages.','pdf','.pdf'],
 ['pdf-delete','Eliminar páginas','Delete pages','Quitá las páginas que no necesitás.','Remove the pages you do not need.','pdf','.pdf'],
 ['pdf-number','Numerar páginas','Page numbers','Agrega números de página.','Adds page numbers.','pdf','.pdf'],
 ['pdf-mark','Marca de agua PDF','PDF watermark','Texto en diagonal sobre cada página.','Diagonal text on every page.','pdf','.pdf'],
 ['pdf-protect','Proteger PDF','Protect PDF','Agrega una contraseña de apertura.','Adds an opening password.','pdf','.pdf'],
 ['pdf-unlock','Desbloquear PDF','Unlock PDF','Quita la contraseña si la conocés.','Removes the password if you know it.','pdf','.pdf']];
BC.register=add=>{for(const [id,es,en,des,den,out,acc] of PDFT)add(id,'pdf','PDF',es,en,des,den,out,acc);
 for(const a of ['dwg','dxf']){add(a+'-pdf','cad','',a.toUpperCase()+' a PDF',a.toUpperCase()+' to PDF','Plano vectorial a escala, de A4 a A0.','Vector drawing to scale, from A4 to A0.','pdf','.'+a);add(a+'-png','cad','',a.toUpperCase()+' a PNG',a.toUpperCase()+' to PNG','Imagen del plano en alta resolución.','High-resolution image of the drawing.','png','.'+a)}
 add('docx-txt','doc','','Word a TXT','Word to TXT','Extrae el texto del documento.','Extracts the document text.','txt','.docx');
 add('xlsx-csv','data','','Excel a CSV','Excel to CSV','Un CSV por cada hoja.','One CSV per sheet.','csv','.xlsx');add('csv-xlsx','data','','CSV a Excel','CSV to Excel','Detecta separador y acentos automáticamente.','Detects separator and accents automatically.','xlsx','.csv,.tsv,.txt');
 add('img-ico','image','','Convertir a ICO','Convert to ICO','Icono web con 16, 32, 48 y 256 px.','Web icon with 16, 32, 48 and 256 px.','ico',BC.IMG);
 add('zip-make','archive','','Crear ZIP','Create ZIP','Comprimí varios archivos en un ZIP.','Compress several files into a ZIP.','zip','');add('zip-open','archive','','Descomprimir ZIP','Extract ZIP','Extraé los archivos de un ZIP.','Extract the files from a ZIP.','','.zip')};

/* ---- Iconos ---- */
const COL={PDF:'#d6403f',WORD:'#2b68c5',DOCX:'#2b68c5',EXCEL:'#1f8a54',XLSX:'#1f8a54',JPG:'#c98a12',PNG:'#1593a5',WEBP:'#5b8f2f',ICO:'#a15bb5',IMG:'#1593a5',DWG:'#8a45b8',DXF:'#6a4bc4',SVG:'#e07b1a',OBJ:'#3677b8',STL:'#2f8f8f',PLY:'#7a6a2f',OFF:'#80607a',GLB:'#3f62c9',CSV:'#2c8f4e',TSV:'#4a8a6f',JSON:'#56606e',TXT:'#69707c',HTML:'#d9622b',ZIP:'#b47815',GZ:'#b47815'};
const svg=(inner)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 54" fill="none" stroke-linecap="round" stroke-linejoin="round">'+inner+'</svg>';
const sheet=(x,y,w,h,c,t,op)=>{const k=w*.28,fs=t.length>4?w*.21:t.length>3?w*.255:w*.31;return '<g><path d="M'+(x+3)+' '+y+'H'+(x+w-k)+'L'+(x+w)+' '+(y+k)+'V'+(y+h-3)+'a3 3 0 0 1-3 3H'+(x+3)+'a3 3 0 0 1-3-3V'+(y+3)+'a3 3 0 0 1 3-3Z" fill="'+c+'"/><path d="M'+(x+w-k)+' '+y+'V'+(y+k)+'H'+(x+w)+'Z" fill="#fff" fill-opacity=".5"/><text x="'+(x+w/2)+'" y="'+(y+h*.66)+'" text-anchor="middle" font-family="system-ui,Arial,sans-serif" font-weight="800" font-size="'+fs+'" fill="#fff">'+t+'</text></g>'};
const R='#d6403f',art={
 'merge-pdf':sheet(2,3,26,32,R,'PDF')+sheet(36,3,26,32,R,'PDF')+'<path d="M15 40v5h34v-5M32 45v6m-4-3 4 4 4-4" stroke="'+R+'" stroke-width="2.6"/>',
 'split-pdf':sheet(19,1,26,30,R,'PDF')+'<path d="M32 34v6M14 50v-6q0-4 4-4h28q4 0 4 4v6m-40-3 4 4 4-4m28 0 4 4 4-4" stroke="'+R+'" stroke-width="2.6"/>',
 'pdf-compress':sheet(18,8,28,36,R,'PDF')+'<path d="M2 4l10 10m-7 0h7V7M62 4 52 14m0-7v7h7M2 50l10-10m-7 0h7v7M62 50 52 40m0 7v-7h7" stroke="#2c8f4e" stroke-width="2.6"/>',
 'pdf-rotate':sheet(19,10,27,34,R,'PDF')+'<path d="M8 36A26 26 0 0 1 32 3m-6-2 7 2-4 6M56 18a26 26 0 0 1-24 33m6 2-7-2 4-6" stroke="#168eb9" stroke-width="2.6"/>',
 'pdf-pages':[[4,4],[36,4],[4,30],[36,30]].map(([x,y],i)=>'<rect x="'+x+'" y="'+y+'" width="24" height="20" rx="3" fill="'+(i===1?'#f0b9b8':R)+'"/>').join('')+'<text x="16" y="19" text-anchor="middle" font-size="13" font-weight="800" fill="#fff" font-family="system-ui">1</text><text x="48" y="19" text-anchor="middle" font-size="13" font-weight="800" fill="#8c2423" font-family="system-ui">3</text><text x="16" y="45" text-anchor="middle" font-size="13" font-weight="800" fill="#fff" font-family="system-ui">2</text><text x="48" y="45" text-anchor="middle" font-size="13" font-weight="800" fill="#fff" font-family="system-ui">4</text>',
 'pdf-delete':sheet(8,4,32,44,R,'PDF')+'<circle cx="47" cy="40" r="12" fill="#56606e"/><path d="m42 35 10 10m0-10L42 45" stroke="#fff" stroke-width="3"/>',
 'pdf-number':sheet(8,4,32,44,R,'PDF')+'<circle cx="47" cy="40" r="12" fill="#2b68c5"/><text x="47" y="44.500" text-anchor="middle" font-size="13" font-weight="800" fill="#fff" font-family="system-ui">1</text>',
 'pdf-mark':sheet(12,4,36,46,R,'')+'<text x="30" y="30" transform="rotate(-38 30 30)" text-anchor="middle" font-size="11" font-weight="800" fill="#fff" fill-opacity=".85" font-family="system-ui">MARCA</text>',
 'pdf-protect':sheet(6,4,32,44,R,'PDF')+'<rect x="36" y="30" width="24" height="20" rx="4" fill="#2c8f4e"/><path d="M41 30v-5a7 7 0 0 1 14 0v5" stroke="#2c8f4e" stroke-width="3.400"/><circle cx="48" cy="40" r="3" fill="#fff"/>',
 'pdf-unlock':sheet(6,4,32,44,R,'PDF')+'<rect x="36" y="30" width="24" height="20" rx="4" fill="#c98a12"/><path d="M41 30v-8a7 7 0 0 1 13-3" stroke="#c98a12" stroke-width="3.400"/><circle cx="48" cy="40" r="3" fill="#fff"/>',
 'zip-open':sheet(4,4,28,36,'#b47815','ZIP')+'<path d="M38 24h18m-6-6 6 6-6 6M38 42h18" stroke="#b47815" stroke-width="3"/>'};
BC.icon=id=>{if(art[id])return svg(art[id]);let m=/^(?:mesh|table)-(\w+)-(\w+)$/.exec(id)||/^(pdf|docx|xlsx|txt|csv|dwg|dxf|obj|stl|html)-(pdf|docx|xlsx|txt|csv|dwg|dxf|obj|stl|svg|png|jpg|html)$/.exec(id);if(!m){const s=/^img-(\w+)$/.exec(id);if(s)m=[0,'img',s[1]];else if(id==='zip-make')m=[0,'txt','zip'];else return null}const nm=x=>({docx:'WORD',xlsx:'EXCEL'})[x]||x.toUpperCase(),a=nm(m[1]),b=nm(m[2]);return svg(sheet(1,1,25,32,COL[a]||'#69707c',a)+sheet(30,12,33,41,COL[b]||'#69707c',b)+'<path d="M5 41c1 6 8 8 16 7m-4-5 5 5-5 4" stroke="'+(COL[b]||'#69707c')+'" stroke-width="2.6"/>')};

/* ---- Imágenes: HEIC, TIFF y SVG además de los formatos del navegador ---- */
const ext=f=>f.name.toLowerCase().split('.').pop();
BC.decode=async f=>{const e=ext(f);
 if(/^hei[cf]$/.test(e)){try{return await createImageBitmap(f)}catch{}await BC.load('vendor/libheif-bundle.js');const lib=BC._heif||(BC._heif=await root.libheif()),imgs=new lib.HeifDecoder().decode(new Uint8Array(await f.arrayBuffer()));if(!imgs.length)throw BC.fail('La foto HEIC está dañada o no es compatible.','The HEIC photo is damaged or unsupported.');const im=imgs[0],w=im.get_width(),h=im.get_height(),id=new ImageData(w,h);await new Promise((ok,no)=>im.display(id,r=>r?ok():no(BC.fail('No se pudo leer la foto HEIC.','Could not read the HEIC photo.'))));imgs.forEach(x=>x.free?.());return createImageBitmap(id)}
 if(/^tiff?$/.test(e)){await BC.load('vendor/utif.js');const buf=await f.arrayBuffer(),ifds=root.UTIF.decode(buf),p=ifds.find(x=>x.t256);if(!p)throw BC.fail('El TIFF está dañado o no es compatible.','The TIFF is damaged or unsupported.');root.UTIF.decodeImage(buf,p,ifds);const px=new Uint8ClampedArray(root.UTIF.toRGBA8(p));return createImageBitmap(new ImageData(px,p.width,p.height))}
 if(e==='svg'){let s=await f.text();const d=new DOMParser().parseFromString(s,'image/svg+xml'),r=d.documentElement;if(r.localName!=='svg')throw BC.fail('El SVG no es válido.','Invalid SVG.');const vb=(r.getAttribute('viewBox')||'').split(/[\s,]+/).map(Number),num=k=>/%/.test(r.getAttribute(k)||'')?NaN:parseFloat(r.getAttribute(k));let w=num('width')||vb[2]||300,h=num('height')||vb[3]||150;if(!r.getAttribute('viewBox'))r.setAttribute('viewBox','0 0 '+w+' '+h);const k=Math.max(1,2000/Math.max(w,h));w=Math.round(w*k);h=Math.round(h*k);r.setAttribute('width',w);r.setAttribute('height',h);s=new XMLSerializer().serializeToString(d);const u=URL.createObjectURL(new Blob([s],{type:'image/svg+xml'})),im=new Image();try{im.src=u;await im.decode();return im}catch{throw BC.fail('El SVG no es válido.','Invalid SVG.')}finally{URL.revokeObjectURL(u)}}
 try{return await createImageBitmap(f)}catch{const u=URL.createObjectURL(f),im=new Image();try{im.src=u;await im.decode();return im}catch{throw BC.fail('La imagen está dañada o no es compatible con este navegador.','The image is damaged or not supported by this browser.')}finally{URL.revokeObjectURL(u)}}};
/* Reducción por mitades: evita el aliasing al achicar fotos grandes. */
BC.drawScaled=(g,im,x,y,sw,sh,w,h)=>{g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';let src=im,sx=x,sy=y,cw=sw,ch=sh;while(cw>w*2&&ch>h*2){const nw=Math.ceil(cw/2),nh=Math.ceil(ch/2),c=document.createElement('canvas');c.width=nw;c.height=nh;const q=c.getContext('2d');q.imageSmoothingQuality='high';q.drawImage(src,sx,sy,cw,ch,0,0,nw,nh);src=c;sx=sy=0;cw=nw;ch=nh}g.drawImage(src,sx,sy,cw,ch,0,0,w,h)};
/* Gris por píxel: ctx.filter no existe en Safari. */
BC.gray=(g,w,h)=>{for(let y=0;y<h;y+=512){const n=Math.min(512,h-y),d=g.getImageData(0,y,w,n),a=d.data;for(let i=0;i<a.length;i+=4)a[i]=a[i+1]=a[i+2]=Math.round(.2126*a[i]+.7152*a[i+1]+.0722*a[i+2]);g.putImageData(d,0,y)}};
/* WebP en navegadores que no lo codifican (Safari/iPhone). */
let webp;BC.encode=async(c,type,q)=>{const b=await new Promise(ok=>c.toBlob(ok,type,q));if(b&&b.type===type)return b;if(type!=='image/webp')return null;webp=webp||import(new URL('vendor/webp_enc.js',document.baseURI).href).then(m=>m.default({locateFile:()=>new URL('vendor/webp_enc.wasm',document.baseURI).href,noInitialRun:true}));const m=await webp.catch(e=>{webp=null;throw e}),d=c.getContext('2d').getImageData(0,0,c.width,c.height),out=m.encode(d.data,d.width,d.height,{quality:q*100,target_size:0,target_PSNR:0,method:4,sns_strength:50,filter_strength:60,filter_sharpness:0,filter_type:1,partitions:0,segments:4,pass:1,show_compressed:0,preprocessing:0,autofilter:0,partition_limit:0,alpha_compression:1,alpha_filtering:1,alpha_quality:100,lossless:0,exact:0,image_hint:0,emulate_jpeg_size:0,thread_level:0,low_memory:0,near_lossless:100,use_delta_palette:0,use_sharp_yuv:0});return out?new Blob([out],{type}):null};
BC.ico=async f=>{const im=await BC.decode(f),sizes=[16,32,48,256],png=[];for(const s of sizes){const c=document.createElement('canvas');c.width=c.height=s;const k=s/Math.max(im.width,im.height),w=Math.max(1,im.width*k),h=Math.max(1,im.height*k);const t=document.createElement('canvas');t.width=Math.max(1,Math.round(w));t.height=Math.max(1,Math.round(h));BC.drawScaled(t.getContext('2d'),im,0,0,im.width,im.height,t.width,t.height);c.getContext('2d').drawImage(t,Math.round((s-t.width)/2),Math.round((s-t.height)/2));png.push(new Uint8Array(await(await BC.toBlob(c,'image/png')).arrayBuffer()))}im.close?.();const h=new DataView(new ArrayBuffer(6+16*sizes.length));h.setUint16(2,1,true);h.setUint16(4,sizes.length,true);let off=h.byteLength;sizes.forEach((s,i)=>{const p=6+i*16;h.setUint8(p,s%256);h.setUint8(p+1,s%256);h.setUint16(p+4,1,true);h.setUint16(p+6,32,true);h.setUint32(p+8,png[i].length,true);h.setUint32(p+12,off,true);off+=png[i].length});return new Blob([h.buffer,...png],{type:'image/x-icon'})};

/* ---- Opciones por herramienta ---- */
BC.options=(t,ui)=>{const id=t.id,{pick,num,text,check}=ui,pg=()=>[['original','Tamaño de la imagen','Image size'],['a4','A4','A4'],['a3','A3','A3'],['carta','Carta','Letter']];
 if(id==='img-pdf'){check('joinPdf','Unir todas en un solo PDF','Join all into a single PDF',true);pick('pageSize','Tamaño de página','Page size',pg());pick('pageMargin','Margen','Margin',[['0','Sin margen','None'],['20','Chico','Small'],['40','Grande','Large']])}
 if(id==='split-pdf'){pick('splitMode','Modo','Mode',[['all','Cada página por separado','Every page separately'],['ranges','Por rangos','By ranges']]);text('pages','Rangos (ej.: 1-3, 4-6)','Ranges (e.g. 1-3, 4-6)','');const p=$('pages').parentElement,s=()=>p.hidden=$('splitMode').value!=='ranges';$('splitMode').onchange=s;s()}
 if(id==='pdf-pages')text('pages','Páginas en el orden deseado (ej.: 3, 1-2)','Pages in the desired order (e.g. 3, 1-2)','1-');if(id==='pdf-delete')text('pages','Páginas a eliminar (ej.: 2, 5-7)','Pages to delete (e.g. 2, 5-7)','');
 if(id==='pdf-compress')pick('level','Compresión','Compression',[['mid','Recomendada','Recommended'],['low','Baja · máxima calidad','Low · best quality'],['high','Alta · menor peso','High · smallest file']]);
 if(id==='pdf-jpg'||id==='pdf-png')pick('dpi','Resolución','Resolution',[['150','150 ppp','150 dpi'],['96','96 ppp (web)','96 dpi (web)'],['200','200 ppp','200 dpi'],['300','300 ppp (impresión)','300 dpi (print)']]);
 if(id==='pdf-rotate')pick('angle','Rotación','Rotation',[['90','90° a la derecha','90° right'],['180','180°','180°'],['270','90° a la izquierda','90° left']]);
 if(id==='pdf-number'){pick('numPos','Posición','Position',[['bottom-center','Abajo, centro','Bottom center'],['bottom-right','Abajo, derecha','Bottom right'],['bottom-left','Abajo, izquierda','Bottom left'],['top-center','Arriba, centro','Top center'],['top-right','Arriba, derecha','Top right']]);pick('numFormat','Formato','Format',[['n','1, 2, 3…','1, 2, 3…'],['n/total','1 / 10','1 / 10']]);num('numStart','Empezar en','Start at',1,0,99999)}
 if(id==='pdf-mark'){text('mark','Texto','Text',L('BORRADOR','DRAFT'));pick('opacity','Transparencia','Transparency',[['0.2','Suave','Light'],['0.35','Media','Medium'],['0.6','Fuerte','Strong']])}
 if(id==='pdf-protect'||id==='pdf-unlock'){text('password','Contraseña','Password','','password')}
 if(id==='pdf-dxf'){pick('pdfScale','Escala del plano','Drawing scale',[['1','1:1 (mm de papel)','1:1 (paper mm)'],...['10','20','25','50','75','100','125','200','500','1000'].map(x=>[x,'1:'+x,'1:'+x])]);pick('pdfUnit','Unidad del DXF','DXF unit',[['1','Milímetros','Millimetres'],['0.1','Centímetros','Centimetres'],['0.001','Metros','Metres']])}
 if(/^(dwg|dxf)-pdf$/.test(id)){pick('paper','Hoja','Sheet',[['auto','Automática','Automatic'],...['A4','A3','A2','A1','A0'].map(x=>[x,x,x])]);pick('cadScale','Escala','Scale',[['fit','Ajustar a la hoja','Fit to sheet'],...['1','5','10','20','25','50','75','100','125','200','500','1000'].map(x=>[x,'1:'+x,'1:'+x])]);pick('cadUnit','Unidad del dibujo','Drawing unit',[['auto','Automática','Automatic'],['m','Metros','Metres'],['cm','Centímetros','Centimetres'],['mm','Milímetros','Millimetres'],['in','Pulgadas','Inches']])}
 if(/^(dwg|dxf)-png$/.test(id))pick('pngSize','Tamaño','Size',[['3000','3000 px','3000 px'],['6000','6000 px','6000 px'],['1500','1500 px','1500 px']]);
 if(/^(dwg|dxf)-(pdf|png|svg)$/.test(id))check('mono','Blanco y negro','Black and white',false);
 if(/-csv$/.test(id))pick('csvSep','Formato','Format',L(1,0)?[['excel','Excel en español (;)','Spanish Excel (;)'],['comma','Estándar (,)','Standard (,)']]:[['comma','Estándar (,)','Standard (,)'],['excel','Excel en español (;)','Spanish Excel (;)']]);
 if(id==='compress')pick('imgFormat','Formato de salida','Output format',[['jpg','JPG','JPG'],['webp','WebP (más liviano)','WebP (smaller)']]);
 if(/^(mesh-)?(stl|obj|ply|off)-glb$/.test(id))pick('upAxis','Eje vertical del archivo','Vertical axis in file',/stl/.test(id)?[['z','Z (CAD, impresión 3D)','Z (CAD, 3D printing)'],['y','Y','Y']]:[['y','Y','Y'],['z','Z (CAD, impresión 3D)','Z (CAD, 3D printing)']]);
 if(id==='mesh-glb-stl'){pick('glbTo','Salida','Output',[['print','Impresión 3D (mm, Z arriba)','3D printing (mm, Z up)'],['raw','Sin cambios (m, Y arriba)','Unchanged (m, Y up)']])}};

const v=id=>$(id)?.value,step=(es,en)=>(i,n)=>rasterPulse(i,n,es,en);
async function rasterPulse(i,n,es,en){if(stageCallback){stageCallback(Math.min(3.9,4*(i-1)/Math.max(1,n)),L(es,en)+' '+i+'/'+n);await new Promise(r=>setTimeout(r,0))}}
const base=f=>f.name.replace(/\.[^.]+$/,''),pages=step('Página','Page');
const csvOut=rows=>{const x=v('csvSep')==='excel';return new Blob([(x?'\ufeff':'')+BlacklineTables.encode(rows,x?';':',')],{type:'text/csv'})};
BC.csvOut=csvOut;
/* Herramientas que reúnen varios archivos en un resultado. */
BC.batch=async(fs,t)=>{
 if(t.id==='merge-pdf'){if(fs.length<2)throw BC.fail('Elegí al menos dos PDF para unir.','Choose at least two PDFs to merge.');const P=await BC.pdfLib(),d=await P.PDFDocument.create();let i=0;for(const f of fs){await step('Uniendo','Merging')(++i,fs.length);const s=await BC.editPdf(f).catch(e=>{if(e.user)e.user=e.user.map(x=>f.name+' — '+x);throw e});for(const p of await d.copyPages(s,s.getPageIndices()))d.addPage(p)}return[{name:L('unido','merged')+'.pdf',b:await BC.savePdf(d)}]}
 if(t.id==='img-pdf'&&$('joinPdf')?.checked&&fs.length>1)return[{name:L('imagenes','images')+'.pdf',b:await BC.imagesPdf(fs,{page:v('pageSize'),margin:+v('pageMargin')},step('Imagen','Image'))}];
 if(t.id==='zip-make'){const files={},used=new Set();for(const f of fs)files[BlacklineZip.uniqueName(f.name,used)]=new Uint8Array(await f.arrayBuffer());return[{name:fs.length===1?base(fs[0])+'.zip':'blackline.zip',b:await BC.zip(files,'application/zip')}]}
 return null};
/* Herramientas de un archivo. Devuelve {b,name?,warning?} o {list:[…]}. */
BC.convert=async(f,t)=>{const id=t.id;
 switch(id){
  case 'split-pdf':{const s=await BC.editPdf(f),n=s.getPageCount();let sets;if(v('splitMode')==='ranges')sets=BC.ranges(v('pages'),n);else{if(n>500)throw Error('Page limit');sets=s.getPageIndices().map(i=>[i])}const w=String(n).length,list=[];for(const [i,x] of sets.entries()){await pages(i+1,sets.length);const p=q=>String(q+1).padStart(w,'0');list.push({name:base(f)+'-'+(x.length>1?p(x[0])+'-'+p(x.at(-1)):p(x[0]))+'.pdf',b:await BC.savePdf(await BC.pickPages(s,x))})}return{list}}
  case 'pdf-pages':{const s=await BC.editPdf(f);return{b:await BC.savePdf(await BC.pickPages(s,BC.ranges(v('pages'),s.getPageCount()).flat())),name:base(f)+'-'+L('paginas','pages')+'.pdf'}}
  case 'pdf-delete':{const s=await BC.editPdf(f),n=s.getPageCount(),del=new Set(BC.ranges(v('pages'),n).flat()),keep=s.getPageIndices().filter(i=>!del.has(i));if(!keep.length)throw BC.fail('No podés eliminar todas las páginas.','You cannot delete every page.');return{b:await BC.savePdf(await BC.pickPages(s,keep)),name:base(f)+'-'+L('editado','edited')+'.pdf'}}
  case 'pdf-compress':{const b=await BC.compressPdf(f,v('level'),step('Imagen','Image'));return b?{b,name:base(f)+'-'+L('comprimido','compressed')+'.pdf',warning:L('Redujimos el peso un ','Size reduced by ')+Math.round(100-100*b.size/f.size)+'%.'}:{b:f,warning:L('Este PDF ya estaba optimizado: te devolvemos el original.','This PDF was already optimized: returning the original.')}}
  case 'pdf-rotate':return{b:await BC.rotatePdf(f,+v('angle')),name:base(f)+'-'+L('girado','rotated')+'.pdf'};
  case 'pdf-number':return{b:await BC.numberPdf(f,{pos:v('numPos'),format:v('numFormat'),start:Math.max(0,Math.round(+v('numStart')||0))}),name:base(f)+'-'+L('numerado','numbered')+'.pdf'};
  case 'pdf-mark':return{b:await BC.markPdf(f,v('mark'),+v('opacity')),name:base(f)+'-'+L('marca','watermark')+'.pdf'};
  case 'pdf-protect':return{b:await BC.protectPdf(f,v('password')),name:base(f)+'-'+L('protegido','protected')+'.pdf'};
  case 'pdf-unlock':return{b:await BC.unlockPdf(f,v('password')),name:base(f)+'-'+L('desbloqueado','unlocked')+'.pdf'};
  case 'pdf-jpg':case 'pdf-png':return{list:await BC.pdfImages(f,id==='pdf-jpg'?'image/jpeg':'image/png',+v('dpi'),pages)};
  case 'pdf-txt':return{b:blob(await BC.pdfText(f,pages))};
  case 'pdf-docx':{const r=await BC.pdfDocx(f,pages);return{b:r.b,warning:r.scan?L('El PDF es un escaneo: cada página va como imagen.','The PDF is a scan: each page is inserted as an image.'):''}}
  case 'pdf-xlsx':return{b:await BC.pdfXlsx(f,pages)};
  case 'pdf-dxf':{const d=await BC.openPdf(f),list=[];try{if(d.numPages>60)throw Error('Page limit');let err;const omitted=[],u=+v('pdfUnit'),unit={1:4,0.1:5,0.001:6}[u];for(let i=1;i<=d.numPages;i++){await pages(i,d.numPages);try{list.push({name:base(f)+(d.numPages>1?'-'+i:'')+'.dxf',b:blob(await BC.pdfToDXF(d,i,+v('pdfScale')*u,unit),'application/dxf')})}catch(e){err=e;omitted.push(i)}}if(!list.length)throw err;return{list,partial:omitted.length>0,warning:omitted.length?L('Páginas no convertidas: ','Pages not converted: ')+omitted.join(', ')+'. '+L('Los escaneos necesitan vectorización; se conservaron solo las páginas convertibles.','Scans need vectorization; only convertible pages were retained.'):''}}finally{d.destroy()}}
  case 'docx-pdf':{const r=await BC.docxPdf(f,step('Componiendo','Composing'));const n=[];if(r.notes)n.push(L('Las notas al pie van al final del documento.','Footnotes are placed at the end of the document.'));if(r.warn.length)n.push(L('Algunas formas o dibujos especiales pueden faltar.','Some shapes or special drawings may be missing.'));return{b:r.b,warning:n.join(' ')}}
  case 'docx-txt':return{b:blob(await BC.docxText(f))};
  case 'xlsx-pdf':return{b:await BC.xlsxPdf(f)};
  case 'txt-pdf':return{b:await BC.textPdf(BlacklineTables.decode(await f.arrayBuffer()),base(f))};
  case 'xlsx-csv':{const s=(await BC.readXlsx(f)).filter(x=>x.rows.length);return{list:s.map(x=>({name:base(f)+(s.length>1?'-'+x.name.replace(/[\\/:*?"<>|]/g,'_'):'')+'.csv',b:csvOut(x.rows)}))}}
  case 'csv-xlsx':{const text=BlacklineTables.decode(await f.arrayBuffer()),sep=BlacklineTables.sniff(text),rows=BlacklineTables.parse(text,sep);return{b:await BC.writeXlsx([{name:base(f),rows,comma:sep===';'}])}}
  case 'img-pdf':return{b:await BC.imagesPdf([f],{page:v('pageSize'),margin:+v('pageMargin')},async()=>{})};
  case 'img-ico':return{b:await BC.ico(f)};
  case 'zip-make':return null;
  case 'zip-open':{const z=await BC.unzip(await f.arrayBuffer()),list=Object.entries(z).filter(([n,b])=>!n.endsWith('/')&&!n.startsWith('__MACOSX/')).map(([n,b])=>({name:n.split('/').pop(),b:new Blob([b])}));if(!list.length)throw BC.fail('El ZIP está vacío.','The ZIP is empty.');if(list.length>500)throw Error('Output limit');return{list}}
 }
 if(/^(dwg|dxf)-(svg|pdf|png)$/.test(id)){let partial='',text;if(id.startsWith('dwg')){const r=await dwg(f,'dwg-dxf');text=new TextDecoder().decode(r);partial=r.partial||''}else text=BlacklineTables.decode(await f.arrayBuffer());
  const m=BC.cadModel(text),mono=!!$('mono')?.checked,warn=m.warning||partial?localizedWarning(m.warning||'partial'):'';
  if(t.out==='svg')return{b:blob(BC.cadSVG(m,{mono}),'image/svg+xml'),partial:!!partial,warning:warn};if(t.out==='png')return{b:await BC.cadPNG(m,+v('pngSize')||3000,'image/png',mono),partial:!!partial,warning:warn};
  const r=await BC.cadPDF(m,{paper:v('paper'),scale:v('cadScale'),unit:v('cadUnit'),mono}),un={1000:'m',10:'cm',1:'mm',25.4:L('pulgadas','inches')}[r.mm];
  return{b:new Blob([r.bytes],{type:'application/pdf'}),partial:!!partial,warning:[L('Hoja ','Sheet ')+r.paper+' · '+L('escala','scale')+' 1:'+r.scale+(r.note?' '+L('(el plano no entraba en la escala pedida: ','(the drawing did not fit at that scale: ')+r.note+')':'')+(r.guessed?' · '+L('unidad supuesta: ','assumed unit: ')+un:'')+'.',warn].filter(Boolean).join(' ')}}
 return undefined};
})(globalThis);
