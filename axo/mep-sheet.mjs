import {drainRole,DRAIN_COLOURS} from './bathroom-drainage.mjs?v=1';
import {cleanMepSymbol,mepSymbolGeometry,mepSymbolLayer} from './mep-symbols.mjs?v=1';
/* Source-backed installation graphics for AXO sheets. No routing, sizing or design. */
export const SYSTEMS=Object.freeze({
 cold:{en:'Cold water',es:'Agua fría',colour:'#123b73',dash:''},
 hot:{en:'Hot water',es:'Agua caliente',colour:'#b22222',dash:''},
 sewer:{en:'Sanitary sewer',es:'Cloacales',colour:'#805027',dash:'2 1'},
 storm:{en:'Stormwater',es:'Pluviales',colour:'#267b8a',dash:'3 1'},
 gas:{en:'Gas',es:'Gas',colour:'#987300',dash:'3 1 .6 1'},
 electric:{en:'Electricity',es:'Electricidad',colour:'#8b1a1a',dash:'1.5 .6'}
});
export const SHEET_SYSTEMS=Object.freeze({sanitary:['cold','hot','sewer','storm'],bathroom:['sewer'],electric:['electric'],gas:['gas']});
export const SHEET_NAMES=Object.freeze({sanitary:['Water and sanitation','Agua y saneamiento'],bathroom:['Bathroom / wet-room drainage','Baños y zonas húmedas · desagües'],electric:['Electrical','Electricidad'],gas:['Gas','Gas']});
export const SOURCE_LAYER='MEP source';
const normalized=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const systemMemo=new Map();export function mepSystem(layer){const key=String(layer||'');if(systemMemo.has(key))return systemMemo.get(key);const out=classifyLayer(key);if(systemMemo.size>=1024)systemMemo.clear();systemMemo.set(key,out);return out}
function classifyLayer(layer){
 const n=normalized(layer),match=[];if(/\bfria\b/.test(n)&&/\bcaliente\b/.test(n))return null;
 if(/\b(?:cold water|agua fria|afria|p cw|p cws|mep cold)\b/.test(n))match.push('cold');
 if(/\b(?:hot water|agua caliente|acaliente|p hw|p hws|mep hot)\b/.test(n))match.push('hot');
 if(/\b(?:cloacal(?:es)?|sanitary sewer|sewage|sewer|soil waste|p san|mep sewer|wastewater|waste water|greywater|graywater|aguas? residuales|aguas? grises|desague(?:s)? sanitario(?:s)?|desague(?:s)? ramal)\b/.test(n))match.push('sewer');
 if(/\b(?:pluvial(?:es)?|stormwater|storm water|rainwater|p storm|mep storm)\b/.test(n))match.push('storm');
 if(/\b(?:gas|natural gas|p gas|mep gas)\b/.test(n))match.push('gas');
 if(/\b(?:electric(?:ity|al|a|o|as|os)?|electricidad|electrico|electrica|iluminacion|lighting|e powr|e power|e lite|mep electric)\b/.test(n))match.push('electric');
 return match.length===1?match[0]:null;
}
const validSeg=s=>Array.isArray(s)&&s.slice(0,4).every(Number.isFinite)&&s.length>=5&&Math.hypot(s[2]-s[0],s[3]-s[1])>1e-6;
const N=x=>+x.toFixed(6);
/** DXF traces retain source layer and physical metres. Level alignment is supplied by the existing parser. */
export function mepSourceGroups(plan){
 const levels=plan?.levels?.length?plan.levels:[{z:0,plan}],out=[];
 for(const l of levels){if(!Number.isFinite(l.z))continue;const S=(l.plan?.segs||[]).filter(s=>validSeg(s)&&mepSystem(s[4]));
  for(let i=0;i<S.length;i+=4000)out.push({o:'group',l:SOURCE_LAYER,n:'DXF installations · source',z:l.z,...(i===0&&l.plan?.mepLabels?.length?{mepLabels:l.plan.mepLabels}:{}),parts:S.slice(i,i+4000).map(s=>({t:'bar',k:'line',a:[N(s[0]),N(s[1]),.006],b:[N(s[2]),N(s[3]),.006],s:.012,c:2,lay:String(s[4]).slice(0,160),...(colourHex(s[6])?{mepRGB:colourHex(s[6])}:{})}))});
 }return out;
}
export function nativeSystem(e){
 if(!e)return null;
 const s=mepSystem(e.l);
 if(e.o==='water'||e.o==='downpipe'||e.o==='duct')return s;
 if(['light','socket','board'].includes(e.o))return !s||s==='electric'?'electric':null;
 return null;
}
export function partSystem(p,spec){
 if(p.t==='bar'&&p.k==='line')return mepSystem(p.lay)||mepSystem(p.l);
 return nativeSystem(spec?.extra?.[p.own-1]);
}
const point=p=>Array.isArray(p)&&p.length>=3&&p.every(Number.isFinite);
const floorFor=(z,levels)=>{let a=levels[0]??0;for(const x of levels){if(z>=x-.05)a=x;else break}return a};
export function mepGeometry(model,spec,z,levels,{solids,faces}={}){
 const Z=[...new Set((levels?.length?levels:[z]).filter(Number.isFinite))].sort((a,b)=>a-b),out=[],seen=new Set();
 const push=(system,a,b,layer,rgb,owner)=>{if(!point(a)||!point(b)||Math.hypot(a[0]-b[0],a[1]-b[1])<1e-6)return;const k=[a,b].map(q=>q.slice(0,2).map(N).join(',')).sort().join('|')+'|'+system+'|'+String(layer||'')+'|'+String(rgb||'');if(seen.has(k))return;seen.add(k);out.push({system,a:a.slice(0,2),b:b.slice(0,2),layer:String(layer||'native'),...(owner?{owner}:{}),...(colourHex(rgb)?{rgb:colourHex(rgb)}:{})})};
 for(const p of model.parts||[]){
  const system=partSystem(p,spec);if(!system)continue;
  const e=spec?.extra?.[p.own-1],layer=p.lay||e?.l||p.l||e?.o;
  if(e?.mepSymbol&&cleanMepSymbol(e.mepSymbol))continue; // scale-aware graphic symbols, not source route fragments
  if(p.t==='bar'&&p.k==='line'){if(point(p.a)&&point(p.b)&&floorFor(Math.min(p.a[2],p.b[2]),Z)===z)push(system,p.a,p.b,layer,p.mepRGB);continue}
  // The actual projected faces of native fittings, not guessed symbols or network paths.
  const base=Number.isFinite(e?.z)?e.z:p.z;
  if(!Number.isFinite(base)||floorFor(base,Z)!==z||!solids||!faces)continue;
  for(const q of solids([p]))faces(q,poly=>{for(let i=0;i<poly.length;i++)push(system,poly[i],poly[(i+1)%poly.length],layer,undefined,system==='sewer'&&e?.o==='water'?p.own:undefined)});
 }
 // Only explicitly stored native path coordinates; never the default illustrative pipe path.
 out.nativeRuns=[];for(const [i,e] of (spec?.extra||[]).entries()){if(e.o!=='water'||nativeSystem(e)!=='sewer'||e.rx||e.ry||!Array.isArray(e.pts)||e.pts.length<2||e.pts.some(p=>!Array.isArray(p)||p.length<2||!p.slice(0,2).every(Number.isFinite)))continue;for(let j=0;j<(e.rep?.n||1);j++){if(floorFor((e.z||0)+(e.rep?.z||0)*j,Z)!==z)continue;const a=((e.r||0)+(e.rep?.a||0)*j)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),pts=e.pts.map(p=>{const x=p[0]*(e.s||1)*(e.m?-1:1),y=p[1]*(e.s||1);return [(e.x||0)+(e.rep?.x||0)*j+x*c-y*s,(e.y||0)+(e.rep?.y||0)*j+x*s+y*c]});for(let p=1;p<pts.length;p++)if(Math.hypot(pts[p][0]-pts[p-1][0],pts[p][1]-pts[p-1][1])>1e-6)out.nativeRuns.push({system:'sewer',a:pts[p-1],b:pts[p],layer:e.l,owner:i+1})}}
 out.symbols=[];for(const e of spec?.extra||[]){const symbol=e.o==='group'&&cleanMepSymbol(e.mepSymbol);if(!symbol)continue;const rep=e.rep?.n||1;for(let i=0;i<rep;i++){const ez=(e.z||0)+(e.rep?.z||0)*i;if(floorFor(ez,Z)!==z)continue;out.symbols.push({symbol,system:symbol.system,layer:mepSymbolLayer(symbol.system),rgb:symbol.rgb,anchor:[(e.x||0)+(e.rep?.x||0)*i,(e.y||0)+(e.rep?.y||0)*i],angle:((e.r||0)+(e.rep?.a||0)*i)*Math.PI/180,mirror:!!e.m})}}
 out.tags=[];for(const e of spec?.extra||[]){if(e.o!=='group'||e.mepSymbol||!e.mepLabels?.length)continue;const rep=e.rep?.n||1;for(let i=0;i<rep;i++){const ez=(e.z||0)+(e.rep?.z||0)*i;if(floorFor(ez,Z)!==z)continue;const angle=((e.r||0)+(e.rep?.a||0)*i)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);for(const q of e.mepLabels){const system=mepSystem(q.layer);if(!system||!Number.isFinite(q.x)||!Number.isFinite(q.y))continue;const x=q.x*(e.s||1)*(e.m?-1:1),y=q.y*(e.s||1);out.tags.push({system,p:[(e.x||0)+(e.rep?.x||0)*i+x*c-y*s,(e.y||0)+(e.rep?.y||0)*i+x*s+y*c],s:String(q.s||'').slice(0,80),rgb:q.rgb})}}}
 return out;
}
export const validSystems=a=>Array.isArray(a)?Object.keys(SYSTEMS).filter(k=>a.includes(k)):[];
export function overlaySVG(geometry,systems,px,colours={},options={}){
 const wanted=validSystems(systems),groups={},bath=options.bathroom===true,style=q=>bath&&q.system==='sewer'?DRAIN_COLOURS[drainRole(q)]:colourHex(colours[q.system])||colourHex(q.rgb)||SYSTEMS[q.system].colour,role=q=>bath&&q.system==='sewer'?drainRole(q):'',single=bath&&!options.section&&options.scale>50,owners=new Set(single?(geometry.nativeRuns||[]).map(q=>q.owner):[]),lines=single?[...geometry.filter(q=>!owners.has(q.owner)),...(geometry.nativeRuns||[])]:geometry;for(const q of lines)if(wanted.includes(q.system)){const c=style(q),r=role(q);(groups[q.system+'|'+c+'|'+r]||=[]).push('M'+px(q.a)+'L'+px(q.b))}
 const art=Object.entries(groups).map(([key,d])=>{const [s,c,r]=key.split('|'),w=r?(r==='main'?'.58':r==='branch'?'.38':'.42'):'.42';return '<path data-mep-system="'+s+'"'+(r?' data-drain-role="'+r+'"':'')+' d="'+d.join('')+'" fill="none" stroke="'+c+'" style="print-color-adjust:exact;-webkit-print-color-adjust:exact" stroke-width="'+w+'" stroke-linecap="round"'+(!r&&SYSTEMS[s].dash?' stroke-dasharray="'+SYSTEMS[s].dash+'"':'')+'/>'}).join('');
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const tags=(geometry.tags||[]).filter(q=>wanted.includes(q.system)).map(q=>{const [x,y]=px(q.p).split(' ');return '<text data-mep-tag="" x="'+x+'" y="'+y+'" font-size="2.6" paint-order="stroke" stroke="#fff" stroke-width=".6" fill="'+style(q)+'">'+esc(q.s)+'</text>'}).join('');
 const symbolArt=(geometry.symbols||[]).filter(q=>wanted.includes(q.system)).map(q=>{
  const G=mepSymbolGeometry(q.symbol,Number.isFinite(options.scale)&&options.scale>0?options.scale:100);if(!G)return '';
  const c=style(q),r=role(q),co=Math.cos(q.angle),si=Math.sin(q.angle),screen=p=>{const x=p[0]*(q.mirror?-1:1),y=p[1];return px([q.anchor[0]+x*co-y*si,q.anchor[1]+x*si+y*co])};
  const points=[];let o='<g data-mep-symbol="'+esc(q.symbol.kind)+'" data-mep-symbol-id="'+esc(q.symbol.id||'')+'" data-mep-representation="'+G.mode+'" data-mep-label="'+esc(G.label.join(' · '))+'"'+(r?' data-drain-role="'+r+'"':'')+'>';
  for(const p of G.modelPaths){const Q=p.pts.map(screen);for(const v of Q)points.push(v.split(' ').map(Number));const d='M'+Q.join('L')+(p.closed?'Z':'');const w=p.role==='branch'&&G.mode==='symbolic'?Math.min(.32,G.strokeMM):G.strokeMM;o+='<path data-mep-system="'+q.system+'" d="'+d+'" stroke="'+c+'" fill="none" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" style="print-color-adjust:exact;-webkit-print-color-adjust:exact"/>'}
  if(G.label.length&&points.length){
   const x=N((Math.min(...points.map(p=>p[0]))+Math.max(...points.map(p=>p[0])))/2),y=N(Math.max(...points.map(p=>p[1]))+3.2),rows=[];
   // Each explicit field is kept intact in data-mep-label; short centered rows are less likely to cross dimensions.
   for(const field of G.label){let rest=field;while(rest.length>24){let cut=rest.lastIndexOf(' ',24);if(cut<8)cut=24;rows.push(rest.slice(0,cut).trim());rest=rest.slice(cut).trim()}if(rest)rows.push(rest)}
   o+='<text data-mep-tag="" x="'+x+'" y="'+y+'" text-anchor="middle" font-size="2.6" paint-order="stroke" stroke="#fff" stroke-width=".6" fill="'+c+'">'+rows.map((line,i)=>'<tspan x="'+x+'" dy="'+(i?3.2:0)+'">'+esc(line)+'</tspan>').join('')+'</text>';
  }
  return o+'</g>';
 }).join('');
 return art+symbolArt+tags;
}

export function sectionMEP(model,spec,side,{solids,loops}={}){
 if(!Array.isArray(side)||side.length!==4||!solids||!loops)return [];
 const out=[],seen=new Set(),normal=side.slice(0,3);
 for(const p of model.parts||[]){const system=partSystem(p,spec),e=spec?.extra?.[p.own-1];if(!system||!nativeSystem(e)||p.k==='line')continue;
  for(const q of solids([p]))for(const poly of loops(q,normal,side[3]-.0008))for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];if(!point(a)||!point(b))continue;const k=[a,b].map(q=>q.map(N).join(',')).sort().join('|')+'|'+system;if(seen.has(k))continue;seen.add(k);out.push({system,a,b,layer:String(e.l||e.o)})}
 }return out;
}
export const mepDefault=id=>SHEET_SYSTEMS[String(id).split('~mep-')[1]?.split('~')[0]]||null;
export function mepTitle(systems,t){return validSystems(systems).map(k=>t(SYSTEMS[k].en,SYSTEMS[k].es)).join(' + ')||t('Installations','Instalaciones')}

export const REGION_REFERENCES=Object.freeze({
 ar:{name:'Argentina',water:['Res. 641/2023 · AySA/ERAS','https://www.argentina.gob.ar/normativa/nacional/resoluci%C3%B3n-641-2023-396748/texto'],electric:['AEA 90364','https://aea.org.ar/ficha-tecnicas-reglamentaciones/aea90364/'],gas:['NAG-200','https://www.enargas.gob.ar/secciones/normativa/normas-tecnicas-items.php?grupo=2']},
 us:{name:'USA',water:['IPC','https://www.iccsafe.org/products-and-services/i-codes/why-ipc/'],electric:['NFPA 70','https://www.nfpa.org/codes-and-standards/nfpa-70-standard-for-electrical-wiring/70'],gas:['NFPA 54','https://www.nfpa.org/codes-and-standards/5/4/nfpa-54']},
 eu:{name:'Europe / Europa',water:['EN 806 / EN 12056','https://www.dinmedia.de/en/standard/din-en-806-1/44698245'],electric:['IEC 60364 (base nacional)','https://webstore.iec.ch/en/publication/63699'],gas:['EN 1775','https://www.dinmedia.de/en/standard/din-en-1775/93163848']}
});
export const colourHex=c=>/^#[0-9a-f]{6}$/i.test(c||'')?c.toLowerCase():null;
export const systemColour=(g,k,colours)=>colourHex(colours?.[k])||g.find(q=>q.system===k&&colourHex(q.rgb))?.rgb||(g.symbols||[]).find(q=>q.system===k&&colourHex(q.rgb))?.rgb||SYSTEMS[k]?.colour||'#555555';
export const mepProfile=p=>({region:Object.hasOwn(REGION_REFERENCES,p?.region)?p.region:'',jurisdiction:String(p?.jurisdiction||'').slice(0,36),edition:String(p?.edition||'').slice(0,20)});
export function profileReference(p,g){const R=REGION_REFERENCES[p?.region];return R?R[g==='sanitary'||g==='bathroom'?'water':g]:null}

/** Keep view layouts while installations are edited on the same architecture.
 * A different architectural source starts a new presentation; no route data is cached. */
export function mepIdentity(spec){
 const E=(spec?.extra||[]).flatMap(e=>{
  if(e.l===SOURCE_LAYER||['water','downpipe','duct','light','socket','board','radiator','aircon','heater','sprinkler'].includes(e.o))return [];
  if(e.o==='group'){const parts=(e.parts||[]).filter(p=>!partSystem(p,{extra:[]}));if(!parts.length)return [];return [{o:e.o,x:e.x,y:e.y,z:e.z,r:e.r,s:e.s,m:e.m,parts:parts.map(p=>({t:p.t,k:p.k,a:p.a,b:p.b,x:p.x,y:p.y,z:p.z,w:p.w,d:p.d,h:p.h,polys:p.polys,lay:p.lay}))}]}
  if(!/^(wall|door|window|glassdoor|slab|flatroof|roofskin|roof|column|beam|stair|ustair|spiral|void|bool)/.test(e.o||''))return [];
  return [{o:e.o,x:e.x,y:e.y,z:e.z,r:e.r,s:e.s,m:e.m,p:e.p,pts:e.pts,op:e.op,rep:e.rep}];
 });
 const text=JSON.stringify([spec?.type,spec?.p,spec?.levels,spec?.roomLabels,E]);let h=2166136261;for(const c of text){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return (h>>>0).toString(36)+':'+text.length;
}
/** Installation-only background must not imply an unidentified service is part of another system. */
export function isServicePart(p,spec){
 const e=spec?.extra?.[p.own-1];
 return !!partSystem(p,spec)||p.k==='service'||['water','downpipe','duct','light','socket','board','radiator','aircon','heater','sprinkler'].includes(e?.o);
}
