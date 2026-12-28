/* Styles: presentation-only, per-plan layer/object visibility and furniture replacement.
   Recognised insert groups are never split speculatively; structural geometry remains untouched. */
import {build,faces,solids} from '../axo/model.mjs';
import {need} from '../axo/kit.mjs';
import {PIECES} from '../axo/pieces.mjs';
const MOVABLE=/^(sofa|armchair|chair|dining|table|coffee|bed|wardrobe|desk|shelf|tv|kitchen|island|fridge|washer|basin|wc|bidet|tub|shower|plant|lamp|laundrySink|tree|person|car)$/;
const REPLACE=/^(sofa|armchair|chair|dining|table|coffee|bed|wardrobe|desk|shelf|tv|kitchen|island|fridge|washer|basin|wc|bidet|tub|shower|plant|lamp)$/;
const STRUCT=/wall|muro|pared|tabique|struct|estructura|column|columna|pilar|viga|beam|puerta|door|ventana|window|opening|vano|curtain|carpinter|glaz|escalera|stair|slab|losa|roof|cubierta/i;
const TYPES={sofa:['Sofa','Sofá'],armchair:['Armchair','Sillón'],chair:['Chair','Silla'],dining:['Dining set','Comedor'],table:['Table','Mesa'],coffee:['Side table','Mesa auxiliar'],bed:['Bed','Cama'],wardrobe:['Wardrobe','Placard'],desk:['Desk','Escritorio'],shelf:['Shelf','Estantería'],tv:['TV','Televisor'],kitchen:['Kitchen','Cocina'],island:['Island','Isla'],fridge:['Refrigerator','Heladera'],washer:['Washer','Lavarropas'],basin:['Washbasin','Lavatorio'],wc:['Toilet','Inodoro'],bidet:['Bidet','Bidé'],tub:['Bathtub','Bañera'],shower:['Shower','Ducha'],plant:['Plant','Planta'],lamp:['Light','Luminaria'],laundrySink:['Laundry sink','Pileta de lavar'],tree:['Tree','Árbol'],person:['Person','Persona'],car:['Car','Auto']};
export const TYPES_FOR_PALETTE=TYPES;
export const REPLACEMENT_TYPES=['tub','bidet','wc','basin','shower','sofa','armchair','chair','dining','table','coffee','bed','wardrobe','desk','shelf','tv','kitchen','island','fridge','washer','plant','lamp'].map(o=>[o,TYPES[o]]);
const FALL='@recognized';
export function replacementPiece(t,choice){
 const o=choice?.type||kind(t);if(!REPLACE.test(o))return t;
 if(o===kind(t)){const n={...t};delete n.kit;delete n.kt;return {...n,...(choice?.kit?{kit:choice.kit,kt:choice.kt||0}:{})}}
 const p={};for(const q of PIECES[o]?.params||[]){p[q.key]=q.def;if(['w','d'].includes(q.key)&&Number.isFinite(t.p?.[q.key])&&t.p[q.key]>=q.def*.65&&t.p[q.key]<=q.def*1.5)p[q.key]=t.p[q.key]}
 return {o,p,x:t.x,y:t.y,z:t.z||0,r:((t.r||0)+(choice?.turn||0))%360,...(choice?.scale<1?{s:choice.scale}:{}),...(t.f!=null?{f:t.f}:{}),...(choice?.kit?{kit:choice.kit,kt:choice.kt||0}:{}),ids:t.ids||[]};
}
const getLayer=(i,parsed)=>(parsed?.inserts?.[i.src]?.layer==='0'?i.lines?.[0]?.[4]:parsed?.inserts?.[i.src]?.layer)||i.lines?.[0]?.[4]||'0';
const kind=t=>t.o||t.k;
const point=(i)=>{const P=(i.loops||[]).flat();return P.length?[P.reduce((n,p)=>n+p[0],0)/P.length,P.reduce((n,p)=>n+p[1],0)/P.length]:null};
const nearest=(c,list,limit=.6)=>{const v=list.map(t=>({t,d:Math.hypot(c.x-t.x,c.y-t.y)})).filter(q=>q.d<=limit).sort((a,b)=>a.d-b.d);return v[0]&&(!v[1]||v[1].d-v[0].d>.035)?v[0].t:null};
const makeRows=(scene,parsed)=>{
 const rows=[],things=(scene?.raised?.things||[]).filter(t=>MOVABLE.test(kind(t)||'')),items=(scene?.items||[]).filter(i=>!STRUCT.test(getLayer(i,parsed))&&!STRUCT.test(i.from||''));
 for(const t of things){
  const ids=new Set(t.ids||[]),links=items.filter(i=>ids.has(i.src));
  // Nested or combined inserts can belong to more than one inferred piece. Keep their source group intact.
  let row=links.length?rows.find(r=>links.some(i=>r.items.includes(i))):null;
  if(!row){row={id:'o'+rows.length,items:[],things:[],layers:new Set(),name:'',kind:kind(t)};rows.push(row)}
  row.things.push(t);for(const i of links)if(!row.items.includes(i))row.items.push(i);
 }
 for(const i of items){
  if(rows.some(r=>r.items.includes(i)))continue;
  const p=point(i);let match=null;if(p&&i.o)match=nearest({x:p[0],y:p[1]},things.filter(t=>kind(t)===i.o),.25);
  let row=match&&rows.find(r=>r.things.includes(match));
  if(!row){row={id:'o'+rows.length,items:[],things:[],layers:new Set(),name:i.from||'',kind:i.o||''};rows.push(row)}
  row.items.push(i);
 }
 for(const r of rows){for(const i of r.items)r.layers.add(getLayer(i,parsed));for(const t of r.things)for(const id of t.ids||[]){const layer=parsed?.inserts?.[id]?.layer;if(layer&&!STRUCT.test(layer))r.layers.add(layer)}if(!r.layers.size)r.layers.add(FALL);r.layer=[...r.layers][0];r.name=r.name||r.items[0]?.from||''}
 return rows;
};
export function objectPresentation(){
 let current=null,rows=[],layers=[],hidden=new Set(),offLayers=new Set(),replacements=new Map();
 const visible=r=>!hidden.has(r.id)&&![...r.layers].some(l=>offLayers.has(l));
 function sync(scene,parsed,{reset=false,moves=[]}={}){
  if(!scene){current=null;rows=[];layers=[];hidden.clear();offLayers.clear();replacements.clear();return}
  if(current===scene)return;const same=!!current&&!reset;current=scene;const before=rows;rows=makeRows(scene,parsed);
  if(same){const idOf=r=>r.things.map(x=>[kind(x),x.x.toFixed(3),x.y.toFixed(3)].join(':')).join('|')+';'+r.items.map(i=>i.src).join(','),old=new Map(before.map(r=>[idOf(r),r.id])),H=new Set(),R=new Map(),used=new Set();
   // The Foreman edits the source DXF, not presentation overrides. Preserve
   // overrides only for a uniquely identified item, including a verified
   // source move or layer adjustment; never carry these into a different plan.
   const moved=t=>moves.find(m=>m.k===kind(t)&&Math.hypot(t.x-m.from[0],t.y-m.from[1])<.08)?.to||[t.x,t.y];
   const samePieces=(a,b)=>a.things.length>0&&a.things.length===b.things.length&&a.things.every(t=>{const p=moved(t),matches=b.things.filter(q=>kind(q)===kind(t)&&Math.hypot(q.x-p[0],q.y-p[1])<.06);return matches.length===1});
   for(const r of rows){let id=old.get(idOf(r));if(id!==undefined&&used.has(id))id=undefined;if(id===undefined){const candidates=before.filter(q=>!used.has(q.id)&&samePieces(q,r));if(candidates.length===1)id=candidates[0].id}if(id===undefined)continue;used.add(id);if(hidden.has(id))H.add(r.id);if(replacements.has(id))R.set(r.id,replacements.get(id))}hidden=H;replacements=R}else{hidden.clear();offLayers.clear();replacements.clear()}
  layers=[...new Set([...(scene.layers||[]),...rows.flatMap(r=>[...r.layers])])].map(name=>({name,count:rows.filter(r=>r.layers.has(name)).length,protected:STRUCT.test(name)})).sort((a,b)=>b.count-a.count);
  for(const l of [...offLayers])if(!layers.some(r=>r.name===l&&r.count))offLayers.delete(l);
 }
 const canReplace=r=>r.things.length===1&&REPLACE.test(kind(r.things[0]));
 const rowName=(r,L)=>{const k=TYPES[replacements.get(r.id)?.type||r.kind]||['Object','Objeto'],name=L(...k);return r.things.length>1?name+' × '+r.things.length:(r.kind?name:(r.name||name))};
 function match(t,ax){return nearest(t,ax.filter(a=>a.o===kind(t)&&Math.abs(a.z||0)<.6),.65)}
 function axRow(a,ax){return rows.find(r=>r.things.some(t=>match(t,ax)?.i===a.i))}
 function mapAX(ax){const out=new Map();for(const r of rows)for(const t of r.things){const a=match(t,ax);if(a&&!out.has(a.i))out.set(a.i,r)}return out}
 function hiddenAX(ax){const M=mapAX(ax);return ax.filter(a=>M.has(a.i)&&!visible(M.get(a.i))).map(a=>a.i)}
 function swapsAX(ax){const M=mapAX(ax);return ax.flatMap(a=>{const r=M.get(a.i),v=r&&replacements.get(r.id);if(!v||!canReplace(r))return [];const n=replacementPiece(r.things[0],v);return [{i:a.i,o:n.o,p:n.p,r:n.r,s:n.s||1,kit:n.kit||null,kt:n.kt||0}]})}
 function derive(scene){
  if(!scene||(!hidden.size&&!offLayers.size&&!replacements.size))return scene;
  const removeItems=new Set(),removeThings=new Set(),swapThings=new Map(),add=[];
  for(const r of rows){if(!visible(r)){r.items.forEach(i=>removeItems.add(i));r.things.forEach(t=>removeThings.add(t));continue}const v=replacements.get(r.id);if(v&&canReplace(r)){const t=r.things[0],n=replacementPiece(t,v);swapThings.set(t,n);const i=replacementItem(n,r);if(i){r.items.forEach(x=>removeItems.add(x));add.push(i)}}}
  const ids=new Set([...removeItems].map(i=>i.src).filter(i=>Number.isInteger(i)&&i>=0));
  return {...scene,items:[...scene.items.filter(i=>!removeItems.has(i)),...add],lines:scene.lines.filter(q=>q.heavy||STRUCT.test(q.s[4]||'')||!ids.has(q.s[5])),raised:{...scene.raised,things:(scene.raised.things||[]).filter(t=>!removeThings.has(t)).map(t=>swapThings.get(t)||t)}};
 }
 async function replace(r,kit,kt=0,type=r?.kind){if(!r||!canReplace(r)||!rows.includes(r)||!REPLACE.test(type))throw Error('object');const old=current;if(kit)await need([{o:'kit',id:kit}]);if(old!==current||!rows.includes(r))throw Error('plan changed');if(kit||type!==r.kind){const v={kit,kt,type};if(type!==r.kind)Object.assign(v,fitReplacement(r,v));replacements.set(r.id,v)}else replacements.delete(r.id)}
 return {sync,derive,visible,canReplace,rowName,match,axRow,hiddenAX,swapsAX,replace,
  get rows(){return rows},get layers(){return layers},get current(){return current},
  layerOn:name=>!offLayers.has(name),toggleLayer(name,on){if(!layers.some(l=>l.name===name&&l.count&&!l.protected))return;on?offLayers.delete(name):offLayers.add(name)},
  toggle(r,on){on?hidden.delete(r.id):hidden.add(r.id)},reset(){hidden.clear();offLayers.clear();replacements.clear()},replacement:r=>replacements.get(r.id)};
}
function modelPoints(t){const P=new Map(),ext=[];try{for(const p of solids(build({type:'blank',ground:'none',extra:[t]}).parts))if(p.own===1)faces(p,v=>{for(const x of v)if(Number.isFinite(x[0])&&Number.isFinite(x[1])){const q=x.slice(0,2);if(P.size<24000)P.set(q.map(v=>v.toFixed(4)).join(','),q);for(let i=0;i<4;i++)if(!ext[i]||(i%2?1:-1)*q[i>>1]>(i%2?1:-1)*ext[i][i>>1])ext[i]=q}})}catch{}return [...P.values(),...ext.filter(Boolean)]}
function fitReplacement(row,choice){
 // A type change can have a different native orientation (e.g. kitchen→bidet).
 // Compare the actual CAD footprint and model envelopes, retain the centre,
 // and turn only when the fit improves significantly. Never enlarge the model.
 const t=row.things[0],a=(t.r||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),size=P=>{if(P.length<3)return null;const u=P.map(p=>p[0]*c+p[1]*s),v=P.map(p=>-p[0]*s+p[1]*c);return [Math.max(...u)-Math.min(...u),Math.max(...v)-Math.min(...v)]},original=size(row.items.flatMap(i=>(i.loops||[]).flat()))||size(modelPoints(t));if(!original)return {};
 const measure=turn=>{const n=replacementPiece(t,{...choice,turn}),q=size(modelPoints(n));return q?Math.min(1,(original[0]+.025)/Math.max(.01,q[0]),(original[1]+.025)/Math.max(.01,q[1])):1};
 const a0=measure(0),a1=measure(90),turn=a1>a0+.12?90:0,scale=Math.min(1,Math.max(.55,turn?a1:a0));return {turn,scale:Math.round(scale*1000)/1000};
}
function replacementItem(t,row){
 // Orthographic CAD footprint of the new real 3D model: preserve position,
 // rotation and dimensions from the recognised object; simplify only the mesh outline.
 const P=modelPoints(t);if(P.length<3)return null;
 const Q=[...new Map(P.map(v=>[v.map(x=>x.toFixed(4)).join(','),v])).values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]),cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),chain=l=>{const h=[];for(const v of l){while(h.length>1&&cross(h.at(-2),h.at(-1),v)<=1e-8)h.pop();h.push(v)}return h.slice(0,-1)},hull=chain(Q).concat(chain(Q.slice().reverse()));if(hull.length<3)return null;
 const lines=hull.map((v,i)=>[...v,...hull[(i+1)%hull.length],row.layer,-1]);
 // Add a readable plan symbol for the semantic sanitary type, using the
 // actual replacement footprint (not the wrongly recognised original symbol).
 const co=Math.cos((t.r||0)*Math.PI/180),si=Math.sin((t.r||0)*Math.PI/180),local=hull.map(p=>[(p[0]-t.x)*co+(p[1]-t.y)*si,-(p[0]-t.x)*si+(p[1]-t.y)*co]),minX=Math.min(...local.map(q=>q[0])),maxX=Math.max(...local.map(q=>q[0])),minY=Math.min(...local.map(q=>q[1])),maxY=Math.max(...local.map(q=>q[1])),cx=(minX+maxX)/2,cy=(minY+maxY)/2,at=(u,v)=>[t.x+(u+cx)*co-(v+cy)*si,t.y+(u+cx)*si+(v+cy)*co],w=maxX-minX,d=maxY-minY,
 ring=(x,y,a,b,n=24)=>{const pts=Array.from({length:n},(_,j)=>at(x+a*Math.cos(j*Math.PI*2/n),y+b*Math.sin(j*Math.PI*2/n)));lines.push(...pts.map((p,j)=>[...p,...pts[(j+1)%n],row.layer,-1]))},line=(a,b)=>lines.push([...at(...a),...at(...b),row.layer,-1]);
 if(t.o==='tub')ring(0,0,w*.39,d*.36,32);else if(t.o==='wc'||t.o==='bidet'){ring(0,-d*.04,w*.31,d*.31);if(t.o==='wc')line([-w*.42,d*.27],[w*.42,d*.27]);else ring(0,d*.32,w*.045,d*.045,12)}else if(t.o==='basin')ring(0,0,w*.34,d*.35);else if(t.o==='shower'){line([-w*.4,-d*.4],[w*.4,d*.4]);line([-w*.4,d*.4],[w*.4,-d*.4]);ring(0,0,w*.07,d*.07,12)}
 const area=Math.abs(hull.reduce((n,p,i)=>{const q=hull[(i+1)%hull.length];return n+p[0]*q[1]-p[1]*q[0]},0)/2);
 return {src:-1,o:kind(t),from:row.name,loops:[hull],lines,area,tree:false,kit:t.kit};
}
const el=(n,o={},...k)=>{const e=document.createElement(n);Object.assign(e,o);e.append(...k);return e};
export function objectsPanel(box,{state,L,onChange,onReplace}){
 const title=el('summary'),search=el('input',{type:'search',className:'objects-filter'}),hint=el('p',{className:'objects-hint'}),reset=el('button',{type:'button',className:'objects-reset'}),list=el('div',{className:'objects-list'}),status=el('small',{className:'objects-count'});box.replaceChildren(title,hint,search,status,list,reset);
 let groups=new Set(),query='',editId=null;
 const label=(r,i)=>state.rowName(r,L)+' '+(i+1);
 const visibleCheckbox=(checked,desc,handler,disabled=false)=>{const i=el('input',{type:'checkbox',checked,disabled});i.setAttribute('aria-label',desc);i.onchange=()=>handler(i.checked);return i};
 function refresh(){
  title.textContent=L('Layers + objects','Capas (Layers) + objetos');search.placeholder=L('Filter layers or objects…','Filtrar capas u objetos…');search.setAttribute('aria-label',search.placeholder);hint.textContent=L('Visibility affects only listed objects in the presentation. Structural walls and openings remain intact.','La visibilidad afecta sólo los objetos listados en la presentación. Los muros y vanos se conservan.');reset.textContent=L('Restore original objects','Restaurar objetos originales');
  const all=state.rows,terms=query.toLowerCase().trim(),n=all.filter(r=>state.visible(r)).length;status.textContent=L(n+' of '+all.length+' objects visible',n+' de '+all.length+' objetos visibles');
  const entries=[];for(const l of state.layers){const rs=all.filter(r=>r.layer===l.name),name=l.name===FALL?L('Recognised objects','Objetos reconocidos'):l.name;const matches=rs.filter(r=>!terms||((name+' '+r.name+' '+label(r,all.indexOf(r))).toLowerCase().includes(terms)));if(terms&&!matches.length&&!name.toLowerCase().includes(terms))continue;
   const layer=el('details',{className:'objects-layer',open:groups.has(l.name)||!!terms||l.count>0&&entries.length<4}),summary=el('summary'),on=state.layerOn(l.name),cb=visibleCheckbox(on,L('Show layer ','Mostrar capa ')+name,v=>{state.toggleLayer(l.name,v);refresh();onChange()},!l.count||l.protected);cb.onclick=e=>e.stopPropagation();summary.append(cb,el('span',{textContent:name}),el('small',{textContent:l.protected?L('Protected','Protegida'):String(l.count)}));layer.append(summary);layer.addEventListener('toggle',()=>{layer.open?groups.add(l.name):groups.delete(l.name)});
   for(const r of matches){const i=all.indexOf(r),n=label(r,i),row=el('div',{className:'objects-row'}),check=visibleCheckbox(state.visible(r),L('Show ','Mostrar ')+n,v=>{state.toggle(r,v);refresh();onChange()},![...r.layers].every(k=>state.layerOn(k)));check.dataset.object=r.id;const identity=el('span',{textContent:n,title:r.name||n});identity.dataset.objectName=r.id;
    const b=el('button',{type:'button',textContent:L('Replace','Cambiar'),disabled:!state.canReplace(r)});b.setAttribute('aria-label',L('Replace ','Cambiar ')+n);b.dataset.replaceObject=r.id;b.onclick=()=>{editId=editId===r.id?null:r.id;refresh()};row.append(check,identity,b);if(state.replacement(r))row.classList.add('objects-replaced');layer.append(row);
    if(editId===r.id){const current=state.replacement(r)?.type||r.kind,sel=el('select');sel.setAttribute('aria-label',L('Replacement type for ','Tipo de reemplazo para ')+n);sel.append(...REPLACEMENT_TYPES.map(([id,name])=>new Option(L(...name),id)));sel.value=current;
      const apply=el('button',{type:'button',textContent:L('Apply type','Aplicar tipo')}),model=el('button',{type:'button',textContent:L('Choose model…','Elegir modelo…')}),restore=el('button',{type:'button',textContent:L('As in plan','Como en planta')});
      const run=async(fn)=>{apply.disabled=model.disabled=restore.disabled=true;try{await fn()}finally{apply.disabled=model.disabled=restore.disabled=false}};
      apply.onclick=()=>run(async()=>{await state.replace(r,null,0,sel.value);editId=null;refresh();onChange()});restore.onclick=()=>run(async()=>{await state.replace(r,null,0,r.kind);editId=null;refresh();onChange()});model.onclick=()=>run(()=>onReplace(r,sel.value));const editor=el('div',{className:'objects-editor'},sel,apply,model,restore);layer.append(editor)}}
   entries.push(layer);
  }list.replaceChildren(...entries);if(!entries.length)list.append(el('p',{textContent:L('No matching layers or objects.','No hay capas u objetos que coincidan.')}));reset.disabled=!all.length;
 }
 search.oninput=()=>{query=search.value;refresh()};reset.onclick=()=>{state.reset();editId=null;refresh();onChange(true)};
 return {refresh,clear(){groups=new Set();query='';editId=null;search.value='';refresh()}};
}
