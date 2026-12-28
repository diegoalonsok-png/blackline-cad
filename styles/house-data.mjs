/* Blackline Styles: an optional data schedule on the current physical sheet.
 * Original DXF measurements and model-derived assumptions remain distinct.
 * No navigation, no iframe, no change to the drawing or its printed scale. */
import {piecesOf} from '../axo/plan.mjs';
import {build} from '../axo/model.mjs';
import {readHouse,houseDataTables} from '../axo/ficha.mjs?v=2';
const F=n=>+n.toFixed(3),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const positive=v=>Number.isFinite(v)&&v>0,sum=a=>a.reduce((n,x)=>n+x,0),cache=new WeakMap(),metres=(v,num)=>Number.isFinite(v)?num(v)+' m':'—';
function modelData(scene,height){
 if(!scene?.raised)return null;
 let C=cache.get(scene);if(!C){C=new Map();cache.set(scene,C)}if(C.has(height))return C.get(height);
 let d=null;try{const extra=piecesOf(scene.raised,height);if(extra.length){const spec={type:'blank',ground:'none',extra};d=readHouse(build(spec),spec)}}catch(e){console.warn('Styles data model',e)}
 C.set(height,d);return d;
}
function spanBox(r){return (r?.spans||[]).map(b=>({...b,wx:b.wx??b.x1-b.x0,wy:b.wy??b.y1-b.y0})).filter(b=>positive(b.wx)&&positive(b.wy)).sort((a,b)=>b.wx*b.wy-a.wx*a.wy)[0]||null}
function matchModelRoom(r,D){const a=r.spans||[];if(!a.length||!D)return null;const size=l=>sum(l.map(b=>(b.x1-b.x0)*(b.y1-b.y0))),sa=size(a),out=[];
 for(const l of D.levels||[])for(const q of l.rooms||[]){const b=q.spans||[],sb=size(b),inter=sum(a.map(u=>sum(b.map(v=>Math.max(0,Math.min(u.x1,v.x1)-Math.max(u.x0,v.x0))*Math.max(0,Math.min(u.y1,v.y1)-Math.max(u.y0,v.y0))))));out.push({l,q,over:inter/Math.max(sa,sb,1e-9)})}
 out.sort((a,b)=>b.over-a.over);return out[0]?.over>=.65&&(!out[1]||out[0].over-out[1].over>.12)?out[0]:null;
}
function table(id,title,w,rows){return {id,title,w,rows,W:sum(w)}}
export function stylesHouseTables(scene,{es=false,height=2.7,scope='',model}={}){
 const L=(a,b)=>es?b:a,num=(v,d=2)=>Number.isFinite(v)?Number(v).toFixed(d).replace('.',es?',':'.'):'—',units=(v,u,d=2)=>Number.isFinite(v)?num(v,d)+' '+u:'—',source=(scene?.rooms||[]).filter(r=>positive(r.area)),D=model===undefined?modelData(scene,height):model,R=[];
 // Room areas are the same recognised DXF areas used on the Styles sheet, never silently substituted by raised-model areas.
 const sourceTotal=sum(source.map(r=>r.area)),b=scene?.plan||scene?.box,hasBox=b?.length===4&&b.every(Number.isFinite);
 R.push(table('summary',L('HOUSE DATA SHEET','FICHA DE DATOS DE LA CASA'),[66,37],[[L('Original plan · recognised','Planta original · datos reconocidos'),L('Value','Valor')],[L('Sum of recognised room areas','Suma de superficies de ambientes'),source.length?units(sourceTotal,'m²'):'—'],[L('Measured rooms','Ambientes medidos'),String(source.length)],...(scope?[[L('Current view (sheet covers whole drawing)','Vista actual (ficha del dibujo completo)'),scope]]:[]),[L('Plan envelope (not covered area)','Envolvente de planta (no superficie cubierta)'),hasBox?num(b[2]-b[0])+' × '+num(b[3]-b[1])+' m':'—']]));
 const H=[L('No.','N.º'),L('Room','Ambiente'),L('Largest span, m','Tramo mayor, m'),L('Area, m²','Superficie, m²'),L('Model height*, m','Altura modelo*, m'),L('Volume*, m³','Volumen*, m³')],widths=[11,52,35,28,31,29],rows=source.map((r,i)=>{const q=spanBox(r),name=r.name?.[es?'es':'en']||L('Unnamed room','Ambiente sin nombre'),M=matchModelRoom(r,D),h=M?.l?.h;return [String(i+1),name,q?num(q.wx)+' × '+num(q.wy):'—',num(r.area),positive(h)?num(h):'—',positive(h)?num(r.area*h):'—']});
 if(!rows.length)rows.push(['',L('No recognised enclosed rooms','No se reconocieron ambientes cerrados'),'—','—','—','—']);
 for(let i=0;i<rows.length;i+=18)R.push(table('rooms-'+i,L('ROOM DATA · SOURCE PLAN','DATOS DE AMBIENTES · PLANTA ORIGINAL')+(rows.length>18?' · '+(i/18+1):''),widths,[H,...rows.slice(i,i+18)]));
 if(D){
  const old=houseDataTables(D,L,num),summary=old[0];if(summary?.rows?.length)R.push(table('model',L('RAISED MODEL DATA*','DATOS DEL MODELO LEVANTADO*'),summary.w,summary.rows));
  const OH=[L('Kind','Tipo'),L('Width, m','Ancho, m'),L('Model height*, m','Altura modelo*, m'),L('Sill*, m','Antepecho*, m'),L('Quantity','Cantidad')],ops=(D.kinds||[]).map(k=>[k.kind==='door'?L('Door','Puerta'):L('Window','Ventana'),num(k.w),num(k.h),k.kind==='door'?'—':num(k.sill),String(k.n)]);
  if(!ops.length)ops.push([L('No measured openings','Sin aberturas medidas'),'—','—','—','0']);
  for(let i=0;i<ops.length;i+=20)R.push(table('openings-'+i,L('OPENINGS · RECOGNISED MODEL','ABERTURAS · MODELO RECONOCIDO')+(ops.length>20?' · '+(i/20+1):''),[41,26,36,31,23],[OH,...ops.slice(i,i+20)]));
 }
 R.push(table('notes',L('MEASUREMENT NOTES','NOTAS DE MEDICIÓN'),[186],[[L('Source areas and largest spans come from the recognised DXF plan, not a survey. Sum excludes unrecognised spaces.','Las superficies y tramos mayores provienen del DXF reconocido, no de un relevamiento. La suma excluye espacios no reconocidos.')],[L('* Raised model quantities, height, glass and volume depend on modelled or assumed heights. Verify against the original; default height '+num(height)+' m.','* Cantidades, alturas, vidrio y volumen del modelo dependen de alturas modeladas o supuestas. Verificar con el original; altura de referencia '+num(height)+' m.')],[L('A dash means data could not be measured or matched. Largest span is not the full dimensions of irregular rooms.','Un guion indica datos no medidos o no vinculados. El tramo mayor no equivale a las dimensiones completas de ambientes irregulares.')],[L('Presentation changes do not change measured walls, openings or room areas. Not a building-code check.','Los cambios de presentación no modifican muros, vanos ni superficies medidas. No es una verificación normativa.')]]));
 return R
}
const textW=(s,h)=>Array.from(String(s)).reduce((n,c)=>n+h*(/[ilI.,'!| ]/.test(c)?.28:/[MW@%]/.test(c)?.8:.55),0);
function wrap(s,w,h){s=String(s??'');if(!s)return [''];const lines=[];let line='';for(const word of s.split(/\s+/)){if(textW((line?line+' ':'')+word,h)<=w){line+=(line?' ':'')+word;continue}if(line){lines.push(line);line=''}for(const c of word){if(line&&textW(line+c,h)>w){lines.push(line);line=''}line+=c}}if(line)lines.push(line);return lines.length?lines:['']}
const ROW=4.2,PAD=2.1,FONT=2.9,TITLE=3.6;
function measure(T,factor){
 // Scale type and its cell together before packing. Keep rule weights in mm.
 const title=wrap(T.title,T.W-2*PAD,TITLE),th=title.length*4.9+4,rows=T.rows.map(R=>{const cells=T.w.map((w,i)=>wrap(R[i]??'',w-2*PAD,FONT));return {cells,h:Math.max(6.3,...cells.map(c=>c.length*ROW+3))}});
 return {...T,factor,w:T.w.map(x=>x*factor),W:T.W*factor,titleLines:title,titleH:th*factor,
  renderRows:rows.map(row=>({...row,h:row.h*factor})),H:(th+sum(rows.map(r=>r.h)))*factor}
}
function place(tables,W,H,x,y){const gap=7,colW=Math.max(...tables.map(T=>T.W));if(W<colW||H<Math.max(...tables.map(T=>T.H)))return null;const count=Math.max(1,Math.floor((W+gap)/(colW+gap))),heights=Array(count).fill(0),out=[];
 for(const T of tables){let j=-1;for(let i=0;i<count;i++)if(heights[i]+T.H<=H+.001&&(j===-1||heights[i]<heights[j]))j=i;if(j<0)return null;out.push({T,x:x+j*(colW+gap),y:y+heights[j]});heights[j]+=T.H+gap}return out;
}
const margin=10,gap=8;
function paperLayout(tables,W,H,PAGES,page){
 // Only larger physical paper can be used: the source sheet stays at x=0,y=0 and 1:1.
 const family=/^a[0-9]/.test(page)?'iso':/^ar/.test(page)?'arch':null,all=Object.entries(PAGES||{}).filter(([k,d])=>d?.length===2&&d[0]>=W-.001&&d[1]>=H-.001&&d[0]*d[1]>W*H+1&&!['post','square','story','wide'].includes(k));
 const same=k=>family==='iso'?/^a[0-9]/.test(k):family==='arch'?/^ar/.test(k):true,candidates=all.sort((a,b)=>(Number(!same(a[0]))-Number(!same(b[0])))||a[1][0]*a[1][1]-b[1][0]*b[1][1]||Math.min(Math.abs(a[1][0]-W),Math.abs(a[1][1]-H))-Math.min(Math.abs(b[1][0]-W),Math.abs(b[1][1]-H))||Math.abs(a[1][1]-H)-Math.abs(b[1][1]-H));
 for(const [key,[w,h]] of candidates){
  const right=(rows,height=h-2*margin)=>place(rows,w-W-gap-margin,height,W+gap,margin);
  const under=(rows,width=w-2*margin)=>place(rows,width,h-H-gap-margin,margin,H+gap);
  const positions=right(tables)||under(tables);
  if(positions)return {W:w,H:h,key,positions};
  // Keep each table intact. Try both ways of allocating the lower-right
  // corner before paying for a larger sheet. Preserve reading order.
  if(w<=W+gap+margin||h<=H+gap+margin)continue;
  for(let n=1;n<tables.length;n++){
   const head=tables.slice(0,n),tail=tables.slice(n),a=right(head);if(!a)break;
   const b=under(tail,W-margin);
   if(b)return {W:w,H:h,key,positions:a.concat(b)};
   const c=right(head,H-margin),d=c&&under(tail);
   if(d)return {W:w,H:h,key,positions:c.concat(d)}
  }
 }
 // Very large schedules never get scaled down or cut off; use a custom sheet.
 const colW=Math.max(...tables.map(T=>T.W)),stack=sum(tables.map(T=>T.H+7))-7,cols=Math.max(1,Math.ceil(stack/Math.max(H-2*margin,220))),w=W+gap+cols*(colW+7)+margin,h=Math.max(H,...tables.map(T=>T.H+2*margin),Math.ceil(stack/cols+2*margin+Math.max(...tables.map(T=>T.H)))),positions=place(tables,w-W-gap-margin,h-2*margin,W+gap,margin)||place(tables,colW,stack,W+gap,margin);
 return {W:w,H:positions?Math.max(h,...positions.map(q=>q.y+q.T.H+margin)):h,key:'custom',positions:positions||[]}
}
function mix(a,b,k){const A=a.match(/[0-9a-f]{2}/gi)||['ff','ff','ff'],B=b.match(/[0-9a-f]{2}/gi)||['00','00','00'];return '#'+[0,1,2].map(i=>Math.round(parseInt(A[i],16)*(1-k)+parseInt(B[i],16)*k).toString(16).padStart(2,'0')).join('')}
function tableSVG(T,x,y,paper,ink){const k=T.factor,out=['<g data-house-table="'+esc(T.id)+'" transform="translate('+F(x)+' '+F(y)+')" font-family="Helvetica Neue,Arial,sans-serif" fill="'+ink+'">'],edge=mix(paper,ink,.36),band=mix(paper,ink,.09),tx=(x,y,s,h,b=false)=>'<text x="'+F(x)+'" y="'+F(y)+'" font-size="'+h+'"'+(b?' font-weight="700"':'')+'>'+esc(s)+'</text>';
 out.push('<rect width="'+F(T.W)+'" height="'+F(T.H)+'" fill="'+paper+'" stroke="'+edge+'" stroke-width=".32"/>');T.titleLines.forEach((s,i)=>out.push(tx(PAD*k,(4.5+i*4.9)*k,s,F(TITLE*k),true)));
 let at=T.titleH;T.renderRows.forEach((row,ri)=>{if(ri===0)out.push('<rect y="'+F(at)+'" width="'+F(T.W)+'" height="'+F(row.h)+'" fill="'+band+'"/>');out.push('<path d="M0 '+F(at)+'H'+F(T.W)+'" stroke="'+edge+'" stroke-width=".2" fill="none"/>');
  let xx=0;row.cells.forEach((cell,j)=>{if(j)out.push('<path d="M'+F(xx)+' '+F(at)+'v'+F(row.h)+'" stroke="'+edge+'" stroke-width=".18" fill="none"/>');cell.forEach((s,i)=>out.push(tx(xx+PAD*k,at+(4+i*ROW)*k,s,F(FONT*k),ri===0)));xx+=T.w[j]});at+=row.h});
 return out.join('')+'</g>'
}
export const HOUSE_PAPERS=Object.freeze({white:'#ffffff',cream:'#fff8e8'});
const attr=(tag,n)=>{const m=tag.match(new RegExp('(?:^|\\s)'+n+'\\s*=\\s*["\\x27]([^"\\x27]*)["\\x27]','i'));return m?.[1]};
const hex=v=>/^#[0-9a-f]{6}$/i.test(v||'');
const rgb=v=>[1,3,5].map(k=>parseInt(v.slice(k,k+2),16));
const luminance=v=>rgb(v).map(n=>{n/=255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4}).reduce((a,b,i)=>a+b*[.2126,.7152,.0722][i],0);
const contrast=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
export function housePaper(paper){
 const p=HOUSE_PAPERS[paper]||paper;
 // Explicit light, near-neutral papers are respected; arbitrary style palettes must not leak into documentation.
 if(hex(p)){const [r,g,b]=rgb(p);if(Math.min(r,g,b)>=220&&Math.max(r,g,b)-Math.min(r,g,b)<=35)return p.toLowerCase()}
 return HOUSE_PAPERS.white
}
/** Recolour only the first untransformed, full-size paper rectangle after the SVG header and defs.
 * Dark viewport styles and unknown markup remain intact; artwork never gets recoloured. */
export function neutralHouseArtwork(svg,W,H,paper){
 const opening=svg.match(/<svg\b[^>]*>/i);if(!opening)return {svg,changed:false,retained:true};
 let at=opening.index+opening[0].length,rest=svg.slice(at),leading=rest.match(/^\s*(?:<defs\b[^>]*>[\s\S]*?<\/defs>\s*)?/i)?.[0]||'';at+=leading.length;
 const prior=svg.slice(at).match(/^<rect\b[^>]*\/?>/i)?.[0];if(!prior)return {svg,changed:false,retained:true};
 const col=attr(prior,'fill'),ink=attr(opening[0],'fill'),dim=(n,w)=>{const x=attr(prior,n);return x!==undefined&&Math.abs(Number(x)-w)<.02},zero=n=>attr(prior,n)===undefined||Number(attr(prior,n))===0;
 if(!hex(col)||!dim('width',W)||!dim('height',H)||!zero('x')||!zero('y')||/\s(?:transform|style|mask|clip-path|filter|opacity|fill-opacity)=/i.test(prior)||!['none',undefined].includes(attr(prior,'stroke')))return {svg,changed:false,retained:true};
 if(col.toLowerCase()===paper)return {svg,changed:false,retained:false};
 // Preserve a dark viewport or light linework rather than destroy its legibility on white.
 if((!ink&&luminance(col)<.35)||(ink&&hex(ink)&&contrast(ink,paper)<4.5)||(ink&&!hex(ink)))return {svg,changed:false,retained:true};
 const next=prior.replace(/(\bfill\s*=\s*["\x27])#[0-9a-f]{6}(["\x27])/i,'$1'+paper+'$2');
 return {svg:svg.slice(0,at)+next+svg.slice(at+prior.length),changed:next!==prior,retained:false};
}
export function withStylesHouseData(base,scene,{es=false,height=2.7,scope='',PAGES={},page='',paper,model,textScale=100}={}){
 if(!base?.svg||!positive(base.W)||!positive(base.H)||!scene)return base;
 const factor=[100,115,125,150,175,200].includes(+textScale)?+textScale/100:1;
 const tables=stylesHouseTables(scene,{es,height,scope,model}).map(t=>measure(t,factor)),L=paperLayout(tables,base.W,base.H,PAGES,page),match=base.svg.match(/<svg\b[^>]*>/i);if(!match)return base;
 // Nested svg uses unitless dimensions in the outer mm-based viewBox, so an
 // original 1:50 drawing remains 1:50 on the expanded page. The artwork itself is unchanged.
 const P=housePaper(paper),ink='#24272b',doc=neutralHouseArtwork(base.svg,base.W,base.H,P),neutralHeader=doc.svg.match(/<svg\b[^>]*>/i);
 const header=neutralHeader[0].replace(/\s(?:width|height|x|y)=(?:"[^"]*"|'[^']*')/gi,'').replace(/>$/,' x="0" y="0" width="'+base.W+'" height="'+base.H+'">'),art=doc.svg.slice(neutralHeader.index).replace(neutralHeader[0],header).replace(/<[^!?][^>]*>/g,tag=>tag.replace(/(\sdata-[\w:-]+)(?=\s|\/?>)(?!\s*=)/g,'$1=""'));
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+F(L.W)+'mm" height="'+F(L.H)+'mm" viewBox="0 0 '+F(L.W)+' '+F(L.H)+'"><rect width="'+F(L.W)+'" height="'+F(L.H)+'" fill="'+P+'"/><g data-styles-original-drawing="" data-width-mm="'+base.W+'" data-height-mm="'+base.H+'">'+art+'</g><g data-styles-house-data="" data-house-paper="'+P+'" data-table-count="'+L.positions.length+'">'+L.positions.map(q=>tableSVG(q.T,q.x,q.y,P,ink)).join('')+'</g></svg>';
 const result={...base,W:L.W,H:L.H,svg,houseData:{textScale:Math.round(100*factor),paper:L.key,paperColor:P,artPaperRetained:doc.retained,baseW:base.W,baseH:base.H,tables:L.positions.length,rows:tables.reduce((n,t)=>n+t.rows.length,0)}};
 // Provide one movable viewport per table on request, never the complete composite as a single image.
 Object.defineProperty(result,'transferArt',{get:()=>({base,tables:L.positions.map(({T,x,y})=>({
   x,y,w:T.W,h:T.H,label:T.title,view:'schedule',
   svg:'<svg xmlns="http://www.w3.org/2000/svg" width="'+F(T.W)+'mm" height="'+F(T.H)+'mm" viewBox="0 0 '+F(T.W)+' '+F(T.H)+'">'+tableSVG(T,0,0,P,ink)+'</svg>'
 }))})});
 return result
}
