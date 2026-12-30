/* Optional US residential drafting-layer profile.  NCS-inspired, not a certified
 * NCS/CTB or municipal template.  The dimensional/model source is never converted.
 * Reference: USACE ERDC/ITL TR-12-6, §4.1 (discipline/major/minor groups).
 * Explicit export changes only selected top-level entity layer/style records.
 * Imported block definitions (BLOCKS) and all geometry are left intact. */
(function(root){
'use strict';
const defs=[
 ['C-PROP-LINE','PHANTOM2',.50,'#ffffff'],['C-PROP-SETB','DASHED2',.25,'#e0ba83'],
 ['C-TOPO-MAJR','CONTINUOUS',.25,'#aa875f'],['C-TOPO-MINR','DASHED',.13,'#a69982'],
 ['C-ROAD-CURB','CONTINUOUS',.30,'#c5cbd0'],['C-PVMT-WALK','CONTINUOUS',.18,'#b4b9bd'],
 ['C-SITE-UTIL','CENTER2',.25,'#83c6e4'],['C-ANNO-TEXT','CONTINUOUS',.18,'#d7d3e8'],
 ['A-WALL-EXTR','CONTINUOUS',.40,'#ff7777'],['A-WALL-INTR','CONTINUOUS',.30,'#ffaaaa'],
 ['A-WALL-PATT','CONTINUOUS',.09,'#a4a4a4'],['A-WALL-HEAD','HIDDEN2',.15,'#d0c7aa'],
 ['A-DOOR','CONTINUOUS',.18,'#e0ba83'],['A-DOOR-IDEN','CONTINUOUS',.18,'#e0ba83'],
 ['A-GLAZ','CONTINUOUS',.18,'#83c6e4'],['A-GLAZ-IDEN','CONTINUOUS',.18,'#83c6e4'],
 ['A-FLOR-STRS','CONTINUOUS',.20,'#e19c91'],['A-FLOR-FIXT','CONTINUOUS',.15,'#8ae3df'],
 ['A-FLOR-CASE','CONTINUOUS',.15,'#c0b1d7'],['A-FURN','CONTINUOUS',.13,'#a4a4a4'],
 ['A-ROOF','CONTINUOUS',.25,'#c9aa87'],['A-ROOF-OVHD','DASHED2',.15,'#c9aa87'],
 ['A-GRID','CENTER2',.15,'#92c697'],['A-ANNO-DIMS','CONTINUOUS',.15,'#92c697'],
 ['A-ANNO-TEXT','CONTINUOUS',.18,'#d7d3e8'],['A-ANNO-ROOM','CONTINUOUS',.20,'#d7d3e8'],
 ['A-ANNO-SYMB','CONTINUOUS',.25,'#d7d3e8'],['G-ANNO-TTLB','CONTINUOUS',.35,'#ffffff'],
 ['G-ANNO-VPRT','CONTINUOUS',.00,'#808080',false]
];
const list=Object.freeze(defs.map(([name,linetype,width,color,plot=true])=>Object.freeze({name,linetype,width,color,plot})));
const key=n=>String(n??'').trim().toUpperCase(),known=new Map(list.map(r=>[r.name,r]));
const escapeDXF=n=>String(n).replace(/[^\x00-\x7f]/g,c=>'\\U+'+c.charCodeAt(0).toString(16).toUpperCase().padStart(4,'0'));
const suggested=new Map(Object.entries({DOOR:'A-DOOR',DOORS:'A-DOOR',PUERTAS:'A-DOOR',WINDOWS:'A-GLAZ',WINDOW:'A-GLAZ',VENTANAS:'A-GLAZ',FURNITURE:'A-FURN',MOBILIARIO:'A-FURN',DIMENSIONS:'A-ANNO-DIMS',COTAS:'A-ANNO-DIMS',TEXT:'A-ANNO-TEXT',TEXTOS:'A-ANNO-TEXT',STAIRS:'A-FLOR-STRS',ESCALERAS:'A-FLOR-STRS',GRID:'A-GRID',EJES:'A-GRID',ROOF:'A-ROOF',TECHOS:'A-ROOF','EXTERIOR WALLS':'A-WALL-EXTR','INTERIOR WALLS':'A-WALL-INTR',MUROS_EXTERIORES:'A-WALL-EXTR',MUROS_INTERIORES:'A-WALL-INTR'}));
function suggest(name){return suggested.get(key(name))||''}
/** Non-destructive: copies only the array, existing layer objects are unchanged. */
function withPreset(layers){
 const out=[...layers],names=new Set(out.map(l=>key(l.name))),ids=new Set(out.map(l=>String(l.id)));
 for(const d of list){if(names.has(d.name))continue;
  let id='us-'+d.name.toLowerCase(),i=1;while(ids.has(id))id='us-'+d.name.toLowerCase()+'-'+(++i);
  ids.add(id);names.add(d.name);out.push({...d,id,visible:true,locked:false,frozen:false});
 }
 return out;
}
function actualLayerNames(layers){return new Map(layers.map(l=>[key(l.name),escapeDXF(l.name)]))}
function conflicts(layers){return layers.flatMap(l=>{const d=known.get(key(l.name));return d&&(Math.abs(Number(l.width??.25)-d.width)>1e-8||key(l.linetype||'CONTINUOUS')!==d.linetype||(l.plot!==false)!==d.plot)?[l.name]:[]})}
/* Native DXF builder writes an AC1015 ASCII document, but presently emits
 * only base line types/explicit lineweights. Restore named short variants on
 * the copied export using standard records with fresh handles and owner links.
 * This intentionally does not try to relayer text inside imported BLOCKS. */
function profileDXF(dxf,layers,mapping={},byLayer=true){
 const lines=String(dxf).replace(/\r\n?/g,'\n').replace(/\n$/,'').split('\n');
 if(lines.length%2)throw Error('Invalid ASCII DXF: expected group pairs');
 const pairs=[];for(let i=0;i<lines.length;i+=2){
  const code=Number(lines[i].trim());if(!Number.isInteger(code)||lines[i].trim()==='')throw Error('Invalid DXF group code');
  pairs.push([code,lines[i+1]]);
 }
 const names=actualLayerNames(layers),layerInfo=new Map(layers.map(l=>[key(escapeDXF(l.name)),l]));
 const remap=new Map();
 for(const [a,b] of Object.entries(mapping)){
  if(!b||key(a)==='0'||!known.has(key(b))||!names.has(key(b))||!names.has(key(a)))continue;
  if(key(a)!==key(b))remap.set(key(names.get(key(a))),names.get(key(b)));
 }
 const styles=new Set(list.map(d=>key(names.get(d.name)||d.name)));
 let next=1;
 for(const [c,v] of pairs)if(c===5||c===105){const n=parseInt(v,16);if(Number.isSafeInteger(n))next=Math.max(next,n+1)}
 const handle=()=>String((next++).toString(16)).toUpperCase();
 const records=[];let rec=[];for(const p of pairs){if(p[0]===0&&rec.length){records.push(rec);rec=[]}rec.push(p)}if(rec.length)records.push(rec);
 const value=(r,c)=>r.find(p=>p[0]===c)?.[1],is=(r,t)=>r[0]?.[0]===0&&key(r[0]?.[1])===t;
 const set=(r,c,v)=>{let i=r.findIndex(p=>p[0]===c);if(i>=0)r[i]=[c,String(v)];else r.push([c,String(v)])};
 const short={DASHED2:[.25,-.125],HIDDEN2:[.125,-.0625],CENTER2:[.625,-.125,.125,-.125],PHANTOM2:[.625,-.125,.125,-.125,.125,-.125]};
 let section='',table='',ltHeader=null,ltNames=new Set(),ltOwner='',nMapped=0,nStyled=0,header=null;
 // Count existing types and capture table owner; keep full other sections.
 for(const r of records){
  if(is(r,'SECTION')){section=key(value(r,2));table='';if(section==='HEADER')header=r}
  else if(is(r,'ENDSEC')){section='';table=''}
  else if(section==='TABLES'&&is(r,'TABLE')){table=key(value(r,2));if(table==='LTYPE'){ltHeader=r;ltOwner=value(r,5)}}
  else if(is(r,'ENDTAB'))table='';
  else if(section==='TABLES'&&table==='LTYPE'&&is(r,'LTYPE'))ltNames.add(key(value(r,2)));
 }
 if(!ltHeader||!ltOwner)throw Error('Missing native DXF LTYPE table');
 const desired=new Set(layers.map(l=>key(l.linetype)).filter(t=>short[t]));
 const additions=[];
 for(const t of desired){if(ltNames.has(t))continue;const d=short[t];additions.push([[0,'LTYPE'],[5,handle()],[330,ltOwner],[100,'AcDbSymbolTableRecord'],[100,'AcDbLinetypeTableRecord'],[2,t],[70,'0'],[3,t+' (short pattern)'],[72,'65'],[73,String(d.length)],[40,String(d.reduce((a,b)=>a+Math.abs(b),0))],...d.flatMap(x=>[[49,String(x)],[74,'0']])]);ltNames.add(t)}
 set(ltHeader,70,ltNames.size);
 const out=[];section='';table='';
 for(const r of records){
  if(is(r,'SECTION')){section=key(value(r,2));table=''}
  else if(is(r,'ENDSEC')){section='';table=''}
  else if(section==='TABLES'&&is(r,'TABLE'))table=key(value(r,2));
  else if(is(r,'ENDTAB')){if(section==='TABLES'&&table==='LTYPE')out.push(...additions);table=''}
  else if(section==='TABLES'&&table==='LAYER'&&is(r,'LAYER')){
   const l=layerInfo.get(key(value(r,2)));if(l&&short[key(l.linetype)])set(r,6,key(l.linetype));
  }else if(section==='ENTITIES'&&!is(r,'SECTION')){
   const at=r.findIndex(p=>p[0]===8);if(at>=0){
    const orig=key(r[at][1]),to=remap.get(orig);if(to){r[at]=[8,to];nMapped++}
    if(byLayer&&styles.has(key(r[at][1]))&&!['SEQEND','VERTEX'].includes(key(r[0]?.[1]))){
     // Limit style changes to the shared AcDbEntity header; HATCH gradient
     // colors and type-specific fields must not be affected.
     const begin=r.findIndex(p=>p[0]===100&&p[1].trim()==='AcDbEntity');
     const end=begin<0?-1:r.findIndex((p,i)=>i>begin&&p[0]===100);
     if(end>begin){const h=r.slice(begin+1,end).filter(([c])=>![6,62,370,420,430].includes(c));
      r.splice(begin+1,end-begin-1,...h,[6,'BYLAYER'],[62,'256'],[370,'-1']);nStyled++}
    }
   }
  }
  out.push(r);
 }
 if(header){const i=header.findIndex(p=>p[0]===9&&p[1].trim()==='$HANDSEED');if(i>=0&&header[i+1]?.[0]===5)header[i+1]=[5,handle()]}
 return {text:out.flat(1).flat().join('\r\n')+'\r\n',mapped:nMapped,byLayer:nStyled};
}
const API=Object.freeze({list,suggest,withPreset,conflicts,profileDXF});
if(typeof module!=='undefined'&&module.exports)module.exports=API;else root.BlacklineUSLayerProfile=API;
})(typeof globalThis==='object'?globalThis:this);
/* CAD2D3D · barra de layers sobre el dibujo (24 dic 2026).
   Al tocar un objeto dice en qué layer está; el desplegable prende, apaga, congela y bloquea cada uno sin buscar en el panel.
   Se lleva de los puntos a cualquier lugar y se pega a los bordes y a las otras barras; doble clic en los puntos la devuelve a su lugar.
   En la paleta derecha, cada layer muestra todos sus atributos en una fila. */
if(typeof window!=='undefined')(function(global){
'use strict';
const C=global.CAD2D_CORE,wrap=C?.canvas?.parentElement;if(!wrap)return;
const T=(a,b)=>/^es/i.test(document.documentElement.lang||'')?b:a,el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n};
const P={eye:'M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8 12.100 12.500 8 12.500 1.500 8 1.500 8zM8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4',off:'M2 2l12 12M6.300 3.800A7 7 0 0 1 8 3.500C12.100 3.500 14.500 8 14.500 8a12 12 0 0 1-2 2.500M9.900 12.200A6 6 0 0 1 8 12.500C3.900 12.500 1.500 8 1.500 8a12 12 0 0 1 2.700-3.100',cold:'M8 1.500v13M2.400 4.700l11.200 6.600M13.600 4.700L2.400 11.300M6.300 2.700L8 4.400l1.700-1.700M6.300 13.300L8 11.600l1.700 1.700',lock:'M4 7.500h8v6H4zM5.500 7.500V5a2.500 2.500 0 0 1 5 0v2.500',open:'M4 7.500h8v6H4zM5.500 7.500V5a2.500 2.500 0 0 1 4.800-1',down:'M4 6l4 4 4-4',print:'M4.500 6V2.500h7V6M4.500 11.500h-2v-5.500h11v5.500h-2M4.500 9.500h7v4h-7z',pen:'M3 13l.6-2.600L10.800 3.200l2 2L5.600 12.400z'};
const icon=k=>{const n='http://www.w3.org/2000/svg',s=document.createElementNS(n,'svg'),p=document.createElementNS(n,'path');s.setAttribute('viewBox','0 0 16 16');s.setAttribute('aria-hidden','true');p.setAttribute('d',P[k]);s.append(p);return s};
const css=el('style');css.textContent=`.capas{position:fixed;z-index:33;top:12px;display:flex;align-items:stretch;height:38px;max-width:330px;background:#16191e;color:#f1f3f5;border:1px solid #4a515c;border-radius:8px;font:14px/1.2 system-ui,-apple-system,sans-serif;box-sizing:border-box}
.capas button,.capasList button{background:none;border:0;color:inherit;font:inherit;cursor:pointer;padding:0;margin:0;min-width:0;min-height:0;border-radius:5px}.capas svg,.capasList svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.3;stroke-linejoin:round;stroke-linecap:round;display:block}
.capas>button{display:flex;align-items:center;gap:8px;padding:0 10px}.capas .now{flex:1;min-width:0;border-left:1px solid #343a43;border-radius:0 7px 7px 0}.capas .now b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.capas .now small{color:#aab2bd;font-size:12px;white-space:nowrap}.capas .now svg{margin-left:auto;flex:none}.capas i,.capasList i{width:13px;height:13px;border:1px solid #8b949f;border-radius:2px;flex:none;box-sizing:border-box}
.capasList{position:fixed;z-index:36;width:min(390px,calc(100% - 20px));max-height:min(430px,calc(100% - 70px));display:flex;flex-direction:column;background:#16191e;color:#f1f3f5;border:1px solid #4a515c;border-radius:8px;box-shadow:0 14px 34px #000a;font:14px/1.2 system-ui,-apple-system,sans-serif}.capasList[hidden]{display:none}
.capasList header{display:flex;flex-wrap:wrap;gap:6px;padding:9px;border-bottom:1px solid #343a43}.capasList input{flex:1 1 100%;min-width:0;height:34px;box-sizing:border-box;background:#0d0f12;color:inherit;border:1px solid #4a515c;border-radius:6px;padding:0 10px;font:inherit}.capasList header button{padding:7px 10px;border:1px solid #4a515c;font-size:13px}
.capasList ul{list-style:none;margin:0;padding:4px;overflow:auto;scrollbar-width:thin}.capasList li{display:grid;grid-template-columns:32px 32px 32px 20px minmax(0,1fr);align-items:center;border-radius:6px}.capasList li>button:not(.name){height:34px;display:grid;place-items:center;color:#f1f3f5}.capasList li>button[aria-pressed=false]:not(.name){color:#7d8691}.capasList .name{display:flex;gap:10px;align-items:center;height:34px;text-align:left;padding:0 8px}.capasList .name span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}.capasList .name small{color:#aab2bd}.capasList li:hover{background:#262b33}.capasList li.on{background:#1f4b7a}.capasList li.out .name{color:#8b949f}
.capas button:focus-visible,.capasList :focus-visible{outline:2px solid #6db3ff;outline-offset:-2px}
.capas .grab{cursor:grab;padding:0 4px 0 7px;touch-action:none;color:#8b949f;border-radius:7px 0 0 7px}.capas .grab:active{cursor:grabbing}.capas .grab svg{width:9px;height:17px;fill:currentColor;stroke:none}.capas.stuck{border-color:#6db3ff}.capas[hidden]{display:none}
.workspace .layer-row{grid-template-columns:repeat(4,26px) 26px minmax(0,1fr) 58px 26px!important;gap:4px!important;padding:6px 5px!important;align-items:center}.workspace .layer-row>div{display:contents!important}
.layer-row>.layer-name{grid-column:1/-1!important;grid-row:1;font-size:14px!important;font-weight:600!important;min-height:26px;padding:2px 4px!important}.layer-row>.layer-name small{margin-left:auto;font-weight:400;opacity:.7}
.workspace .layer-row [data-act]:not([data-act=select]){grid-row:2;height:26px!important;min-height:0!important;box-sizing:border-box;margin:0!important}.workspace .layer-row button[data-act]:not([data-act=select],[data-act=vpfreeze]){width:26px!important;min-width:0!important;padding:0!important;display:grid!important;place-items:center;border:1px solid #ffffff26!important;border-radius:5px;background:#ffffff0d!important;color:inherit!important;font-size:0!important}
.layer-row [data-act=visible]{grid-column:1}.layer-row [data-act=freeze]{grid-column:2}.layer-row [data-act=lock]{grid-column:3}.layer-row [data-act=plot]{grid-column:4}.layer-row [data-act=color]{grid-column:5;width:26px!important;padding:0!important}.layer-row [data-act=linetype]{grid-column:6;width:100%!important}.layer-row [data-act=weight]{grid-column:7;width:58px!important}.layer-row [data-act=rename]{grid-column:8}.workspace .layer-row [data-act=vpfreeze]{grid-row:3!important;grid-column:1/-1}
.layer-row button svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.3;stroke-linejoin:round;stroke-linecap:round}.workspace .layer-row button.off{opacity:.42}.workspace .layer-row button.set{background:#1f5f93!important;color:#fff!important}
.layerHead{display:grid;grid-template-columns:repeat(4,26px) 26px minmax(0,1fr) 58px 26px;gap:4px;padding:4px 5px;font-size:10px;opacity:.75}.layerHead span{white-space:nowrap}.layerHead span:nth-child(-n+5){text-align:center}.layersFirst #layers{min-height:250px!important;max-height:44vh!important}.layer-row.of-selection{box-shadow:inset 3px 0 0 #4aa3ff;background:#1c3a5a!important}`;document.head.append(css);
const bar=el('div','capas'),eye=el('button'),now=el('button','now'),list=el('section','capasList'),grab=el('button','grab');grab.type='button';{const n='http://www.w3.org/2000/svg',v=document.createElementNS(n,'svg'),d=document.createElementNS(n,'path');v.setAttribute('viewBox','0 0 9 17');v.setAttribute('aria-hidden','true');d.setAttribute('d','M1 3h2v2H1zM6 3h2v2H6zM1 8h2v2H1zM6 8h2v2H6zM1 13h2v2H1zM6 13h2v2H6z');v.append(d);grab.append(v)}bar.setAttribute('role','toolbar');bar.setAttribute('data-no-cad-translate','');list.setAttribute('data-no-cad-translate','');eye.type=now.type='button';now.setAttribute('aria-haspopup','true');list.hidden=true;bar.append(grab,eye,now);document.body.append(bar,list);
for(const n of [bar,list])for(const e of ['pointerdown','pointerup','mousedown','mouseup','click','dblclick','wheel','contextmenu','keydown','keyup'])n.addEventListener(e,x=>x.stopPropagation());
let find='',last='';
const S=()=>C.state,picked=()=>{const s=S(),k=new Set(s.selected);return k.size?s.entities.filter(e=>k.has(e.id)):[]},shown=l=>l.visible!==false&&!l.frozen;
/* ---- Paleta derecha: primero los layers, y en cada fila todos sus atributos ---- */
const panel=document.getElementById('layers')?.closest('.panel'),side=document.querySelector('.workspace>.rightside');if(panel&&side?.contains(panel)){panel.classList.add('layersFirst');if(side.firstElementChild!==panel)side.prepend(panel)}
const HEAD=[['On','Ver'],['Frz','Cong'],['Lock','Bloq'],['Print','Impr'],['Color','Color'],['Linetype','Tipo de línea'],['Weight','Espesor'],['','']];let head=null;
function attributes(){const box=document.getElementById('layers');if(!box)return;if(!head){head=el('div','layerHead');head.setAttribute('data-no-cad-translate','');box.before(head)}head.replaceChildren(...HEAD.map(h=>el('span','',T(...h))));
 const n=new Map();for(const e of S().entities){const k=C.layerFor(e)?.id;n.set(k,(n.get(k)||0)+1)}
 for(const r of box.children){const id=r.querySelector('[data-layer]')?.dataset.layer,l=S().layers.find(x=>x.id===id);if(!l)continue;const set=(act,k,off,on,title)=>{const b=r.querySelector('[data-act='+act+']');if(!b)return;b.replaceChildren(icon(k));b.classList.toggle('off',off);b.classList.toggle('set',on);b.title=b.ariaLabel=title+' · '+l.name};
  const v=l.visible!==false;set('visible',v?'eye':'off',!v,false,v?T('Turn off','Apagar'):T('Turn on','Prender'));set('freeze','cold',!l.frozen,!!l.frozen,l.frozen?T('Thaw','Descongelar'):T('Freeze','Congelar'));set('lock',l.locked?'lock':'open',!l.locked,!!l.locked,l.locked?T('Unlock','Desbloquear'):T('Lock','Bloquear'));set('plot','print',l.plot===false,false,l.plot===false?T('Does not print. Click to print it','No se imprime. Clic para imprimirlo'):T('Prints. Click to leave it out','Se imprime. Clic para dejarlo afuera'));set('rename','pen',false,false,T('Rename','Cambiar nombre'));
  const w=r.querySelector('[data-act=weight]'),y=r.querySelector('[data-act=linetype]'),c=r.querySelector('[data-act=color]'),m=r.querySelector('.layer-name');if(w)w.title=w.ariaLabel=T('Lineweight in mm','Espesor en mm')+' · '+l.name;if(y)y.title=y.ariaLabel=T('Linetype','Tipo de línea')+' · '+l.name;if(c)c.title=c.ariaLabel='Color · '+l.name;if(m){m.querySelector('small')?.remove();const q=el('small','',String(n.get(id)||0));q.title=T('Objects on this layer','Objetos en este layer');m.append(q)}}}
/** Layer de lo elegido; el actual si no hay nada elegido; null si hay de varios. */
function where(){const p=picked();if(!p.length)return {l:S().layers.find(x=>x.id===S().layerId)||S().layers[0],n:0};const ids=new Set(p.map(e=>C.layerFor(e)?.id));return {l:ids.size===1?S().layers.find(x=>x.id===[...ids][0]):null,n:p.length,many:ids.size}}
function change(l,what){const s=S();if(what==='frozen'&&l.id===s.layerId&&!l.frozen)return C.toast(T('The current layer cannot be frozen. Make another one current first.','El layer actual no se puede congelar. Poné otro como actual primero.'));C.saveHistory();if(what==='visible'){l.visible=l.visible===false}else l[what]=!l[what];if(!shown(l))s.selected=s.selected.filter(id=>C.layerFor(s.entities.find(e=>e.id===id)||{})?.id!==l.id);C.updateAll()}
function choose(l){const p=picked().filter(e=>!C.layerFor(e)?.locked);if(p.length){if(l.locked)return C.toast(T('That layer is locked.','Ese layer está bloqueado.'));C.saveHistory();for(const e of p)e.layer=l.id;C.toast(p.length+T(' object(s) moved to ',' objeto(s) pasados a ')+l.name)}else S().layerId=l.id;open(false);C.updateAll()}
function all(on){C.saveHistory();for(const l of S().layers){l.visible=on||l.id===S().layerId;if(on)l.frozen=false}C.updateAll()}
function only(){const keep=new Set(picked().map(e=>C.layerFor(e)?.id));if(!keep.size)keep.add(S().layerId);C.saveHistory();for(const l of S().layers)l.visible=keep.has(l.id);C.updateAll()}
function draw(){
 const w=where(),l=w.l;eye.replaceChildren(icon(!l||shown(l)?'eye':'off'));eye.disabled=!l;eye.title=eye.ariaLabel=l?(shown(l)?T('Turn off ','Apagar ')+l.name:T('Turn on ','Prender ')+l.name):T('Several layers','Varios layers');
 const chip=el('i');chip.style.background=l?.color||'transparent';now.replaceChildren(chip,el('b','',l?l.name:T('Several layers','Varios layers')),el('small','',w.n?(w.many>1?String(w.many):T('selected','elegido')):T('current','actual')),icon('down'));now.ariaLabel='Layers: '+(l?.name||w.many);
 document.querySelectorAll('#layers .layer-row').forEach(r=>{const on=!!w.n&&!!l&&r.querySelector('[data-layer]')?.dataset.layer===l.id;r.classList.toggle('of-selection',on);if(on&&last!==l.id){const b=r.parentElement;b.scrollTop=r.offsetTop-b.offsetTop-8}});last=w.n&&l?l.id:'';
 attributes();if(!list.hidden)rows();place();
}
function rows(){
 const s=S(),count=new Map();for(const e of s.entities){const k=C.layerFor(e)?.id;count.set(k,(count.get(k)||0)+1)}const w=where(),box=list.querySelector('ul'),at=box.scrollTop;box.replaceChildren(...s.layers.filter(l=>l.name.toLocaleLowerCase().includes(find)).sort((a,b)=>(count.get(b.id)?1:0)-(count.get(a.id)?1:0)||a.name.localeCompare(b.name)).map(l=>{
  const li=el('li',(w.l===l?'on ':'')+(shown(l)?'':'out')),b=(k,on,a,z,what)=>{const n=el('button');n.type='button';n.append(icon(k));n.title=n.ariaLabel=(on?a:z)+' '+l.name;n.setAttribute('aria-pressed',String(on));n.onclick=()=>change(l,what);return n};
  const chip=el('i');chip.style.background=l.color;const name=el('button','name');name.type='button';name.append(el('span','',l.name),el('small','',l.id===s.layerId?T('current','actual')+' · '+(count.get(l.id)||0):String(count.get(l.id)||0)));name.title=w.n?T('Move the selection to ','Pasar lo elegido a ')+l.name:T('Draw on ','Dibujar en ')+l.name;name.onclick=()=>choose(l);
  li.append(b(l.visible!==false?'eye':'off',l.visible!==false,T('Turn off','Apagar'),T('Turn on','Prender'),'visible'),b('cold',!!l.frozen,T('Thaw','Descongelar'),T('Freeze','Congelar'),'frozen'),b(l.locked?'lock':'open',!!l.locked,T('Unlock','Desbloquear'),T('Lock','Bloquear'),'locked'),chip,name);return li}));box.scrollTop=at}
function open(on){list.hidden=!on;now.setAttribute('aria-expanded',String(on));if(!on)return;find='';const h=el('header'),i=el('input'),a=el('button','',T('Turn all on','Prender todos')),o=el('button','',T('Show only this one','Ver solo este'));i.type='search';i.placeholder=T('Find a layer','Buscar layer');i.setAttribute('aria-label',i.placeholder);i.oninput=()=>{find=i.value.trim().toLocaleLowerCase();rows()};a.type=o.type='button';a.onclick=()=>all(true);o.onclick=only;const us=el('button','',T('US layer profile…','Capas USA…'));us.type='button';us.id='cadUsLayersMenu';us.onclick=()=>{open(false);openUSProfile()};h.append(i,a,o,us);list.replaceChildren(h,el('ul'));rows();place()}

/** Explicit new layer preset / non-mutating export copy, with a preview of
 * source-to-target mappings. Unselected layers are preserved. */
function openUSProfile(){
 if(C.blockEdit?.()){C.toast(T('Close the block editor first.','Cerrá el editor de bloques primero.'));return}
 const Q=global.BlacklineUSLayerProfile;if(!Q)return;
 const dialog=el('dialog','modal');dialog.id='cad-us-layer-profile';dialog.setAttribute('aria-label',T('US drafting layers','Capas de dibujo USA'));dialog.setAttribute('data-no-cad-translate','');dialog.style.cssText='width:min(720px,94vw);max-height:86vh;overflow:auto;padding:20px;box-sizing:border-box;';
 const title=el('h2','',T('US layer profile · optional','Perfil de capas USA · opcional'));
 const desc=el('p','',T('NCS-inspired names, lineweights in mm, non-plot viewport layer. This is a drafting template, not an NCS/CTB certification. Add missing layers or export a separately named model-space copy. Existing layers, block definitions and source geometry stay unchanged.','Nombres basados en NCS, espesores en mm, capa de viewports sin impresión. Es una plantilla gráfica, no una certificación NCS/CTB. Agregá las capas que falten o exportá una copia separada del espacio modelo. Las capas existentes, definiciones de bloques y geometría original quedan intactas.'));
 const actions=el('div');actions.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin:10px 0';
 const btn=(s)=>{const b=el('button','btn',s);b.type='button';actions.append(b);return b};
 const add=btn(T('Add missing preset layers','Agregar capas faltantes USA')),dx=btn(T('Export USA DXF copy','Exportar copia DXF USA')),dw=btn(T('Export USA DWG copy','Exportar copia DWG USA')),close=btn(T('Close','Cerrar'));
 const msg=el('p');msg.setAttribute('aria-live','polite');msg.style.color='inherit';
 const rows=el('div');rows.style.cssText='display:grid;grid-template-columns:minmax(80px,1fr) minmax(130px,1fr);gap:5px;align-items:center;margin:8px 0';
 const check=el('input');check.type='checkbox';check.checked=true;check.id='cad-us-bylayer';const checkLabel=el('label');checkLabel.append(check,document.createTextNode(T(' ByLayer styles on mapped and US preset entities in the exported copy',' Propiedades PorCapa de entidades mapeadas y de capas USA en la copia')));
 const controls=new Map(),profileNames=new Set(Q.list.map(p=>p.name));
 const conflict=el('p'),n=el('p');const details=el('details'),summary=el('summary','',T('29 layer definitions / linetypes / weights','29 definiciones de capas / tipos / espesores')),table=el('pre');table.style.cssText='white-space:pre-wrap;font-size:12px;';
 table.textContent=Q.list.map(p=>p.name+'  '+p.linetype+'  '+p.width.toFixed(2)+' mm'+(p.plot===false?'  '+T('PLOT OFF','NO IMPRIMIR'):'')).join('\n');details.append(summary,table);
 rows.append(el('strong','',T('Source layer','Capa de origen')),el('strong','',T('USA export target','Destino USA en copia')));
 for(const l of S().layers){
  const name=String(l.name),K=name.trim().toUpperCase();if(K==='0'||profileNames.has(K))continue;
  const select=el('select');select.style.cssText='width:100%;min-width:0';select.setAttribute('aria-label',T('Export target for ','Destino de ')+name);
  const op=el('option','',T('Keep original','Conservar original'));op.value='';select.append(op);
  for(const p of Q.list){const o=el('option','',p.name);o.value=p.name;select.append(o)}
  // Start every layer unmapped. A suggestion is displayed, not applied,
  // because a legacy layer may mix two different architectural elements.
  const suggestion=Q.suggest(name),label=el('label','',name+(suggestion?' · '+T('suggested: ','sugerencia: ')+suggestion:''));
  controls.set(name,select);rows.append(label,select);
 }
 function stats(){const s=S(),missing=Q.withPreset(s.layers).length-s.layers.length,conf=Q.conflicts(s.layers);
  n.textContent=missing+T(' missing preset layers. Existing projects remain untouched unless you add layers explicitly.',' capas de la plantilla faltantes. El proyecto original no se modifica salvo que agregues capas expresamente.');
  conflict.textContent=conf.length?T('These existing layer styles will be retained (custom): ','Se conservan estos estilos existentes personalizados: ')+conf.join(', '):'';
  add.disabled=!missing;
 }
 add.onclick=()=>{
  const s=S(),next=Q.withPreset(s.layers),missing=next.length-s.layers.length;if(!missing)return;
  C.saveHistory();s.layers.push(...next.slice(s.layers.length));C.updateAll();C.queueLocalBackup?.();stats();
  msg.textContent=T('Added ','Agregadas ')+missing+T(' missing layers. Undo is available.',' capas faltantes. Se puede deshacer.');
 };
 const save=(blob,name)=>{const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)};
 async function exported(format){
  dx.disabled=dw.disabled=add.disabled=true;close.disabled=true;msg.textContent=T('Preparing export copy…','Preparando copia…');
  try{
   const s=S(),layers=Q.withPreset(s.layers),map=Object.fromEntries([...controls].filter(([,sel])=>sel.value).map(([name,sel])=>[name,sel.value]));const fname=String(s.file||'Drawing').replace(/[\\/:*?"<>|]/g,'_').replace(/\.(?:dwg|dxf)$/i,'')+'-USA';
   const result=Q.profileDXF(C.dxf.build(s.entities,fname,layers),layers,map,check.checked);
   if(format==='dxf')save(new Blob([result.text],{type:'application/dxf'}),fname+'.dxf');
   else{
    const convert=global.CAD2D_DWG_BATCH?.convertLocal;if(typeof convert!=='function')throw Error(T('DWG converter unavailable. Use DXF.','Conversor DWG no disponible. Usá DXF.'));
    const source=result.text.replace(/(\$ACADVER\r?\n1\r?\n)AC1015(?=\r?\n)/,'$1AC1027');
    const bytes=await convert(new File([source],fname+'.dxf',{type:'application/dxf'}),'dxf-dwg');
    if(!(bytes instanceof ArrayBuffer)||bytes.byteLength<128||!/^AC10\d{2}$/.test(new TextDecoder('ascii').decode(bytes.slice(0,6))))throw Error(T('No valid DWG returned. Use DXF.','El conversor no devolvió DWG válido. Usá DXF.'));
    save(new Blob([bytes],{type:'application/acad'}),fname+'.dwg');
   }
   msg.textContent=T('Exported copy. ','Copia exportada. ')+result.mapped+T(' mapped records; ',' registros mapeados; ')+result.byLayer+T(' ByLayer records. Original unchanged.',' registros PorCapa. Original intacto.');
  }catch(e){msg.textContent=String(e?.message||e)}
  finally{dx.disabled=dw.disabled=close.disabled=false;stats()}
 }
 dx.onclick=()=>exported('dxf');dw.onclick=()=>exported('dwg');close.onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove());dialog.addEventListener('cancel',e=>{if(close.disabled)e.preventDefault()});
 for(const e of ['keydown','keyup','pointerdown','pointerup','click','dblclick','wheel'])dialog.addEventListener(e,x=>x.stopPropagation());
 dialog.append(title,desc,n,conflict,details,checkLabel,rows,actions,msg);document.body.append(dialog);stats();dialog.showModal();
}

/* ---- Lugar de la barra ---- */
const KEY='blackline.cad.layerbar.place.v1',NEAR=14;let spot=null;try{const v=JSON.parse(localStorage.getItem(KEY)||'null');if(v&&['l','r','x'].includes(v.h)&&['t','b','y'].includes(v.v)&&Number.isFinite(v.x)&&Number.isFinite(v.y))spot=v}catch(e){}
const keep=()=>{try{spot?localStorage.setItem(KEY,JSON.stringify(spot)):localStorage.removeItem(KEY)}catch(e){}};
/** Bordes a los que se pega: la ventana, el espacio de dibujo y las otras barras. */
function edges(){const W=wrap.getBoundingClientRect(),X=[4,innerWidth-4,W.left+8,W.right-8],Y=[4,innerHeight-4,W.top+8,W.bottom-8];for(const q of ['.canvas-overlay','#cadQuickBar','#cadArqInstructionBar','.workspace>.rightside','.workspace>.sidebar:not(.rightside)','.status','.cmd']){const n=document.querySelector(q),b=n?.getBoundingClientRect();if(!b||b.width<8||b.height<8)continue;X.push(b.left,b.right,b.left-6,b.right+6);Y.push(b.top,b.bottom,b.top-6,b.bottom+6)}return [X,Y]}
function stick(at,size,E){let best=null;for(const e of E)for(const o of [0,size]){const d=Math.abs(at+o-e);if(d<=NEAR&&(!best||d<best.d))best={d,v:e-o}}return best?best.v:null}
const fit=(x,y)=>[Math.max(2,Math.min(innerWidth-bar.offsetWidth-2,x)),Math.max(2,Math.min(innerHeight-bar.offsetHeight-2,y))];
function put(x,y){bar.style.left=x+'px';bar.style.top=y+'px';const h=Math.min(430,innerHeight-90),up=y+44+Math.min(h,300)>innerHeight;list.style.maxHeight=(up?Math.min(h,y-12):Math.min(h,innerHeight-y-54))+'px';list.style.left=Math.max(8,Math.min(x,innerWidth-Math.min(390,innerWidth-20)-10))+'px';list.style.top=up?'auto':y+44+'px';list.style.bottom=up?innerHeight-y+6+'px':'auto'}
/** El CAD 3D ocupa el mismo lugar: mientras se ve, esta barra no estorba. */
const covered=()=>{const l=document.getElementById('cad3dLab'),r=l?.getBoundingClientRect(),w=wrap.getBoundingClientRect();return !!r&&r.width>0&&getComputedStyle(l).visibility!=='hidden'&&r.left<=w.left+w.width/2&&r.right>=w.left+w.width/2&&r.top<=w.top+w.height/2&&r.bottom>=w.top+w.height/2};
function place(){const on=wrap.offsetWidth>0&&!covered()&&(!!spot||C.layout?.active!=='layout');bar.hidden=!on;if(!on){list.hidden=true;return}
 if(spot){bar.style.maxWidth='330px';const [x,y]=fit(spot.h==='r'?innerWidth-spot.x-bar.offsetWidth:spot.x,spot.v==='b'?innerHeight-spot.y-bar.offsetHeight:spot.y);return put(x,y)}
 const R=wrap.getBoundingClientRect(),o=wrap.querySelector('.canvas-overlay'),v=o&&getComputedStyle(o).display!=='none'&&o.offsetWidth,W=wrap.clientWidth;let x=v?o.offsetLeft+o.offsetWidth+10:69,y=v?o.offsetTop:12;if(x+245>W-60){x=v?o.offsetLeft:69;y=v?o.offsetTop+o.offsetHeight+8:12}bar.style.maxWidth=Math.min(330,Math.max(190,W-x-60))+'px';put(R.left+x,R.top+y)}
{let g=null;const words=()=>{grab.title=grab.ariaLabel=T('Drag to move the layer bar. Double-click returns it to its place','Arrastrá para mover la barra de layers. Doble clic la devuelve a su lugar')};words();new MutationObserver(words).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 const drop=(x,y,snap=true)=>{let a=null,b=null;if(snap){const [X,Y]=edges();a=stick(x,bar.offsetWidth,X);b=stick(y,bar.offsetHeight,Y)}[x,y]=fit(a??x,b??y);bar.classList.toggle('stuck',a!==null||b!==null);
  // Lo que queda del lado derecho o de abajo se mide desde ahí: al cambiar el tamaño de la ventana sigue pegado.
  const right=x+bar.offsetWidth/2>innerWidth/2,low=y+bar.offsetHeight/2>innerHeight/2;spot={h:right?'r':'l',v:low?'b':'t',x:right?innerWidth-x-bar.offsetWidth:x,y:low?innerHeight-y-bar.offsetHeight:y};put(x,y)};
 grab.addEventListener('pointerdown',e=>{if(e.button)return;const r=bar.getBoundingClientRect();g={id:e.pointerId,dx:e.clientX-r.left,dy:e.clientY-r.top};grab.setPointerCapture(e.pointerId);open(false)});
 grab.addEventListener('pointermove',e=>{if(g?.id===e.pointerId)drop(e.clientX-g.dx,e.clientY-g.dy,!e.altKey)});
 const end=e=>{if(g?.id!==e.pointerId)return;g=null;bar.classList.remove('stuck');keep()};grab.addEventListener('pointerup',end);grab.addEventListener('pointercancel',end);
 grab.addEventListener('dblclick',()=>{spot=null;keep();place()});
 grab.addEventListener('keydown',e=>{const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(e.key==='Home'){spot=null;keep();place();return}if(!d)return;e.preventDefault();const r=bar.getBoundingClientRect(),k=e.shiftKey?40:10;drop(r.left+d[0]*k,r.top+d[1]*k,false);bar.classList.remove('stuck');keep()});
 addEventListener('resize',place)}
eye.onclick=()=>{const l=where().l;if(l)change(l,'visible')};now.onclick=()=>open(list.hidden);
document.addEventListener('pointerdown',e=>{if(!list.hidden&&!list.contains(e.target)&&!bar.contains(e.target))open(false)},true);list.addEventListener('keydown',e=>{if(e.key==='Escape'){open(false);now.focus()}});
let queued=0;const sync=()=>{if(!queued)queued=requestAnimationFrame(()=>{queued=0;draw()})};
global.BlacklineLayers=Object.freeze({sync,where,open,openUSProfile});new ResizeObserver(sync).observe(wrap);{let seen=null;const w=new MutationObserver(sync),find3d=()=>{const l=document.getElementById('cad3dLab');if(l&&l!==seen){seen=l;w.observe(l,{attributes:true,attributeFilter:['class','style','hidden']});if(l.parentElement)w.observe(l.parentElement,{attributes:true,attributeFilter:['class','style','hidden']});sync()}};new MutationObserver(find3d).observe(document.body,{childList:true,subtree:true});new ResizeObserver(sync).observe(document.body);find3d()}
new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});draw();
})(window);
