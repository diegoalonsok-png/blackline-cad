/* Blackline Mind · la suite: qué herramienta hace lo que se pide y cómo abrirla con el pedido puesto. Corre en el navegador, sin gastar energía. */
const F={dwg:/\bdwg\b/i,dxf:/\bdxf\b/i,svg:/\bsvg\b/i,pdf:/\bpdf\b/i,docx:/\b(?:docx?|word)\b/i,xlsx:/\b(?:xlsx?|excel)\b/i,jpg:/\bjpe?g\b/i,png:/\bpng\b/i,webp:/\bwebp\b/i,heic:/\bheic\b/i};
/** [desde, hasta, herramienta de Convert]. */
export const ROUTES=[['dwg','dxf','dwg-dxf'],['dxf','dwg','dxf-dwg'],['dwg','pdf','dwg-pdf'],['dxf','pdf','dxf-pdf'],['dxf','svg','dxf-svg'],['pdf','dxf','pdf-dxf'],['pdf','dwg','plan-vectorize'],['jpg','dxf','plan-vectorize'],['jpg','dwg','plan-vectorize'],['png','dxf','plan-vectorize'],['png','dwg','plan-vectorize'],['pdf','docx','pdf-docx'],['pdf','xlsx','pdf-xlsx'],['pdf','jpg','pdf-jpg'],['docx','pdf','docx-pdf'],['xlsx','pdf','xlsx-pdf'],['jpg','pdf','img-pdf'],['png','pdf','img-pdf'],['png','jpg','img-jpg'],['webp','jpg','img-jpg'],['heic','jpg','img-jpg'],['jpg','png','img-png'],['jpg','webp','img-webp']];
export const TOOLS=[
 ['cad','CAD2D3D',/\bcad(?:2d3d|2d)?\b|panel de dibujo|drawing panel|\bbim\b/i,'/?mode=workspace',['Draw in 2D and 3D, with dimensions, layers and BIM.','Dibujá en 2D y 3D, con cotas, capas y BIM.']],
 ['axo','Axo',/\baxo\b|axonom/i,'/axo/',['Model in 3D with words, sections and sheets.','Modelá en 3D con palabras, cortes y láminas.']],
 ['plans','Plans',/\bblackline plans\b|\bplans\b|biblioteca de plantas|plan library/i,'/plans/',['Floor plans to scale, ready to edit.','Plantas a escala, listas para editar.']],
 ['blocks','Blocks',/\bblackline blocks\b|\bblocks\b|biblioteca de bloques|block library/i,'/blocks/',['Furniture, doors, windows and fixtures.','Muebles, puertas, ventanas y artefactos.']],
 ['styles','Styles',/\bstyles\b|(?:colorear|pintar|color(?:ear)?|colou?r) (?:una |la |el |a |the )?(?:planta|plano|plan|floor plan)/i,'/styles/',['Turn a DWG or DXF into a presentation plan.','Convertí un DWG o DXF en una planta de presentación.']],
 ['hatches','Hatches',/\bhatch(?:es)?\b|sombreados?|tramas?\b/i,'/hatches/',['Hatch patterns in PAT and DXF.','Sombreados en PAT y DXF.']],
 ['textures','Textures',/\btextures?\b|\btexturas?\b/i,'/textures/',['Seamless architectural materials.','Materiales de arquitectura sin costuras.']],
 ['convert','Convert',/\bconvert\b|\bconversor\b|\bconverter\b/i,'/convert/',['Convert drawings, documents and images.','Convertí dibujos, documentos e imágenes.']],
 ['search','Search',/\bblackline search\b/i,'/search/',['Search the web, plans and blocks.','Buscá en la web, plantas y bloques.']]];
const OPEN=/^\W*(?:por favor\s+|please\s+)?(?:abr[ií]\p{L}*|and[aá] a|ir a|ll[eé]vame a|llevame a|quiero (?:abrir|usar|ir a)|open|go to|take me to|launch)(?!\p{L})/iu,TURN=/(?<!\p{L})(?:vectori[sz]\p{L}*|convert\p{L}*|convier\p{L}*|pas(?:ar|o|[aá]|e|ame)|transform\p{L}*|export\p{L}*|turn|change)(?!\p{L})/iu;
/** Conversión pedida: de qué a qué, por el orden en que se nombran. */
export function conversion(q){if(!TURN.test(q))return null;const L=Object.entries(F).map(([k,r])=>[k,q.search(r)]).filter(x=>x[1]>=0).sort((a,b)=>a[1]-b[1]).map(x=>x[0]);if(L.length!==2)return null;const r=ROUTES.find(x=>x[0]===L[0]&&x[1]===L[1]);return r?{from:r[0],to:r[1],tool:r[2]}:null}
/** Herramientas para un pedido: {cards, only}. Con only, el pedido era abrir o convertir y no hace falta la IA. */
export function link(q,lang='es'){const es=lang==='es',s=String(q);if(!s||s.length>200)return {cards:[],only:false};const c=conversion(s);
 const plan=/\b(?:floor plans?|planos?|plantas?|scans?|escane\p{L}*|vectori[sz]\p{L}*)\b/iu.test(s),raster=/\b(?:jpg|jpeg|png|pdf|imagen|image|escane\p{L}*|scan)\b/iu.test(s),cad=/\b(?:dxf|dwg)\b/i.test(s);
 if(c?.tool==='plan-vectorize'||(TURN.test(s)&&plan&&raster&&cad))return {only:true,cards:[{type:'tool',id:'viewer',name:es?'Pasar la imagen a CAD':'Turn the image into CAD',note:es?'Muros, puertas, ventanas y artefactos en capas y bloques.':'Walls, doors, windows and fixtures on layers and blocks.',url:'/viewer-legacy/?lang='+lang},{type:'tool',id:'convert',name:es?'Vectorizar planta a DXF/DWG':'Vectorize floor plan to DXF/DWG',note:es?'Calibrá una medida sobre la planta para exportar.':'Calibrate a measured reference before export.',url:'/convert/plan-vectorize.html?lang='+lang}]};

 if(c)return {only:true,cards:[{type:'tool',id:'convert',name:c.from.toUpperCase()+' → '+c.to.toUpperCase(),note:'Convert',url:'/convert/?tool='+c.tool+'&lang='+lang}]};
 const L=TOOLS.filter(t=>t[2].test(s)).slice(0,3).map(([id,name,,url,note])=>({type:'tool',id,name,note:note[es?1:0],url:url+(url.includes('?')?'&':'?')+'lang='+lang}));return {cards:L,only:L.length>0&&OPEN.test(s)&&s.split(/\s+/).length<=7}}
