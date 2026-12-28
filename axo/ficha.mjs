/* Blackline Axo · datos de la casa (24 dic 2026): ambientes, superficies, niveles, muros y aberturas del modelo o de una planta levantada.
   Todo se mide sobre las piezas que hay en pantalla; no usa inteligencia artificial ni sale de la computadora. */
import {roomsIn} from './rooms.mjs';import {PIECES} from './pieces.mjs';
const sum=l=>l.reduce((a,b)=>a+b,0);
/** Lee el modelo armado (partes) y el pedido (piezas con nombre). */
export function readHouse(model,spec){
 const W=model.parts.filter(p=>p.t==='wall'&&p.h>.9&&p.len>.25).map(p=>({x:p.x,y:p.y,z:p.z,h:p.h,w:p.len,t:p.th,r:(p.rot||0)+(p.along==='y'?90:0),own:p.own,op:(p.openings||[]).filter(o=>!o.void||o.w<4)}));if(W.length<3)return null;
 const G=model.parts.filter(p=>p.k==='curtain').reduce((m,p)=>{const k=p.own||p.g;if(!m.has(k))m.set(k,p);return m},new Map());
 const zs=[];for(const w of [...W].sort((a,b)=>a.z-b.z))if(!zs.some(z=>Math.abs(z-w.z)<1.3))zs.push(w.z);
 const E=(spec.extra||[]).filter(e=>PIECES[e.o]&&e.o!=='wall'),curtain=E.filter(e=>e.o==='curtain').map(e=>({x:e.x,y:e.y,z:e.z||0,r:e.r||0,w:e.p?.w||1,t:.12,h:e.p?.h||2.7,glass:1}));
 const stairs=model.parts.filter(p=>p.k==='stair'&&Number.isFinite(p.x)).map(p=>({x:p.x,y:p.y,z:p.z,n:'stair'}));
 // Muebles que ya vienen puestos en los modelos armados.
 const built=[...model.parts.filter(p=>p.n&&!p.own&&Number.isFinite(p.x)).reduce((m,p)=>{const k=p.g||p.n+p.x;if(!m.has(k))m.set(k,{x:p.x,y:p.y,z:p.z,n:p.n});return m},new Map()).values()];
 const levels=zs.map((z,i)=>{const at=q=>q.z<=z+1.2&&q.z+q.h>=z+1.2,walls=W.filter(at),glass=curtain.filter(at),things=[...E.filter(e=>Math.abs((e.z||0)-z)<1.3&&!['door','window','opening','curtain'].includes(e.o)).map(e=>({x:e.x||0,y:e.y||0,n:e.o+' '+PIECES[e.o].en})),...stairs.filter(q=>q.z>=z-.2&&q.z<z+1.5),...built.filter(q=>Math.abs(q.z-z)<1.3)],rooms=roomsIn([...walls,...glass],things,[],i?[]:spec.bars||[]),ops=walls.flatMap(w=>w.op.map(o=>({...o,x:w.x+Math.cos(w.r*Math.PI/180)*o.at,y:w.y+Math.sin(w.r*Math.PI/180)*o.at,r:w.r,t:w.t})));
  // Cuánta ventana da a cada ambiente: se mira a los dos lados del muro.
  for(const r of rooms){r.glass=0;r.doors=0}for(const o of ops){const a=(o.r+90)*Math.PI/180;for(const s of [-1,1]){const r=rooms.at?.(o.x+Math.cos(a)*s*(o.t/2+.25),o.y+Math.sin(a)*s*(o.t/2+.25));if(r)o.door||o.void?r.doors++:r.glass+=o.w*o.h}}
  for(const g of glass){const a=(g.r+90)*Math.PI/180;for(const s of [-1,1]){const r=rooms.at?.(g.x+Math.cos(a)*s*.35,g.y+Math.sin(a)*s*.35);if(r)r.glass+=g.w*g.h}}
  const h=walls.length?Math.max(...walls.map(w=>w.h)):0,doors=ops.filter(o=>o.door),windows=ops.filter(o=>!o.door&&!o.void);
  return {i,z,h,rooms:[...rooms],plan:rooms,W:walls,useful:sum(rooms.map(r=>r.area)),covered:rooms.covered||0,walls:sum(walls.map(w=>w.w)),wallArea:sum(walls.map(w=>w.w*w.h-sum(w.op.map(o=>o.w*o.h)))),wallVolume:sum(walls.map(w=>(w.w*w.h-sum(w.op.map(o=>o.w*o.h)))*w.t)),doors:doors.length,windows:windows.length,glass:sum(windows.map(o=>o.w*o.h))+sum(glass.map(g=>g.w*g.h)),ops}}).filter(l=>l.walls>0);
 const kinds=new Map();for(const l of levels)for(const o of l.ops){if(o.void)continue;const k=[o.door?'door':'window',o.w.toFixed(2),o.h.toFixed(2),(o.sill||0).toFixed(2)].join('|');if(!kinds.has(k))kinds.set(k,{kind:o.door?'door':'window',w:o.w,h:o.h,sill:o.sill||0,n:0});kinds.get(k).n++}
 const all=levels.flatMap(l=>l.rooms),count=k=>all.filter(r=>r.kinds.includes(k)).length,b=model.bounds;
 return {levels,kinds:[...kinds.values()].sort((a,c)=>a.kind.localeCompare(c.kind)||c.w-a.w),rooms:all.length,bedrooms:all.filter(r=>/^Bedroom/.test(r.name.en)).length,bathrooms:count('bath'),useful:sum(levels.map(l=>l.useful)),covered:sum(levels.map(l=>l.covered)),height:Math.max(...W.map(w=>w.z+w.h))-Math.min(0,...zs),walls:sum(levels.map(l=>l.walls)),wallArea:sum(levels.map(l=>l.wallArea)),wallVolume:sum(levels.map(l=>l.wallVolume)),glass:sum(levels.map(l=>l.glass)),doors:sum(levels.map(l=>l.doors)),windows:sum(levels.map(l=>l.windows)),volume:sum(levels.map(l=>l.useful*l.h))}}
/** Tabla lista para una planilla: separador ; y coma decimal en castellano. */
export function toCSV(D,t,num){const q=v=>'"'+String(v).replace(/"/g,'""')+'"',R=[];
 for(const [a,b] of summary(D,t,num))R.push([a,b]);
 for(const l of D.levels){R.push([],[(D.levels.length===2?l.i?t('Upper floor','Planta alta'):t('Ground floor','Planta baja'):t('Level ','Nivel ')+(l.i+1))+' · '+num(l.z)+' m',t('Area m²','Superficie m²'),t('Height m','Altura m'),t('Volume m³','Volumen m³'),t('Glass m²','Vidrio m²'),t('Glass / floor %','Vidrio / piso %')]);for(const r of l.rooms)R.push([t(r.name.en,r.name.es),num(r.area),num(l.h),num(r.area*l.h),num(r.glass),num(r.glass/r.area*100,0)])}
 R.push([],[t('Opening','Abertura'),t('Width m','Ancho m'),t('Height m','Alto m'),t('Sill m','Antepecho m'),t('Quantity','Cantidad')]);for(const k of D.kinds)R.push([k.kind==='door'?t('Door','Puerta'):t('Window','Ventana'),num(k.w),num(k.h),num(k.sill),k.n]);
 return '\ufeff'+R.map(r=>r.map(q).join(';')).join('\r\n')}
export const summary=(D,t,num)=>[[t('Covered area','Superficie cubierta'),num(D.covered)+' m²'],[t('Useful area','Superficie útil'),num(D.useful)+' m²'],[t('Levels','Niveles'),D.levels.length],[t('Enclosed rooms','Ambientes cerrados'),D.rooms],[t('Bedrooms','Dormitorios'),D.bedrooms],[t('Bathrooms','Baños'),D.bathrooms],[t('Height of the walls','Altura de los muros'),num(D.height)+' m'],[t('Inner volume','Volumen interior'),num(D.volume,1)+' m³'],[t('Wall length','Largo de muros'),num(D.walls)+' m'],[t('Wall area without openings','Muros sin aberturas'),num(D.wallArea)+' m²'],[t('Wall volume','Volumen de muros'),num(D.wallVolume)+' m³'],[t('Doors','Puertas'),D.doors],[t('Windows','Ventanas'),D.windows],[t('Glass','Vidrio'),num(D.glass)+' m²']];
/** Complete house-data tables for a technical sheet, in metres. The model is
 * the source of truth here; measured heights/volumes are not survey certification. */
export function houseDataTables(D,t,num){
 const table=(title,w,rows)=>({title,w,rows,W:sum(w),H:(rows.length+1)*5}),out=[];
 out.push(table(t('HOUSE DATA SHEET','FICHA DE DATOS DE LA CASA'),[65,34],[[t('Data','Dato'),t('Value','Valor')],...summary(D,t,num).map(([k,v])=>[k,String(v)])]));
 const H=[t('No.','N.º'),t('Room','Ambiente'),t('Size, m','Medidas, m'),t('Area m²','Superficie m²'),t('Height m','Altura m'),t('Volume m³','Volumen m³'),t('Glass m²','Vidrio m²'),t('Glass/floor %','Vidrio/piso %'),t('Doors','Puertas')],w=[10,53,30,26,21,23,23,25,15];
 let no=0;for(const [i,l] of D.levels.entries()){
  const R=l.rooms.map(r=>{const b=(r.spans||[]).reduce((a,b)=>!a||b.wx*b.wy>a.wx*a.wy?b:a,null);no++;return [String(r.no||no),t(r.name.en,r.name.es),b?.wx>0&&b?.wy>0?num(b.wx)+' × '+num(b.wy):'–',num(r.area),num(l.h),num(r.area*l.h,1),num(r.glass||0),r.area>0?num((r.glass||0)/r.area*100,0)+' %':'–',String(r.doors||0)]});
  if(!R.length)R.push(['',t('No enclosed rooms','Sin ambientes cerrados'),'–','–','–','–','–','–','–']);
  const name=(D.levels.length===2?(i?t('Upper floor','Planta alta'):t('Ground floor','Planta baja')):t('Level ','Nivel ')+(i+1))+' · '+num(l.z)+' m';
  for(let j=0;j<R.length;j+=24)out.push(table(t('ROOM DATA','DATOS DE AMBIENTES')+' · '+name+(R.length>24?' · '+(j/24+1):''),w,[H,...R.slice(j,j+24)]))
 }
 out.push(table(t('MEASUREMENT NOTES','NOTAS DE MEDICIÓN'),[142],[[t('Measured on the raised model; confirm dimensions on the original plan.','Medido sobre el modelo levantado; verificar medidas en la planta original.')],[t('Heights and volumes depend on the modelled or assumed heights.','Las alturas y volúmenes dependen de alturas modeladas o supuestas.')],[t('Room use is inferred from recognised objects; no building-code check.','El uso se infiere de objetos reconocidos; no es una verificación normativa.')]]));
 return out
}
/** La ventana con los datos. */
export function openHouse({model,spec,t,num,name}){
 const D=readHouse(model,spec);if(!D)return null;document.getElementById('house')?.remove();
 const el=(n,x,c)=>{const e=document.createElement(n);if(x!==undefined)e.textContent=x;if(c)e.className=c;return e},dlg=el('dialog');dlg.id='house';dlg.setAttribute('aria-label',t('House data','Datos de la casa'));
 const hd=el('header'),x=el('button','×');x.type='button';x.setAttribute('aria-label',t('Close','Cerrar'));x.onclick=()=>dlg.close();hd.append(el('h2',t('House data sheet','Datos de la casa')),x);
 const dl=el('dl');for(const [a,b] of summary(D,t,num)){const d=el('div');d.append(el('dt',a),el('dd',String(b)));dl.append(d)}
 const table=(cap,H,R)=>{const w=el('div','','tb'),T=el('table'),c=el('caption',cap),h=el('thead'),r=el('tr');H.forEach(q=>{const n=el('th',q);n.scope='col';r.append(n)});h.append(r);const b=el('tbody');for(const q of R){const n=el('tr');q.forEach(v=>n.append(el('td',String(v))));b.append(n)}T.append(c,h,b);w.append(T);return w},main=el('div','','body');main.append(dl);
 for(const l of D.levels)main.append(table((D.levels.length>1?(D.levels.length===2?l.i?t('Upper floor','Planta alta'):t('Ground floor','Planta baja'):t('Level ','Nivel ')+(l.i+1))+', ':'')+t('floor at ','piso a ')+(l.z>=0?'+':'−')+num(Math.abs(l.z))+' m, '+num(l.covered)+t(' m² covered',' m² cubiertos'),[t('Room','Ambiente'),'m²',t('Height','Altura'),'m³',t('Glass m²','Vidrio m²'),t('Glass / floor','Vidrio / piso')],l.rooms.length?l.rooms.map(r=>[t(r.name.en,r.name.es),num(r.area),num(l.h)+' m',num(r.area*l.h,1),num(r.glass),num(r.glass/r.area*100,0)+' %']):[[t('No enclosed rooms: a wall does not close.','No hay ambientes cerrados: algún muro no cierra.'),'','','','','']]));
 if(D.kinds.length)main.append(table(t('Doors and windows','Puertas y ventanas'),[t('Kind','Clase'),t('Width','Ancho'),t('Height','Alto'),t('Sill','Antepecho'),t('Quantity','Cantidad')],D.kinds.map(k=>[k.kind==='door'?t('Door','Puerta'):t('Window','Ventana'),num(k.w)+' m',num(k.h)+' m',k.kind==='door'?'–':num(k.sill)+' m',k.n])));
 main.append(el('p',t('Measured on the model on screen. Room names come from the furniture in each room. It does not replace a survey or a building code check.','Medido sobre el modelo en pantalla. El nombre de cada ambiente sale de los muebles que tiene. No reemplaza una medición ni la verificación de normativa.'),'note'));
 const ft=el('footer'),csv=el('button',t('Download table (CSV)','Descargar planilla (CSV)')),pr=el('button',t('Print or save as PDF','Imprimir o guardar en PDF'));csv.type=pr.type='button';csv.onclick=()=>{const u=URL.createObjectURL(new Blob([toCSV(D,t,num)],{type:'text/csv;charset=utf-8'})),a=el('a');a.href=u;a.download=(name||'house')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),4e3)};pr.onclick=()=>{document.documentElement.classList.add('printing');print();document.documentElement.classList.remove('printing')};ft.append(csv,pr);
 dlg.append(hd,main,ft);dlg.addEventListener('keydown',e=>e.stopPropagation());dlg.addEventListener('close',()=>dlg.remove());document.body.append(dlg);dlg.showModal();return D}
