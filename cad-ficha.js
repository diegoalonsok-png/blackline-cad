/* CAD2D3D · Ficha de la vivienda (23 dic 2026). FICHACASA / HOUSESHEET.
 * Lee la casa dibujada (la selección o todo el plano), con el mismo cálculo de LIST, y arma al lado del plano
 * una ficha de objetos CAD: ambientes por sector con medidas, superficie, altura y volumen; aberturas con alto,
 * antepecho y dintel; iluminación; terreno y retiros si está dibujado; y un corte esquemático con las alturas.
 * Una planta no dice las alturas: se toman de los datos BIM del objeto y, si faltan, las que escribe el dibujante (marcadas con *).
 */
(function(){
'use strict';
const CORE=window.CAD2D_CORE,EXT=window.CAD2D_EXTENSIONS;if(!CORE?.houseAnalysis||!EXT)return;
const S=()=>CORE.state,P=(x,y)=>({x,y}),KEY='cad2d-ficha-v1';
const spanish=()=>{if(document.documentElement.lang==='es')return true;try{return localStorage.getItem('cad2d-alias-language')==='es'||localStorage.getItem('cad2d-ui-language')==='es'}catch(e){return false}};
const T=(es,en)=>spanish()?es:en;
const num=(v,d=2)=>Number(v).toLocaleString(spanish()?'es-AR':'en-US',{maximumFractionDigits:d,minimumFractionDigits:d});
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
const GROUPS=[['social','Social','Shared','#e0a06f'],['intimo','Íntimo','Private','#6f9fcf'],['servicio','Servicio','Service','#a79c92'],['paso','Circulación','Circulation','#8fae7f']];
const KINDS={
 bedroom:['Dormitorio','Bedroom','intimo'],bath:['Baño','Bathroom','intimo'],toilet:['Toilette','Powder room','social'],living:['Estar','Living room','social'],
 dining:['Comedor','Dining room','social'],livingdining:['Estar comedor','Living and dining','social'],kitchen:['Cocina','Kitchen','social'],kitchendining:['Cocina comedor','Kitchen and dining','social'],
 open:['Estar, comedor y cocina','Living, dining and kitchen','social'],garage:['Garaje','Garage','servicio'],laundry:['Lavadero','Laundry','servicio'],office:['Escritorio','Study','social'],
 hall:['Circulación','Hall','paso'],other:['Ambiente','Room','social']};
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
// Uso del local: primero su rótulo; si no tiene, lo que hay adentro (cama, inodoro, cocina, mesa…).
function kindByName(n){n=norm(n);
 return /suite|dormit|habitac|bedroom|\bdorm\b/.test(n)?'bedroom':/toilet|powder|lavabo|half bath/.test(n)?'toilet':/ban[oh]|bath|\bwc\b/.test(n)?'bath':/garage|garaje|garagem|cochera|carport/.test(n)?'garage':/lavadero|laundry|utility/.test(n)?'laundry':
 /deposito|baulera|storage|despensa|pantry|servicio|service/.test(n)?'storage':/escritorio|estudio|office|study/.test(n)?'office':/pasillo|hall|palier|circulac|corridor|entrada|entry/.test(n)?'hall':
 /cocina|kitchen|cozinha/.test(n)?(/comedor|dining/.test(n)?'kitchendining':'kitchen'):/estar|living|sala/.test(n)?(/comedor|dining/.test(n)?'livingdining':'living'):/comedor|dining/.test(n)?'dining':null}
function kindByFurniture(names,room){const has=re=>names.some(n=>re.test(n));
 const wc=has(/inodoro|toilet|\bwc\b|water closet/),wet=has(/ducha|shower|banera|bathtub|\btub\b/),bed=has(/\bcama\b|\bbed\b|cucheta|bunk/),cook=has(/cocina de pie|anafe|stove|\brange\b|cooktop|heladera|fridge|refrigerator|bacha simple|bacha doble|kitchen sink/),
  sofa=has(/sofa|sillon|couch|armchair|loveseat/),table=has(/mesa comedor|dining|mesa .*personas|mesa redonda/);
 if(bed)return 'bedroom';if(wc||wet)return wet||room.area>=2.6?'bath':'toilet';if(has(/\bauto\b|automovil|\bcar\b|vehic|pick ?up|\bsuv\b|sedan/))return 'garage';
 if(cook)return sofa?'open':table?'kitchendining':'kitchen';if(sofa&&table)return 'livingdining';if(sofa)return 'living';if(table)return 'dining';
 if(has(/lavarropas|washing|washer|lavadero|pileta de lavar/))return 'laundry';if(has(/escritorio|desk/))return 'office';
 return room.width<1.7&&room.openings.length>=2?'hall':'other'}
const LOT=/\blote?\b|terren|parcel|predio|lindero|property ?line|site ?boundary|c-prop/i;
function adopted(){const d={wall:2.8,slab:.2,floor:0,door:2.1,window:1.2,sill:.9,paint:true,tags:true};try{const v=JSON.parse(localStorage.getItem(KEY)||'{}');for(const k in d)if(typeof v[k]===typeof d[k]&&(typeof d[k]!=='number'||Number.isFinite(v[k])&&Math.abs(v[k])<30))d[k]=v[k]}catch(e){}return d}

/** Datos de la casa, en metros. `opt` son las alturas adoptadas para lo que el plano no informa. */
function read(list,opt){
 const st=S(),own=list.filter(e=>!e.houseSheet);
 const lotShape=own.filter(e=>(e.type==='rect'||e.type==='polyline'&&e.closed)&&LOT.test(CORE.layerFor(e)?.name||''));
 const house=own.filter(e=>!lotShape.includes(e)),a=CORE.houseAnalysis(house);if(!a||!a.rooms.length)return null;
 const upm=a.upm,byId=new Map(own.map(e=>[e.id,e]));
 const inside=new Map(a.rooms.map(r=>[r.label,[]])),boxes=[];
 for(const e of house){if(e.type!=='blockRef')continue;let b;try{b=CORE.boundsEntity(e)}catch(x){continue}if(!b||![b.minX,b.maxX,b.minY,b.maxY].every(Number.isFinite))continue;
  const q={x0:b.minX/upm,x1:b.maxX/upm,y0:b.minY/upm,y1:b.maxY/upm};boxes.push(q);
  const n=norm((st.blocks?.[e.blockName]?.name||'')+' '+e.blockName);for(const [u,v] of [[.5,.5],[.3,.5],[.7,.5],[.5,.3],[.5,.7]]){const l=a.at(q.x0+(q.x1-q.x0)*u,q.y0+(q.y1-q.y0)*v);if(inside.has(l)){inside.get(l).push(n);break}}}
 for(const e of house){if(e.type==='dimension'&&e.p&&e.a&&e.b){const vert=Math.abs(e.b.x-e.a.x)<Math.abs(e.b.y-e.a.y),x=(vert?e.p.x:(e.a.x+e.b.x)/2)/upm,y=(vert?(e.a.y+e.b.y)/2:e.p.y)/upm,u=vert?.18:.42,v=vert?.42:.18;boxes.push({x0:x-u,x1:x+u,y0:y-v,y1:y+v})}
  else if(e.type==='text'&&e.p){const h=(Number(e.h)||.15*upm)/upm,w=measure(e.text)*h;boxes.push({x0:e.p.x/upm,x1:e.p.x/upm+w,y0:e.p.y/upm-h*.2,y1:e.p.y/upm+h})}}
 const heights=house.filter(e=>e.wallGroup!=null||/wall|mur/i.test(CORE.layerFor(e)?.name||'')).map(e=>Number(e.bim?.heightM)).filter(v=>v>.5&&v<30);
 const wall=heights.length?Math.max(...heights):opt.wall,wallOwn=heights.length>0;
 // Caras de muro rectas: ajustan la medida de los locales rectangulares al milímetro, sin el error del barrido.
 const xs=[],ys=[];for(const [x0,y0,x1,y1] of a.wallSegs){if(Math.abs(x0-x1)<1e-4)xs.push(x0);if(Math.abs(y0-y1)<1e-4)ys.push(y0)}
 const snap=(v,l)=>{let best=v,d=a.cell*2.2;for(const q of l)if(Math.abs(q-v)<d){d=Math.abs(q-v);best=q}return best};
 const rooms=a.rooms.map(r=>{
  let x0=snap(r.box.x0,xs),x1=snap(r.box.x1,xs),y0=snap(r.box.y0,ys),y1=snap(r.box.y1,ys);const fits=(p,q,u,v)=>Math.abs((q-p)*(v-u)-r.area)<=Math.max(.06,r.area*.02)&&[[p,u],[q,u],[p,v],[q,v]].every(([x,y])=>a.at(x+(x===p?.03:-.03),y+(y===u?.03:-.03))===r.label);
  // El paso de una puerta puede sumarle el espesor del muro a un lado: se prueba la cara de muro siguiente.
  let rect=fits(x0,x1,y0,y1);if(!rect)for(const [l,g] of [[xs,v=>{x0=v}],[xs,v=>{x1=v}],[ys,v=>{y0=v}],[ys,v=>{y1=v}]].map((q,i)=>[q[0].filter(v=>{const e=[x0,x1,y0,y1][i],t=i%2?e-v:v-e;return t>.02&&t<.45}),q[1]])){for(const v of new Set(l)){const old=[x0,x1,y0,y1];g(v);if(fits(x0,x1,y0,y1)){rect=true;break}[x0,x1,y0,y1]=old}if(rect)break}
  const w=x1-x0,d=y1-y0;
  const labelled=!/^Ambiente \d+$/.test(r.name);let kind=labelled?kindByName(r.name):null;if(!kind)kind=labelled?'other':kindByFurniture(inside.get(r.label)||[],r);
  return {raw:r,old:r.name,label:r.label,labelled,kind,group:kind==='storage'?'servicio':(KINDS[kind]||KINDS.other)[2],rect,w,d,area:rect?w*d:r.area,h:wall,box:{x0,x1,y0,y1},core:r.core}});
 const count={};for(const r of rooms)if(!r.labelled)count[r.kind]=(count[r.kind]||0)+1;
 const seen={};for(const r of rooms){if(r.labelled){r.name=r.old;continue}const k=KINDS[r.kind]||KINDS.other,b=T(k[0],k[1]);seen[r.kind]=(seen[r.kind]||0)+1;r.name=count[r.kind]>1?b+' '+seen[r.kind]:b}
 const nameOf=n=>n==='Exterior'?T('Exterior','Outside'):rooms.find(r=>r.old===n)?.name||n;
 const openings=a.openings.map(o=>{const e=byId.get(o.id),win=o.kind==='Ventana',hb=Number(e?.bim?.heightM),sb=Number(e?.bim?.sillM),k=1/upm,ang=(Number(e?.rotation)||0)*Math.PI/180;
  const h=hb>0?hb:win?opt.window:opt.door,sill=win?(Number.isFinite(sb)&&e?.bim?.sillM!=null?sb:opt.sill):0;
  return {...o,win,h,sill,lintel:h+sill,given:hb>0&&(!win||e?.bim?.sillM!=null),between:o.between.map(nameOf),raw:o.between,cx:Number(e?.params?.width)>0?e.p.x*k+Math.cos(ang)*o.w/2:o.cx,cy:Number(e?.params?.width)>0?e.p.y*k+Math.sin(ang)*o.w/2:o.cy}});
 for(const r of rooms){r.glass=openings.filter(o=>o.win&&o.raw.includes(r.old)).reduce((t,o)=>t+o.w*o.h,0);r.volume=r.area*r.h}
 const B=a.wallSegs.reduce((b,[x0,y0,x1,y1])=>({x0:Math.min(b.x0,x0,x1),x1:Math.max(b.x1,x0,x1),y0:Math.min(b.y0,y0,y1),y1:Math.max(b.y1,y0,y1)}),{x0:1/0,x1:-1/0,y0:1/0,y1:-1/0});
 let lot=null;if(lotShape.length){const sh=lotShape.map(e=>{const pts=(e.type==='rect'?[e.a,P(e.b.x,e.a.y),e.b,P(e.a.x,e.b.y)]:e.pts).map(p=>[p.x/upm,p.y/upm]);let s=0;pts.forEach((p,i)=>{const q=pts[(i+1)%pts.length];s+=p[0]*q[1]-q[0]*p[1]});return {pts,area:Math.abs(s/2)}}).sort((p,q)=>q.area-p.area)[0];
  const lx=sh.pts.map(p=>p[0]),ly=sh.pts.map(p=>p[1]),b={x0:Math.min(...lx),x1:Math.max(...lx),y0:Math.min(...ly),y1:Math.max(...ly)};
  if(sh.area>=a.covered)lot={area:sh.area,w:b.x1-b.x0,d:b.y1-b.y0,left:B.x0-b.x0,right:b.x1-B.x1,back:b.y1-B.y1,front:B.y0-b.y0,used:a.covered/sh.area}}
 return {a,rooms,openings,boxes,bounds:B,covered:a.covered,useful:rooms.reduce((t,r)=>t+r.area,0),wall,wallOwn,slab:opt.slab,floor:opt.floor,total:wall+opt.slab,lot,upm};
}
/** Secciones de la ficha: cada una con su título, columnas y filas de texto. La misma fuente sirve al cuadro, al CSV y al dibujo. */
function sections(d){
 const m2=v=>num(v)+' m²',star=o=>o?'':'*',out=[];
 const rows=[];if(d.canonical){const Q=d.canonical,fmt=(n,f=num)=>Number.isFinite(n)?f(n):'–';
  for(const r of Q.rooms)rows.push({cells:[r.name[spanish()?'es':'en']+' · '+(r.z>=0?'+':'')+num(r.z)+' m',r.size?r.size.map(v=>num(v)).join(' × '):'–',m2(r.area),fmt(r.height),fmt(r.volume,n=>num(n)+' m³'),fmt(r.wallNet,m2),fmt(r.wallGross,m2),fmt(r.skirting,n=>num(n)+' m')]});
  rows.push({total:1,cells:[T('Superficie útil','Usable area'),'',m2(Q.useful),'',fmt(Q.volume,n=>num(n)+' m³'),'','','']},{total:1,cells:[T('Superficie cubierta','Covered area'),'',m2(Q.covered),'','','','','']});
 }else for(const [g,es,en] of GROUPS){const L=d.rooms.filter(r=>r.group===g);if(!L.length)continue;
  rows.push({head:g,cells:[T(es,en),'',m2(L.reduce((t,r)=>t+r.area,0)),'','','','','']});
  for(const r of L)rows.push({cells:[r.name,r.rect?num(r.w)+' × '+num(r.d):T('irregular','irregular'),m2(r.area),num(r.h)+star(d.wallOwn),num(r.volume)+' m³','–','–','–']})}
 if(!d.canonical)rows.push({total:1,cells:[T('Superficie útil','Usable area'),'',m2(d.useful),'',num(d.rooms.reduce((t,r)=>t+r.volume,0))+' m³','','','']},{total:1,cells:[T('Superficie cubierta, con muros','Covered area, with walls'),'',m2(d.covered),'','','','','']});
 out.push({key:'rooms',title:T('Ambientes','Rooms'),cols:[T('Ambiente','Room'),T('Medidas (m)','Size (m)'),T('Superficie','Area'),T('Altura','Height'),T('Volumen','Volume'),T('Muros netos','Net walls'),T('Muros brutos','Gross walls'),T('Zócalo ml','Skirting m')],rows});
 if(d.openings.length)out.push({title:T('Puertas y ventanas','Doors and windows'),cols:[T('Abertura','Opening'),T('Ancho × alto','Width × height'),T('Antepecho','Sill'),T('Dintel','Head'),T('Entre','Between')],
  rows:d.openings.map(o=>({cells:[o.tag.replace(/^P/,spanish()?'P':'D').replace(/^V/,spanish()?'V':'W')+' '+(o.win?T('Ventana','Window'):o.kind==='Puerta'?T('Puerta','Door'):T('Vano','Opening')),num(o.w)+' × '+num(o.h)+star(o.given),o.win?num(o.sill)+star(o.given):'—',num(o.lintel)+star(o.given),o.between.join(' / ')||'—']}))});
 const main=d.rooms.filter(r=>r.glass>0);if(main.length)out.push({title:T('Iluminación natural','Daylight'),cols:[T('Ambiente','Room'),T('Vidrio','Glazing'),T('Vidrio / piso','Glazing / floor')],rows:main.map(r=>({cells:[r.name,m2(r.glass),num(r.glass/r.area*100,1)+' %']}))});
 out.push({key:'heights',title:T('Alturas','Heights'),cols:[T('Nivel','Level'),T('Cota (m)','Elevation (m)')],rows:[[T('Piso terminado','Finished floor'),d.floor],[T('Cielorraso','Ceiling'),d.floor+d.wall],[T('Altura total, con losa','Overall height, with slab'),d.floor+d.total]].map(([n,v])=>({cells:[n,(v>=0?'+':'−')+num(Math.abs(v))]}))});
 if(d.lot){const l=d.lot;out.push({title:T('Terreno','Lot'),cols:[T('Dato','Item'),T('Valor','Value')],rows:[[T('Superficie','Area'),m2(l.area)],[T('Ancho × fondo','Width × depth'),num(l.w)+' × '+num(l.d)+' m'],[T('Ocupación','Site coverage'),num(l.used*100,1)+' %'],[T('Retiro abajo','Setback, bottom'),num(l.front)+' m'],[T('Retiro arriba','Setback, top'),num(l.back)+' m'],[T('Retiro izquierda','Setback, left'),num(l.left)+' m'],[T('Retiro derecha','Setback, right'),num(l.right)+' m']].map(c=>({cells:c}))})}
 return out;
}
const note=d=>{const original=d.wallOwn&&d.openings.every(o=>o.given)?'':T('* Altura adoptada: la planta no la informa.','* Adopted height: the plan does not state it.');if(!d.canonical)return original+' '+T('Muros netos/brutos y zócalos no determinados sin geometría levantada.','Net/gross walls and skirting undetermined without raised geometry.');const Q=d.canonical,base=T('Ambientes de modelo AXO inicial: alturas modeladas o estimadas. Muros netos sin vanos reconocidos; zócalo estimado sobre caras interiores, sin vanos a piso; – no determinado. Rótulos 2D, aberturas y corte esquemático conservan la fuente.','Initial AXO room model: modelled or estimated heights. Net walls exclude recognised openings; skirting estimated along interior faces, excluding floor-level openings; – undetermined. 2D tags, openings and schematic section retain the source.');const diff=Math.abs(Q.useful-d.useful)>.05||Q.roomCount!==d.rooms.length;return base+(diff?' '+T('Medición 2D: ','2D measurement: ')+d.rooms.length+' · '+num(d.useful)+' m². '+T('Contrastar diferencias con el plano.','Compare differences against the plan.'):'')+(original?' '+original:'')};
// Contorno de un local sobre la grilla del cálculo, simplificado a sus quiebres.
function outline(a,r){
 const c=a.cell,b=r.raw.box,nx=Math.round((b.x1-b.x0)/c),ny=Math.round((b.y1-b.y0)/c),on=(i,j)=>i>=0&&j>=0&&i<nx&&j<ny&&a.at(b.x0+(i+.5)*c,b.y0+(j+.5)*c)===r.label,next=new Map(),put=(x,y,X,Y)=>{const k=x+','+y;if(!next.has(k))next.set(k,[]);next.get(k).push([X,Y])};
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)if(on(i,j)){if(!on(i,j-1))put(i,j,i+1,j);if(!on(i+1,j))put(i+1,j,i+1,j+1);if(!on(i,j+1))put(i+1,j+1,i,j+1);if(!on(i-1,j))put(i,j+1,i,j)}
 let best=[];while(next.size){const start=next.keys().next().value;let k=start,loop=[];for(;;){const l=next.get(k);if(!l)break;const q=l.pop();if(!l.length)next.delete(k);loop.push(k.split(',').map(Number));k=q[0]+','+q[1];if(k===start)break}if(loop.length>best.length)best=loop}
 const dp=pts=>{if(pts.length<3)return pts;const [p,q]=[pts[0],pts.at(-1)],L=Math.hypot(q[0]-p[0],q[1]-p[1])||1;let m=0,at=0;for(let i=1;i<pts.length-1;i++){const v=L===1&&p[0]===q[0]&&p[1]===q[1]?Math.hypot(pts[i][0]-p[0],pts[i][1]-p[1]):Math.abs((q[0]-p[0])*(p[1]-pts[i][1])-(p[0]-pts[i][0])*(q[1]-p[1]))/L;if(v>m){m=v;at=i}}return m>1.6?[...dp(pts.slice(0,at+1)).slice(0,-1),...dp(pts.slice(at))]:[p,q]};
 if(best.length<4)return null;const half=Math.floor(best.length/2);return [...dp(best.slice(0,half+1)).slice(0,-1),...dp([...best.slice(half),best[0]]).slice(0,-1)].map(([i,j])=>[b.x0+i*c,b.y0+j*c]);
}
// Lugar libre para el rótulo: dentro del local, sin pisar muebles ni otros rótulos.
function place(d,r,w,h,used){
 const b=r.box,cx=(b.x0+b.x1)/2,cy=(b.y0+b.y1)/2;let best=null;
 for(let y=b.y0+h/2+.08;y<=b.y1-h/2-.08;y+=.1)for(let x=b.x0+w/2+.08;x<=b.x1-w/2-.08;x+=.1){
  const q={x0:x-w/2,x1:x+w/2,y0:y-h/2,y1:y+h/2};if([[q.x0,q.y0],[q.x1,q.y0],[q.x0,q.y1],[q.x1,q.y1],[x,y]].some(p=>d.a.at(p[0],p[1])!==r.label))continue;
  if([...d.boxes,...used].some(o=>o.x0<q.x1&&o.x1>q.x0&&o.y0<q.y1&&o.y1>q.y0))continue;const v=Math.hypot(x-cx,y-cy);if(!best||v<best.v)best={v,x,y,q}}
 return best;
}
const pen=typeof document!=='undefined'&&document.createElement('canvas').getContext?.('2d');
function measure(s,b){if(!pen)return String(s).length*.56;pen.font=(b?'bold ':'')+'100px Arial';return pen.measureText(String(s)).width/100}
/** Objetos CAD de la ficha, a la derecha del plano y alineados arriba. */
function draw(d,opt,right){
 const k=d.upm,back=[],out=[],W=(s,h,b)=>measure(s,b)*h;
 const text=(x,y,s,h,o={})=>{if(!s)return;const w=W(s,h,o.bold);out.push({type:'text',p:P((o.right?x-w:o.mid?x-w/2:x)*k,y*k),text:String(s),h:h*k,layer:'texto',fontFamily:'Arial',...(o.bold?{bold:true}:{})})};
 const line=(x0,y0,x1,y1,w=.13)=>out.push({type:'line',a:P(x0*k,y0*k),b:P(x1*k,y1*k),width:w,layer:'linea'});
 const fill=(list,pts,color)=>list.push({type:'hatch',pts:pts.map(p=>P(p[0]*k,p[1]*k)),hatchStyle:'solid',color,opacity:.3,layer:'color'});
 // Dos columnas: ambientes y alturas a la izquierda; aberturas, luz y terreno a la derecha.
 const all=sections(d),left=all.filter(s=>s.key==='rooms'||s.key==='heights'),cols=[left,all.filter(s=>!left.includes(s))].filter(c=>c.length),tall=d.bounds.y1-d.bounds.y0,most=Math.max(...cols.map(c=>c.reduce((t,s)=>t+s.rows.length+3,0)));
 const h=Math.max(.14,Math.min(.24,tall/(most*2.05))),row=h*2.05,used=[];
 if(opt.paint)for(const r of d.rooms){const pts=r.rect?[[r.box.x0,r.box.y0],[r.box.x1,r.box.y0],[r.box.x1,r.box.y1],[r.box.x0,r.box.y1]]:outline(d.a,r);if(pts)fill(back,pts,GROUPS.find(g=>g[0]===r.group)[3])}
 if(opt.tags){
  for(const r of d.rooms)for(const th of [.17,.13,.1]){const l1=r.labelled?'':r.name,l2=num(r.area)+' m²  h '+num(r.h),w=Math.max(W(l1,th,1),W(l2,th*.8)),hh=l1?th*2.5:th,at=place(d,r,w,hh,used);if(!at)continue;used.push(at.q);if(l1)text(at.x,at.y+th*.25,l1,th,{mid:1,bold:1});text(at.x,at.y-(l1?th*1.05:th*.4),l2,th*.8,{mid:1});break}
  for(const o of d.openings){const s=o.tag.replace(/^P/,spanish()?'P':'D').replace(/^V/,spanish()?'V':'W');const out1=[[0,1],[0,-1],[1,0],[-1,0]].map(([u,v])=>[o.cx+u*.34,o.cy+v*.34]).find(q=>d.a.at(...q)===-2)||null;const q=out1||[o.cx,o.cy-.04];text(q[0],q[1]-.05,s,.12,{mid:1,bold:1})}
 }
 let x0=right+1.2,total=0;const top=d.bounds.y1-h*2.6;text(x0,d.bounds.y1-h*1.5,T('FICHA DE LA VIVIENDA','HOUSE DATA SHEET'),h*1.7,{bold:1});
 let y=top;const foot=note(d);
 cols.forEach((secs,ci)=>{if(ci)x0+=total+h*5;y=top;
 const widths=secs.map(s=>s.cols.map((c,j)=>Math.max(W(c,h*.85),...s.rows.map(r=>W(r.cells[j]||'',h,r.head||r.total)))+h*1.6));total=Math.max(...widths.map(w=>w.reduce((a,b)=>a+b,0)),h*30);
 secs.forEach((s,n)=>{const w=widths[n].slice(),free=total-w.reduce((a,b)=>a+b,0);w[0]+=free*.5;for(let j=1;j<w.length;j++)w[j]+=free*.5/(w.length-1);
  y-=h*1.6;text(x0,y,s.title,h*1.2,{bold:1});y-=h*.75;line(x0,y,x0+total,y,.35);
  const put=(cells,o)=>{let x=x0;cells.forEach((c,j)=>{if(j)text(x+w[j]-h*.4,y-row*.68,c,o.h||h,{right:1,bold:o.bold});else text(x+h*.4,y-row*.68,c,o.h||h,{bold:o.bold});x+=w[j]});y-=row};
  put(s.cols,{h:h*.85});line(x0,y,x0+total,y,.18);
  for(const r of s.rows){if(r.head)fill(back,[[x0,y],[x0+total,y],[x0+total,y-row],[x0,y-row]],GROUPS.find(g=>g[0]===r.head)[3]);if(r.total)line(x0,y,x0+total,y,.25);put(r.cells,{bold:!!(r.head||r.total)});line(x0,y,x0+total,y,.09)}
  y-=h*1.1});
 if(ci===0&&foot){let line0='';for(const word of foot.split(/\s+/)){const next=line0?(line0+' '+word):word;if(line0&&W(next,h*.8)>total){text(x0,y-h*.6,line0,h*.8);y-=h*1.2;line0=word}else line0=next}if(line0){text(x0,y-h*.6,line0,h*.8);y-=h*1.8}}
 // Corte esquemático a escala real con las alturas adoptadas.
 if(ci===0){const door=d.openings.find(o=>!o.win),win=d.openings.find(o=>o.win),X=x0+1.1,Wd=Math.max(3.4,(door?door.w+.6:0)+(win?win.w+.6:0)+.5),t=.15,H=d.wall;y-=h*2.2;text(x0,y,T('Alturas en corte','Heights in section'),h*1.2,{bold:1});y-=h*.9+d.slab;const g=y-H;
  const box=(a,b,c,e,w)=>{line(a,b,c,b,w);line(c,b,c,e,w);line(c,e,a,e,w);line(a,e,a,b,w)};
  box(X-t,g+H,X+Wd+t,g+H+d.slab,.35);box(X-t,g,X,g+H,.35);box(X+Wd,g,X+Wd+t,g+H,.35);line(X-.6,g,X+Wd+.6,g,.5);
  let q=X+.45;const dim=(x,a,b,s)=>{line(x,a,x,b,.09);for(const v of [a,b])line(x-.06,v-.06,x+.06,v+.06,.2);const e={type:'text',p:P((x-.05)*k,((a+b)/2-W(s,h*.85)/2)*k),text:s,h:h*.85*k,rotation:90,layer:'texto',fontFamily:'Arial'};out.push(e)};
  if(door){box(q,g,q+door.w,g+door.h,.18);dim(q-.12,g,g+door.h,num(door.h));q+=door.w+.7}
  if(win){box(q,g+win.sill,q+win.w,g+win.lintel,.18);line(q+win.w/2,g+win.sill,q+win.w/2,g+win.lintel,.09);dim(q-.12,g,g+win.sill,num(win.sill));dim(q-.12,g+win.sill,g+win.lintel,num(win.h))}
  dim(X-.45,g,g+H,num(H));for(const [v,s] of [[g,d.floor],[g+H,d.floor+H],[g+H+d.slab,d.floor+d.total]]){line(X+Wd+t+.1,v,X+Wd+t+.5,v,.13);text(X+Wd+t+.58,v-(v===g+H?h*.95:-h*.1),(s>=0?'+':'−')+num(Math.abs(s)),h*.85)}y=g-.4}
 });
 return {back,out};
}
function layer(name,color){const st=S();let l=st.layers.find(x=>x.name===name);if(!l){let id='ficha-'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-');while(st.layers.some(x=>x.id===id))id+='-';l={id,name,visible:true,locked:false,color,width:.18,linetype:'CONTINUOUS'};st.layers.push(l)}l.locked=false;l.visible=true;return l.id}
function insert(list,opt,canonical=null){
 const d=read(list,opt);if(!d)return false;d.canonical=canonical;const st=S();let right=d.bounds.x1;for(const e of list){if(e.houseSheet)continue;try{const b=CORE.boundsEntity(e);if(Number.isFinite(b.maxX))right=Math.max(right,b.maxX/d.upm)}catch(x){}}
 // Con hoja blanca a la vista, los rótulos sobre la planta van en tinta oscura y el color por sector por encima de la hoja.
 const {back,out}=draw(d,opt,right),sheet=!!CORE.lightSheet?.();if(sheet)for(const e of out)if(e.type==='text'&&e.p.x/d.upm<right)e.color='#1a1a1a';CORE.saveHistory();
 const id={texto:layer('FICHA-TEXTO','#e8edf1'),linea:layer('FICHA-LINEAS','#9aa7b0'),color:layer('FICHA-COLOR','#6f9fcf')};
 const fin=e=>{e.layer=id[e.layer];e.id=CORE.nextId();if(e.width==null)e.width=.13;e.houseSheet=true;return e};
 // Los colores van detrás de la planta. Si ya había una ficha, se reemplaza en el mismo paso de Ctrl+Z.
 const plan=st.entities.filter(e=>!e.houseSheet),cut=sheet?plan.findLastIndex(e=>e.type==='hatch')+1:0;st.entities=[...plan.slice(0,cut),...back.map(fin),...plan.slice(cut),...out.map(fin)];st.selected=[];CORE.updateAll();CORE.zoomExtents();
 CORE.log?.(T('FICHA · ','SHEET · ')+d.rooms.length+T(' ambientes · útil ',' rooms · usable ')+num(d.useful)+' m² · '+T('cubierta ','covered ')+num(d.covered)+' m²');CORE.toast(T('Ficha agregada al lado de la casa · Ctrl+Z la quita','Sheet added next to the house · Ctrl+Z removes it'));return true;
}
function csv(d){const q=v=>{v=String(v??'');if(/^[=+@-]/.test(v)&&!/^[+−-]?[\d.,]+$/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};return '\ufeff'+sections(d).flatMap(s=>[[s.title],s.cols,...s.rows.map(r=>r.cells),[]]).map(r=>r.map(q).join(';')).join('\r\n')}
function open(){
 const st=S();if(CORE.blockEdit?.())return CORE.toast(T('Cerrá el editor de bloques.','Close the block editor.'));
 const sel=new Set(st.selected||[]),picked=st.entities.filter(e=>sel.has(e.id)),list=picked.filter(e=>['line','polyline','rect','arc'].includes(e.type)).length>=8?picked:st.entities.slice();
 const opt=adopted(),model=st.entities;let d=null,canonical=null;try{d=read(list,opt)}catch(e){console.warn('FICHA',e)}
 document.getElementById('cadHouseSheet')?.remove();
 if(!d)return CORE.toast(T('No encontré ambientes cerrados. Dibujá los muros o seleccioná la casa.','No enclosed rooms found. Draw the walls or select the house.'));
 if(!document.getElementById('cadHouseSheetCss')){const c=document.createElement('style');c.id='cadHouseSheetCss';c.textContent=`#cadHouseSheet{position:fixed;z-index:100000;right:16px;top:70px;width:min(880px,calc(100vw - 32px));max-height:calc(100vh - 96px);display:flex;flex-direction:column;background:#1b2026;color:#e8edf1;border:1px solid #46505a;border-radius:16px;box-shadow:0 24px 70px #000a;font:13px/1.45 Inter,Arial,sans-serif}
#cadHouseSheet header{display:flex;align-items:center;gap:12px;padding:14px 18px 10px}#cadHouseSheet h2{flex:1;margin:0;font-size:17px;font-weight:650}#cadHouseSheet .big{display:flex;gap:26px;padding:0 18px 12px}#cadHouseSheet .big b{display:block;font-size:20px;font-weight:600;font-variant-numeric:tabular-nums}#cadHouseSheet .big span{color:#aab6bf}
#cadHouseSheet .hs{display:grid;grid-template-columns:repeat(3,1fr);gap:8px 14px;padding:12px 18px;border-block:1px solid #333c44}#cadHouseSheet .hs label{display:flex;justify-content:space-between;align-items:center;gap:8px;color:#c6d0d7}#cadHouseSheet .hs input[type=text]{width:58px;box-sizing:border-box;padding:5px 7px;border-radius:7px;border:1px solid #46505a;background:#12161a;color:#fff;font:inherit;text-align:right}
#cadHouseSheet .tb{overflow:auto;padding:4px 18px 12px}#cadHouseSheet table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}#cadHouseSheet h3{font-size:14px;margin:14px 0 4px}#cadHouseSheet td,#cadHouseSheet th{padding:5px 6px;border-bottom:1px solid #2c343b;text-align:right;font-weight:400}#cadHouseSheet th{color:#aab6bf}#cadHouseSheet td:first-child,#cadHouseSheet th:first-child{text-align:left}#cadHouseSheet .g td{font-weight:650}#cadHouseSheet .t td{font-weight:650;border-top:1px solid #59656f}
#cadHouseSheet footer{display:flex;gap:8px;padding:12px 18px;border-top:1px solid #333c44}#cadHouseSheet button{border:1px solid #46505a;border-radius:9px;background:none;color:inherit;font:inherit;padding:9px 14px;cursor:pointer}#cadHouseSheet button:hover{background:#2a323a}#cadHouseSheet .go{flex:1;background:#e8edf1;color:#14181c;border-color:#e8edf1;font-weight:650}#cadHouseSheet .go:hover{background:#fff}#cadHouseSheet .x{border:0;font-size:20px;padding:2px 9px}#cadHouseSheet p{color:#aab6bf;margin:10px 0 0}
body:has(.app.bl-light) #cadHouseSheet{background:#fff;color:#18232b;border-color:#c6d0d7}body:has(.app.bl-light) #cadHouseSheet .hs input[type=text]{background:#f5f7f9;color:#18232b}body:has(.app.bl-light) #cadHouseSheet :is(.big span,th,p,.hs label){color:#55636d}body:has(.app.bl-light) #cadHouseSheet button:hover{background:#eef2f5}body:has(.app.bl-light) #cadHouseSheet .go{background:#18232b;color:#fff}
@media(max-width:560px){#cadHouseSheet .hs{grid-template-columns:repeat(2,1fr)}}`;document.head.append(c)}
 const box=document.createElement('section');box.id='cadHouseSheet';box.setAttribute('role','dialog');box.setAttribute('translate','no');box.dataset.noCadTranslate='';box.setAttribute('aria-label',T('Ficha de la vivienda','House data sheet'));
 const F=[['wall',T('Altura libre','Clear height')],['slab',T('Losa o cubierta','Slab or roof')],['floor',T('Nivel de piso','Floor level')],['door',T('Alto de puerta','Door height')],['window',T('Alto de ventana','Window height')],['sill',T('Antepecho','Window sill')]];
 box.innerHTML='<header><h2>'+T('Ficha de la vivienda','House data sheet')+'</h2><button type="button" class="x" aria-label="'+T('Cerrar','Close')+'">×</button></header><div class="big"></div><div class="hs">'+F.map(([k,l])=>'<label>'+l+'<input type="text" inputmode="decimal" data-k="'+k+'" value="'+num(opt[k])+'"></label>').join('')+
  '<label><span><input type="checkbox" data-k="paint"'+(opt.paint?' checked':'')+'> '+T('Pintar por sector','Color by zone')+'</span></label><label><span><input type="checkbox" data-k="tags"'+(opt.tags?' checked':'')+'> '+T('Rotular la planta','Label the plan')+'</span></label></div><div class="tb"></div><footer><button type="button" class="go">'+T('Poner al lado de la casa','Place next to the house')+'</button><button type="button" class="csv">CSV</button></footer>';
 const show=()=>{d=read(list,opt);d.canonical=canonical;box.dataset.quantitySource=canonical?'axo':'2d';const q=canonical||d;box.querySelector('.big').innerHTML=[[num(q.covered)+' m²',T('cubierta','covered')],[num(q.useful)+' m²',T('útil','usable')],[canonical?q.roomCount:d.rooms.length,T('ambientes','rooms')],[num(canonical?q.height:d.total)+' m',canonical?T('altura de muros','wall height'):T('altura total','overall height')]].map(([v,l])=>'<div><b>'+v+'</b><span>'+l+'</span></div>').join('');
  box.querySelector('.tb').innerHTML=sections(d).map(s=>'<h3>'+esc(s.title)+'</h3><table><tr>'+s.cols.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr>'+s.rows.map(r=>'<tr class="'+(r.head?'g':r.total?'t':'')+'"'+(r.head?' style="background:'+GROUPS.find(g=>g[0]===r.head)[3]+'33"':'')+'>'+r.cells.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')+'</table>').join('')+(note(d)?'<p>'+esc(note(d))+'</p>':'')};
 const limits={wall:[1.8,12],slab:[0,1.5],floor:[-20,99],door:[1.5,6],window:[.2,8],sill:[0,4]};
 box.addEventListener('input',e=>{const k=e.target.dataset?.k;if(!k)return;if(e.target.type==='checkbox')opt[k]=e.target.checked;else{const v=Number(e.target.value.replace(',','.')),[lo,hi]=limits[k],ok=e.target.value.trim()!==''&&v>=lo&&v<=hi;e.target.setAttribute('aria-invalid',String(!ok));e.target.style.borderColor=ok?'':'#e08a7d';if(!ok)return;opt[k]=v}try{localStorage.setItem(KEY,JSON.stringify(opt))}catch(x){}show()});
 const close=()=>{box.remove();CORE.canvas?.focus?.({preventScroll:true})};box.querySelector('.x').onclick=close;
 box.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')close()});
 box.querySelector('.go').onclick=()=>{if(S().entities!==model){CORE.toast(T('El dibujo cambió: abrí la ficha de nuevo.','The drawing changed: open the sheet again.'));return close()}if(insert(list,opt,canonical))close()};
 box.querySelector('.csv').onclick=()=>{const u=URL.createObjectURL(new Blob([csv(d)],{type:'text/csv;charset=utf-8'})),l=document.createElement('a');l.href=u;l.download=T('ficha-vivienda.csv','house-data-sheet.csv');l.click();setTimeout(()=>URL.revokeObjectURL(u),2000)};
 show();document.body.append(box);box.querySelector('.go').focus({preventScroll:true});
 const source=list.filter(e=>!e.houseSheet&&CORE.layerFor?.(e)?.visible!==false&&!e.cadUserHidden);if(window.CAD2DDxfParser&&source.length&&source.length<=20000){const buttons=[box.querySelector('.go'),box.querySelector('.csv')];buttons.forEach(b=>b.disabled=true);box.dataset.quantitySource='loading';const status=document.createElement('p');status.textContent=T('Calculando cantidades sobre el modelo AXO inicial…','Calculating quantities on the initial AXO model…');box.querySelector('.tb').prepend(status);Promise.resolve().then(async()=>{const text=CORE.dxf.build(source,'plano',st.layers),M=await import('/axo/canonical-house-quantities.mjs?v=4');if(!box.isConnected||S().entities!==model)return;canonical=M.raisedHouseQuantities(window.CAD2DDxfParser.parse(text,{explodeInserts:true,tagBlocks:true}));if(box.isConnected&&S().entities===model)show()}) .catch(e=>console.warn('FICHA AXO',e)).finally(()=>{buttons.forEach(b=>b.disabled=false);status.remove();if(box.isConnected&&box.dataset.quantitySource==='loading')box.dataset.quantitySource='2d'})}
}
for(const c of ['FICHACASA','FICHA','HOUSESHEET','HOUSEDATA'])EXT.commands[c]=open;
window.CAD2D_HOUSE_SHEET=Object.freeze({open,read,sections,insert,csv});
CORE.ribbon?.add?.('home','MEDIR',[{id:'msFicha',label:T('Ficha de la casa · FICHACASA','House data sheet · HOUSESHEET'),icon:'<path d="M3 11 9 5l6 6v9H3z"/><path d="M7 20v-5h4v5"/><path d="M18 7h3M18 12h3M18 17h3"/>',run:open}]);
})();
