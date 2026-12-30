import {usReferenceRows} from './us-construction-references.mjs?v=1';
import {materialRegistration} from './reference-detail-material.mjs';
/* The original CAD construction-detail gallery sources. Native DXF in metres,
   no raster substitution or geometry guessed from thumbnails. */
import {validatedDetails,detailText,detailPreview} from '../assets/axo-detail-library.mjs?v=1';
const DROOT='/assets/detalles/v1/',AXROOT='/axo/detail-library/',WROOT='/assets/arq-details/v1/';
// These original catalogue DXFs have complete supported metre-space geometry.
// Eleven older HATCH files lack actual pattern definitions and are not offered as insertable references.
export const LEGACY_IDS=Object.freeze(["muro-ladrillo-comun-30","muro-ladrillo-hueco-18","muro-doble-camara-aislacion","fundacion-zapata-corrida","platea-fundacion","encuentro-losa-muro","cubierta-plana-parapeto","cubierta-chapa-correas","contrapiso-sobre-terreno","tabique-placa-yeso","antepecho-alfeizar-ventana"]);
export const MATURE_IDS=Object.freeze(["fachada-ventilada-seccion","steel-frame-arranque","cubierta-verde-extensiva","junta-dilatacion-pavimento","umbral-ducha-impermeable","ventana-dvh-jamba","desague-terraza-sumidero","aislacion-zocalo-fachada","coronamiento-parapeto-metalico","canaleta-alero-chapa","cielorraso-suspendido-yeso","piso-flotante-acustico","deck-madera-exterior","umbral-puerta-terraza","junta-vertical-mamposteria","dintel-ventana-babeta","tabique-encuentro-cielorraso","revestimiento-humedo-muro","zapata-aislada-pedestal","pilotes-cabezal-esquema","placa-base-columna-acero","union-viga-columna-acero","muro-cortina-montante-planta","muro-cortina-encuentro-losa","camara-inspeccion-sanitaria","pasatubo-muro-sellado","bajante-pluvial-abrazaderas","registro-sanitaria-tapon","escalera-hormigon-arranque","escalera-metalica-zanca","balcon-losa-goteron","balcon-baranda-poste-lateral","baranda-vidrio-canal-base","rampa-encuentro-descanso","muro-contencion-drenaje","madera-viga-apoyo-herradura","madera-pilar-base-separada","madera-encuentro-cubierta-muro"]);
export const isReferenceId=id=>typeof id==='string'&&/^(?:ref-[a-z0-9-]{1,80}|det-(?:0[1-9]|1[0-2])|axo-detail-[a-z0-9-]{1,80}|arq-detail-[a-z0-9-]{1,80})$/.test(id);
const finite=Number.isFinite,xy=p=>[p.x,p.y],safeColor=c=>/^#[\da-f]{6}$/i.test(c||'')?c:'#111111',ink=c=>safeColor(c)==='#ffffff'?'#111111':safeColor(c);
function safePath(url,root,name,ext){if(typeof url!=='string')return null;const prefix=root+name+'.'+ext;if(url===prefix||url.startsWith(prefix+'?v=')&&/^\d{8}(?:[-\w]+)?$/.test(url.slice(prefix.length+3)))return url;return null}
async function json(url,fetcher){const r=await fetcher(url);if(!r.ok)throw Error('Catalogue HTTP '+r.status);return r.json()}
export function developedRows(raw,es){
 if(!Array.isArray(raw)||raw.length!==12)throw Error('Invalid D-series catalogue');
 const seen=new Set();return raw.map(q=>{
  if(!q||!/^det-(?:0[1-9]|1[0-2])$/.test(q.id)||seen.has(q.id)||typeof q.es!=='string'||typeof q.en!=='string'||!(q.scale>0))throw Error('Invalid D-series reference');seen.add(q.id);
  const file=safePath(es?q.url:q.urlEn,DROOT,q.id+(es?'':'-en'),'dxf'),dwg=safePath(es?q.dwg:q.dwgEn,DROOT,q.id+(es?'':'-en'),'dwg'),image=safePath(q.image,DROOT,q.id,'svg');
  if(!file||!dwg||!image)throw Error('Invalid D-series path');return {id:q.id,es:q.es.replace(/\s*·\s*1:\d+\s*$/,''),en:q.en.replace(/\s*·\s*1:\d+\s*$/,''),tags:[q.tags,q.tagsEn].filter(x=>typeof x==='string'),scale:'1:'+q.scale,file,dwg,image,group:'developed',status:'schematic-reference'}
 })
}
export function modelRows(raw){return validatedDetails(raw).map(q=>({...q,group:'model',file:q.url,scale:'1:20',tags:[q.tags,q.tagsEn],status:'schematic-reference'}))}
function arqRows(raw,ids,group){if(raw?.units!=='m'||raw.schema!=='blackline-details-v1'||!Array.isArray(raw.items))throw Error('Invalid architectural detail catalogue');const by=new Map(raw.items.map(q=>[q.id,q]));return ids.map(id=>{const q=by.get(id);if(!q||q.category!=='detail'||q.drawingType!=='technical-detail'||typeof q.es!=='string'||typeof q.en!=='string'||typeof q.preview!=='string'||!q.preview.startsWith('<svg ')||q.preview.length>100000)throw Error('Invalid supported architectural detail '+id);return {id:'arq-detail-'+id,stem:id,es:q.es,en:q.en,tags:[q.tags||''],scale:q.scale,file:WROOT+id+'.dxf',image:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(q.preview),group,status:'schematic-reference'}})}
export const matureRows=raw=>arqRows(raw,MATURE_IDS,'mature');
export const legacyRows=raw=>arqRows(raw,LEGACY_IDS,'legacy');
export async function fullReferenceCatalog(parseWindows,es,fetcher=fetch){
 const [d,w,a,arq]=await Promise.all([json(DROOT+'index.json?v=20261226',fetcher),json(WROOT+'window-door-reference-details.json?v=1',fetcher),json(AXROOT+'validation.json',fetcher),json(WROOT+'index.json?v=20261230-reference-palette',fetcher)]);
 return [...developedRows(d,es),...parseWindows(w).map(q=>({...q,group:'windows'})),...matureRows(arq),...legacyRows(arq),...modelRows(a),...usReferenceRows()]
}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],add=(a,b)=>[a[0]+b[0],a[1]+b[1]],mul=(a,k)=>[a[0]*k,a[1]*k];
const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<1e-10;
/* Native pattern definitions already carry model-space offsets and dash lengths
   from the DXF. Intersect every family line with the actual boundary by
   even-odd clipping. A zero dash is a graphical dot, not a new model object. */
export function hatchInk(e,layer,color){
 const loops=[e.pts,...(e.holes||[])].map(P=>P.map(xy)),pts=loops.flat(),out=[];
 if(!pts.length||pts.some(p=>!p.every(finite)))throw Error('Invalid hatch boundary');
 if(e.hatchStyle==='solid')return [{t:'fill',loops,layer,color:safeColor(color)}];
 const rows=e.dxfPattern?.lines;if(!Array.isArray(rows)||!rows.length)throw Error('Unsupported source hatch pattern');
 for(const row of rows){
  const th=row.a*Math.PI/180,u=[Math.cos(th),Math.sin(th)],n=[-u[1],u[0]],base=[row.bx,row.by],v=[row.ox,row.oy],step=dot(v,n),bn=dot(base,n),ns=pts.map(p=>dot(p,n)),min=Math.min(...ns),max=Math.max(...ns);
  if(![...u,...base,...v,step].every(finite)||Math.abs(step)<1e-10)throw Error('Invalid source hatch row');
  let k0=Math.ceil(Math.min((min-bn)/step,(max-bn)/step)-1e-8),k1=Math.floor(Math.max((min-bn)/step,(max-bn)/step)+1e-8);
  if(k1-k0>5000)throw Error('Source hatch too dense for this sheet');
  const d=Array.isArray(row.d)?row.d:[],period=d.reduce((s,x)=>s+Math.abs(x),0);if(d.some(x=>!finite(x))||d.length&&!(period>1e-10))continue;
  for(let k=k0;k<=k1;k++){
   const o=add(base,mul(v,k)),h=dot(o,n),start=dot(o,u),hits=[];
   for(const P of loops)for(let j=0;j<P.length;j++){const a=P[j],b=P[(j+1)%P.length],da=dot(a,n)-h,db=dot(b,n)-h;if((da>0)===(db>0))continue;const q=add(a,mul(sub(b,a),da/(da-db)));hits.push(dot(q,u))}
   hits.sort((a,b)=>a-b);
   const at=x=>add(mul(u,x),mul(n,h)),line=(a,b)=>{if(b-a>1e-9)out.push({t:'line',a:at(a),b:at(b),layer,w:.05,color:ink(color),hatch:true})},point=x=>out.push({t:'dot',p:at(x),layer,w:.05,color:ink(color),hatch:true});
   for(let j=0;j+1<hits.length;j+=2){const lo=hits[j],hi=hits[j+1];if(hi-lo<1e-9)continue;if(!d.length){line(lo,hi);continue}
    const q0=Math.floor((lo-start)/period),q1=Math.floor((hi-start)/period);if(q1-q0>5000)throw Error('Source hatch too dense');
    for(let q=q0;q<=q1;q++){let x=start+q*period;for(const z of d){const b=x+Math.abs(z);if(z>0)line(Math.max(lo,x),Math.min(hi,b));else if(z===0&&x>=lo&&x<=hi)point(x);x=b}}
   }
   if(out.length>30000)throw Error('Source hatch too dense');
  }
 }
 return out
}
/** Strict DXF import: preserve all supported entity types, real hatch
    definitions/solid fills, labels, layers and model-space metre units. */
export function referencePrimitives(parsed){
 if(parsed.unitCode!==6||parsed.warnings?.length)throw Error('Reference DXF must be editable metres without omitted entities');
 const layers=new Map(parsed.layers.map(l=>[l.id,l])),out=[];let hatchCount=0;
 for(const e of parsed.entities){
  const layer=e.layer||'0',l=layers.get(layer)||{},color=e.color||l.color||'#ffffff',w=finite(e.width)&&e.width>0?e.width:finite(l.width)&&l.width>0?l.width:.25,style={layer,w,color:ink(color)};
  if(e.type==='line'&&e.a&&e.b){if(!near(xy(e.a),xy(e.b)))out.push({t:'line',a:xy(e.a),b:xy(e.b),...style})}
  else if(e.type==='polyline'&&Array.isArray(e.pts)&&!e.pts.some(p=>p.bulge))out.push({t:'polyline',points:e.pts.map(xy),closed:!!e.closed,...style});
  else if(e.type==='circle'&&e.c&&e.r>0)out.push({t:'circle',c:xy(e.c),r:e.r,...style});
  else if(e.type==='text'&&e.p&&e.h>0&&[0,90].includes(e.rotation||0))out.push({t:'text',p:xy(e.p),s:String(e.text),h:e.h,rot:e.rotation||0,al:e.align==='center',...style});
  else if(e.type==='hatch'){hatchCount++;out.push(...hatchInk(e,layer,color))}
  else throw Error('Unsupported reference entity: '+e.type)
  if(out.length>60000)throw Error('Reference too dense');
 }
 if(!out.some(p=>p.t!=='text'))throw Error('Empty reference geometry');
 return {primitives:out,sourceEntityCount:parsed.entities.length,hatchCount}
}
const cache=new Map();
export async function loadReferenceGeometry(item,fetcher=fetch){
 if(item.group==='legacy')throw Error('Legacy DXF has no explicit hatch pattern definitions; download original only');if(item.primitives?.length)return item;
 const key=item.id+'|'+item.file;if(cache.has(key))return cache.get(key);
 const work=(async()=>{
  let text;if(item.axoDetail)text=await detailText(item,fetcher);else{if(item.group==='mature'){if(!MATURE_IDS.includes(item.stem)||item.file!==WROOT+item.stem+'.dxf')throw Error('Invalid reference DXF URL')}else if(!safePath(item.file,DROOT,item.id+(item.file.includes('-en.dxf')?'-en':''),'dxf'))throw Error('Invalid reference DXF URL');const r=await fetcher(item.file);if(!r.ok)throw Error('Reference DXF unavailable');text=await r.text()}
  if(!globalThis.CAD2DDxfParser)await import('../cad-dxf-parser.js');const parsed=globalThis.CAD2DDxfParser.parse(text,{explodeInserts:true}),result=referencePrimitives(parsed);
  if(item.axoDetail){const preview=await detailPreview(text,item.source.block_entities);return {...item,...result,image:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(preview.svg)}}
  let material=null;if(item.group==='developed'&&item.image){try{const source=await fetcher(item.image);if(source.ok)material=materialRegistration(await source.text(),parsed.entities)}catch{}}
  return {...item,...result,...(item.group==='developed'?{material,materialUnavailable:!material}:{})}
 })();cache.set(key,work);try{return await work}catch(e){cache.delete(key);throw e}
}
