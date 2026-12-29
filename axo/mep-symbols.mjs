/* Editable schematic installation symbol families.
 * The paper-scale graphic is not a manufacturer fitting or a network design. */
const DEFAULT_COLOURS=Object.freeze({cold:'#123b73',hot:'#b22222',sewer:'#805027',storm:'#267b8a'});
const colourHex=c=>/^#[0-9a-f]{6}$/i.test(c||'')?c.toLowerCase():null;
export const SANITARY_SYSTEMS=Object.freeze(['cold','hot','sewer','storm']);
export const SYMBOLS=Object.freeze({
 elbow90:{en:'90° elbow',es:'Codo 90°',ports:2},elbow45:{en:'45° elbow',es:'Codo 45°',ports:2},
 tee:{en:'Tee',es:'Tee / ramal',ports:3},reducer:{en:'Reducer',es:'Reducción',ports:2},
 floorTrap:{en:'Floor trap',es:'Pileta sifonada'},inspection:{en:'Inspection chamber',es:'Cámara de inspección'},
 valve:{en:'Shut-off valve',es:'Llave de paso',ports:2},riser:{en:'Riser',es:'Montante'},vent:{en:'Vent stack',es:'Ventilación'},
 run:{en:'Measured graphic run',es:'Tramo gráfico medido',ports:2}
});
export const SYMBOL_NOTE='Graphic symbol only. Width at 1:50 uses the explicitly entered diameter; fitting arm lengths are symbolic unless measured. No network, slope, sizing or code verification.';
const text=(x,n=70)=>String(x??'').replace(/[\r\n\u0000-\u001f]/g,' ').trim().slice(0,n);
const num=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>min&&x<=max?x:null;
const p2=q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite);
const rnd=x=>Math.round(x*1e6)/1e6;let nextSymbol=0;export const newMepSymbolId=()=>'mep-'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+(++nextSymbol).toString(36));
export function cleanMepSymbol(v){
 if(!v||!Object.hasOwn(SYMBOLS,v.kind)||!SANITARY_SYSTEMS.includes(v.system))return null;
 const diameterM=num(v.diameterM,0,10),otherDiameterM=num(v.otherDiameterM,0,10),armM=num(v.armM,0,1000),lengthM=num(v.lengthM,0,1000);
 if(v.kind==='run'&&!lengthM)return null; // a measured run must never invent a length.
 const r={kind:v.kind,system:v.system,source:v.source==='explicit-source'&&text(v.sourceRef,120)?'explicit-source':'user-entered'};
 if(/^[a-zA-Z0-9-]{1,70}$/.test(v.id||''))r.id=v.id;
 if(diameterM!==null)r.diameterM=diameterM;if(otherDiameterM!==null&&['tee','reducer'].includes(v.kind))r.otherDiameterM=otherDiameterM;
 if(armM!==null&&['tee','reducer','elbow90','elbow45','valve'].includes(v.kind))r.armM=armM;
 if(lengthM!==null&&v.kind==='run')r.lengthM=lengthM;
 if(['main','branch'].includes(v.role))r.role=v.role;
 for(const k of ['tag','material','slope','sourceRef'])if(text(v[k],k==='sourceRef'?120:70))r[k]=text(v[k],k==='sourceRef'?120:70);
 const rgb=colourHex(v.rgb);if(rgb)r.rgb=rgb;
 return r;
}
const poly=(pts,closed=false,role='symbol')=>({pts:pts.map(q=>q.map(rnd)),closed,role});
const circle=(r,x=0,y=0)=>poly(Array.from({length:32},(_,i)=>[x+r*Math.cos(i*Math.PI/16),y+r*Math.sin(i*Math.PI/16)]),true);
const box=(a,b=a)=>poly([[-a,-b],[a,-b],[a,b],[-a,b]],true);
const ln=(...q)=>poly(q);
const branch=(...q)=>poly(q,false,'branch');
const unit=q=>{const l=Math.hypot(...q);return [q[0]/l,q[1]/l]};
const plus=(p,q,k=1)=>[p[0]+q[0]*k,p[1]+q[1]*k],sub=(p,q)=>[p[0]-q[0],p[1]-q[1]];
/** Offset a single explicit centerline at the input width. Miter geometry is schematic, not a manufacturer radius. */
function contour(pts,h){
 const n=pts.slice(1).map((b,i)=>{const u=unit(sub(b,pts[i]));return [-u[1],u[0]]}),sides=[];
 for(const sign of [-1,1]){
  const p=pts.map((x,i)=>{
   if(!i)return plus(x,n[0],h*sign);if(i===pts.length-1)return plus(x,n.at(-1),h*sign);
   const v=plus(n[i-1],n[i]),d=v[0]*n[i][0]+v[1]*n[i][1];return plus(x,v,h*sign/d);
  });sides.push(poly(p));
 }
 return sides;
}
const relevantDiameter=v=>v.kind==='tee'||v.kind==='reducer'?v.diameterM&&v.otherDiameterM:v.diameterM;
const lineKinds=new Set(['elbow90','elbow45','tee','reducer','valve','run']);
function labels(v){
 const a=[];if(v.tag)a.push(v.tag);if(v.diameterM)a.push('Ø '+rnd(v.diameterM*1000)+' mm'+(v.otherDiameterM?' / Ø '+rnd(v.otherDiameterM*1000)+' mm':''));else if(v.otherDiameterM)a.push('Ø2 '+rnd(v.otherDiameterM*1000)+' mm');
 if(v.material)a.push(v.material);if(v.slope)a.push('i= '+v.slope.replace(/^i\s*=\s*/i,''));return a;
}
/** Paper millimetres, anchored at the explicitly placed symbol insertion point.
 * Source diameter is treated as the requested graphic width, not an outside fitting diameter.
 * At 1:100 all fittings remain conventional single-line graphic symbols.
 * At 1:50 only line-like families with all necessary explicit diameters use double contour. */
export function mepSymbolGeometry(input,scale=100){
 const v=cleanMepSymbol(input);if(!v)return null;
 if(!Number.isFinite(scale)||scale<=0)throw new RangeError('Positive paper scale denominator required');
 const exact=scale<=50&&lineKinds.has(v.kind)&&!!relevantDiameter(v),h=(v.diameterM||0)*500/scale,h2=(v.otherDiameterM||0)*500/scale;
 const measuredArm=v.armM? v.armM*1000/scale:null;
 const L=measuredArm??Math.max(3.2,exact?Math.max(h,h2)*1.6+.5:0);
 const inadequate=exact&&v.kind!=='run'&&L<=Math.max(h,h2)+.001;
 const outline=exact&&!inadequate,paths=[],ports=[];
 const add=(...p)=>paths.push(...p);
 let k=v.kind;
 if(k==='elbow90'||k==='elbow45'){
  const pts=[[-L,0],[0,0],k==='elbow90'?[0,L]:[L/Math.SQRT2,L/Math.SQRT2]];
  ports.push(pts[0],pts[2]);add(...(outline?contour(pts,h):[poly(pts)]));
 }else if(k==='tee'){
  ports.push([-L,0],[L,0],[0,L]);
  if(outline)add(ln([-L,-h],[L,-h]),ln([-L,h],[-h2,h]),ln([h2,h],[L,h]),branch([-h2,h],[-h2,L]),branch([h2,h],[h2,L]));
  else add(ln([-L,0],[L,0]),branch([0,0],[0,L]));
 }else if(k==='reducer'){
  ports.push([-L,0],[L,0]);
  const a=outline?h:.75,b=outline?h2:.32;add(ln([-L,-a],[-L*.33,-a],[L*.33,-b],[L,-b]),ln([-L,a],[-L*.33,a],[L*.33,b],[L,b]));
  if(!outline)add(poly([[-L*.33,0],[L*.33,0]],false,'axis'));
 }else if(k==='valve'){
  ports.push([-L,0],[L,0]);const a=Math.min(L*.62,Math.max(1.05,outline?h*1.1:0));
  if(outline)add(ln([-L,-h],[-a,-h]),ln([-L,h],[-a,h]),ln([a,-h],[L,-h]),ln([a,h],[L,h]));else add(ln([-L,0],[-a,0]),ln([a,0],[L,0]));
  add(poly([[-a,-a],[0,0],[-a,a]],true),poly([[a,-a],[0,0],[a,a]],true),ln([0,0],[0,a*1.45]),ln([-a*.55,a*1.45],[a*.55,a*1.45]));
 }else if(k==='floorTrap'){
  add(box(2.1),circle(1.35),ln([-1.0,-1.0],[1.0,1.0]),ln([-1.0,1.0],[1.0,-1.0]));
 }else if(k==='inspection'){
  add(box(2.4),box(1.65),ln([-1.45,-1.45],[1.45,1.45]),ln([-1.45,1.45],[1.45,-1.45]));
 }else if(k==='riser'||k==='vent'){
  add(circle(1.65),ln([-1.05,0],[1.05,0]),ln([0,-1.05],[0,1.05]));
  if(k==='vent')add(ln([0,1.65],[0,3.15]),ln([-0.55,2.5],[0,3.15],[0.55,2.5]));
 }else if(k==='run'){
  const l=v.lengthM*500/scale;ports.push([-l,0],[l,0]);add(...(outline?contour([[-l,0],[l,0]],h):[ln([-l,0],[l,0])]));
 }
 const notes=[];
 if(scale<=50&&lineKinds.has(k)&&!relevantDiameter(v))notes.push('diameter-not-specified');
 if(inadequate)notes.push('measured-arm-too-short-for-contour-review');
 if(outline&&!v.armM&&k!=='run')notes.push('fitting-arm-symbolic');
 if(!lineKinds.has(k)&&v.diameterM)notes.push('diameter-label-only');
 const model=pts=>pts.map(q=>q.map(x=>rnd(x*scale/1000)));
 const strokeMM=outline?Math.min(.28,Math.max(.06,Math.min(h,h2||h)*.6)):v.role==='main'?.55:v.role==='branch'?.32:.42;
 return {symbol:v,scale,mode:outline?'explicit-width-outline':'symbolic',paths,ports,modelPaths:paths.map(p=>({...p,pts:model(p.pts)})),modelPorts:model(ports),label:labels(v),strokeMM,notes};
}
const systemLayer=Object.freeze({cold:'MEP AGUA FRIA',hot:'MEP AGUA CALIENTE',sewer:'MEP CLOACALES',storm:'MEP PLUVIALES'});
export const mepSymbolLayer=s=>systemLayer[s]||null;
/** Native AXO group with explicit semantic metadata; local line parts are graphic only, not pipe quantities.
 * Cleaned group metadata must be preserved and used to regenerate the requested paper-scale drawing. */
export function mepSymbolGroup(input,{x=0,y=0,z=0,r=0}={}){
 const v=cleanMepSymbol(input);if(!v||![x,y,z,r].every(Number.isFinite))return null;
 const G=mepSymbolGeometry(v,100),layer=mepSymbolLayer(v.system),rgb=v.rgb||DEFAULT_COLOURS[v.system],parts=[];
 for(const q of G.modelPaths){const a=q.closed?[...q.pts,q.pts[0]]:q.pts;for(let i=1;i<a.length;i++)if(p2(a[i])&&p2(a[i-1]))parts.push({t:'bar',k:'line',a:[...a[i-1],.006],b:[...a[i],.006],s:.012,c:2,lay:layer,mepRGB:rgb,mepRole:'symbol',mepSymbolId:v.id||'',mepRepresentation:'symbolic'});}
 return {o:'group',l:'MEP source',n:SYMBOLS[v.kind].es,x,y,z,r,mepSymbol:v,parts};
}
/** A true DXF BLOCK+INSERT, editable as native CAD block; not an AutoCAD dynamic block.
 * Definition geometry is in model metres for its chosen graphic scale.
 * The exact graphic label is included as editable text, with no guessed metadata. */
export function mepSymbolDxfRecords(input,{scale=100,x=0,y=0,z=0,r=0,sx=1,sy=1,blockName,layerName,trueColour=true}={}){
 const G=mepSymbolGeometry(input,scale);if(!G||![x,y,z,r,sx,sy].every(Number.isFinite)||!sx||!sy)return null;
 const v=G.symbol,name=/^[a-zA-Z0-9_-]{1,80}$/.test(blockName||'')?blockName:'MEP_'+v.kind.toUpperCase()+'_'+scale,layer=layerName||mepSymbolLayer(v.system),block=[],insert=[];
 const ascii=s=>s.replace(/[^\x20-\x7e]/g,c=>'\\U+'+c.charCodeAt(0).toString(16).toUpperCase().padStart(4,'0'));
 const pair=(...a)=>block.push(...a),point=(code,p)=>pair(code,p[0],code+10,p[1],code+20,0);
 pair(0,'BLOCK',8,layer,2,name,70,0,10,0,20,0,30,0,3,name,1,'');
 for(const p of G.modelPaths){const q=p.closed?[...p.pts,p.pts[0]]:p.pts;for(let i=1;i<q.length;i++){pair(0,'LINE',8,layer);if(trueColour)pair(420,parseInt((v.rgb||DEFAULT_COLOURS[v.system]).slice(1),16));point(10,q[i-1]);point(11,q[i]);}}
 if(G.label.length){const h=2.4*scale/1000;pair(0,'TEXT',8,layer,10,0,20,-Math.max(2.5*scale/1000,h),30,0,40,h,1,ascii(G.label.join(' · ')),50,0);}
 pair(0,'ENDBLK',8,layer);insert.push(0,'INSERT',8,layer,2,name,10,x,20,y,30,z,41,sx,42,sy,43,1,50,r);
 return {block,insert,layer,name};
}
export function mepSymbolDXF(input,opts={}){
 const D=mepSymbolDxfRecords(input,opts);if(!D)return null;
 const d=[0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,6,0,'ENDSEC',0,'SECTION',2,'TABLES',0,'TABLE',2,'LAYER',5,'10',100,'AcDbSymbolTable',70,2,0,'LAYER',5,'11',330,'10',100,'AcDbSymbolTableRecord',100,'AcDbLayerTableRecord',2,'0',70,0,62,7,6,'CONTINUOUS',0,'LAYER',5,'12',330,'10',100,'AcDbSymbolTableRecord',100,'AcDbLayerTableRecord',2,D.layer,70,0,62,7,6,'CONTINUOUS',0,'ENDTAB',0,'ENDSEC',0,'SECTION',2,'BLOCKS',...D.block,0,'ENDSEC',0,'SECTION',2,'ENTITIES',...D.insert,0,'ENDSEC',0,'EOF'];
 return d.join('\n')+'\n';
}
