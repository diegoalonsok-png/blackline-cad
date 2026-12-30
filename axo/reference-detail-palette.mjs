import {materialArtwork} from './reference-detail-material.mjs';
import {fullReferenceCatalog,loadReferenceGeometry,isReferenceId} from './reference-detail-sources.mjs?v=us-a5011';
/* Floating reference-detail palette for the AXO paper editor. External original
   DXF reference geometry stays separate from project/model geometry. */
export const REFERENCE_URL='/assets/arq-details/v1/window-door-reference-details.json?v=1';
const NS='http://www.w3.org/2000/svg',finite=Number.isFinite,point=p=>Array.isArray(p)&&p.length===2&&p.every(v=>finite(v)&&Math.abs(v)<=1000),weight=w=>finite(w)&&w>=.05&&w<=1.5;
const idOK=id=>typeof id==='string'&&/^ref-[a-z0-9-]{1,80}$/.test(id),layerOK=s=>typeof s==='string'&&s.length>0&&s.length<=70;
export const REFERENCE_SCALES=[4,5,8,10,15,20,25,50,75,100];
const txt=(s,n)=>typeof s==='string'&&s.trim()&&s.length<=n;
function validPrimitive(p){
 if(!p||typeof p!=='object'||!layerOK(p.layer))return false;
 if(p.t==='line')return point(p.a)&&point(p.b)&&weight(p.w)&&Math.hypot(p.a[0]-p.b[0],p.a[1]-p.b[1])>1e-8;
 if(p.t==='polyline')return Array.isArray(p.points)&&p.points.length>=2&&p.points.length<=4000&&p.points.every(point)&&weight(p.w);
 if(p.t==='circle')return point(p.c)&&finite(p.r)&&p.r>0&&p.r<100&&weight(p.w);
 if(p.t==='text')return point(p.p)&&txt(p.s,280)&&finite(p.h)&&p.h>0&&p.h<=5&&[0,90].includes(p.rot||0);
 return false
}
/** Strict schema, no arbitrary URLs, SVG markup, or guessed units. */
export function parseReferenceDetails(raw){
 if(raw?.version!==1||raw.units!=='m'||!Array.isArray(raw.items)||raw.items.length>200)throw Error('Invalid metric reference catalogue');
 const ids=new Set(),out=[];
 for(const q of raw.items){
  if(!idOK(q.id)||ids.has(q.id)||!txt(q.en,90)||!txt(q.es,90)||q.status!=='schematic-reference'||!Array.isArray(q.primitives)||!q.primitives.length||q.primitives.length>10000||!q.primitives.every(validPrimitive)||!q.primitives.some(p=>p.t!=='text'))throw Error('Invalid reference detail');
  ids.add(q.id);out.push({...q,image:undefined,dwg:undefined,file:'/assets/arq-details/v1/'+q.id+'.dxf',tags:Array.isArray(q.tags)?q.tags.filter(s=>typeof s==='string').slice(0,30):[]});
 }
 return out
}
const catalogCache=new Map();
export function loadReferenceDetails(es=true){const k=es?'es':'en';if(!catalogCache.has(k))catalogCache.set(k,fullReferenceCatalog(parseReferenceDetails,es).catch(e=>{catalogCache.delete(k);throw e}));return catalogCache.get(k)}
export {loadReferenceGeometry,isReferenceId};
export function minimumTextMM(item,scale){const hs=(item?.primitives||[]).filter(p=>p.t==='text').map(p=>p.h*1000/scale).filter(finite);return hs.length?Math.min(...hs):null}
const boxOf=item=>{
 const a=[Infinity,Infinity,-Infinity,-Infinity],put=p=>{a[0]=Math.min(a[0],p[0]);a[1]=Math.min(a[1],p[1]);a[2]=Math.max(a[2],p[0]);a[3]=Math.max(a[3],p[1])};
 for(const p of item.primitives){if(p.t==='line'){put(p.a);put(p.b)}else if(p.t==='polyline')p.points.forEach(put);else if(p.t==='circle'){put([p.c[0]-p.r,p.c[1]-p.r]);put([p.c[0]+p.r,p.c[1]+p.r])}else if(p.t==='fill')p.loops.flat().forEach(put);else if(p.t==='dot')put(p.p);else{put(p.p);const span=p.s.length*p.h*.62,dx=p.al?span/2:0;let corners=[[-dx,-p.h*.2],[span-dx,p.h]];for(const [x,y] of corners)put(p.rot?[p.p[0]-y,p.p[1]+x]:[p.p[0]+x,p.p[1]+y])}}
 return a
};
/** Physical paper coordinates, in millimetres. Unlike a model-cut preview, the
   whole detail is laid out at its selected scale without cropping or stretching. */
export function referenceCard(record,item,t){
 const scale=REFERENCE_SCALES.includes(+record.scale)?+record.scale:20,ref=record.ref,title=record.title||(item?t(item.en,item.es).replace(/\s*·\s*1:\d+\s*$/,''):record.kind),note=t('Schematic reference only. Verify and adapt; not for construction.','Referencia esquemática. Verificar y adaptar; no apta para obra.'),card={cutDetail:true,catalogue:true,reference:true,detailId:record.id,detailRef:ref,detailScale:scale,detailTitle:record.title||'',title,anchor:null,note,footer:t('Reference detail','Detalle de referencia'),captionPrefix:t('Detail','Detalle'),captionScale:t('Scale','Esc.'),prims:[],W:166,H:34,geometryCount:0,referenceId:record.kind};
 if(!item?.primitives?.length){card.prims.push({p:[3,17],s:t('Reference file unavailable. Reopen the palette to retry.','Referencia no disponible. Reabrí la paleta para reintentar.'),h:2.6});return card}
 const a=boxOf(item),u=1000/scale,at=p=>[6+(p[0]-a[0])*u,16+(a[3]-p[1])*u],prims=card.prims;
 const line=(p,x,y)=>{if(Math.hypot(x[0]-y[0],x[1]-y[1])>1e-8)prims.push({t:'line',a:at(x),b:at(y),w:p.w,dash:!!p.dash,layer:p.layer,color:p.color,hatch:!!p.hatch})};
 for(const p of item.primitives){if(p.t==='line')line(p,p.a,p.b);else if(p.t==='polyline'){for(let i=1;i<p.points.length;i++)line(p,p.points[i-1],p.points[i]);if(p.closed)line(p,p.points.at(-1),p.points[0])}else if(p.t==='circle')prims.push({t:'circle',c:at(p.c),r:p.r*u,w:p.w,layer:p.layer,color:p.color});else if(p.t==='fill')prims.push({t:'fill',loops:p.loops.map(P=>P.map(at)),color:p.color,layer:p.layer});else if(p.t==='dot')prims.push({t:'dot',p:at(p.p),w:p.w,color:p.color,layer:p.layer,hatch:true});else prims.push({p:at(p.p),s:p.s,h:p.h*u,rot:p.rot===90,al:!!p.al,b:!!p.b,layer:p.layer,color:p.color})}
 if(item.material){const m=item.material;card.material={...m,factor:u/m.k,tx:6-(m.ox+a[0]*m.k)*u/m.k,ty:16-(m.oy-a[3]*m.k)*u/m.k}}if(item.materialUnavailable){card.footer+=' · '+t('Native DXF hatch only','Solo trama DXF');card.note+=' '+t('Original material preview could not be registered; native DXF hatch only.','No se pudo registrar la trama de la vista original; solo trama DXF.')}card.geometryCount=prims.filter(p=>p.t).length;if(item.sourceWorkspace){card.sourceWorkspace=true;card.catalogue=false;card.footer=t('Source 2D reference','Referencia 2D de origen');card.note=t('2D source reference. Not part of the BIM model; compare with your original CAD.','Referencia 2D de origen. No forma parte del modelo BIM; contrastar con el CAD original.')}card.W=Math.max(166,Math.ceil((a[2]-a[0])*u+12));card.H=Math.max(34,Math.ceil((a[3]-a[1])*u+27));card.imperialReference=item.group==='us';card.referenceFile=item.file;card.referenceDWG=item.dwg;card.sourceEntityCount=item.sourceEntityCount||item.primitives.length;card.sourceHatchCount=item.hatchCount||0;card.minTextMM=minimumTextMM(item,scale);if(card.minTextMM!==null&&card.minTextMM<1.5){card.H+=5;prims.push({p:[3,card.H-10.3],s:t('Small source labels at this scale; choose a larger scale for readability.','Textos de origen pequeños a esta escala: elegí una escala mayor.'),h:2.5,b:true})}
 prims.push({p:[3,10],s:(item.sourceWorkspace?t('From the DETAIL-2D source layer','De la capa de origen DETAIL-2D'):t('Independent catalogue reference','Referencia independiente de catálogo')) +' · '+(card.imperialReference&&scale===8?'1-1/2″ = 1′-0″':card.imperialReference&&scale===4?'3″ = 1′-0″':'1:'+scale),h:2.7,b:true});return card
}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c])),safeInk=c=>/^#[\da-f]{6}$/i.test(c||'')?c:'#111111',F=n=>+n.toFixed(4);
/* Original D-series title-block scale is known source metadata. At a new
 * viewport scale render the current value, leaving DXF and primitives intact.
 * No dimensions or other annotation strings are changed. */
const sourceTitleScale=(T,s)=>T?.sourceWorkspace||!/^det-(?:0[1-9]|1[0-2])$/.test(T?.referenceId)||!REFERENCE_SCALES.includes(T.detailScale)?s:String(s).replace(/^(Esc\. |Scale )1:\d+( · (?:medidas en m · Biblioteca Blackline|dimensions in m · Blackline Library))$/,(m,a,b)=>a+'1:'+T.detailScale+b);
/** Actual vector artwork in sheet coordinates. Source hatch fills and lines
   are distinct from the model and maintain physical CAD lineweights. */
export function referenceArtwork(T,x=0,y=0,z=1,caption=null){
 const X=n=>F(x+n*z),Y=n=>F(y+n*z),xy=p=>X(p[0])+' '+Y(p[1]),out=[materialArtwork(T.material,x,y,z)];
 for(const q of T.prims){
  const color=safeInk(q.color),layer=q.layer?' data-reference-layer="'+esc(q.layer)+'"':'',hatch=q.hatch?' data-reference-hatch=""':'';
  if(q.t==='line')out.push('<path d="M'+xy(q.a)+'L'+xy(q.b)+'" fill="none" stroke="'+color+'" stroke-width="'+q.w+'"'+(q.dash?' stroke-dasharray=".9 .6"':'')+layer+hatch+'/>');
  else if(q.t==='circle')out.push('<circle cx="'+X(q.c[0])+'" cy="'+Y(q.c[1])+'" r="'+F(q.r*z)+'" fill="none" stroke="'+color+'" stroke-width="'+q.w+'"'+layer+'/>');
  else if(q.t==='dot')out.push('<circle cx="'+X(q.p[0])+'" cy="'+Y(q.p[1])+'" r="'+F(q.w/2)+'" fill="'+color+'" stroke="none"'+layer+hatch+'/>');
  else if(q.t==='fill')out.push('<path d="'+q.loops.map(P=>'M'+P.map(xy).join('L')+'Z').join('')+'" fill="'+color+'" fill-rule="evenodd" stroke="none" data-reference-fill=""'+layer+'/>');
  else out.push('<text x="'+X(q.p[0])+'" y="'+Y(q.p[1])+'" font-size="'+F(q.h*z)+'" fill="'+color+'"'+(q.al?' text-anchor="middle"':'')+(q.b?' font-weight="600"':'')+(q.rot?' transform="rotate(-90 '+xy(q.p)+')"':'')+layer+'>'+esc(sourceTitleScale(T,q.s))+'</text>')
 }
 return '<g data-linked-cut-detail="'+esc(T.detailRef)+'" '+(T.sourceWorkspace?'data-source-detail="true"':'data-library-example="true"')+' data-reference-detail="'+esc(T.referenceId)+'" data-reference-entities="'+(T.sourceEntityCount||0)+'" data-reference-hatches="'+(T.sourceHatchCount||0)+'"'+(T.minTextMM!=null?' data-reference-min-text-mm="'+F(T.minTextMM)+'"':'')+'>'+out.join('')+(caption?'<text data-reference-caption="" data-viewport-caption="" x="'+X(1)+'" y="'+Y(caption.y)+'" font-size="'+F(caption.size*z)+'" font-weight="600">'+caption.rows.map((row,i)=>'<tspan x="'+X(1)+'" y="'+Y(caption.y+i*caption.leading)+'">'+esc(row.title)+(row.scale?'<tspan dx="'+(row.title?2:0)+'" font-weight="400">'+esc(row.scale)+'</tspan>':'')+esc(row.separator||'')+'</tspan>').join('')+'</text><text x="'+X(0)+'" y="'+Y(caption.footer)+'" font-size="'+F(2.6*z)+'">'+esc(T.footer||'')+'</text>':'<text data-reference-caption="" x="'+X(1)+'" y="'+Y(T.H-5.4)+'" font-size="'+F(3*z)+'" font-weight="600">'+esc((T.captionPrefix?T.captionPrefix+' ':'')+T.title)+' · '+esc(T.captionScale||'')+' '+(T.imperialReference&&T.detailScale===8?'1-1/2″ = 1′-0″':T.imperialReference&&T.detailScale===4?'3″ = 1′-0″':'1:'+T.detailScale)+'</text><text x="'+X(0)+'" y="'+Y(T.H-.6)+'" font-size="'+F(2.6*z)+'">'+esc(T.footer||'')+'</text>')+'</g>'
}

/* Same paper-mm weight and size as an elevation caption. Keep the CAD source
   artwork, internal source title and safety note independent of the viewport caption. */
export function referenceCaptionLayout(T,size,baselineGap,measure){
 const rows=[],width=T.W-4,prefix=T.captionPrefix||'Detail',name=String(T.title||'').trim();
 const title=(new RegExp('^'+prefix+'(?:\\s|$)','i').test(name)?name:prefix+' '+name).trim();
 let line='';
 const push=(separator='')=>{if(line){rows.push({title:line,separator});line=''}};
 for(const word of title.split(/\s+/)){const candidate=line?line+' '+word:word;if(measure(candidate,600,size)<=width){line=candidate;continue}push(' ');for(const ch of word){if(line&&measure(line+ch,600,size)>width)push();line+=ch}}
 push();const scale=(T.captionScale||'Scale')+' 1:'+T.detailScale,last=rows.at(-1);
 if(last&&measure(last.title,600,size)+2+measure(scale,400,size)<=width)last.scale=scale;else {if(last)last.separator=' ';rows.push({title:'',scale})}
 const y=T.H-10+Math.max(baselineGap,size+2),leading=size*1.25,footer=y+(rows.length-1)*leading+5;
 return {size,rows,y,leading,footer,h:footer+3};
}
const node=(tag,attrs={},...children)=>{const n=Object.assign(document.createElement(tag),attrs);n.append(...children);return n},css=(n,style)=>Object.assign(n.style,style);
function previewImage(item,t){
 if(item.image)return node('img',{src:item.image,alt:t(item.en,item.es),loading:'lazy'});
 if(!item.primitives?.length)return node('span',{textContent:t('Model cut · open to load verified geometry','Corte del modelo · abrir para cargar geometría verificada')});
 const c=referenceCard({id:'preview',ref:'',kind:item.id,scale:20},item,t),svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+c.W+' '+c.H+'"><rect width="100%" height="100%" fill="#fff"/>'+referenceArtwork(c)+'</svg>';
 return node('img',{src:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg),alt:t(item.en,item.es),loading:'lazy'})
}
/** References are suggestions about modeled object presence, never a material or assembly inference. */
export function suggestArchitecturalDetails(parts,scope={}){
 if(!scope.architectural)return [];
 const P=Array.isArray(parts)?parts:[],z=Number.isFinite(scope.level)?scope.level:null,at=p=>z===null||Number.isFinite(p.z)&&Math.abs(p.z-z)<.15;
 const walls=P.filter(p=>p.t==='wall'&&Number.isFinite(p.len)&&p.len>.25&&at(p)),windows=walls.some(p=>(p.openings||[]).some(o=>!o.void&&!o.door&&o.w>0&&o.h>0));
 const stairs=scope.hasStair===true&&P.some(p=>p.k==='stair'&&(z===null||Number.isFinite(p.z)&&p.z>=z-.15&&p.z<z+4));
 return [...(walls.length?[{id:'det-05',scale:10,reason:'wall'}]:[]),...(windows?[{id:'det-04',scale:10,reason:'window'},{id:'ref-alu-vertical-section',scale:15,reason:'window'}]:[]),...(stairs?[{id:'det-09',scale:10,reason:'stair'}]:[])]
}
/** Dark horizontal slide library in the existing sheet modal. The card
   previews are the original catalogue SVGs or exact native source geometry. */
export function mountReferencePalette({dialog,button,t,onLoad,onInsert,onA501,es=true,load=()=>loadReferenceDetails(es),loadGeometry=loadReferenceGeometry,target=()=>null,suggestions=()=>[]}){
 let items=[],shown=[],drag=null,selected='',ready=false,loading=false,inserting=false;
 const scales=new Map(),aside=node('aside',{hidden:true});aside.dataset.referencePalette='';aside.setAttribute('role','region');aside.setAttribute('aria-label',t('Construction details','Detalles constructivos'));
 css(aside,{position:'fixed',zIndex:'10000',top:'76px',right:'18px',width:'min(920px,calc(100vw - 24px))',height:'min(560px,calc(100vh - 90px))',minWidth:'min(300px,calc(100vw - 24px))',minHeight:'260px',maxWidth:'calc(100vw - 8px)',maxHeight:'calc(100vh - 8px)',resize:'both',overflow:'auto',padding:'14px',border:'1px solid #48505a',borderRadius:'12px',boxShadow:'0 12px 42px #0008',background:'#25292f',color:'#f1f3f5',boxSizing:'border-box',fontSize:'13px'});
 const boxButton=(text,fn)=>{const b=node('button',{type:'button',textContent:text,onclick:fn});css(b,{background:'#383e46',color:'#f1f3f5',border:'1px solid #59616c',borderRadius:'6px',padding:'6px 12px',cursor:'pointer'});return b};
 const close=boxButton('×',()=>hide());close.title=t('Close library','Cerrar biblioteca');const head=node('div',{},node('strong',{textContent:t('Construction details','Detalles constructivos')}),close);head.dataset.referencePaletteDrag='';head.tabIndex=0;head.setAttribute('aria-label',t('Drag to move library; arrow keys also move it','Arrastrá para mover biblioteca; también con las flechas'));css(head,{display:'flex',alignItems:'center',justifyContent:'space-between',cursor:'move',touchAction:'none',gap:'10px',marginBottom:'10px',fontSize:'18px',position:'sticky',top:'0',background:'#25292f',zIndex:'3'});
 const search=node('input',{type:'search',placeholder:t('Search roof, floor, door, D-01…','Buscar cubierta, piso, puerta, D-01…')});search.dataset.referenceSearch='';search.setAttribute('aria-label',search.placeholder);css(search,{flex:'1 1 230px',minWidth:'100px',background:'#15191e',color:'#fff',border:'1px solid #626974',padding:'7px',borderRadius:'6px'});
 const group=node('select',{},new Option(t('Suggested for current architectural sheet','Sugeridos para esta lámina de arquitectura'),'suggested'),new Option(t('All insertable detailed drawings','Todos los detalles desarrollados insertables'),'rich'),new Option(t('Developed construction drawings · D-series','Detalles constructivos desarrollados · serie D'),'developed'),new Option(t('Door & window reference details','Detalles de puertas y ventanas'),'windows'),new Option(t('USA wood-framing · A-501','Detalles constructivos USA · A-501'),'us'));group.value='rich';group.dataset.referenceCategory='';css(group,{minWidth:'150px',maxWidth:'100%',background:'#383e46',color:'#fff',border:'1px solid #626974',borderRadius:'6px',padding:'7px'});
 const createA501=boxButton(t('New A-501 · four details','Nueva A-501 · cuatro detalles'),async()=>{if(!onA501||inserting)return;inserting=true;createA501.disabled=insert.disabled=true;try{const result=await onA501();if(result?.message)status.textContent=result.message;if(result===true||result?.created)hide()}catch(e){status.textContent=String(e?.message||e)}finally{inserting=false;createA501.disabled=false;insert.disabled=!itemOf()||!['developed','windows','us'].includes(itemOf()?.group)}});createA501.dataset.referenceA501='';createA501.hidden=true;const suggestedButton=boxButton(t('Suggested details','Detalles sugeridos'),()=>{group.value='suggested';search.value='';filter()});suggestedButton.dataset.referenceSuggested='';const controls=node('div',{},search,group,suggestedButton,createA501);css(controls,{display:'flex',gap:'8px',flexWrap:'wrap',marginBottom:'10px'});
 const strip=node('div',{});strip.dataset.referenceCarousel='';strip.setAttribute('role','region');strip.setAttribute('aria-label',t('Horizontal construction detail cards','Tarjetas horizontales de detalles constructivos'));strip.tabIndex=0;css(strip,{display:'flex',gap:'10px',overflowX:'auto',overflowY:'hidden',scrollSnapType:'x mandatory',scrollBehavior:'smooth',touchAction:'pan-x',minWidth:'0',padding:'2px',flex:'1'});
 const arrow=(label,dir)=>{const b=boxButton(dir<0?'‹':'›',()=>strip.scrollBy({left:dir*Math.max(180,strip.clientWidth*.8),behavior:'smooth'}));b.setAttribute('aria-label',label);b.dataset.referenceArrow=dir<0?'left':'right';css(b,{fontSize:'25px',padding:'2px 8px',alignSelf:'center',flex:'0 0 auto'});return b};
 const left=arrow(t('Previous details','Detalles anteriores'),-1),right=arrow(t('Next details','Detalles siguientes'),1),carousel=node('div',{},left,strip,right);css(carousel,{display:'flex',gap:'5px',alignItems:'stretch',minWidth:'0'});
 const scale=node('select',{},...REFERENCE_SCALES.map(k=>new Option(k===4?'3″ = 1′-0″ (1:4)':k===8?'1-1/2″ = 1′-0″ (1:8)':'1:'+k,k,false,k===20)));scale.dataset.referenceScale='';css(scale,{background:'#383e46',color:'#fff',border:'1px solid #626974',borderRadius:'5px'});
 const scaleLabel=node('label',{},t('Scale','Escala')+' ',scale),chosen=node('strong',{}),link=node('a',{textContent:t('Editable DXF','DXF editable'),download:''}),dwg=node('a',{textContent:'DWG',download:''}),insert=boxButton(t('Insert as viewport','Insertar como viewport'),()=>add());insert.disabled=true;insert.dataset.referenceInsert='';link.dataset.referenceDxf='';dwg.dataset.referenceDwg='';css(link,{color:'#8fc6ff'});css(dwg,{color:'#8fc6ff'});css(insert,{background:'#e9a83e',color:'#17191b',fontWeight:'700',border:'none'});
 const status=node('p',{role:'status'});css(status,{margin:'8px 0 0',lineHeight:'1.3',color:'#d3d8de'});const foot=node('div',{},chosen,scaleLabel,link,dwg,insert);css(foot,{display:'flex',gap:'12px',alignItems:'center',flexWrap:'wrap',marginTop:'10px'});css(chosen,{flex:'1 1 170px',whiteSpace:'normal',overflowWrap:'anywhere'});
 const bottom=node('div',{},foot,status);css(bottom,{position:'sticky',bottom:'0',background:'#25292f',zIndex:'2',paddingBottom:'5px'});aside.append(head,controls,carousel,bottom);dialog.append(aside);
 const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const itemOf=()=>items.find(i=>i.id===selected),smallNotice=(item,k)=>{const v=minimumTextMM(item,k);return v!==null&&v<1.5?' '+t('Small original labels ('+v.toFixed(2)+' mm): prefer a larger scale if needed.','Rótulos originales pequeños ('+v.toFixed(2)+' mm): elegí una escala mayor si hace falta.'):''};
 const suggestedNow=()=>new Map(suggestions().map(r=>[r.id,r]));
 function choose(id){selected=id;const item=itemOf();for(const b of strip.querySelectorAll('[data-reference-card]')){const on=b.dataset.referenceCard===id;b.setAttribute('aria-pressed',String(on));b.style.borderColor=on?'#e9a83e':'#59616c';b.style.boxShadow=on?'0 0 0 2px #e9a83e':'none'}
  if(!item){chosen.textContent='';link.hidden=dwg.hidden=true;insert.disabled=true;return}const suggested=suggestedNow().get(id)?.scale??Number(String(item.scale).split(':').at(-1));scale.value=String(scales.get(id)||(REFERENCE_SCALES.includes(suggested)?suggested:20));chosen.textContent=t(item.en,item.es);link.href=item.file;link.hidden=false;if(item.dwg){dwg.href=item.dwg;dwg.hidden=false}else dwg.hidden=true;insert.disabled=inserting||!['developed','windows','us'].includes(item.group);status.textContent=item.group==='legacy'?t('Preview and editable DXF only: source hatch definitions are missing. Faithful insertion is unavailable.','Vista previa y DXF editable: faltan definiciones de tramas. No está disponible la inserción fiel.'):t('Schematic reference, not project geometry. Verify and adapt before construction.','Referencia esquemática, no geometría del proyecto. Verificar y adaptar antes de ejecutar.')+smallNotice(item,+scale.value)}
 const card=item=>{const b=node('button',{type:'button'});b.dataset.referenceCard=item.id;b.setAttribute('aria-label',t(item.en,item.es));css(b,{display:'flex',flexDirection:'column',flex:'0 0 max(220px,calc((100% - 20px)/3))',maxWidth:'380px',minWidth:'0',boxSizing:'border-box',textAlign:'left',alignItems:'stretch',justifyContent:'flex-start',whiteSpace:'normal',overflow:'hidden',padding:'8px',background:'#383e46',color:'#f1f3f5',border:'1px solid #59616c',borderRadius:'8px',scrollSnapAlign:'start',cursor:'pointer'});
  const thumb=previewImage(item,t);css(thumb,{display:'block',width:'100%',height:'clamp(142px,24vh,250px)',objectFit:'contain',background:'#fbf8f1',borderRadius:'4px',color:'#303840',boxSizing:'border-box'});const label=node('strong',{textContent:t(item.en,item.es)}),meta=node('small',{textContent:item.scale||''});css(label,{display:'block',width:'100%',whiteSpace:'normal',overflowWrap:'anywhere',minHeight:'42px',textAlign:'left',marginTop:'7px',lineHeight:'1.25',fontSize:'13px'});css(meta,{display:'block',width:'100%',textAlign:'left',color:'#c6ccd3',marginTop:'4px'});b.append(thumb,label,meta);b.onclick=()=>choose(item.id);return b}
 const updateArrows=()=>{left.disabled=strip.scrollLeft<=1;right.disabled=strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-2};
 strip.addEventListener('scroll',updateArrows,{passive:true});
 const filter=()=>{const s=norm(search.value),g=group.value,m=suggestedNow();createA501.hidden=!onA501||g!=='us';shown=items.filter(i=>(i.group==='us'?g==='us':(['developed','windows'].includes(i.group)&&(g==='suggested'?m.has(i.id):g==='rich'?i.group!=='model'&&i.group!=='legacy':i.group===g)))&&norm([i.id,i.en,i.es,...i.tags].join(' ')).includes(s));strip.replaceChildren(...shown.map(card));strip.scrollLeft=0;choose(shown.some(i=>i.id===selected)?selected:shown[0]?.id||'');if(g==='suggested'){status.textContent=shown.length?t('Based only on modeled walls, windows or stairs on this sheet. These are independent example assemblies, not an inferred project specification. Select a detail to add it.','Según muros, ventanas o escaleras modelados en esta lámina. Son detalles tipo independientes, no especificaciones inferidas del proyecto. Elegí un detalle para insertarlo.'):t('No verified architectural objects on this sheet to suggest a detail. Browse the catalogue to choose a reference manually.','No hay objetos arquitectónicos verificados en esta lámina para sugerir un detalle. Explorá el catálogo para elegir una referencia manualmente.') }else if(!shown.length)status.textContent=t('No matching details.','No hay detalles coincidentes.');requestAnimationFrame(updateArrows)};
 const hydrateModels=async()=>{for(const i of items.filter(x=>x.group==='model'&&!x.primitives?.length)){try{const loaded=await loadGeometry(i);Object.assign(i,loaded);const b=strip.querySelector('[data-reference-card="'+i.id+'"]');if(b){const thumb=b.firstElementChild,newThumb=previewImage(i,t);css(newThumb,{display:'block',width:'100%',height:'clamp(142px,24vh,250px)',objectFit:'contain',background:'#fbf8f1',borderRadius:'4px'});thumb.replaceWith(newThumb)}}catch{}}};
 search.oninput=filter;group.onchange=()=>{filter();if(group.value==='model')hydrateModels()};scale.onchange=()=>{if(selected){scales.set(selected,+scale.value);choose(selected)}};
 const show=async()=>{aside.hidden=false;button.setAttribute('aria-expanded','true');if(!ready&&!loading){loading=true;status.textContent=t('Loading original construction details…','Cargando detalles constructivos originales…');try{items=await load();await onLoad?.(items);ready=true;filter()}catch{status.textContent=t('Catalogue unavailable. Close and reopen to retry.','Catálogo no disponible. Cerrá y reabrí para reintentar.')}finally{loading=false}}else if(ready)filter();search.focus({preventScroll:true})};
 function hide(){aside.hidden=true;button.setAttribute('aria-expanded','false');button.focus({preventScroll:true})}
 button.setAttribute('aria-expanded','false');button.onclick=()=>aside.hidden?show():hide();
 async function add(){const item=itemOf();if(inserting||!item||!['developed','windows','us'].includes(item.group))return;const k=+scale.value,where=target();inserting=true;insert.disabled=true;status.textContent=t('Loading exact editable drawing…','Cargando dibujo editable exacto…');try{
   const loaded=await loadGeometry(item);if(!dialog.open||target()!==where){status.textContent=t('Sheet selection changed. Choose the target and insert again.','Cambió la selección de lámina. Elegí el destino e insertá nuevamente.');return}
   Object.assign(item,loaded);const ok=onInsert(loaded,k);status.textContent=ok===false?t('Select a drawing viewport in the sheet, then try again.','Seleccioná un viewport de dibujo en la lámina y volvé a intentar.'):(ok?.message||t('Reference added as independent viewport. Move its frame or edit scale/title.','Referencia agregada como viewport independiente. Mové el marco o editá escala/rótulo.'))+smallNotice(loaded,k);
  }catch(e){status.textContent=t('Could not load exact reference: ','No se pudo cargar la referencia exacta: ')+String(e?.message||e)}finally{inserting=false;insert.disabled=!itemOf()||!['developed','windows','us'].includes(itemOf()?.group)}}
 const at=(x,y)=>{const r=aside.getBoundingClientRect();css(aside,{left:Math.max(4,Math.min(x,innerWidth-r.width-4))+'px',top:Math.max(4,Math.min(y,innerHeight-r.height-4))+'px',right:'auto'})};
 head.addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('button'))return;const r=aside.getBoundingClientRect();drag={id:e.pointerId,dx:e.clientX-r.left,dy:e.clientY-r.top};head.setPointerCapture(e.pointerId);e.preventDefault()});
 head.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId)at(e.clientX-drag.dx,e.clientY-drag.dy)});for(const name of ['pointerup','pointercancel'])head.addEventListener(name,()=>{drag=null});
 head.addEventListener('keydown',e=>{const d={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,-12],ArrowDown:[0,12]}[e.key];if(!d)return;const r=aside.getBoundingClientRect();at(r.left+d[0],r.top+d[1]);e.preventDefault();e.stopPropagation()});
 aside.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();hide()}else if(['Delete','Backspace'].includes(e.key))e.stopPropagation()});
 const resize=new ResizeObserver(updateArrows);resize.observe(strip);dialog.addEventListener('close',()=>resize.disconnect(),{once:true});
 return aside
}
