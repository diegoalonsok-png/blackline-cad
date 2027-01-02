/* Blackline Mind · la casa en su lote (2 ene 2027).
   «Casa de 3 dormitorios en lote de 10 x 30 con cochera y patio»: se elige de la biblioteca la planta aprobada que entra en el lote
   con su cochera, y se dibuja el terreno alrededor sin mover un trazo de la casa: línea municipal, línea de edificación, cochera con su auto,
   patio con sus árboles y las cotas del lote. Cada cosa en su capa, el auto y los árboles como bloques. asks y layout se prueban sin navegador. */
const flat=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/²/g,'2').replace(/\s+/g,' ').trim();
const WORD={un:1,una:1,uno:1,one:1,a:1,dos:2,two:2,tres:3,three:3,cuatro:4,four:4,cinco:5,five:5};
const N='(\\d{1,3}(?:[.,]\\d{1,2})?)',U='\\s*(?:m(?:ts?|etros?)?\\.?)?\\s*',BY='(?:x|×|\\*|por|by)',num=v=>+String(v).replace(',','.');
const count=(s,re)=>{const m=new RegExp('\\b(\\d|'+Object.keys(WORD).join('|')+')\\s+(?:'+re+')\\b').exec(s);return m?(/\d/.test(m[1])?+m[1]:WORD[m[1]]):null};
const BED='dormitorios?|habitaciones?|cuartos?|dorms?|bedrooms?|beds?',BATH='banos?|bathrooms?|baths?';
/** Medida del lote: «lote de 10 x 30», «terreno de 8,66 por 40», «10 x 30 de lote», «10 m de frente y 30 de fondo». Frente primero. */
export function lotOf(q){const s=flat(q);let m=new RegExp('\\b(?:lotes?|terrenos?|parcelas?|predios?|lots?|plots?|sites?)\\b[^\\d]{0,24}'+N+U+BY+'\\s*'+N).exec(s)||new RegExp(N+U+BY+'\\s*'+N+U+'(?:de |of )?(?:lote|terreno|parcela|lot|plot)\\b').exec(s);
 let w,d;if(m){w=num(m[1]);d=num(m[2])}else{const f=new RegExp(N+U+'(?:de frente|frente|wide|of frontage|frontage)').exec(s),b=new RegExp(N+U+'(?:de fondo|fondo|deep|of depth)').exec(s);if(!f||!b)return null;w=num(f[1]);d=num(b[1])}
 if(!(w>=4&&w<=80&&d>=8&&d<=150))return null;return {w,d}}
/** ¿Pide una casa con su lote, su cochera o su patio? Devuelve el pedido, o null para que siga el camino de siempre. */
export function asksLot(q){const s=flat(q);if(s.length>320||/^(?:que|como|por que|cuanto|cual|donde|what|how|why|which|where)\b/.test(s)||/\b(?:precio|costo|cuesta|presupuest\w*|price|cost|vale|busc\w*|biblioteca|library|internet|web|fotos?|photos?)\b/.test(s))return null;
 if(!/\b(?:casas?|viviendas?|plantas?|house|home)\b/.test(s)||/\b(?:departamentos?|deptos?|edificio|building|apartment|flat)\b/.test(s))return null;
 const lot=lotOf(q),garage=/\b(?:cocheras?|garages?|garajes?|carports?)\b/.test(s),patio=/\b(?:patios?|jardin(?:es)?|fondo verde|backyard|yard|garden)\b/.test(s);
 if(!lot&&!garage&&!patio)return null;
 if(!lot&&!/\b(?:arm\w*|dibuj\w*|disen\w*|hac\w*|haz|cre\w*|gener\w*|proyect\w*|quiero|necesito|dame|fabric\w*|draw|design|make|create|build|want|need)\b/.test(s)&&!/^(?:una? )?(?:casa|vivienda|house)\b/.test(s))return null;
 const beds=/\bmonoambiente|studio\b/.test(s)?0:count(s,BED),baths=count(s,BATH)??(/\b(?:bano|bathroom)\b/.test(s)?1:null),area=/(\d{2,3})(?:[.,]\d+)?\s*(?:m2|mts2|metros cuadrados|sqm|square met\w*)/.exec(s);
 if(beds!==null&&beds>5)return null;
 return {do:'lot',beds:beds??2,guessBeds:beds===null,baths,area:area?+area[1]:null,lot,garage,patio,formats:['dwg','dxf','pdf'].filter(k=>new RegExp('\\b'+k+'\\b').test(s)),paint:/\b(?:styles?|estilos?|a color(?:es)?|colou?r\w*|pint\w*)\b/.test(s),two:/\b(?:dos plantas|planta alta|dos pisos|two (?:storey|story|floors?))\b/.test(s)}}
/* Medidas de partida, a revisar con el código de cada municipio: cochera de 2,70 × 5,50 (el mínimo usual es 2,50 × 5,00),
   retiro de frente de 3 m (5,50 m si la cochera va adelante) y un fondo libre de al menos 4 m. */
export const SITE={gw:2.7,gd:5.5,front:3,back:4};
/** Dónde va la casa en el lote. dims: [frente, fondo] de la casa por fuera de los muros. Sin lugar devuelve null. */
export function layout(lot,[w,d],{garage=false}={}){const {w:W,d:D}=lot,{gw,gd,front,back}=SITE;if(w>W+1e-6)return null;let kind=null,f=front,g=null;
 if(garage&&W-w>=gw&&front+d+back<=D+1e-6){kind='side';g={x:0,y:front,w:Math.min(3.2,W-w),d:gd}}
 else if(garage&&gd+d+back<=D+1e-6){kind='front';f=gd;g={x:0,y:0,w:Math.min(3,W),d:gd}}
 else if(!garage&&front+d+back<=D+1e-6)kind='none';
 if(!kind)return null;const y=f+d;return {kind,front:f,lot:{...lot},house:{x:W-w,y:f,w,d},garage:g,patio:{x:0,y,w:W,d:D-y,area:W*(D-y)},fos:w*d/(W*D)}}
/** Las plantas de la biblioteca ordenadas por lo que pidió: primero las que entran, con los dormitorios y baños pedidos y la superficie más cercana. */
export function choose(index,want){const lot=want.lot||null,A=want.area||(want.beds?want.beds*32+14:40),F=[];
 for(const t of index){if(t.dorms!==want.beds||!Array.isArray(t.dims))continue;const L=lot?layout(lot,t.dims,want):free(t.dims,want);
  const s=(L?0:1000)+(want.baths!=null?Math.abs(t.baths-want.baths)*8:0)+Math.abs(t.area-A)/(want.area?4:12)+(L?Math.max(0,L.fos-.5)*40-Math.min(L.patio.d,12)/12:0)+(want.patio&&/patio/i.test(t.schemeName||'')?-1:0);F.push({t,L,s})}
 return F.sort((a,b)=>a.s-b.s)}
/** Sin medida de lote: el terreno justo para la casa, la cochera al costado y un patio de 8 m; se dice que es supuesto. */
function free([w,d],{garage=false}={}){const lot={w:Math.ceil(w+(garage?SITE.gw+.3:0)),d:Math.ceil(SITE.front+d+8),assumed:true};return layout(lot,[w,d],{garage})}

/* ---------- El DXF: se agrega el terreno sin tocar lo que ya está ---------- */
const recs=text=>{const L=String(text).split(/\r\n|\r|\n/),R=[];let cur=null;for(let i=0;i+1<L.length;i+=2){const c=parseInt(L[i],10),v=L[i+1];if(c===0){cur={t:v.trim(),g:[[0,v.trim()]]};R.push(cur)}else if(cur)cur.g.push([c,v])}return R};
const get=(r,c)=>(r.g.find(q=>q[0]===c)?.[1]??'').trim(),put=(r,c,v)=>{const q=r.g.find(q=>q[0]===c);if(q)q[1]=String(v)};
const f6=v=>String(Math.round(v*1e6)/1e6),f2=(v,es)=>v.toFixed(2).replace('.',es?',':'.');
/** La caja de la casa: los muros, por fuera. */
export function houseBox(text){const R=recs(text);let sec='',x0=1/0,y0=1/0,x1=-1/0,y1=-1/0;for(const r of R){if(r.t==='SECTION'){sec=get(r,2);continue}if(sec!=='ENTITIES'||!/^MUROS?$|WALL/i.test(get(r,8)))continue;for(let i=0;i<r.g.length;i++){const [c,v]=r.g[i];if((c===10||c===11)&&r.g[i+1]?.[0]===c+10){const x=+v,y=+r.g[i+1][1];if(Number.isFinite(x)&&Number.isFinite(y)){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}}}}
 return Number.isFinite(x0)?[x0,y0,x1,y1]:null}
/** Puertas del frente (en coordenadas del dibujo): para no poner la cochera delante de la entrada. */
function frontDoor(R,b){let sec='',x0=1/0,x1=-1/0;for(const r of R){if(r.t==='SECTION'){sec=get(r,2);continue}if(sec!=='ENTITIES'||!/PUERT|DOOR/i.test(get(r,8)))continue;for(let i=0;i<r.g.length;i++){const [c,v]=r.g[i];if((c===10||c===11)&&r.g[i+1]?.[0]===c+10){const x=+v,y=+r.g[i+1][1];if(y>b[1]-.35&&y<b[1]+1.1){x0=Math.min(x0,x);x1=Math.max(x1,x+(r.t==='INSERT'?.9:0))}}}}return Number.isFinite(x0)?[x0,x1]:null}
/** El rótulo de la lámina (título de la tipología) pasa abajo del lote, fuera del terreno. */
function moveTitle(R,[ox,oy]){let sec='',x0=1/0,y1=-1/0;const T=[];for(const r of R){if(r.t==='SECTION'){sec=get(r,2);continue}if(sec==='ENTITIES'&&/ROTUL|TITLE|TITUL/i.test(get(r,8))){T.push(r);for(let i=0;i<r.g.length;i++){const [c,v]=r.g[i];if((c===10||c===11)&&r.g[i+1]?.[0]===c+10){x0=Math.min(x0,+v);y1=Math.max(y1,+r.g[i+1][1])}}}}
 if(!T.length||!Number.isFinite(x0))return;const mx=ox-x0,my=oy-y1;for(const r of T)for(let i=0;i<r.g.length;i++){const c=r.g[i][0];if((c===10||c===11)&&r.g[i+1]?.[0]===c+10){r.g[i][1]=f6(+r.g[i][1]+mx);r.g[i+1][1]=f6(+r.g[i+1][1]+my)}}}
/** Colores y plumas de cada capa nueva, como las de la biblioteca. */
const LAYERS={TERRENO:[7,35,'ffffff'],'LINEA DE EDIFICACION':[8,9,'9a9a9a'],SOLADOS:[42,5,'c7a478'],VEHICULOS:[151,13,'b8cee8'],VEGETACION:[3,9,'7fbf7f'],PATIO:[8,5,'a8c8a0'],COTAS:[7,0,'ffffff'],TEXTOS:[7,9,'ffffff']};
/** Agrega el terreno al DXF de la casa. L: lo que devuelve layout. car y tree: los bloques de la biblioteca ({w,d,e}). */
export function site(text,L,{es=true,car=null,tree=null}={}){const R=recs(text),b=houseBox(text);if(!b||!L)return text;
 const dx=b[0]-L.house.x,dy=b[1]-L.house.y,P=(x,y)=>[x+dx,y+dy],{w:W,d:D}=L.lot;
 let hmax=0,ver='';for(const r of R)for(const [c,v] of r.g)if(c===5||c===105){const h=parseInt(v,16);if(h>hmax)hmax=h}
 const H=()=>(++hmax).toString(16).toUpperCase();let sec='',tab='',msh='',brt='',lyt='',style='';const at={},layers=[],blockNames=new Set();
 for(let i=0;i<R.length;i++){const r=R[i];if(r.t==='SECTION'){sec=get(r,2);at[sec]=i;if(sec==='HEADER')for(let j=0;j<r.g.length;j++)if(r.g[j][1].trim()==='$ACADVER')ver=(r.g[j+1]?.[1]||'').trim();continue}if(r.t==='ENDSEC'){at['/'+sec]=i;sec='';continue}
  if(sec==='TABLES'){if(r.t==='TABLE'){tab=get(r,2);at['#'+tab]=i;if(tab==='BLOCK_RECORD')brt=get(r,5);if(tab==='LAYER')lyt=get(r,5)}else if(r.t==='ENDTAB')at['/#'+tab]=i;else if(r.t==='LAYER')layers.push(r);else if(r.t==='BLOCK_RECORD'&&get(r,2)==='*Model_Space')msh=get(r,5)}
  if(sec==='BLOCKS'&&r.t==='BLOCK')blockNames.add(get(r,2).toUpperCase());
  if(sec==='ENTITIES'&&r.t==='TEXT'&&/TEXT/i.test(get(r,8))&&!style)style=get(r,7)}
 if(at.ENTITIES===undefined||at['/ENTITIES']===undefined)return text;
 const modern=ver>'AC1009'&&!!msh,head=(T,layer,own,sub)=>[[0,T],...(modern?[[5,H()],[330,own],[100,'AcDbEntity']]:[]),[8,layer],...(modern&&sub?[[100,sub]]:[])];
 /* Capas: las que faltan se copian de la capa 0 con su color y su pluma. */
 const have=new Map(layers.map(l=>[get(l,2).toUpperCase(),get(l,2)])),made=[],tpl=layers.find(l=>get(l,2)==='0')||layers[0];
 const lay=n=>{if(have.has(n.toUpperCase()))return have.get(n.toUpperCase());have.set(n.toUpperCase(),n);if(!tpl)return n;const [c,lw,rgb]=LAYERS[n]||[7,9,'ffffff'],q={t:'LAYER',g:tpl.g.map(z=>[...z]).filter(z=>z[0]!==420&&z[0]!==370)};put(q,2,n);put(q,70,0);put(q,62,c);if(modern){put(q,5,H());if(lyt)put(q,330,lyt)}const k=q.g.findIndex(z=>z[0]===62);if(ver>='AC1018')q.g.splice(k+1,0,[420,String(parseInt(rgb,16))]);if(ver>='AC1015')q.g.splice(k+(ver>='AC1018'?2:1),0,[370,String(lw)]);made.push(q);return n};
 const ent=[],pl=(layer,pts,closed,own=msh,to=ent)=>to.push({t:'LWPOLYLINE',g:[...head('LWPOLYLINE',layer,own,'AcDbPolyline'),[90,String(pts.length)],[70,closed?'1':'0'],...pts.flatMap(([x,y])=>[[10,f6(x)],[20,f6(y)]])]});
 const line=(layer,[x0,y0],[x1,y1],own=msh,to=ent)=>to.push({t:'LINE',g:[...head('LINE',layer,own,'AcDbLine'),[10,f6(x0)],[20,f6(y0)],[30,'0'],[11,f6(x1)],[21,f6(y1)],[31,'0']]});
 const txt=(s,[x,y],h,rot=0,layer='TEXTOS')=>ent.push({t:'TEXT',g:[...head('TEXT',lay(layer),msh,'AcDbText'),[10,f6(x)],[20,f6(y)],[30,'0'],[40,f6(h)],[1,s],...(rot?[[50,f6(rot)]]:[]),...(style?[[7,style]]:[]),[72,'1'],[11,f6(x)],[21,f6(y)],[31,'0'],...(modern?[[100,'AcDbText']]:[]),[73,'2']]});
 const ins=(name,layer,[x,y],s=1,rot=0)=>ent.push({t:'INSERT',g:[...head('INSERT',lay(layer),msh,'AcDbBlockReference'),[2,name],[10,f6(x)],[20,f6(y)],[30,'0'],...(s!==1?[[41,f6(s)],[42,f6(s)],[43,f6(s)]]:[]),...(rot?[[50,f6(rot)]]:[])]});
 /* Bloques: el auto y el árbol de la biblioteca, cada uno con su nombre. */
 const blocks=[],brs=[],def=(name,B)=>{if(!B?.e?.length)return null;let n=name,k=2;while(blockNames.has(n.toUpperCase()))n=name+' ('+k+++')';blockNames.add(n.toUpperCase());const br=modern?H():'';
  if(modern)brs.push({t:'BLOCK_RECORD',g:[[0,'BLOCK_RECORD'],[5,br],...(brt?[[330,brt]]:[]),[100,'AcDbSymbolTableRecord'],[100,'AcDbBlockTableRecord'],[2,n],...(ver>='AC1015'?[[340,'0']]:[])]});
  blocks.push({t:'BLOCK',g:[...head('BLOCK','0',br,'AcDbBlockBegin'),[2,n],[70,'0'],[10,'0'],[20,'0'],[30,'0'],[3,n],[1,'']]});
  for(const e of B.e){if(e[0]==='P'){const p=[];for(let i=0;i+1<e[2].length;i+=2)p.push([e[2][i],e[2][i+1]]);pl('0',p,!!e[1],br,blocks)}else if(e[0]==='L')line('0',[e[1],e[2]],[e[3],e[4]],br,blocks);
   else if(e[0]==='A')blocks.push({t:'ARC',g:[...head('ARC','0',br,'AcDbCircle'),[10,f6(e[1])],[20,f6(e[2])],[30,'0'],[40,f6(e[3])],...(modern?[[100,'AcDbArc']]:[]),[50,f6(e[4])],[51,f6(e[5])]]});
   else if(e[0]==='C'){const c=Array.isArray(e[2])?e[2]:[e[2],e[3]];blocks.push({t:'CIRCLE',g:[...head('CIRCLE','0',br,'AcDbCircle'),[10,f6(c[0])],[20,f6(c[1])],[30,'0'],[40,f6(e[1])]]})}}
  blocks.push({t:'ENDBLK',g:[...head('ENDBLK','0',br,'AcDbBlockEnd')]});return n};
 /* El lote, la línea municipal y la de edificación. */
 pl(lay('TERRENO'),[P(0,0),P(W,0),P(W,D),P(0,D)],true);line(lay('LINEA DE EDIFICACION'),P(0,L.front),P(W,L.front));
 const door=frontDoor(R,b)?.map(x=>x-dx),G=L.garage?{...L.garage}:null,hit=g=>door&&door[1]+.6>g.x&&door[0]-.6<g.x+g.w;
 if(G&&L.kind==='front'&&hit(G)&&!hit({...G,x:W-G.w}))G.x=W-G.w;/* La entrada queda libre: la cochera va del otro lado. */
 moveTitle(R,P(0,-1.95));const h=.18,hs=.15,lx=G&&L.kind==='front'?(G.x<W/2?(G.x+G.w+W)/2:G.x/2):W/2;
 txt(es?'LÍNEA MUNICIPAL':'PROPERTY LINE',P(W/2,-.42),hs);txt(es?'LÍNEA DE EDIFICACIÓN':'BUILDING LINE',P(lx,L.front-.3),hs,0,'LINEA DE EDIFICACION');
 /* La cochera con su auto, derecho y adentro, sin tocar la casa. */
 if(G){pl(lay('SOLADOS'),[P(G.x,G.y),P(G.x+G.w,G.y),P(G.x+G.w,G.y+G.d),P(G.x,G.y+G.d)],true);txt((es?'COCHERA ':'GARAGE ')+f2(G.w,es)+' × '+f2(G.d,es),P(G.x+G.w/2,G.y+.32),hs);
  const n=def(es?'AUTO EN PLANTA':'CAR PLAN',car);if(n&&car.w<G.w-.2&&car.d<G.d-.3)ins(n,'VEHICULOS',P(G.x+(G.w-car.w)/2,G.y+(G.d-car.d)/2+.15))}
 /* El patio: su superficie y dos árboles al fondo, lejos de la casa y de las medianeras. */
 const Q=L.patio;if(Q.d>.5){pl(lay('PATIO'),[P(Q.x,Q.y),P(Q.x+Q.w,Q.y),P(Q.x+Q.w,Q.y+Q.d),P(Q.x,Q.y+Q.d)],true);txt((es?'PATIO ':'GARDEN ')+f2(Q.area,es)+' m²',P(Q.x+Q.w/2,Q.y+Math.min(1.6,Q.d*.35)),h);
  if(tree&&Q.d>=4){const c=Math.min(3.5,Q.d-2,Q.w/2-1),n=c>=1.2?def(es?'ARBOL':'TREE',tree):null;if(n){const s=c/Math.max(tree.w,tree.d),y=Q.y+Q.d-c/2-.8,X=Q.w>=2*c+3?[Q.x+.9+c/2,Q.x+Q.w-.9-c/2]:[Q.x+Q.w/2];for(const x of X)ins(n,'VEGETACION',P(x-tree.w*s/2,y-tree.d*s/2),s)}}}
 /* Cotas del lote: frente y fondo, retiro y fondo libre. */
 const cota=(a,b,s,rot)=>{const C=lay('COTAS'),tick=blockNames.has('_OBLIQUE')?'_OBLIQUE':'';line(C,a,b);for(const p of [a,b])if(tick)ins(tick,C,p,.12);else{line(C,[p[0]-.1,p[1]-.1],[p[0]+.1,p[1]+.1])}const m=[(a[0]+b[0])/2,(a[1]+b[1])/2];txt(s,rot?[m[0]-.14,m[1]]:[m[0],m[1]+.14],h,rot,C)};
 cota(P(0,-1.2),P(W,-1.2),f2(W,es),0);cota(P(W+1.2,0),P(W+1.2,D),f2(D,es),90);cota(P(-1.2,0),P(-1.2,L.front),f2(L.front,es),90);if(Q.d>.5)cota(P(-1.2,Q.y),P(-1.2,D),f2(Q.d,es),90);
 /* Todo junto: capas al final de su tabla, bloques al final de los bloques, dibujo al final de las entidades. */
 const out=[];for(let i=0;i<R.length;i++){const r=R[i];if(i===at['/#LAYER'])out.push(...made);if(i===at['/#BLOCK_RECORD'])out.push(...brs);if(i===at['/BLOCKS'])out.push(...blocks);if(i===at.ENTITIES&&at.BLOCKS===undefined)out.push({t:'SECTION',g:[[0,'SECTION'],[2,'BLOCKS']]},...blocks,{t:'ENDSEC',g:[[0,'ENDSEC']]});if(i===at['/ENTITIES'])out.push(...ent);out.push(r)}
 for(const [n,list] of [['LAYER',made],['BLOCK_RECORD',brs]]){const t=R[at['#'+n]],q=t?.g.find(z=>z[0]===70);if(q)q[1]=String((+q[1]||0)+list.length)}
 for(const r of out.slice(0,3))for(let i=0;i<r.g.length;i++)if(r.g[i][1].trim()==='$HANDSEED'&&r.g[i+1])r.g[i+1][1]=(hmax+1).toString(16).toUpperCase();
 const eol=/\r\n/.test(text)?'\r\n':'\n';return out.flatMap(r=>r.g.flatMap(([c,v])=>[String(c).padStart(3),v])).join(eol)+eol}
/** Lo que se dice de la implantación, en una o dos frases. */
export function told(L,t,es){const p=v=>Math.round(v*100)+' %',n=v=>f2(v,es),{w:W,d:D}=L.lot;return (L.lot.assumed?t(`No lot size was given, so I assumed a lot of ${n(W)} × ${n(D)} m: tell me yours and I will place the house on it.`,`No dijiste la medida del lote: supuse uno de ${n(W)} × ${n(D)} m. Decime el tuyo y ubico la casa en él.`)+' ':'')+
 (L.kind==='side'?t(`The garage (${n(L.garage.w)} × ${n(L.garage.d)} m) goes beside the house, with a front setback of ${n(L.front)} m.`,`La cochera (${n(L.garage.w)} × ${n(L.garage.d)} m) va al costado de la casa, con un retiro de frente de ${n(L.front)} m.`):L.kind==='front'?t(`The garage (${n(L.garage.w)} × ${n(L.garage.d)} m) goes in the front setback of ${n(L.front)} m, clear of the entrance.`,`La cochera (${n(L.garage.w)} × ${n(L.garage.d)} m) va en el retiro de frente de ${n(L.front)} m, sin tapar la entrada.`):t(`Front setback of ${n(L.front)} m.`,`Retiro de frente de ${n(L.front)} m.`))+' '+
 t(`The back garden is ${n(L.patio.d)} m deep (${n(L.patio.area)} m²). The house covers ${p(L.fos)} of the lot (site coverage ${n(L.fos)}).`,`El patio del fondo tiene ${n(L.patio.d)} m (${n(L.patio.area)} m²). La casa ocupa el ${p(L.fos)} del lote (FOS ${n(L.fos)}).`)}
/** La implantación entera en SVG (lote, casa, cochera, auto, patio, árboles y cotas), a partir de las entidades del DXF con los bloques explotados. */
const ESC=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
const INK={TERRENO:'#111111',VEGETACION:'#4f8f4f',VEHICULOS:'#4d6a8c',PATIO:'#8fb884',SOLADOS:'#a88c62',COTAS:'#555555','LINEA DE EDIFICACION':'#8a8a8a'},FILL={PATIO:'#edf5e8',SOLADOS:'#f3ede3'};
export function siteSVG(E){const L=(E||[]).filter(e=>e&&!/^defpoints$/i.test(e.layer||''));let x0=1/0,y0=1/0,x1=-1/0,y1=-1/0;const see=p=>{if(p&&Number.isFinite(p.x)&&Number.isFinite(p.y)){x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);y0=Math.min(y0,p.y);y1=Math.max(y1,p.y)}};
 for(const e of L){(e.pts||[]).forEach(see);see(e.a);see(e.b);if(e.c&&Number.isFinite(e.r)){see({x:e.c.x-e.r,y:e.c.y-e.r});see({x:e.c.x+e.r,y:e.c.y+e.r})}if(e.type==='text')see(e.p)}
 if(!Number.isFinite(x0))return '';const m=1,W=x1-x0+2*m,H=y1-y0+2*m,r=v=>Math.round(v*100)/100,X=x=>r(x-x0+m),Y=y=>r(y1-y+m),ink=e=>INK[(e.layer||'').toUpperCase()]||'#222222',sw=e=>r(Math.max(.012,(e.width||.09)*.08));
 const pts=e=>e.pts.map(p=>X(p.x)+','+Y(p.y)).join(' '),fills=[],lines=[],solid=[],words=[];
 for(const e of L){const k=(e.layer||'').toUpperCase();
  if(e.type==='polyline'&&e.pts?.length>1){if(e.closed&&FILL[k])fills.push(`<polygon points="${pts(e)}" fill="${FILL[k]}" stroke="${ink(e)}" stroke-width="${sw(e)}"/>`);else lines.push(`<${e.closed?'polygon':'polyline'} points="${pts(e)}" fill="none" stroke="${ink(e)}" stroke-width="${sw(e)}"/>`)}
  else if(e.type==='hatch'&&e.pts?.length>2&&(e.hatchStyle==='solid'||/MURO|WALL/.test(k)))solid.push(`<polygon points="${pts(e)}" fill="${/MURO|WALL/.test(k)?'#1a1a1a':ink(e)}"/>`);
  else if(e.type==='line'&&e.a&&e.b)lines.push(`<line x1="${X(e.a.x)}" y1="${Y(e.a.y)}" x2="${X(e.b.x)}" y2="${Y(e.b.y)}" stroke="${ink(e)}" stroke-width="${sw(e)}"/>`);
  else if(e.type==='circle'&&e.c)lines.push(`<circle cx="${X(e.c.x)}" cy="${Y(e.c.y)}" r="${r(e.r)}" fill="none" stroke="${ink(e)}" stroke-width="${sw(e)}"/>`);
  else if(e.type==='arc'&&e.c&&Number.isFinite(e.a0)){let a1=e.a1;while(a1<=e.a0)a1+=2*Math.PI;const p=a=>[X(e.c.x+e.r*Math.cos(a)),Y(e.c.y+e.r*Math.sin(a))],[ax,ay]=p(e.a0),[bx,by]=p(a1);lines.push(`<path d="M${ax} ${ay}A${r(e.r)} ${r(e.r)} 0 ${a1-e.a0>Math.PI?1:0} 0 ${bx} ${by}" fill="none" stroke="${ink(e)}" stroke-width="${sw(e)}"/>`)}
  else if(e.type==='text'&&e.p&&e.text&&e.h>0)words.push(`<text x="${X(e.p.x)}" y="${Y(e.p.y)}" font-size="${r(e.h)}" font-family="Arial,Helvetica,sans-serif" fill="#222222"${e.rotation?` transform="rotate(${r(-e.rotation)} ${X(e.p.x)} ${Y(e.p.y)})"`:''}>${ESC(e.text)}</text>`)}
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r(W)} ${r(H)}" width="${Math.round(W*40)}" height="${Math.round(H*40)}" stroke-linecap="round" stroke-linejoin="round"><rect width="100%" height="100%" fill="#ffffff"/>${fills.join('')}${lines.join('')}${solid.join('')}${words.join('')}</svg>`}
