/* Blackline Axo · la barra de pedidos usa el motor de ARQASSIST de CAD2D3D, no una copia. El CAD se abre en un marco
   oculto la primera vez que hace falta; devuelve plantas en DXF y Axo las levanta con el mismo camino que un plano abierto. */
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
const HOME=/\b(?:casas?|casita|viviendas?|houses?|homes?|deptos?|dptos?|departamentos?|apartments?|flats?|monoambientes?|cabanas?|cabins?|villas?|chalets?|bungalows?|duplex|ph)\b/;
const ROOM='(?:habitacion(?:es)?|dormitorios?|cuartos?|suites?|banos?|bedrooms?|bathrooms?|oficinas?|despachos?|offices?|aulas?|classrooms?|cocinas?|kitchens?|lavaderos?|laundr(?:y|ies)|depositos?|vestidores?|consultorios?|consulting rooms?|locales|shops?)';
const PROGRAM=/\b(?:tandem|tamden|tanden|tamdem|bateria sanitaria|sanitary battery|restaurant\w*|auditorios?|auditoriums?|estacionamientos?|parking|cocheras|aulas?|classrooms?)\b/;
const PLANS=/^(?:(?:ver|mostrar|mostrame|buscar|insertar|show|find|insert)\s+)?(?:las\s+|the\s+)?(?:plantas?|planos?|(?:floor |architectural |architecture )*plans?)\b/;
const MASS=/\b(?:torres?|towers?|rascacielos|skyscrapers?|plug|enchufable|manzana|city block|bloque|galpon|factory|fabrica|pabellon|pavilion|edificios?|buildings?)\b/;
const DRAWING=/^(?:(?:dibuja\w*|draw|ver|mostrar?|show)\s+)?(?:un\s+|una\s+|a\s+)?(?:detalles?|(?:construction )?details?|cortes? (?:constructivo|de)|wall section)\b/;
const EDIT=/^(?:agreg|sum[ao]|add|quit|sac[ao]|remove|cambi|change|agrand|achic|mas |more|sin |without|con |with |mas$|make (?:it|the)|hacel[oa] )/;
/** ¿El pedido es una planta (la resuelve ARQASSIST) o un volumen, un mueble o un cambio (los resuelve Axo)? */
export function isPlanRequest(q){const s=norm(q);if(EDIT.test(s)||MASS.test(s))return false;
 return DRAWING.test(s)||HOME.test(s)||PROGRAM.test(s)||PLANS.test(s)||new RegExp('\\b(?:set|fila|row|conjunto|serie)\\b.*\\b'+ROOM+'\\b').test(s)||new RegExp('\\b(?:\\d+|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|two|three|four|five|six|seven|eight|nine|ten)\\s+'+ROOM+'\\b').test(s)||new RegExp('\\b'+ROOM+'\\s*[x×*]\\s*\\d').test(s)||/\b(?:cocina|kitchen)\b.*\b(?:lavadero|laundry)\b/.test(s)}
/* Lo que ARQASSIST resuelve en 2D (detalles, láminas, calco) no tiene planta para levantar: se abre en el CAD con el pedido escrito. */
/** El motor explica qué dato le falta; los errores técnicos no se muestran. */
export const why=e=>{const m=String(e?.message||'');return /^(?:Indic|Defin|Eleg|Us[aá]|Escrib|Opci[oó]n|Falta|Especific|La |El |Los |Las |No )/.test(m)&&m.length<200&&!/Worker|fetch|undefined|null/.test(m)?m:''};
export const cadLink=q=>'/#arq='+encodeURIComponent(q.slice(0,200));
let opening=null;
export function engine(){if(opening)return opening;opening=new Promise((ok,no)=>{const f=document.createElement('iframe');f.title='ArqAssist';f.setAttribute('aria-hidden','true');f.tabIndex=-1;f.style.cssText='position:fixed;left:-3000px;top:0;width:1200px;height:800px;border:0;visibility:hidden';f.src='/?arqBridge=1';document.body.append(f);const t0=Date.now(),look=()=>{let w=null;try{w=f.contentWindow}catch{}if(w?.CAD2D_ARQ_BRIDGE&&w.CAD2D_CORE?.state&&w.CAD2D_CORE.wall?.applyPlan&&w.CAD2D_BLOCK_BROWSER)return ok(w.CAD2D_ARQ_BRIDGE);if(Date.now()-t0>60000){f.remove();opening=null;return no(Error('time'))}setTimeout(look,150)};look()});return opening}
/** Resuelve el pedido. Devuelve {cards,house,note,omitted} o {saved:[…]} o {cad:true}. */
export async function solve(q,fresh=false){const B=await engine(),r=B.route(q);
 if(DRAWING.test(norm(q))||['docs','classic','calco','web','furnish','wall'].includes(r.kind))return {cad:true};
 if(!fresh&&['house','roomcad','catalogue','object'].includes(r.kind)){const saved=await B.saved(q);if(saved.length)return {saved};if(r.kind==='object')return {cad:true}}
 try{return await B.models(q)}catch(e){if(e.message==='DETAIL')return {cad:true};throw e}}
export const more=async q=>(await engine()).models(q,true);
export const saved=async q=>(await engine()).saved(q);
export async function drawing(c){const B=await engine();if(Number.isInteger(c.i))return new File([await B.dxf(c.i)],'plano.dxf');if(c.planId)return new File([await B.savedDXF(c.planId)],'plano.dxf');
 const u=new URL(c.cadUrl);if(u.origin!==location.origin)throw Error('origin');const r=await fetch(u);if(!r.ok)throw Error('net');const name=u.pathname.split('/').pop();
 if(/\/assets\/(?:arq-tipologias|ambientes|seleccion|arq-room-cad|plans-vectorized|arq-reference-dxf)\//.test(u.pathname))
  return new File([await (await import('../assets/stock-layers.mjs')).stockText(r,u.href)],name.replace(/\.gz$/i,''));
 /* Las tipologías de Plans viajan comprimidas (.dxf.gz): se abren como DXF. */
 if(/\.gz$/i.test(name))return new File([await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).blob()],name.replace(/\.gz$/i,''));return new File([await r.blob()],name)}
/** El dispenser: tarjetas con la planta dibujada; un clic la inserta. */
export function dispenser(host,{t,q,res,pick,again,library,close}){
 const box=document.createElement('section');box.id='plans';box.setAttribute('role','dialog');box.setAttribute('aria-label',t('Choose a plan','Elegí una planta'));
 const hd=document.createElement('header'),b=document.createElement('b'),s=document.createElement('span'),x=document.createElement('button');b.textContent=t('Choose a plan','Elegí una planta');s.textContent=q;x.type='button';x.textContent='×';x.setAttribute('aria-label',t('Close','Cerrar'));x.onclick=close;hd.append(b,s,x);
 const g=document.createElement('div');g.className='grid';const list=res.saved||res.cards;
 for(const [k,c] of list.entries()){const m=document.createElement('button');m.type='button';const i=new Image();i.alt='';i.loading='lazy';i.src=c.svg?'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(c.svg.includes('xmlns=')?c.svg:c.svg.replace('<svg','<svg xmlns="http://www.w3.org/2000/svg"')):c.thumb;const n=document.createElement('strong'),f=document.createElement('small');n.textContent=(c.names?t(c.names.en,c.names.es):c.title)||t('Layout ','Modelo ')+((c.i??k)+1);const nf=v=>v.toLocaleString(t('en','es'),{maximumFractionDigits:1});f.textContent=[c.area?nf(c.area)+' m²':'',c.beds?c.beds+(c.beds===1?t(' bedroom',' dormitorio'):t(' bedrooms',' dormitorios')):'',c.baths?c.baths+(c.baths===1?t(' bathroom',' baño'):t(' bathrooms',' baños')):''].filter(Boolean).join(', ');m.append(i,n,f);m.onclick=()=>pick(c);g.append(m)}
 const ft=document.createElement('footer'),p=document.createElement('p');p.textContent=(res.omitted?.length?t('Not included: ','No incluido: ')+res.omitted.join(', ')+'. ':'')+t('Editable preliminary design. It does not check structure, site or code.','Anteproyecto editable. No verifica estructura, terreno ni normativa.');ft.append(p);
 const act=(label,fn)=>{const a=document.createElement('button');a.type='button';a.textContent=label;a.onclick=()=>{a.disabled=true;fn()};ft.append(a)};
 if(library)act(res.saved?t('Design new ones','Proyectar nuevas'):t('Saved plans','Plantas guardadas'),library);if(again)act(t('3 more','Otros 3'),again);
 box.append(hd,g,ft);box.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')close()});host.append(box);g.querySelector('button')?.focus();return box}
